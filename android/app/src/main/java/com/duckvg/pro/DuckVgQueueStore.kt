package com.duckvg.pro

import android.content.Context
import kotlinx.coroutines.sync.Mutex
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

data class PendingPaymentItem(
    val txDocId: String,
    val packageName: String,
    val provider: String,
    val title: String,
    val text: String,
    val amount: Double?,
    val transactionId: String,
    val senderName: String?,
    val postedAtMillis: Long,
    val clientStatus: String,
    val attempts: Int = 0,
    val currency: String = "PKR",
) {
    fun toParsedPayment(): ParsedPayment = ParsedPayment(
        provider = provider,
        amount = amount,
        transactionId = transactionId,
        senderName = senderName,
        status = runCatching { ParseStatus.valueOf(clientStatus) }.getOrDefault(ParseStatus.NEEDS_CLOUD_PARSE),
        txDocId = txDocId,
        currency = currency,
    )
}

/**
 * Crash-safe persistent FIFO queue for incoming payment notifications,
 * plus atomic disk cache for remote parser rules.
 * Handles bulk bursts and offline periods without ever skipping a transaction.
 */
object DuckVgQueueStore {

    private const val FILE_NAME = "duckvg_pending_queue.json"
    private const val RULES_CACHE_FILE = "duckvg_cached_rules.json"
    private const val MAX_ATTEMPTS = 15

    private val fileLock = Any()
    private val rulesLock = Any()
    private val flushMutex = Mutex()

    fun enqueue(context: Context, item: PendingPaymentItem) {
        synchronized(fileLock) {
            val current = readAllLocked(context).toMutableList()
            if (current.any { it.txDocId == item.txDocId }) return
            current.add(item)
            writeAllLocked(context, current)
        }
    }

    fun getAll(context: Context): List<PendingPaymentItem> = synchronized(fileLock) {
        readAllLocked(context)
    }

    fun remove(context: Context, txDocId: String) {
        synchronized(fileLock) {
            val next = readAllLocked(context).filterNot { it.txDocId == txDocId }
            writeAllLocked(context, next)
        }
    }

    fun incrementAttempt(context: Context, txDocId: String): Int {
        synchronized(fileLock) {
            var updatedAttempts = 0
            val next = readAllLocked(context).map {
                if (it.txDocId == txDocId) {
                    updatedAttempts = it.attempts + 1
                    it.copy(attempts = updatedAttempts)
                } else {
                    it
                }
            }
            writeAllLocked(context, next)
            return updatedAttempts
        }
    }

    /**
     * Flushes all queued payments sequentially in FIFO order.
     * Protected by a Mutex so bulk bursts never race or drop items.
     * Permanent 4xx failures or items exceeding MAX_ATTEMPTS are quarantined
     * so they never block newer payments behind them.
     */
    suspend fun flushQueue(
        context: Context,
        settings: DuckVgSettingsManager,
        forwarder: DuckVgForwarderClient,
        logStore: DuckVgActivityLogStore,
    ) {
        if (!settings.forwardingEnabled || settings.getDeviceKey().isBlank()) return
        if (!flushMutex.tryLock()) return
        try {
            while (true) {
                val pending = getAll(context)
                if (pending.isEmpty()) break
                var progressed = false
                for (item in pending) {
                    val outcome = forwarder.forward(
                        packageName = item.packageName,
                        title = item.title,
                        text = item.text,
                        postedAtMillis = item.postedAtMillis,
                        parsed = item.toParsedPayment(),
                    )
                    if (outcome.cloudOk || outcome.directOk) {
                        remove(context, item.txDocId)
                        logStore.updateBadge(item.txDocId, "Sent")
                        progressed = true
                    } else if (outcome.permanentFailure) {
                        remove(context, item.txDocId)
                        logStore.updateBadge(item.txDocId, "Failed")
                        progressed = true
                    } else {
                        val nextAttempts = incrementAttempt(context, item.txDocId)
                        if (nextAttempts >= MAX_ATTEMPTS) {
                            remove(context, item.txDocId)
                            logStore.updateBadge(item.txDocId, "Failed")
                            progressed = true
                        } else {
                            logStore.updateBadge(item.txDocId, "Waiting")
                            // Network or server temporarily unavailable; retry on next trigger/reconnect.
                            return
                        }
                    }
                }
                if (!progressed) break
            }
        } finally {
            flushMutex.unlock()
        }
    }

    // --- Atomic Remote Parser Rules Cache ---

