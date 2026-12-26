package com.vernu.sms.duckpay

import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.time.Instant
import java.util.concurrent.TimeUnit

data class ForwardOutcome(
    val cloudOk: Boolean,
    val directOk: Boolean,
    val badge: String,
    val detail: String,
)

/**
 * Dual-mode forwarder for captured payment notifications:
 * 1) Cloud Sync -> POST {apiBaseUrl}/payments/ingest with scoped dp_dev_* key
 * 2) Optional Direct Webhook -> HTTPS POST to merchant URL with Bearer token
 */
class DuckPayForwarderClient(
    private val settings: DuckPaySettingsManager,
    private val client: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(8, TimeUnit.SECONDS)
        .readTimeout(10, TimeUnit.SECONDS)
        .writeTimeout(10, TimeUnit.SECONDS)
        .build(),
) {

    fun forward(
        packageName: String,
        title: String,
        text: String,
        postedAtMillis: Long,
        parsed: ParsedPayment,
    ): ForwardOutcome {
        val postedIso = Instant.ofEpochMilli(postedAtMillis).toString()
        val payload = JSONObject().apply {
            put("deviceId", settings.deviceId)
            put("packageName", packageName)
            put("provider", parsed.provider)
            put("title", title.take(300))
            put("text", text.take(2000))
            if (parsed.amount != null) put("amount", parsed.amount)
            put("transactionId", parsed.transactionId)
            if (!parsed.senderName.isNullOrBlank()) put("senderName", parsed.senderName)
            put("postedAt", postedIso)
            put("clientStatus", parsed.status.name)
        }.toString()

        var cloudOk = false
        var directOk = false
        val notes = mutableListOf<String>()

        val deviceKey = settings.getDeviceKey()
        if (settings.cloudSyncEnabled && deviceKey.isNotBlank()) {
            val url = "${settings.apiBaseUrl.trimEnd('/')}/payments/ingest"
            cloudOk = postWithRetry(
                url = url,
                jsonBody = payload,
                headers = mapOf("x-api-key" to deviceKey),
            )
            notes.add(if (cloudOk) "Cloud OK" else "Cloud Failed")
        }

        val webhookUrl = settings.directWebhookUrl
        if (settings.directWebhookEnabled && webhookUrl.startsWith("https://")) {
            val token = settings.getDirectWebhookToken()
            val headers = buildMap {
                if (token.isNotBlank()) {
                    put("Authorization", "Bearer $token")
                    put("x-device-token", token)
                }
            }
            directOk = postWithRetry(url = webhookUrl, jsonBody = payload, headers = headers)
            notes.add(if (directOk) "200 OK" else "Direct Failed")
        }

        val badge = when {
            cloudOk && directOk -> "Dual OK"
            cloudOk -> "Cloud OK"
            directOk -> "200 OK"
            else -> "Failed"
        }

        return ForwardOutcome(
            cloudOk = cloudOk,
            directOk = directOk,
            badge = badge,
            detail = notes.joinToString(" · ").ifEmpty { "No destination configured" },
        )
    }

    private fun postWithRetry(
        url: String,
        jsonBody: String,
        headers: Map<String, String>,
        attempts: Int = 3,
    ): Boolean {
        val body = jsonBody.toRequestBody(JSON_MEDIA_TYPE)
        repeat(attempts) { attempt ->
            try {
                val builder = Request.Builder()
                    .url(url)
                    .header("User-Agent", "DuckPay/1.0.0 (Android)")
                    .post(body)
                headers.forEach { (k, v) -> builder.header(k, v) }
                client.newCall(builder.build()).execute().use { resp ->
                    if (resp.isSuccessful) return true
                }
            } catch (_: Exception) {
                // retry below
            }
            if (attempt < attempts - 1) {
                try {
                    Thread.sleep(800L)
                } catch (_: InterruptedException) {
                    return false
                }
            }
        }
        return false
    }

    companion object {
        private val JSON_MEDIA_TYPE = "application/json; charset=utf-8".toMediaType()
    }
}
