package com.duckvg.pro.duckpay

import android.os.Build
import com.duckvg.pro.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.util.concurrent.TimeUnit

data class PairingStartResult(
    val code: String,
    val displayCode: String,
    val pollToken: String,
    val pollIntervalSeconds: Int,
)

sealed class PairingPollResult {
    data class Pending(val pollIntervalSeconds: Int) : PairingPollResult()
    data class Approved(
        val apiKey: String,
        val deviceId: String,
        val deviceName: String,
        val accountEmail: String,
    ) : PairingPollResult()
    data class Stopped(val message: String) : PairingPollResult()
}

data class QrLinkResult(
    val apiBaseUrl: String,
    val apiKey: String,
    val deviceId: String,
    val deviceName: String,
)

object DuckPayPairingClient {

    private val jsonType = "application/json; charset=utf-8".toMediaType()
    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(25, TimeUnit.SECONDS)
        .writeTimeout(15, TimeUnit.SECONDS)
        .callTimeout(35, TimeUnit.SECONDS)
        .retryOnConnectionFailure(true)
        .build()

    suspend fun startCodePairing(apiBaseUrl: String): Result<PairingStartResult> =
        withContext(Dispatchers.IO) {
            runCatching {
                val base = apiBaseUrl.trimEnd('/').ifBlank {
                    BuildConfig.API_BASE_URL.trimEnd('/')
                }
                val model = Build.MODEL?.takeIf { it.isNotBlank() } ?: "Android"
                val brand = Build.BRAND?.takeIf { it.isNotBlank() } ?: "Android"
                val manufacturer = Build.MANUFACTURER?.takeIf { it.isNotBlank() } ?: brand
                val payload = JSONObject().apply {
                    put("deviceName", "$brand $model".take(60))
                    put("brand", brand.take(60))
                    put("manufacturer", manufacturer.take(60))
                    put("model", model.take(60))
                    put("appVersionCode", BuildConfig.VERSION_CODE)
                    put("appVersionName", BuildConfig.VERSION_NAME)
                    put("osApiLevel", Build.VERSION.SDK_INT)
                    put("clientProtocol", 1)
                }.toString()

                val req = Request.Builder()
                    .url("$base/auth/device-links")
                    .header("User-Agent", "DuckVG/${BuildConfig.VERSION_NAME} (Android)")
                    .post(payload.toRequestBody(jsonType))
                    .build()

                var lastError: Exception? = null
                for (attempt in 1..2) {
                    try {
                        client.newCall(req).execute().use { resp ->
                            val raw = resp.body?.string().orEmpty()
                            if (!resp.isSuccessful) {
                                val parsed = runCatching { JSONObject(raw) }.getOrNull()
                                val msg = parsed?.optString("error")?.takeIf { it.isNotBlank() }
                                    ?: parsed?.optString("message")?.takeIf { it.isNotBlank() }
                                    ?: "Server returned HTTP ${resp.code}"
                                error(msg)
                            }
                            val data = JSONObject(raw).getJSONObject("data")
                            val rawDisplay = data.optString("displayCode").trim()
                            val rawCode = data.optString("code").trim()
                            val code = rawCode.ifBlank { rawDisplay.replace("-", "") }
                            if (code.isBlank()) error("Server did not return a pairing code")
                            val formatted = rawDisplay.ifBlank {
                                if (code.length == 6) "${code.substring(0, 3)}-${code.substring(3)}" else code
                            }
                            return@runCatching PairingStartResult(
                                code = code,
                                displayCode = formatted,
                                pollToken = data.getString("pollToken"),
                                pollIntervalSeconds = data.optInt("pollIntervalSeconds", 3).coerceAtLeast(2),
                            )
                        }
                    } catch (e: java.io.IOException) {
                        lastError = e
                        if (attempt == 2) throw e
                    }
                }
                throw (lastError ?: IllegalStateException("Could not reach server"))
            }
        }

