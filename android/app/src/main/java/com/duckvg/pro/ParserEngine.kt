package com.duckvg.pro

import java.security.MessageDigest
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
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
    val packageNames: List<String> = emptyList(),
    val defaultCurrency: String = "PKR",
    val currencyPatterns: List<String> = emptyList(),
    val incomingPatterns: List<String> = emptyList(),
    val ignorePatterns: List<String> = emptyList(),
)

data class ParsedPayment(
    val provider: String,
    val amount: Double?,
    val transactionId: String,
    val senderName: String?,
    val status: ParseStatus,
    val txDocId: String,
    val currency: String = "PKR",
)

object ParserEngine {

    private val COMMON_AMOUNT = listOf(
        """(?:Rs\.?|PKR)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)""",
        """(?:USD|EUR|GBP|AED|SAR|CAD|AUD|INR|BDT|PHP|KES|USDT|USDC)\s*([0-9][0-9.,]*)""",
        """(?:\$|€|£|₹|₱|৳)\s*([0-9][0-9.,]*)""",
        """amount\s*(?:of\s*)?(?:Rs\.?|PKR)?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)""",
    )

    private val COMMON_CURRENCY = listOf(
        """\b(PKR|USD|EUR|GBP|AED|SAR|CAD|AUD|INR|BDT|PHP|KES|USDT|USDC)\b""",
        """(Rs\.?|\$|€|£|₹|₱|৳)""",
    )

    private val COMMON_TX_ID = listOf(
        """(?:TRX\s*ID|TID|TxID|Transaction\s*ID|Ref(?:erence)?\s*(?:No\.?|ID|#)?|STAN|UTR|RRN|Order\s*ID)[:\s#-]*([A-Za-z0-9-]{4,36})""",
        """ID[:\s#-]+([A-Za-z0-9-]{6,24})""",
    )

    private val COMMON_SENDER = listOf(
        """from\s+([A-Za-z][A-Za-z0-9 ._-]{1,50}?)(?:\s+(?:on|at|with|via|trx|tid|txid|ref|id|for|to)\b|[.,!]|$)""",
        """by\s+([A-Za-z][A-Za-z0-9 ._-]{1,50}?)(?:\s+(?:on|at|with|via|trx|tid|txid|ref|id|for|to)\b|[.,!]|$)""",
        """^([A-Za-z][A-Za-z0-9 ._-]{1,40}?)\s+(?:sent you|paid you|transferred)\b""",
    )

    private val SYMBOL_TO_CURRENCY = mapOf(
        "RS" to "PKR", "RS." to "PKR", "PKR" to "PKR",
        "$" to "USD", "USD" to "USD",
        "€" to "EUR", "EUR" to "EUR",
        "£" to "GBP", "GBP" to "GBP",
        "AED" to "AED", "SAR" to "SAR", "CAD" to "CAD", "AUD" to "AUD",
        "₹" to "INR", "INR" to "INR",
        "৳" to "BDT", "TK" to "BDT", "TK." to "BDT", "BDT" to "BDT",
        "₱" to "PHP", "PHP" to "PHP",
        "KES" to "KES", "USDT" to "USDT", "USDC" to "USDC",
    )

