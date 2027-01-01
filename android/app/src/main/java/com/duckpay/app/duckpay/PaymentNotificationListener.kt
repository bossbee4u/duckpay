package com.duckpay.app.duckpay

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

/**
 * Least-privilege incoming payment notification listener.
 * 1) Anti-hijacking guard checks packageName BEFORE accessing extras.
 * 2) Conservative filter drops OTP, promo, login, and outgoing alerts.
 * 3) Persists immediately to DuckPayQueueStore before uploading (bulk-safe, zero drops).
 */
class PaymentNotificationListener : NotificationListenerService() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private lateinit var settings: DuckPaySettingsManager
    private lateinit var forwarder: DuckPayForwarderClient
    private lateinit var logStore: DuckPayActivityLogStore

    @Volatile
    private var activeRules: List<ParserRule> = ParserEngine.DEFAULT_RULES

    override fun onCreate() {
        super.onCreate()
        settings = DuckPaySettingsManager(applicationContext)
        forwarder = DuckPayForwarderClient(settings)
        logStore = DuckPayActivityLogStore(applicationContext)

        scope.launch {
            forwarder.fetchRemoteRules()?.let { remote ->
                activeRules = ParserEngine.mergeRules(remote)
            }
            DuckPayQueueStore.flushQueue(applicationContext, settings, forwarder, logStore)
        }
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        if (!settings.forwardingEnabled) return

        val pkg = sbn.packageName ?: return

        // Anti-hijacking guard MUST run BEFORE reading notification extras.
        if (SecurityGuards.isBlocked(pkg)) return
        if (pkg !in settings.selectedPackages) return

        val extras = sbn.notification?.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
        val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()
        val text = (bigText ?: extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()).orEmpty()
        if (title.isBlank() && text.isBlank()) return

        // Skip OTP, promo, cashback, login, and outgoing notifications.
        if (!ParserEngine.isIncomingPayment(title, text)) return

        val postedAt = sbn.postTime
        val parsed = ParserEngine.parse(
            packageName = pkg,
            title = title,
            text = text,
            postedAtMillis = postedAt,
            rules = activeRules,
        )

        // Persist first (crash-safe, handles bulk bursts) and show immediately as Waiting.
        DuckPayQueueStore.enqueue(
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

        scope.launch {
            DuckPayQueueStore.flushQueue(applicationContext, settings, forwarder, logStore)
        }
    }

    override fun onDestroy() {
        scope.cancel()
        super.onDestroy()
    }
}
