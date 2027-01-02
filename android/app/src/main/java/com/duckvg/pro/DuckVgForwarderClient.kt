package com.duckvg.pro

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
    val permanentFailure: Boolean = false,
)

private data class PostResult(
    val ok: Boolean,
    val permanentFailure: Boolean = false,
)

/**
 * Dual-mode forwarder for captured payment notifications:
 * 1) Cloud Sync -> POST {apiBaseUrl}/payments/ingest with scoped dp_dev_* key
 * 2) Optional Direct Webhook -> HTTPS POST to merchant URL with Bearer token
 *
 * Uses a shared singleton OkHttpClient for HTTP/2 & TLS connection reuse.
 */
class DuckVgForwarderClient(
    private val settings: DuckVgSettingsManager,
    private val client: OkHttpClient = SHARED_CLIENT,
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
            put("currency", parsed.currency)
            put("transactionId", parsed.transactionId)
            if (!parsed.senderName.isNullOrBlank()) put("senderName", parsed.senderName)
            put("postedAt", postedIso)
            put("clientStatus", parsed.status.name)
        }.toString()

        var cloudOk = false
        var directOk = false
        var cloudPermanentFail = false
        var directPermanentFail = false
        val notes = mutableListOf<String>()

        val deviceKey = settings.getDeviceKey()
        if (settings.cloudSyncEnabled && deviceKey.isNotBlank()) {
            val url = "${settings.apiBaseUrl.trimEnd('/')}/payments/ingest"
            val res = postWithRetry(
                url = url,
                jsonBody = payload,
                headers = mapOf("x-api-key" to deviceKey),
            )
            cloudOk = res.ok
            cloudPermanentFail = res.permanentFailure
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
            val res = postWithRetry(url = webhookUrl, jsonBody = payload, headers = headers)
            directOk = res.ok
            directPermanentFail = res.permanentFailure
            notes.add(if (directOk) "200 OK" else "Direct Failed")
        }

        val badge = when {
            cloudOk && directOk -> "Dual OK"
            cloudOk -> "Cloud OK"
            directOk -> "200 OK"
            else -> "Failed"
        }

        val permanentFailure = !cloudOk && !directOk && (cloudPermanentFail || directPermanentFail)

        return ForwardOutcome(
            cloudOk = cloudOk,
            directOk = directOk,
            badge = badge,
            detail = notes.joinToString(" · ").ifEmpty { "No destination configured" },
            permanentFailure = permanentFailure,
        )
    }

    fun sendHeartbeat(batteryLevel: Int?, notificationAccessGranted: Boolean): Boolean {
        val deviceKey = settings.getDeviceKey()
        if (deviceKey.isBlank()) return false
        val url = "${settings.apiBaseUrl.trimEnd('/')}/payments/heartbeat"
        val payload = JSONObject().apply {
            put("deviceId", settings.deviceId)
            if (batteryLevel != null) put("batteryLevel", batteryLevel.coerceIn(0, 100))
            put("appVersionName", BuildConfig.VERSION_NAME)
            put("notificationAccessGranted", notificationAccessGranted)
        }.toString()
        return postWithRetry(
            url = url,
            jsonBody = payload,
            headers = mapOf("x-api-key" to deviceKey),
            attempts = 1,
        ).ok
    }

    fun fetchRemoteRules(): List<ParserRule>? {
        val deviceKey = settings.getDeviceKey()
        if (deviceKey.isBlank()) return null
        return runCatching {
            val url = "${settings.apiBaseUrl.trimEnd('/')}/payments/parser-rules"
            val req = Request.Builder()
                .url(url)
                .header("x-api-key", deviceKey)
                .header("User-Agent", USER_AGENT)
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
    ): PostResult {
        val body = jsonBody.toRequestBody(JSON_MEDIA_TYPE)
        val backoffsMs = longArrayOf(500L, 1500L, 3500L)
        repeat(attempts) { attempt ->
            try {
                val builder = Request.Builder()
                    .url(url)
                    .header("User-Agent", USER_AGENT)
                    .post(body)
                headers.forEach { (k, v) -> builder.header(k, v) }
                client.newCall(builder.build()).execute().use { resp ->
                    if (resp.isSuccessful) return PostResult(ok = true)
                    // Do not waste retries on permanent 4xx rejections (except 408 timeout / 429 rate-limit)
                    val code = resp.code
                    if (code in 400..499 && code != 408 && code != 429) {
                        val isPermanentPayloadError = code == 400 || code == 403 || code == 422
                        return PostResult(ok = false, permanentFailure = isPermanentPayloadError)
                    }
                }
            } catch (_: Exception) {
                // transient network error; retry below
            }
            if (attempt < attempts - 1) {
                try {
                    Thread.sleep(backoffsMs.getOrElse(attempt) { 3500L })
                } catch (_: InterruptedException) {
                    return PostResult(ok = false)
                }
            }
        }
        return PostResult(ok = false)
    }

    companion object {
        private val JSON_MEDIA_TYPE = "application/json; charset=utf-8".toMediaType()
        private val USER_AGENT = "DuckVG/${BuildConfig.VERSION_NAME} (Android)"

        private val SHARED_CLIENT: OkHttpClient = OkHttpClient.Builder()
            .connectTimeout(20, TimeUnit.SECONDS)
            .readTimeout(25, TimeUnit.SECONDS)
            .writeTimeout(20, TimeUnit.SECONDS)
            .retryOnConnectionFailure(true)
            .build()
    }
}
