package com.vernu.sms.duckpay

import java.security.MessageDigest
import java.util.Locale
import kotlin.math.roundToLong

enum class ParseStatus {
    PARSED,
    NEEDS_CLOUD_PARSE,
}

data class ParserRule(
    val provider: String,
    val displayName: String,
    val packageName: String,
    val amountPatterns: List<String>,
    val txIdPatterns: List<String>,
    val senderPatterns: List<String>,
    val enabled: Boolean = true,
    val priority: Int = 50,
)

data class ParsedPayment(
    val provider: String,
    val amount: Double?,
    val transactionId: String,
    val senderName: String?,
    val status: ParseStatus,
    val txDocId: String,
)

object ParserEngine {

    private val COMMON_AMOUNT = listOf(
        """(?:Rs\.?|PKR)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)""",
        """amount\s*(?:of\s*)?(?:Rs\.?|PKR)?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)""",
    )

    private val COMMON_TX_ID = listOf(
        """(?:TRX\s*ID|TID|TxID|Transaction\s*ID|Ref(?:erence)?\s*(?:No\.?|ID|#)?|STAN)[:\s#-]*([A-Za-z0-9-]{4,32})""",
        """ID[:\s#-]+([0-9]{6,20})""",
    )

    private val COMMON_SENDER = listOf(
        """from\s+([A-Za-z][A-Za-z0-9 ._-]{1,50}?)(?:\s+(?:on|at|with|via|trx|tid|txid|ref|id)\b|[.,!]|$)""",
        """by\s+([A-Za-z][A-Za-z0-9 ._-]{1,50}?)(?:\s+(?:on|at|with|via|trx|tid|txid|ref|id)\b|[.,!]|$)""",
    )

    val DEFAULT_RULES: List<ParserRule> = listOf(
        ParserRule(
            provider = "easypaisa",
            displayName = "Easypaisa",
            packageName = "pk.com.telenor.phoenix",
            amountPatterns = listOf("""(?:received|credited)\s+(?:Rs\.?|PKR)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)""") + COMMON_AMOUNT,
            txIdPatterns = listOf("""(?:Trx\s*ID|TID)[:\s#-]*([A-Za-z0-9]{5,24})""") + COMMON_TX_ID,
            senderPatterns = COMMON_SENDER,
            priority = 100,
        ),
        ParserRule(
            provider = "jazzcash",
            displayName = "JazzCash",
            packageName = "com.techlogix.mobilinkcustomer",
            amountPatterns = listOf("""(?:Rs\.?|PKR)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s+(?:received|credited|transferred)""") + COMMON_AMOUNT,
            txIdPatterns = listOf("""(?:TID|TxID|Transaction\s*ID)[:\s#-]*([A-Za-z0-9]{5,24})""") + COMMON_TX_ID,
            senderPatterns = COMMON_SENDER,
            priority = 95,
        ),
        ParserRule("sadapay", "SadaPay", "com.sadapay.app", COMMON_AMOUNT, COMMON_TX_ID, COMMON_SENDER, priority = 90),
        ParserRule("nayapay", "NayaPay", "com.nayapay.app", COMMON_AMOUNT, COMMON_TX_ID, COMMON_SENDER, priority = 85),
        ParserRule("hbl", "HBL", "com.hbl.mobilebanking", COMMON_AMOUNT, COMMON_TX_ID, COMMON_SENDER, priority = 80),
        ParserRule("mcb", "MCB", "com.mcb.mobilebanking", COMMON_AMOUNT, COMMON_TX_ID, COMMON_SENDER, priority = 75),
        ParserRule("alfalah", "Bank Alfalah", "com.bankalfalah.alfa", COMMON_AMOUNT, COMMON_TX_ID, COMMON_SENDER, priority = 70),
        ParserRule("meezan", "Meezan Bank", "com.softech.shajar", COMMON_AMOUNT, COMMON_TX_ID, COMMON_SENDER, priority = 65),
    )

    private val NON_PAYMENT_REGEX = Regex(
        """\b(otp|one[- ]time password|verification code|security code|login code|pin code|reset password|cashback|discount|promo|promotional|offer|voucher|coupon|survey|congratulations|win\b|lucky draw|free minutes|data bundle|subscribe|flash sale|limited time)\b""",
        RegexOption.IGNORE_CASE,
    )

    private val OUTGOING_REGEX = Regex(
        """\b(you sent|you have sent|sent rs\.?|sent pkr|transferred to|paid to|payment to|debited|withdrawn|withdrawal|purchase at|bill payment|top[- ]?up successful|recharged)\b""",
        RegexOption.IGNORE_CASE,
    )

    private val INCOMING_REGEX = Regex(
        """\b(received|credited|deposited|sent you|has sent you|payment from|incoming|money received|funds received|you have received)\b""",
        RegexOption.IGNORE_CASE,
    )

