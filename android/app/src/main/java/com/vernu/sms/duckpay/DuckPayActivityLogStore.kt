package com.vernu.sms.duckpay

import android.content.Context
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
 * Lightweight local activity log storing the 100 most recent captured payments.
 */
class DuckPayActivityLogStore(context: Context) {

    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    @Synchronized
    fun append(entry: AlertLogEntry) {
        val current = getRecent(MAX_ENTRIES - 1)
        val arr = JSONArray()
        arr.put(entry.toJson())
        current.forEach { arr.put(it.toJson()) }
        prefs.edit().putString(KEY_LOGS, arr.toString()).apply()
    }

    @Synchronized
    fun getRecent(limit: Int = 15): List<AlertLogEntry> {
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
    }
}
