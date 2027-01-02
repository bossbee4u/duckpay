package com.duckvg.pro

import android.app.Notification
import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.os.BatteryManager
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

/**
 * Least-privilege incoming payment notification listener.
 * 1) Skips group summary containers & runs anti-hijacking guard BEFORE accessing extras.
 * 2) Hands off parsing, rule matching, atomic queue persistence, and upload to Dispatchers.IO.
 * 3) Auto-flushes queued payments the instant internet reconnects via NetworkCallback.
 * 4) Caches remote parser rules on disk and refreshes them + sends heartbeats periodically.
 */
class PaymentNotificationListener : NotificationListenerService() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private lateinit var settings: DuckVgSettingsManager
    private lateinit var forwarder: DuckVgForwarderClient
    private lateinit var logStore: DuckVgActivityLogStore

    private var connectivityManager: ConnectivityManager? = null
    private var networkCallback: ConnectivityManager.NetworkCallback? = null

    @Volatile
    private var activeRules: List<ParserRule> = ParserEngine.DEFAULT_RULES

    override fun onCreate() {
        super.onCreate()
        settings = DuckVgSettingsManager(applicationContext)
        forwarder = DuckVgForwarderClient(settings)
        logStore = DuckVgActivityLogStore(applicationContext)

        // Load cached remote rules immediately so restarts work offline with zero delay
        DuckVgQueueStore.loadCachedRules(applicationContext)?.let { cached ->
            activeRules = ParserEngine.mergeRules(cached)
        }

        registerNetworkReconnectFlush()

        // Initial rule sync + queue flush + periodic 6h rule refresh
        scope.launch {
            syncRemoteRules()
            DuckVgQueueStore.flushQueue(applicationContext, settings, forwarder, logStore)
            while (isActive) {
                delay(RULE_REFRESH_INTERVAL_MS)
                syncRemoteRules()
            }
        }

        // Periodic lightweight heartbeat so Dashboard reflects live device status & battery
        scope.launch {
            delay(15_000L)
            while (isActive) {
                if (settings.forwardingEnabled && settings.getDeviceKey().isNotBlank()) {
                    forwarder.sendHeartbeat(
                        batteryLevel = readBatteryLevel(),
                        notificationAccessGranted = true,
                    )
                    DuckVgQueueStore.flushQueue(applicationContext, settings, forwarder, logStore)
                }
                delay(HEARTBEAT_INTERVAL_MS)
            }
        }
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        if (!settings.forwardingEnabled) return

        // Skip Android group summary containers (e.g. "2 new messages") to avoid duplicate noise
        if ((sbn.notification.flags and Notification.FLAG_GROUP_SUMMARY) != 0) return

        val pkg = sbn.packageName ?: return

        // Anti-hijacking guard MUST run BEFORE reading notification extras.
        if (SecurityGuards.isBlocked(pkg)) return
        if (pkg !in settings.selectedPackages) return

        val extras = sbn.notification?.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
        val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()
        val text = (bigText ?: extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()).orEmpty()
        if (title.isBlank() && text.isBlank()) return

        val postedAt = sbn.postTime

        // Hand off parsing, disk I/O, and network flush off the notification binder thread
        scope.launch {
            val rulesSnapshot = activeRules
            val matchedRule = ParserEngine.findMatchingRule(pkg, rulesSnapshot)

            // Skip OTP, promo, cashback, login, and outgoing notifications (with per-wallet filters).
            if (!ParserEngine.isIncomingPayment(title, text, matchedRule)) return@launch

            val parsed = ParserEngine.parse(
                packageName = pkg,
                title = title,
                text = text,
                postedAtMillis = postedAt,
                rules = rulesSnapshot,
            )

            // Persist atomically first (crash-safe, handles bulk bursts) and show immediately as Waiting.
            DuckVgQueueStore.enqueue(
                context = applicationContext,
                item = PendingPaymentItem(
                    txDocId = parsed.txDocId,
                    packageName = pkg,
                    provider = parsed.provider,
                    title = title,
                    text = text,
                    amount = parsed.amount,
                    transactionId = parsed.transactionId,
                    senderName = parsed.senderName,
                    postedAtMillis = postedAt,
                    clientStatus = parsed.status.name,
                    currency = parsed.currency,
                ),
            )

            logStore.append(
                AlertLogEntry(
                    txDocId = parsed.txDocId,
                    provider = parsed.provider,
                    amount = parsed.amount,
                    transactionId = parsed.transactionId,
                    badge = "Waiting",
                    postedAtMillis = postedAt,
                )
            )

            DuckVgQueueStore.flushQueue(applicationContext, settings, forwarder, logStore)
        }
    }

    private fun syncRemoteRules() {
        forwarder.fetchRemoteRules()?.let { remote ->
            activeRules = ParserEngine.mergeRules(remote)
            DuckVgQueueStore.saveCachedRules(applicationContext, remote)
        }
    }

    private fun registerNetworkReconnectFlush() {
        runCatching {
            val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return
            val callback = object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) {
                    scope.launch {
                        DuckVgQueueStore.flushQueue(applicationContext, settings, forwarder, logStore)
                    }
                }
            }
            val request = NetworkRequest.Builder()
                .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                .build()
            cm.registerNetworkCallback(request, callback)
            connectivityManager = cm
            networkCallback = callback
        }
    }

    private fun readBatteryLevel(): Int? = runCatching {
        val bm = getSystemService(Context.BATTERY_SERVICE) as? BatteryManager ?: return@runCatching null
        val level = bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
        if (level in 0..100) level else null
    }.getOrNull()

    override fun onDestroy() {
        runCatching {
            networkCallback?.let { connectivityManager?.unregisterNetworkCallback(it) }
        }
        networkCallback = null
        connectivityManager = null
        scope.cancel()
        super.onDestroy()
    }

    companion object {
        private const val RULE_REFRESH_INTERVAL_MS = 6L * 60L * 60L * 1000L // 6 hours
        private const val HEARTBEAT_INTERVAL_MS = 15L * 60L * 1000L // 15 minutes
    }
}