    private val CURRENCY_REGEX = Regex(
        """(?:rs\.?|pkr)\s*[0-9][0-9,]*(?:\.[0-9]{1,2})?""",
        RegexOption.IGNORE_CASE,
    )

    /**
     * Conservative filter keeping only incoming payment notifications.
     * Drops OTP/login/promo/cashback/survey alerts and obvious outgoing debits.
     */
    fun isIncomingPayment(title: String, text: String): Boolean {
        val combined = "$title $text".replace(Regex("""\s+"""), " ").trim()
        if (combined.isEmpty()) return false
        if (NON_PAYMENT_REGEX.containsMatchIn(combined)) return false
        val hasIncoming = INCOMING_REGEX.containsMatchIn(combined)
        if (OUTGOING_REGEX.containsMatchIn(combined) && !hasIncoming) return false
        if (hasIncoming) return true
        return CURRENCY_REGEX.containsMatchIn(combined)
    }

    fun mergeRules(remoteRules: List<ParserRule>): List<ParserRule> {
        val merged = LinkedHashMap<String, ParserRule>()
        DEFAULT_RULES.forEach { merged[it.provider.lowercase(Locale.US)] = it }
        remoteRules.forEach { merged[it.provider.lowercase(Locale.US)] = it }
        return merged.values.filter { it.enabled }.sortedByDescending { it.priority }
    }

    fun parse(
        packageName: String,
        title: String,
        text: String,
        postedAtMillis: Long,
        rules: List<ParserRule> = DEFAULT_RULES,
    ): ParsedPayment {
        val active = rules.filter { it.enabled }.sortedByDescending { it.priority }
        val normalizedPkg = packageName.trim().lowercase(Locale.US)
        val combined = "$title $text".take(2000).trim()

        val preferred = active.firstOrNull { it.packageName.lowercase(Locale.US) == normalizedPkg }
        val provider = preferred?.provider?.lowercase(Locale.US)
            ?: normalizedPkg.substringAfterLast('.').replace(Regex("[^a-z0-9_-]"), "").ifEmpty { "custom" }

        val ordered = if (preferred != null) {
            listOf(preferred) + active.filter { it !== preferred }
        } else active

        var amount: Double? = null
        var txId: String? = null
        var senderName: String? = null

        for (rule in ordered) {
            if (amount == null) {
                for (pat in rule.amountPatterns) {
                    val v = safeMatch(pat, combined)?.replace(",", "")?.toDoubleOrNull()
                    if (v != null && v > 0.0) {
                        amount = (v * 100.0).roundToLong() / 100.0
                        break
                    }
                }
            }
            if (txId == null) {
                for (pat in rule.txIdPatterns) {
                    val matched = safeMatch(pat, combined)
                    if (!matched.isNullOrBlank()) {
                        txId = matched.uppercase(Locale.US)
                        break
                    }
                }
            }
            if (senderName == null) {
                for (pat in rule.senderPatterns) {
                    val matched = safeMatch(pat, combined)
                    if (!matched.isNullOrBlank()) {
                        senderName = matched.replace(Regex("\\s+"), " ").trim()
                        break
                    }
                }
            }
            if (amount != null && txId != null && senderName != null) break
        }

        val matched = amount != null && txId != null
        val finalTxId = txId ?: fallbackTxId(normalizedPkg, title, text, postedAtMillis)
        val docId = buildTxDocId(provider, finalTxId)

        return ParsedPayment(
            provider = provider,
            amount = amount,
            transactionId = finalTxId,
            senderName = senderName,
            status = if (matched) ParseStatus.PARSED else ParseStatus.NEEDS_CLOUD_PARSE,
            txDocId = docId,
        )
    }

    fun buildTxDocId(provider: String, transactionId: String): String {
        val safeProvider = provider.trim().lowercase(Locale.US).replace(Regex("[^a-z0-9_-]"), "").ifEmpty { "custom" }
        val safeTxId = transactionId.trim().replace(Regex("[^a-zA-Z0-9_-]"), "")
        return "${safeProvider}_${safeTxId}".take(120)
    }

    fun fallbackTxId(packageName: String, title: String, text: String, postedAtMillis: Long): String {
        val seed = "${packageName.trim().lowercase(Locale.US)}|${title.trim()}|${text.trim()}|$postedAtMillis"
        val digest = MessageDigest.getInstance("SHA-256").digest(seed.toByteArray(Charsets.UTF_8))
        val hex = digest.joinToString("") { "%02X".format(it) }.take(16)
        return "RAW_$hex"
    }

    private fun safeMatch(pattern: String, input: String): String? {
        if (pattern.isBlank() || pattern.length > 300) return null
        return try {
            Regex(pattern, RegexOption.IGNORE_CASE).find(input)?.groupValues?.getOrNull(1)?.trim()
        } catch (_: Exception) {
            null
        }
    }
}
