package com.duckpay.app.duckpay

import android.content.Context
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import org.json.JSONArray
import org.json.JSONObject

data class AlertLogEntry(
    val txDocId: String,
    val provider: String,
    val amount: Double?,
    val transactionId: String,
    val badge: String,
    val postedAtMillis: Long,
)

/**
 * Local activity log storing the 100 most recent captured incoming payments.
 * Emits live change ticks via [changes] so the Home screen updates immediately.
 */
class DuckPayActivityLogStore(context: Context) {

    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    @Synchronized
    fun append(entry: AlertLogEntry) {
        val current = getRecent(MAX_ENTRIES).filterNot { it.txDocId == entry.txDocId }
        val arr = JSONArray()
        arr.put(entry.toJson())
        current.take(MAX_ENTRIES - 1).forEach { arr.put(it.toJson()) }
        prefs.edit().putString(KEY_LOGS, arr.toString()).apply()
        _changes.value += 1
    }

    @Synchronized
    fun updateBadge(txDocId: String, badge: String) {
        val current = getRecent(MAX_ENTRIES)
        var changed = false
        val updated = current.map { entry ->
            if (entry.txDocId == txDocId && entry.badge != badge) {
                changed = true
                entry.copy(badge = badge)
            } else {
                entry
            }
        }
        if (changed) {
            val arr = JSONArray()
            updated.forEach { arr.put(it.toJson()) }
            prefs.edit().putString(KEY_LOGS, arr.toString()).apply()
            _changes.value += 1
        }
    }

    @Synchronized
    fun getRecent(limit: Int = 50): List<AlertLogEntry> {
        val raw = prefs.getString(KEY_LOGS, null) ?: return emptyList()
        return try {
            val arr = JSONArray(raw)
            buildList {
                val count = minOf(arr.length(), limit)
                for (i in 0 until count) {
                    val obj = arr.getJSONObject(i)
                    add(
                        AlertLogEntry(
                            txDocId = obj.optString("txDocId"),
                            provider = obj.optString("provider"),
                            amount = if (obj.has("amount") && !obj.isNull("amount")) obj.getDouble("amount") else null,
                            transactionId = obj.optString("transactionId"),
                            badge = obj.optString("badge"),
                            postedAtMillis = obj.optLong("postedAtMillis"),
                        )
                    )
                }
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    @Synchronized
    fun clear() {
        prefs.edit().remove(KEY_LOGS).apply()
        _changes.value += 1
    }

    private fun AlertLogEntry.toJson(): JSONObject = JSONObject().apply {
        put("txDocId", txDocId)
        put("provider", provider)
        if (amount != null) put("amount", amount) else put("amount", JSONObject.NULL)
        put("transactionId", transactionId)
        put("badge", badge)
        put("postedAtMillis", postedAtMillis)
    }

    companion object {
        private const val PREFS_NAME = "duckpay_activity_logs"
        private const val KEY_LOGS = "logs_json"
        private const val MAX_ENTRIES = 100

        private val _changes = MutableStateFlow(0)
        val changes: StateFlow<Int> = _changes.asStateFlow()
    }
}
