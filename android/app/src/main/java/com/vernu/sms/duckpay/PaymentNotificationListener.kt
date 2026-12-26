package com.vernu.sms.duckpay

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

/**
 * Least-privilege payment notification listener.
 * Anti-hijacking guard checks packageName BEFORE accessing any notification extras.
 */
class PaymentNotificationListener : NotificationListenerService() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private lateinit var settings: DuckPaySettingsManager
    private lateinit var forwarder: DuckPayForwarderClient
    private lateinit var logStore: DuckPayActivityLogStore

    override fun onCreate() {
        super.onCreate()
        settings = DuckPaySettingsManager(applicationContext)
        forwarder = DuckPayForwarderClient(settings)
        logStore = DuckPayActivityLogStore(applicationContext)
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

        val postedAt = sbn.postTime
        val parsed = ParserEngine.parse(
            packageName = pkg,
            title = title,
            text = text,
            postedAtMillis = postedAt,
        )

        scope.launch {
            val outcome = forwarder.forward(
                packageName = pkg,
                title = title,
                text = text,
                postedAtMillis = postedAt,
                parsed = parsed,
            )
            logStore.append(
                AlertLogEntry(
                    txDocId = parsed.txDocId,
                    provider = parsed.provider,
                    amount = parsed.amount,
                    transactionId = parsed.transactionId,
                    badge = outcome.badge,
                    postedAtMillis = postedAt,
                )
            )
        }
    }

    override fun onDestroy() {
        scope.cancel()
        super.onDestroy()
    }
}