    suspend fun pollCodePairing(
        apiBaseUrl: String,
        pollToken: String,
    ): PairingPollResult = withContext(Dispatchers.IO) {
        try {
            val base = apiBaseUrl.trimEnd('/')
            val body = JSONObject().put("pollToken", pollToken).toString()
            val req = Request.Builder()
                .url("$base/auth/device-links/poll")
                .header("User-Agent", "DuckVG/${BuildConfig.VERSION_NAME} (Android)")
                .post(body.toRequestBody(jsonType))
                .build()

            client.newCall(req).execute().use { resp ->
                val raw = resp.body?.string().orEmpty()
                if (!resp.isSuccessful) {
                    if (resp.code == 404) {
                        return@withContext PairingPollResult.Stopped("Code expired. Generate a new one.")
                    }
                    return@withContext PairingPollResult.Pending(3)
                }
                val data = JSONObject(raw).getJSONObject("data")
                when (data.optString("status")) {
                    "approved" -> PairingPollResult.Approved(
                        apiKey = data.getString("apiKey"),
                        deviceId = data.getString("deviceId"),
                        deviceName = data.optString("deviceName", Build.MODEL ?: "Android"),
                        accountEmail = data.optString("accountEmail", ""),
                    )
                    "denied", "expired" -> PairingPollResult.Stopped(
                        data.optString("message").ifBlank { "Pairing cancelled or expired." }
                    )
                    else -> PairingPollResult.Pending(
                        data.optInt("pollIntervalSeconds", 3).coerceAtLeast(2)
                    )
                }
            }
        } catch (_: Exception) {
            PairingPollResult.Pending(3)
        }
    }

    suspend fun registerWithQrPayload(
        rawQr: String,
        fallbackApiBaseUrl: String,
    ): Result<QrLinkResult> = withContext(Dispatchers.IO) {
        runCatching {
            val trimmed = rawQr.trim()
            val (apiBaseUrl, apiKey) = if (trimmed.startsWith("{")) {
                val obj = JSONObject(trimmed)
                val url = obj.optString("url").ifBlank { fallbackApiBaseUrl }.trimEnd('/')
                val key = obj.optString("key").ifBlank { error("QR code missing pairing key") }
                url to key
            } else {
                fallbackApiBaseUrl.trimEnd('/') to trimmed
            }

            val model = Build.MODEL?.takeIf { it.isNotBlank() } ?: "Android"
            val brand = Build.BRAND?.takeIf { it.isNotBlank() } ?: "Android"
            val body = JSONObject().apply {
                put("brand", brand)
                put("model", model)
                put("name", "$brand $model".take(60))
                put("appVersionCode", BuildConfig.VERSION_CODE)
                put("appVersionName", BuildConfig.VERSION_NAME)
                put("enabled", true)
            }.toString()

            val req = Request.Builder()
                .url("$apiBaseUrl/gateway/devices")
                .header("x-api-key", apiKey)
                .header("User-Agent", "DuckVG/${BuildConfig.VERSION_NAME} (Android)")
                .post(body.toRequestBody(jsonType))
                .build()

            client.newCall(req).execute().use { resp ->
                val raw = resp.body?.string().orEmpty()
                if (!resp.isSuccessful) {
                    val msg = runCatching { JSONObject(raw).optString("error") }
                        .getOrNull()
                        .takeUnless { it.isNullOrBlank() }
                        ?: "Could not register device (HTTP ${resp.code})"
                    error(msg)
                }
                val root = JSONObject(raw)
                val deviceObj = root.optJSONObject("data") ?: root
                val deviceId = deviceObj.optString("_id").ifBlank { deviceObj.optString("id") }
                if (deviceId.isBlank()) error("Server did not return a device ID")
                QrLinkResult(
                    apiBaseUrl = apiBaseUrl,
                    apiKey = apiKey,
                    deviceId = deviceId,
                    deviceName = deviceObj.optString("name", "$brand $model"),
                )
            }
        }
    }
}
