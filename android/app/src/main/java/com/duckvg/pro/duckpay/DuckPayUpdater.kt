package com.duckvg.pro.duckpay

import android.content.Context
import android.content.Intent
import android.net.Uri
import com.duckvg.pro.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.util.concurrent.TimeUnit

data class AppUpdateInfo(
    val versionCode: Int,
    val versionName: String,
    val apkUrl: String,
    val releaseNotes: String,
    val forceUpdate: Boolean = false,
)

sealed class UpdateCheckResult {
    data class Available(val info: AppUpdateInfo) : UpdateCheckResult()
    data class UpToDate(val currentVersionName: String) : UpdateCheckResult()
    data class Failed(val message: String) : UpdateCheckResult()
}

object DuckPayUpdater {

    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .callTimeout(25, TimeUnit.SECONDS)
        .retryOnConnectionFailure(true)
        .build()

    suspend fun checkForUpdateDetailed(apiBaseUrl: String): UpdateCheckResult = withContext(Dispatchers.IO) {
        try {
            val base = apiBaseUrl.trimEnd('/').ifBlank {
                BuildConfig.API_BASE_URL.trimEnd('/')
            }
            val req = Request.Builder()
                .url("$base/payments/app-version")
                .header("User-Agent", "DuckVG/${BuildConfig.VERSION_NAME} (Android)")
                .get()
                .build()
            client.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) {
                    return@withContext UpdateCheckResult.Failed("Server returned HTTP ${resp.code}")
                }
                val obj = JSONObject(resp.body?.string().orEmpty())
                val code = obj.optInt("versionCode", 0)
                val name = obj.optString("versionName").ifBlank { code.toString() }
                val apkUrl = obj.optString("apkUrl").trim()
                val notes = obj.optString("releaseNotes").ifBlank { "Improved reliability and bug fixes." }
                val forceUpdate = obj.optBoolean("forceUpdate", false)

                if (code > BuildConfig.VERSION_CODE && apkUrl.startsWith("https://")) {
                    UpdateCheckResult.Available(
                        AppUpdateInfo(
                            versionCode = code,
                            versionName = name,
                            apkUrl = apkUrl,
                            releaseNotes = notes,
                            forceUpdate = forceUpdate,
                        )
                    )
                } else {
                    UpdateCheckResult.UpToDate(BuildConfig.VERSION_NAME)
                }
            }
        } catch (e: Exception) {
            UpdateCheckResult.Failed(e.message ?: "Could not check for updates")
        }
    }

    suspend fun checkForUpdate(apiBaseUrl: String): AppUpdateInfo? {
        return when (val res = checkForUpdateDetailed(apiBaseUrl)) {
            is UpdateCheckResult.Available -> res.info
            else -> null
        }
    }

    fun openUpdateUrl(context: Context, apkUrl: String): Boolean = runCatching {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(apkUrl)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
        true
    }.getOrDefault(false)
}
