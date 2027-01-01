package com.duckpay.app.duckpay

import android.content.Context
import android.content.Intent
import android.net.Uri
import com.duckpay.app.BuildConfig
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
)

object DuckPayUpdater {

    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(60, TimeUnit.SECONDS)
        .retryOnConnectionFailure(true)
        .build()

    suspend fun checkForUpdate(apiBaseUrl: String): AppUpdateInfo? = withContext(Dispatchers.IO) {
        runCatching {
            val base = apiBaseUrl.trimEnd('/')
            val req = Request.Builder()
                .url("$base/payments/app-version")
                .header("User-Agent", "DuckPay/${BuildConfig.VERSION_NAME} (Android)")
                .get()
                .build()
            client.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) return@runCatching null
                val obj = JSONObject(resp.body?.string().orEmpty())
                val code = obj.optInt("versionCode", 0)
                val name = obj.optString("versionName").ifBlank { code.toString() }
                val apkUrl = obj.optString("apkUrl").trim()
                val notes = obj.optString("releaseNotes").ifBlank { "Improved reliability and bug fixes." }
                if (code > BuildConfig.VERSION_CODE && apkUrl.startsWith("https://")) {
                    AppUpdateInfo(
                        versionCode = code,
                        versionName = name,
                        apkUrl = apkUrl,
                        releaseNotes = notes,
                    )
                } else {
                    null
                }
            }
        }.getOrNull()
    }

    fun openUpdateUrl(context: Context, apkUrl: String): Boolean = runCatching {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(apkUrl)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
        true
    }.getOrDefault(false)
}
