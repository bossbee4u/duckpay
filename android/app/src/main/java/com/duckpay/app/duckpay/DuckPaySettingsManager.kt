package com.duckpay.app.duckpay

import android.content.Context
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Encrypted configuration store for DuckPay collector device.
 * Stores device key (dp_dev_*) and optional direct webhook token using
 * Android KeyStore AES-256-GCM encryption.
 */
class DuckPaySettingsManager(context: Context) {

    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    var forwardingEnabled: Boolean
        get() = prefs.getBoolean(KEY_FORWARDING_ENABLED, true)
        set(value) = prefs.edit().putBoolean(KEY_FORWARDING_ENABLED, value).apply()

    var cloudSyncEnabled: Boolean
        get() = prefs.getBoolean(KEY_CLOUD_SYNC_ENABLED, true)
        set(value) = prefs.edit().putBoolean(KEY_CLOUD_SYNC_ENABLED, value).apply()

    var directWebhookEnabled: Boolean
        get() = prefs.getBoolean(KEY_DIRECT_WEBHOOK_ENABLED, false)
        set(value) = prefs.edit().putBoolean(KEY_DIRECT_WEBHOOK_ENABLED, value).apply()

    var apiBaseUrl: String
        get() = prefs.getString(KEY_API_BASE_URL, DEFAULT_API_BASE_URL) ?: DEFAULT_API_BASE_URL
        set(value) = prefs.edit().putString(KEY_API_BASE_URL, value.trimEnd('/')).apply()

    var directWebhookUrl: String
        get() = prefs.getString(KEY_DIRECT_WEBHOOK_URL, "") ?: ""
        set(value) = prefs.edit().putString(KEY_DIRECT_WEBHOOK_URL, value.trim()).apply()

    var deviceId: String
        get() = prefs.getString(KEY_DEVICE_ID, defaultDeviceSlug()) ?: defaultDeviceSlug()
        set(value) = prefs.edit().putString(KEY_DEVICE_ID, value.trim()).apply()

    var accountEmail: String
        get() = prefs.getString(KEY_ACCOUNT_EMAIL, "") ?: ""
        set(value) = prefs.edit().putString(KEY_ACCOUNT_EMAIL, value.trim()).apply()

    var linkedDeviceName: String
        get() = prefs.getString(KEY_LINKED_DEVICE_NAME, "") ?: ""
        set(value) = prefs.edit().putString(KEY_LINKED_DEVICE_NAME, value.trim()).apply()

    var heartbeatIntervalMinutes: Int
        get() = prefs.getInt(KEY_HEARTBEAT_MINUTES, 15)
        set(value) = prefs.edit().putInt(KEY_HEARTBEAT_MINUTES, value).apply()

    var selectedPackages: Set<String>
        get() = prefs.getStringSet(KEY_SELECTED_PACKAGES, SecurityGuards.DEFAULT_SELECTED_PACKAGES)
            ?.filterNot { SecurityGuards.isBlocked(it) }
            ?.toSet()
            ?: SecurityGuards.DEFAULT_SELECTED_PACKAGES
        set(value) {
            val safe = value.filterNot { SecurityGuards.isBlocked(it) }.toSet()
            prefs.edit().putStringSet(KEY_SELECTED_PACKAGES, safe).apply()
        }

    fun getDeviceKey(): String = decryptSecret(KEY_DEVICE_KEY_ENC)
    fun setDeviceKey(rawKey: String) = encryptSecret(KEY_DEVICE_KEY_ENC, rawKey.trim())

    fun getDirectWebhookToken(): String = decryptSecret(KEY_WEBHOOK_TOKEN_ENC)
    fun setDirectWebhookToken(rawToken: String) = encryptSecret(KEY_WEBHOOK_TOKEN_ENC, rawToken.trim())

    fun clearPairing() {
        prefs.edit()
            .remove(KEY_DEVICE_KEY_ENC)
            .remove(KEY_ACCOUNT_EMAIL)
            .remove(KEY_LINKED_DEVICE_NAME)
            .apply()
    }

