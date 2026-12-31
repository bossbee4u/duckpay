package com.vernu.sms.duckpay

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import com.vernu.sms.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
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

    suspend fun downloadApk(
        context: Context,
        apkUrl: String,
        onProgress: suspend (Float, Int) -> Unit,
    ): Result<File> = withContext(Dispatchers.IO) {
        runCatching {
            val dir = File(context.cacheDir, "updates").apply { mkdirs() }
            val outFile = File(dir, "duckpay-update.apk")
            if (outFile.exists()) outFile.delete()

            val req = Request.Builder()
                .url(apkUrl)
                .header("User-Agent", "DuckPay/${BuildConfig.VERSION_NAME} (Android)")
                .get()
                .build()

            client.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) error("Download failed (HTTP ${resp.code})")
                val body = resp.body ?: error("Empty download response")
                val total = body.contentLength()
                var downloaded = 0L
                var lastPct = -1

                body.byteStream().use { input ->
                    FileOutputStream(outFile).use { output ->
                        val buffer = ByteArray(8 * 1024)
                        while (true) {
                            val read = input.read(buffer)
                            if (read <= 0) break
                            output.write(buffer, 0, read)
                            downloaded += read
                            if (total > 0) {
                                val pct = ((downloaded * 100L) / total).toInt().coerceIn(0, 100)
                                if (pct != lastPct) {
                                    lastPct = pct
                                    withContext(Dispatchers.Main) {
                                        onProgress(pct / 100f, pct)
                                    }
                                }
                            }
                        }
                        output.flush()
                    }
                }
            }
            outFile
        }
    }

    fun installApk(context: Context, apkFile: File): Boolean {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
            !context.packageManager.canRequestPackageInstalls()
        ) {
            val settingsIntent = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES).apply {
                data = Uri.parse("package:${context.packageName}")
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(settingsIntent)
            return false
        }

        val apkUri = FileProvider.getUriForFile(
            context,
            "${context.packageName}.fileprovider",
            apkFile,
        )
        val intent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(apkUri, "application/vnd.android.package-archive")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        context.startActivity(intent)
        return true
    }
}
