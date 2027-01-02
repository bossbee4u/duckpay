package com.duckvg.pro.duckpay

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.duckvg.pro.ui.theme.Orange700
import com.duckvg.pro.ui.theme.OrangeLight

object DuckPayPolicyLinks {
    const val PRIVACY_POLICY_URL = "https://duckvg.pro/privacy-policy"
    const val TERMS_OF_SERVICE_URL = "https://duckvg.pro/terms-of-service"
    const val SECURITY_URL = "https://duckvg.pro/security"

    fun openUrl(context: Context, url: String) {
        runCatching {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        }
    }
}

/**
 * Google Play User Data Policy — Prominent Disclosure & Affirmative Consent.
 * Shown in-app BEFORE redirecting the user to Android Notification Access settings.
 */
@Composable
fun NotificationAccessDisclosureDialog(
    onDismiss: () -> Unit,
    onAgreeAndContinue: () -> Unit,
) {
    val context = LocalContext.current
    AlertDialog(
        onDismissRequest = onDismiss,
        icon = {
            Box(
                modifier = Modifier
                    .size(44.dp)
                    .background(OrangeLight, CircleShape),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = Icons.Default.Notifications,
                    contentDescription = null,
                    tint = Orange700,
                    modifier = Modifier.size(22.dp),
                )
            }
        },
        title = {
            Text(
                text = "Notification Access Disclosure",
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold,
            )
        },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Text(
                    text = "DuckVG uses Android Notification Access to detect incoming payment alerts from the wallet and bank apps you explicitly enable in the Apps tab.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurface,
                )

                DisclosureBullet(
                    title = "What is collected",
                    body = "Only incoming payment details (provider, amount, transaction ID, and sender name) from apps you turn on. Data is sent over HTTPS to your linked DuckVG merchant account.",
                )
                DisclosureBullet(
                    title = "What is never read",
                    body = "Personal messages (WhatsApp, Telegram, SMS), OTPs, 2FA authenticators, and promo alerts are blocked locally before notification text is read.",
                )
                DisclosureBullet(
                    title = "You stay in control",
                    body = "You can pause forwarding, toggle off any app, unlink your device, or revoke Notification Access in Android Settings at any time.",
                )

                TextButton(
                    onClick = { DuckPayPolicyLinks.openUrl(context, DuckPayPolicyLinks.PRIVACY_POLICY_URL) },
                ) {
                    Text(
                        text = "Read full Privacy Policy",
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.SemiBold,
                    )
                }
            }
        },
        confirmButton = {
            Button(
                onClick = onAgreeAndContinue,
                shape = RoundedCornerShape(999.dp),
            ) {
                Text("Agree & Continue")
            }
        },
        dismissButton = {
            OutlinedButton(
                onClick = onDismiss,
                shape = RoundedCornerShape(999.dp),
            ) {
                Text("Not Now")
            }
        },
    )
}

/**
 * In-app Data Safety & Permissions summary screen accessible from Settings.
 */
@Composable
fun DataSafetyPolicyDialog(
    onDismiss: () -> Unit,
) {
    val context = LocalContext.current
    AlertDialog(
        onDismissRequest = onDismiss,
        icon = {
            Box(
                modifier = Modifier
                    .size(44.dp)
                    .background(OrangeLight, CircleShape),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = Icons.Default.Lock,
                    contentDescription = null,
                    tint = Orange700,
                    modifier = Modifier.size(22.dp),
                )
            }
        },
        title = {
            Text(
                text = "Data & Permissions Policy",
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold,
            )
        },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                DisclosureBullet(
                    title = "Notification Listener (Opt-in)",
                    body = "Reads incoming payment notifications strictly for the wallet/bank apps you select. Zero SMS, Call Log, Contacts, or Accessibility permissions are requested.",
                )
                DisclosureBullet(
                    title = "Anti-Hijacking & OTP Protection",
                    body = "17 messaging/authenticator packages and OTP/login/debit patterns are blocked locally before any data leaves your device.",
                )
                DisclosureBullet(
                    title = "Encryption & Storage",
                    body = "Your device API key is encrypted locally using Android KeyStore (AES-256-GCM). All network requests use HTTPS/TLS.",
                )
                DisclosureBullet(
                    title = "Data Deletion & Unlinking",
                    body = "Use 'Unlink Device' in Settings to immediately wipe local keys and stop forwarding, or delete account data anytime from your web dashboard.",
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    TextButton(
                        onClick = { DuckPayPolicyLinks.openUrl(context, DuckPayPolicyLinks.PRIVACY_POLICY_URL) },
                    ) {
                        Text("Privacy Policy", style = MaterialTheme.typography.labelMedium)
                    }
                    TextButton(
                        onClick = { DuckPayPolicyLinks.openUrl(context, DuckPayPolicyLinks.TERMS_OF_SERVICE_URL) },
                    ) {
                        Text("Terms", style = MaterialTheme.typography.labelMedium)
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = onDismiss,
                shape = RoundedCornerShape(999.dp),
            ) {
                Text("Close")
            }
        },
    )
}

@Composable
private fun DisclosureBullet(
    title: String,
    body: String,
) {
    Surface(
        shape = RoundedCornerShape(12.dp),
        color = MaterialTheme.colorScheme.background,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.7f)),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(
            modifier = Modifier.padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(3.dp),
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.onSurface,
            )
            Text(
                text = body,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}
