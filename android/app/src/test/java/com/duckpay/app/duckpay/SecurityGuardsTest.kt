package com.duckpay.app.duckpay

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SecurityGuardsTest {

    @Test
    fun hasAll17BlockedPackagesAnd6Substrings() {
        assertEquals(17, SecurityGuards.BLOCKED_PACKAGES.size)
        assertEquals(6, SecurityGuards.BLOCKED_SUBSTRINGS.size)
        assertEquals(4, SecurityGuards.PRESET_PAKISTANI_WALLETS.size)
    }

    @Test
    fun allowsAllPresetPakistaniWallets() {
        SecurityGuards.PRESET_PAKISTANI_WALLETS.forEach { wallet ->
            assertFalse("Expected allowed: ${wallet.packageName}", SecurityGuards.isBlocked(wallet.packageName))
        }
    }

    @Test
    fun blocksMessagingAndAuthenticatorApps() {
        val blocked = listOf(
            "com.whatsapp",
            "com.whatsapp.w4b",
            "org.telegram.messenger",
            "com.google.android.apps.messaging",
            "com.google.android.apps.authenticator2",
            "com.example.whatsappclone",
            "com.vendor.secure.messaging",
            "",
            null,
        )
        blocked.forEach { pkg ->
            assertTrue("Expected blocked: $pkg", SecurityGuards.isBlocked(pkg))
        }
    }

    @Test
    fun validatesCustomBankPackages() {
        assertTrue(SecurityGuards.isValidCustomPackage("com.hbl.mobilebanking"))
        assertTrue(SecurityGuards.isValidCustomPackage("com.bankalfalah.alfa"))
        assertFalse(SecurityGuards.isValidCustomPackage("com.whatsapp"))
        assertFalse(SecurityGuards.isValidCustomPackage("not-a-package"))
    }
}
