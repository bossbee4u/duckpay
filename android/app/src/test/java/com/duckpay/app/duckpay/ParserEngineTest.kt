package com.duckpay.app.duckpay

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ParserEngineTest {

    @Test
    fun parsesEasypaisaNotification() {
        val res = ParserEngine.parse(
            packageName = "pk.com.telenor.phoenix",
            title = "Money Received",
            text = "You have received Rs. 2,500.50 from Ali Khan. Trx ID: 9876543210.",
            postedAtMillis = 1700000000000L,
        )
        assertEquals("easypaisa", res.provider)
        assertEquals(2500.5, res.amount ?: 0.0, 0.001)
        assertEquals("9876543210", res.transactionId)
        assertEquals("Ali Khan", res.senderName)
        assertEquals(ParseStatus.PARSED, res.status)
        assertEquals("easypaisa_9876543210", res.txDocId)
    }

    @Test
    fun parsesJazzCashNotification() {
        val res = ParserEngine.parse(
            packageName = "com.techlogix.mobilinkcustomer",
            title = "JazzCash",
            text = "PKR 1,200 received from Sara Ahmed on 26/12/2026. TID: JC55443322",
            postedAtMillis = 1700000000000L,
        )
        assertEquals("jazzcash", res.provider)
        assertEquals(1200.0, res.amount ?: 0.0, 0.001)
        assertEquals("JC55443322", res.transactionId)
        assertEquals(ParseStatus.PARSED, res.status)
    }

    @Test
    fun fallsBackToDeterministicRawHashWhenUnparsed() {
        val r1 = ParserEngine.parse("pk.com.telenor.phoenix", "Promo", "Win cashback today", 123456L)
        val r2 = ParserEngine.parse("pk.com.telenor.phoenix", "Promo", "Win cashback today", 123456L)
        assertEquals(ParseStatus.NEEDS_CLOUD_PARSE, r1.status)
        assertTrue(r1.transactionId.startsWith("RAW_"))
        assertEquals(16, r1.transactionId.removePrefix("RAW_").length)
        assertEquals(r1.transactionId, r2.transactionId)
    }

    @Test
    fun mergesRemoteRulesAndCapsDocId() {
        assertEquals(120, ParserEngine.buildTxDocId("easypaisa", "A".repeat(200)).length)
        val merged = ParserEngine.mergeRules(
            listOf(
                ParserRule(
                    provider = "custombank",
                    displayName = "Custom Bank",
                    packageName = "com.custom.bank",
                    amountPatterns = listOf("""PKR\s*([0-9]+)"""),
                    txIdPatterns = listOf("""REF:\s*([A-Z0-9]+)"""),
                    senderPatterns = emptyList(),
                    priority = 110,
                )
            )
        )
        assertEquals("custombank", merged.first().provider)
    }
}
