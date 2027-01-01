package com.duckpay.app.duckpay

/**
 * Anti-hijacking guard and preset Pakistani wallet definitions.
 * Always evaluated BEFORE reading any notification title/text extras.
 */
object SecurityGuards {

    data class PresetWallet(
        val provider: String,
        val displayName: String,
        val monogram: String,
        val packageName: String,
    )

    val PRESET_PAKISTANI_WALLETS: List<PresetWallet> = listOf(
        PresetWallet("easypaisa", "Easypaisa", "EP", "pk.com.telenor.phoenix"),
        PresetWallet("jazzcash", "JazzCash", "JC", "com.techlogix.mobilinkcustomer"),
        PresetWallet("sadapay", "SadaPay", "SP", "com.sadapay.app"),
        PresetWallet("nayapay", "NayaPay", "NP", "com.nayapay.app"),
    )

    val DEFAULT_SELECTED_PACKAGES: Set<String> = setOf(
        "pk.com.telenor.phoenix",
        "com.techlogix.mobilinkcustomer",
    )

    // 17 hardcoded blocked messaging, SMS, and authenticator packages
    val BLOCKED_PACKAGES: Set<String> = setOf(
        "com.whatsapp",
        "com.whatsapp.w4b",
        "org.telegram.messenger",
        "org.telegram.messenger.web",
        "org.thoughtcrime.securesms",
        "com.facebook.orca",
        "com.facebook.mlite",
        "com.google.android.apps.messaging",
        "com.samsung.android.messaging",
        "com.android.mms",
        "com.google.android.apps.authenticator2",
        "com.azure.authenticator",
        "com.duosecurity.duomobile",
        "com.authy.authy",
        "com.viber.voip",
        "com.discord",
        "com.skype.raider",
    )

    // 6 blocked substring guards
    val BLOCKED_SUBSTRINGS: List<String> = listOf(
        "whatsapp",
        "telegram",
        "authenticator",
        "securesms",
        "mms",
        ".messaging",
    )

    fun isBlocked(packageName: String?): Boolean {
        if (packageName.isNullOrBlank()) return true
        val normalized = packageName.trim().lowercase()
        if (normalized in BLOCKED_PACKAGES) return true
        return BLOCKED_SUBSTRINGS.any { normalized.contains(it) }
    }

    fun isValidCustomPackage(packageName: String?): Boolean {
        if (packageName.isNullOrBlank()) return false
        val normalized = packageName.trim().lowercase()
        val pkgRegex = Regex("^[a-z][a-z0-9_]*(\\.[a-z0-9_]+)+$")
        return pkgRegex.matches(normalized) && !isBlocked(normalized)
    }
}
