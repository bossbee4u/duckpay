package com.duckvg.pro

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Restarts the 24/7 DuckVG collector foreground service after device reboot,
 * app update, or quickboot if forwarding is enabled.
 */
class DuckVgBootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        val allowed = setOf(
            Intent.ACTION_BOOT_COMPLETED,
            Intent.ACTION_MY_PACKAGE_REPLACED,
            "android.intent.action.QUICKBOOT_POWERON",
            "com.htc.intent.action.QUICKBOOT_POWERON",
        )
        if (action !in allowed) return

        val settings = DuckVgSettingsManager(context.applicationContext)
        if (settings.forwardingEnabled) {
            try {
                DuckVgForegroundService.start(context.applicationContext)
            } catch (_: Exception) {
                // Android 12+ may restrict background FGS starts until user opens app
            }
        }
    }
}
