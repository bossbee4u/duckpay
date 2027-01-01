package com.duckpay.app.duckpay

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
        .connectTimeout(25, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .writeTimeout(20, TimeUnit.SECONDS)
        .retryOnConnectionFailure(true)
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

    fun fetchRemoteRules(): List<ParserRule>? {
        val deviceKey = settings.getDeviceKey()
        if (deviceKey.isBlank()) return null
        return runCatching {
            val url = "${settings.apiBaseUrl.trimEnd('/')}/payments/parser-rules"
            val req = Request.Builder()
                .url(url)
                .header("x-api-key", deviceKey)
                .header("User-Agent", "DuckPay/1.0.0 (Android)")
                .get()
                .build()
            client.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) return@runCatching null
                val arr = JSONObject(resp.body?.string().orEmpty()).optJSONArray("rules")
                    ?: return@runCatching null
                buildList<ParserRule> {
                    for (i in 0 until arr.length()) {
                        val o = arr.getJSONObject(i)
                        add(
                            ParserRule(
                                provider = o.getString("provider"),
                                displayName = o.optString("displayName", o.getString("provider")),
                                packageName = o.getString("packageName"),
                                amountPatterns = o.optJSONArray("amountPatterns").toStringList(),
                                txIdPatterns = o.optJSONArray("txIdPatterns").toStringList(),
                                senderPatterns = o.optJSONArray("senderPatterns").toStringList(),
                                enabled = o.optBoolean("enabled", true),
                                priority = o.optInt("priority", 50),
                                packageNames = o.optJSONArray("packageNames").toStringList(),
                                defaultCurrency = o.optString("defaultCurrency", "PKR").ifBlank { "PKR" },
                                currencyPatterns = o.optJSONArray("currencyPatterns").toStringList(),
                                incomingPatterns = o.optJSONArray("incomingPatterns").toStringList(),
                                ignorePatterns = o.optJSONArray("ignorePatterns").toStringList(),
                            )
                        )
                    }
                }
            }
        }.getOrNull()
    }

    private fun org.json.JSONArray?.toStringList(): List<String> {
        if (this == null) return emptyList()
        return buildList {
            for (i in 0 until length()) add(optString(i))
        }.filter { it.isNotBlank() }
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