    val DEFAULT_RULES: List<ParserRule> = listOf(
        ParserRule(
            provider = "easypaisa",
            displayName = "Easypaisa",
            packageName = "pk.com.telenor.phoenix",
            packageNames = listOf("pk.com.telenor.phoenix", "com.telenor.easypaisa.merchant"),
            amountPatterns = listOf("""(?:received|credited)\s+(?:Rs\.?|PKR)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)""") + COMMON_AMOUNT,
            currencyPatterns = COMMON_CURRENCY,
            txIdPatterns = listOf("""(?:Trx\s*ID|TID)[:\s#-]*([A-Za-z0-9]{5,24})""") + COMMON_TX_ID,
            senderPatterns = COMMON_SENDER,
            priority = 100,
        ),
        ParserRule(
            provider = "jazzcash",
            displayName = "JazzCash",
            packageName = "com.techlogix.mobilinkcustomer",
            packageNames = listOf("com.techlogix.mobilinkcustomer", "com.jazzcash.business", "pk.com.jazzcash.merchant"),
            amountPatterns = listOf("""(?:Rs\.?|PKR)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s+(?:received|credited|transferred)""") + COMMON_AMOUNT,
            currencyPatterns = COMMON_CURRENCY,
            txIdPatterns = listOf("""(?:TID|TxID|Transaction\s*ID)[:\s#-]*([A-Za-z0-9]{5,24})""") + COMMON_TX_ID,
            senderPatterns = COMMON_SENDER,
            priority = 95,
        ),
        ParserRule("sadapay", "SadaPay", "com.sadapay.app", COMMON_AMOUNT, COMMON_TX_ID, COMMON_SENDER, priority = 90, currencyPatterns = COMMON_CURRENCY),
        ParserRule("nayapay", "NayaPay", "com.nayapay.app", COMMON_AMOUNT, COMMON_TX_ID, COMMON_SENDER, priority = 85, currencyPatterns = COMMON_CURRENCY),
        ParserRule("hbl", "HBL / Konnect", "com.hbl.mobilebanking", COMMON_AMOUNT, COMMON_TX_ID, COMMON_SENDER, priority = 80, packageNames = listOf("com.hbl.mobilebanking", "com.hbl.bb.customer"), currencyPatterns = COMMON_CURRENCY),
        ParserRule("mcb", "MCB Live", "com.mcb.mobilebanking", COMMON_AMOUNT, COMMON_TX_ID, COMMON_SENDER, priority = 75, packageNames = listOf("com.mcb.mobilebanking", "com.mcb.mcblive"), currencyPatterns = COMMON_CURRENCY),
        ParserRule("alfalah", "Bank Alfalah", "com.bankalfalah.alfa", COMMON_AMOUNT, COMMON_TX_ID, COMMON_SENDER, priority = 70, currencyPatterns = COMMON_CURRENCY),
        ParserRule("meezan", "Meezan Bank", "com.softech.shajar", COMMON_AMOUNT, COMMON_TX_ID, COMMON_SENDER, priority = 65, packageNames = listOf("com.softech.shajar", "com.meezan.mobile"), currencyPatterns = COMMON_CURRENCY),
        ParserRule("ubl", "UBL Digital", "app.com.brd", COMMON_AMOUNT, COMMON_TX_ID, COMMON_SENDER, priority = 62, packageNames = listOf("app.com.brd", "com.ubl.digital"), currencyPatterns = COMMON_CURRENCY),
        ParserRule("wise", "Wise", "com.transferwise.android", COMMON_AMOUNT, COMMON_TX_ID, COMMON_SENDER, priority = 50, defaultCurrency = "USD", currencyPatterns = COMMON_CURRENCY),
        ParserRule("paypal", "PayPal", "com.paypal.android.p2pmobile", COMMON_AMOUNT, COMMON_TX_ID, COMMON_SENDER, priority = 49, packageNames = listOf("com.paypal.android.p2pmobile", "com.paypal.merchant.client"), defaultCurrency = "USD", currencyPatterns = COMMON_CURRENCY),
        ParserRule("revolut", "Revolut", "com.revolut.revolut", COMMON_AMOUNT, COMMON_TX_ID, COMMON_SENDER, priority = 47, packageNames = listOf("com.revolut.revolut", "com.revolut.business"), defaultCurrency = "EUR", currencyPatterns = COMMON_CURRENCY),
    )

    private val NON_PAYMENT_REGEX = Regex(
        """\b(otp|one[- ]time password|verification code|security code|login code|pin code|reset password|cashback|discount|promo|promotional|offer|voucher|coupon|survey|congratulations|win\b|lucky draw|free minutes|data bundle|subscribe|flash sale|limited time)\b""",
        RegexOption.IGNORE_CASE,
    )

    private val OUTGOING_REGEX = Regex(
        """\b(you sent|you have sent|sent rs\.?|sent pkr|sent usd|sent \$|sent €|sent £|transferred to|paid to|payment to|debited|withdrawn|withdrawal|purchase at|bill payment|top[- ]?up successful|recharged)\b""",
        RegexOption.IGNORE_CASE,
    )

    private val INCOMING_REGEX = Regex(
        """\b(received|credited|deposited|sent you|has sent you|paid you|payment from|incoming|money received|funds received|you have received|money in|deposit successful|cash in)\b""",
        RegexOption.IGNORE_CASE,
    )

    private val CURRENCY_REGEX = Regex(
        """(?:rs\.?|pkr|usd|eur|gbp|aed|sar|cad|aud|inr|bdt|php|kes|tk\.?|usdt|usdc|\$|€|£|₹|₱|৳)\s*[0-9][0-9.,]*""",
        RegexOption.IGNORE_CASE,
    )

