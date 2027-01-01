package com.duckpay.app.duckpay

import android.content.Context
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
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
) {
    fun toParsedPayment(): ParsedPayment = ParsedPayment(
        provider = provider,
        amount = amount,
        transactionId = transactionId,
        senderName = senderName,
        status = runCatching { ParseStatus.valueOf(clientStatus) }.getOrDefault(ParseStatus.NEEDS_CLOUD_PARSE),
        txDocId = txDocId,
    )
}

/**
 * Crash-safe persistent FIFO queue for incoming payment notifications.
 * Handles bulk bursts and offline periods without ever skipping a transaction.
 */
object DuckPayQueueStore {

    private const val FILE_NAME = "duckpay_pending_queue.json"
    private val fileLock = Any()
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

    fun incrementAttempt(context: Context, txDocId: String) {
        synchronized(fileLock) {
            val next = readAllLocked(context).map {
                if (it.txDocId == txDocId) it.copy(attempts = it.attempts + 1) else it
            }
            writeAllLocked(context, next)
        }
    }

    /**
     * Flushes all queued payments sequentially in FIFO order.
     * Protected by a Mutex so bulk bursts never race or drop items.
     */
    suspend fun flushQueue(
        context: Context,
        settings: DuckPaySettingsManager,
        forwarder: DuckPayForwarderClient,
        logStore: DuckPayActivityLogStore,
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
                    } else {
                        incrementAttempt(context, item.txDocId)
                        logStore.updateBadge(item.txDocId, "Waiting")
                        // Stop the current pass if server/network is unreachable; retry on next trigger.
                        return
                    }
                }
                if (!progressed) break
            }
        } finally {
            flushMutex.unlock()
        }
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
                }
            )
        }
        val target = File(context.filesDir, FILE_NAME)
        val tmp = File(context.filesDir, "$FILE_NAME.tmp")
        tmp.writeText(arr.toString(), Charsets.UTF_8)
        tmp.renameTo(target)
    }
}