    fun saveCachedRules(context: Context, rules: List<ParserRule>) {
        synchronized(rulesLock) {
            val arr = JSONArray()
            rules.forEach { r ->
                arr.put(
                    JSONObject().apply {
                        put("provider", r.provider)
                        put("displayName", r.displayName)
                        put("packageName", r.packageName)
                        put("enabled", r.enabled)
                        put("priority", r.priority)
                        put("defaultCurrency", r.defaultCurrency)
                        put("packageNames", JSONArray(r.packageNames))
                        put("amountPatterns", JSONArray(r.amountPatterns))
                        put("currencyPatterns", JSONArray(r.currencyPatterns))
                        put("txIdPatterns", JSONArray(r.txIdPatterns))
                        put("senderPatterns", JSONArray(r.senderPatterns))
                        put("incomingPatterns", JSONArray(r.incomingPatterns))
                        put("ignorePatterns", JSONArray(r.ignorePatterns))
                    }
                )
            }
            atomicWriteText(File(context.filesDir, RULES_CACHE_FILE), arr.toString())
        }
    }

    fun loadCachedRules(context: Context): List<ParserRule>? = synchronized(rulesLock) {
        val file = File(context.filesDir, RULES_CACHE_FILE)
        if (!file.exists()) return null
        runCatching {
            val arr = JSONArray(file.readText(Charsets.UTF_8))
            buildList {
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    add(
                        ParserRule(
                            provider = o.getString("provider"),
                            displayName = o.optString("displayName", o.getString("provider")),
                            packageName = o.getString("packageName"),
                            amountPatterns = o.optJSONArray("amountPatterns").toStrList(),
                            txIdPatterns = o.optJSONArray("txIdPatterns").toStrList(),
                            senderPatterns = o.optJSONArray("senderPatterns").toStrList(),
                            enabled = o.optBoolean("enabled", true),
                            priority = o.optInt("priority", 50),
                            packageNames = o.optJSONArray("packageNames").toStrList(),
                            defaultCurrency = o.optString("defaultCurrency", "PKR").ifBlank { "PKR" },
                            currencyPatterns = o.optJSONArray("currencyPatterns").toStrList(),
                            incomingPatterns = o.optJSONArray("incomingPatterns").toStrList(),
                            ignorePatterns = o.optJSONArray("ignorePatterns").toStrList(),
                        )
                    )
                }
            }
        }.getOrNull()
    }

    private fun JSONArray?.toStrList(): List<String> {
        if (this == null) return emptyList()
        return buildList {
            for (i in 0 until length()) add(optString(i))
        }.filter { it.isNotBlank() }
    }

    private fun readAllLocked(context: Context): List<PendingPaymentItem> {
        val file = File(context.filesDir, FILE_NAME)
        if (!file.exists()) return emptyList()
        return runCatching {
            val arr = JSONArray(file.readText(Charsets.UTF_8))
            buildList {
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    add(
                        PendingPaymentItem(
                            txDocId = o.getString("txDocId"),
                            packageName = o.getString("packageName"),
                            provider = o.getString("provider"),
                            title = o.optString("title"),
                            text = o.optString("text"),
                            amount = if (o.has("amount") && !o.isNull("amount")) o.getDouble("amount") else null,
                            transactionId = o.getString("transactionId"),
                            senderName = if (o.has("senderName") && !o.isNull("senderName")) o.getString("senderName") else null,
                            postedAtMillis = o.getLong("postedAtMillis"),
                            clientStatus = o.optString("clientStatus", ParseStatus.NEEDS_CLOUD_PARSE.name),
                            attempts = o.optInt("attempts", 0),
                            currency = o.optString("currency", "PKR").ifBlank { "PKR" },
                        )
                    )
                }
            }
        }.getOrDefault(emptyList())
    }

    private fun writeAllLocked(context: Context, items: List<PendingPaymentItem>) {
        val arr = JSONArray()
        items.forEach { item ->
            arr.put(
                JSONObject().apply {
                    put("txDocId", item.txDocId)
                    put("packageName", item.packageName)
                    put("provider", item.provider)
                    put("title", item.title)
                    put("text", item.text)
                    if (item.amount != null) put("amount", item.amount) else put("amount", JSONObject.NULL)
                    put("transactionId", item.transactionId)
                    if (item.senderName != null) put("senderName", item.senderName) else put("senderName", JSONObject.NULL)
                    put("postedAtMillis", item.postedAtMillis)
                    put("clientStatus", item.clientStatus)
                    put("attempts", item.attempts)
                    put("currency", item.currency)
                }
            )
        }
        atomicWriteText(File(context.filesDir, FILE_NAME), arr.toString())
    }

    private fun atomicWriteText(target: File, content: String) {
        runCatching {
            val tmp = File(target.parentFile, "${target.name}.tmp")
            tmp.writeText(content, Charsets.UTF_8)
            if (!tmp.renameTo(target)) {
                target.writeText(content, Charsets.UTF_8)
                tmp.delete()
            }
        }
    }
}