    /**
     * Conservative filter keeping only incoming payment notifications.
     * Drops OTP/login/promo/cashback/survey alerts and obvious outgoing debits.
     */
    fun isIncomingPayment(title: String, text: String, rule: ParserRule? = null): Boolean {
        val combined = "$title $text".replace(Regex("""\s+"""), " ").trim()
        if (combined.isEmpty()) return false
        if (NON_PAYMENT_REGEX.containsMatchIn(combined)) return false
        if (rule != null && rule.ignorePatterns.any { safeContains(it, combined) }) return false
        val hasRuleIncoming = rule != null && rule.incomingPatterns.any { safeContains(it, combined) }
        val hasIncoming = hasRuleIncoming || INCOMING_REGEX.containsMatchIn(combined)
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

    private fun ruleMatchesPackage(rule: ParserRule, normalizedPkg: String): Boolean {
        if (rule.packageName.trim().lowercase(Locale.US) == normalizedPkg) return true
        return rule.packageNames.any { it.trim().lowercase(Locale.US) == normalizedPkg }
    }

    private fun parseAmount(raw: String?): Double? {
        if (raw.isNullOrBlank()) return null
        var cleaned = raw.trim()
        cleaned = when {
            Regex("""^\d{1,3}(?:\.\d{3})+,\d{1,2}$""").matches(cleaned) ->
                cleaned.replace(".", "").replace(",", ".")
            Regex("""^\d+,\d{1,2}$""").matches(cleaned) ->
                cleaned.replace(",", ".")
            else -> cleaned.replace(",", "")
        }
        val value = cleaned.toDoubleOrNull() ?: return null
        if (!value.isFinite() || value <= 0.0) return null
        return (value * 100.0).roundToLong() / 100.0
    }

    private fun normalizeCurrency(raw: String?, fallback: String = "PKR"): String {
        val key = raw?.trim()?.uppercase(Locale.US).orEmpty()
        if (key.isEmpty()) return fallback.uppercase(Locale.US)
        return SYMBOL_TO_CURRENCY[key] ?: if (key.length <= 10) key else fallback.uppercase(Locale.US)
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

        val preferred = active.firstOrNull { ruleMatchesPackage(it, normalizedPkg) }
        val provider = preferred?.provider?.lowercase(Locale.US)
            ?: normalizedPkg.substringAfterLast('.').replace(Regex("[^a-z0-9_-]"), "").ifEmpty { "custom" }

        val ordered = if (preferred != null) {
            listOf(preferred) + active.filter { it !== preferred }
        } else active

        var amount: Double? = null
        var currency: String? = null
        var txId: String? = null
        var senderName: String? = null

        for (rule in ordered) {
            if (amount == null) {
                for (pat in rule.amountPatterns) {
                    val v = parseAmount(safeMatch(pat, combined))
                    if (v != null) {
                        amount = v
                        break
                    }
                }
            }
            if (currency == null) {
                for (pat in rule.currencyPatterns) {
                    val matched = safeMatch(pat, combined)
                    if (!matched.isNullOrBlank()) {
                        currency = normalizeCurrency(matched, rule.defaultCurrency)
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
                val textOnly = text.take(2000).trim()
                for (pat in rule.senderPatterns) {
                    val matched = (if (textOnly.isNotEmpty()) safeMatch(pat, textOnly) else null)
                        ?: safeMatch(pat, combined)
                    if (!matched.isNullOrBlank()) {
                        senderName = matched.replace(Regex("\\s+"), " ").trim()
                        break
                    }
                }
            }
            if (amount != null && currency != null && txId != null && senderName != null) break
        }

        val finalCurrency = currency ?: normalizeCurrency(preferred?.defaultCurrency, "PKR")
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
            currency = finalCurrency,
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

    fun findMatchingRule(packageName: String, rules: List<ParserRule> = DEFAULT_RULES): ParserRule? {
        val normalizedPkg = packageName.trim().lowercase(Locale.US)
        return rules
            .filter { it.enabled }
            .sortedByDescending { it.priority }
            .firstOrNull { ruleMatchesPackage(it, normalizedPkg) }
    }

    private const val MAX_REGEX_CACHE_SIZE = 512
    private val regexCache = ConcurrentHashMap<String, Regex>()

    private fun cachedRegex(pattern: String): Regex? {
        if (pattern.isBlank() || pattern.length > 300) return null
        regexCache[pattern]?.let { return it }
        return try {
            val compiled = Regex(pattern, RegexOption.IGNORE_CASE)
            if (regexCache.size < MAX_REGEX_CACHE_SIZE) {
                regexCache.putIfAbsent(pattern, compiled)
            }
            compiled
        } catch (_: Exception) {
            null
        }
    }

    private fun safeContains(pattern: String, input: String): Boolean {
        val regex = cachedRegex(pattern) ?: return false
        return try {
            regex.containsMatchIn(input)
        } catch (_: Exception) {
            false
        }
    }

    private fun safeMatch(pattern: String, input: String): String? {
        val regex = cachedRegex(pattern) ?: return null
        return try {
            regex.find(input)?.groupValues?.getOrNull(1)?.trim()
        } catch (_: Exception) {
            null
        }
    }
}