    private fun encryptSecret(prefKey: String, plaintext: String) {
        if (plaintext.isEmpty()) {
            prefs.edit().remove(prefKey).apply()
            return
        }
        val stored = try {
            val cipher = Cipher.getInstance(AES_GCM)
            cipher.init(Cipher.ENCRYPT_MODE, getOrCreateSecretKey())
            val ivB64 = Base64.encodeToString(cipher.iv, Base64.NO_WRAP)
            val ctB64 = Base64.encodeToString(cipher.doFinal(plaintext.toByteArray(Charsets.UTF_8)), Base64.NO_WRAP)
            "gcm:$ivB64:$ctB64"
        } catch (_: Exception) {
            "plain_fallback:${Base64.encodeToString(plaintext.toByteArray(Charsets.UTF_8), Base64.NO_WRAP)}"
        }
        prefs.edit().putString(prefKey, stored).apply()
    }

    private fun decryptSecret(prefKey: String): String {
        val raw = prefs.getString(prefKey, null) ?: return ""
        return try {
            when {
                raw.startsWith("gcm:") -> {
                    val parts = raw.split(":", limit = 3)
                    if (parts.size != 3) return ""
                    val iv = Base64.decode(parts[1], Base64.NO_WRAP)
                    val ct = Base64.decode(parts[2], Base64.NO_WRAP)
                    val cipher = Cipher.getInstance(AES_GCM)
                    cipher.init(Cipher.DECRYPT_MODE, getOrCreateSecretKey(), GCMParameterSpec(128, iv))
                    String(cipher.doFinal(ct), Charsets.UTF_8)
                }
                raw.startsWith("plain_fallback:") -> {
                    val b64 = raw.removePrefix("plain_fallback:")
                    String(Base64.decode(b64, Base64.NO_WRAP), Charsets.UTF_8)
                }
                else -> ""
            }
        } catch (_: Exception) {
            ""
        }
    }

    private fun getOrCreateSecretKey(): SecretKey {
        val ks = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
        val existing = ks.getKey(KEY_ALIAS, null) as? SecretKey
        if (existing != null) return existing
        val gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE)
        gen.init(
            KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build()
        )
        return gen.generateKey()
    }

    private fun defaultDeviceSlug(): String {
        val model = (Build.MODEL ?: "android")
            .lowercase()
            .replace(Regex("[^a-z0-9]+"), "-")
            .trim('-')
        return if (model.isEmpty()) "duckpay-collector" else "$model-collector"
    }

    companion object {
        private const val PREFS_NAME = "duckpay_collector_prefs"
        private const val ANDROID_KEYSTORE = "AndroidKeyStore"
        private const val KEY_ALIAS = "duckpay_aes256_gcm_key"
        private const val AES_GCM = "AES/GCM/NoPadding"

        private const val DEFAULT_API_BASE_URL = "https://duckpay-t6ue.onrender.com/api/v1"

        private const val KEY_FORWARDING_ENABLED = "forwarding_enabled"
        private const val KEY_CLOUD_SYNC_ENABLED = "cloud_sync_enabled"
        private const val KEY_DIRECT_WEBHOOK_ENABLED = "direct_webhook_enabled"
        private const val KEY_API_BASE_URL = "api_base_url"
        private const val KEY_DIRECT_WEBHOOK_URL = "direct_webhook_url"
        private const val KEY_DEVICE_ID = "device_id"
        private const val KEY_ACCOUNT_EMAIL = "account_email"
        private const val KEY_LINKED_DEVICE_NAME = "linked_device_name"
        private const val KEY_HEARTBEAT_MINUTES = "heartbeat_minutes"
        private const val KEY_SELECTED_PACKAGES = "selected_packages"
        private const val KEY_DEVICE_KEY_ENC = "device_key_enc"
        private const val KEY_WEBHOOK_TOKEN_ENC = "webhook_token_enc"
    }
}
