package com.vernu.sms.duckpay

import android.content.res.Configuration
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.vernu.sms.ui.theme.TextbeeTheme

/**
 * Wallet selector screen styled with the existing DuckPay/Material3 theme
 * (Orange700 primary accent — zero Numa green icons).
 */
@Composable
fun DuckPayWalletsScreen(
    selectedPackages: Set<String>,
    onTogglePackage: (String, Boolean) -> Unit,
    onSelectPakistaniPresets: () -> Unit,
    onAddCustomPackage: (String) -> Boolean,
    modifier: Modifier = Modifier,
) {
    var query by remember { mutableStateOf("") }
    var customPackage by remember { mutableStateOf("") }
    var customError by remember { mutableStateOf<String?>(null) }
    var showBlocked by remember { mutableStateOf(false) }

    val presets = remember(query) {
        val q = query.trim().lowercase()
        if (q.isEmpty()) SecurityGuards.PRESET_PAKISTANI_WALLETS
        else SecurityGuards.PRESET_PAKISTANI_WALLETS.filter {
            it.displayName.lowercase().contains(q) || it.packageName.lowercase().contains(q)
        }
    }

    val customSelected = remember(selectedPackages) {
        val presetPkgs = SecurityGuards.PRESET_PAKISTANI_WALLETS.map { it.packageName }.toSet()
        selectedPackages.filterNot { it in presetPkgs }.sorted()
    }

    LazyColumn(
        modifier = modifier.padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Monitored Wallets",
                        style = MaterialTheme.typography.headlineSmall,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Text(
                        text = "${selectedPackages.size} active · messaging & OTP apps always blocked",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        }

        item {
            OutlinedTextField(
                value = query,
                onValueChange = { query = it },
                label = { Text("Search wallets") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
            )
        }

        item {
            OutlinedButton(onClick = onSelectPakistaniPresets, modifier = Modifier.fillMaxWidth()) {
                Text("Select All Pakistani Wallet Presets")
            }
        }

        items(presets, key = { it.packageName }) { wallet ->
            val enabled = wallet.packageName in selectedPackages
            WalletToggleCard(
                monogram = wallet.monogram,
                title = wallet.displayName,
                packageName = wallet.packageName,
                enabled = enabled,
                onToggle = { onTogglePackage(wallet.packageName, it) },
            )
        }

        if (customSelected.isNotEmpty()) {
            item {
                Text(
                    "Custom Bank Apps",
                    style = MaterialTheme.typography.titleSmall,
                    modifier = Modifier.padding(top = 4.dp),
                )
            }
            items(customSelected, key = { it }) { pkg ->
                val badge = pkg.substringAfterLast('.').take(2).uppercase()
                WalletToggleCard(
                    monogram = badge,
                    title = pkg.substringAfterLast('.').replaceFirstChar { it.uppercase() },
                    packageName = pkg,
                    enabled = true,
                    onToggle = { onTogglePackage(pkg, it) },
                )
            }
        }

        item {
            Card(
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Text("Add Custom Bank Package", style = MaterialTheme.typography.titleSmall)
                    OutlinedTextField(
                        value = customPackage,
                        onValueChange = {
                            customPackage = it
                            customError = null
                        },
                        label = { Text("e.g. com.hbl.mobilebanking") },
                        isError = customError != null,
                        supportingText = customError?.let { msg -> { Text(msg) } },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                    )
                    OutlinedButton(
                        onClick = {
                            val added = onAddCustomPackage(customPackage.trim())
                            if (added) customPackage = ""
                            else customError = "Invalid or blocked by anti-hijacking guard"
                        },
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Text("Add Bank App")
                    }
                }
            }
        }

        item {
            Card(
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Icon(
                                Icons.Default.Shield,
                                contentDescription = null,
                                tint = MaterialTheme.colorScheme.primary,
                                modifier = Modifier.size(18.dp),
                            )
                            Text(
                                "Anti-Hijacking Guard (${SecurityGuards.BLOCKED_PACKAGES.size} blocked)",
                                style = MaterialTheme.typography.labelLarge,
                                fontWeight = FontWeight.Medium,
                            )
                        }
                        TextButton(onClick = { showBlocked = !showBlocked }) {
                            Text(if (showBlocked) "Hide" else "View")
                        }
                    }
                    if (showBlocked) {
                        SecurityGuards.BLOCKED_PACKAGES.sorted().forEach { pkg ->
                            Text(
                                pkg,
                                style = MaterialTheme.typography.bodySmall,
                                fontFamily = FontFamily.Monospace,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun WalletToggleCard(
    monogram: String,
    title: String,
    packageName: String,
    enabled: Boolean,
    onToggle: (Boolean) -> Unit,
) {
    Card(
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(40.dp)
                    .clip(CircleShape)
                    .background(
                        if (enabled) MaterialTheme.colorScheme.primaryContainer
                        else MaterialTheme.colorScheme.surfaceVariant
                    ),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = monogram,
                    style = MaterialTheme.typography.labelLarge,
                    fontWeight = FontWeight.Bold,
                    color = if (enabled) MaterialTheme.colorScheme.onPrimaryContainer
                    else MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(title, fontWeight = FontWeight.Medium)
                Text(
                    packageName,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            Switch(checked = enabled, onCheckedChange = onToggle)
        }
    }
}

@Preview(showBackground = true, name = "Wallets — Light")
@Composable
private fun DuckPayWalletsPreviewLight() {
    TextbeeTheme(darkTheme = false) {
        Surface(color = MaterialTheme.colorScheme.background) {
            DuckPayWalletsScreen(
                selectedPackages = setOf("pk.com.telenor.phoenix", "com.techlogix.mobilinkcustomer", "com.hbl.mobilebanking"),
                onTogglePackage = { _, _ -> },
                onSelectPakistaniPresets = {},
                onAddCustomPackage = { true },
            )
        }
    }
}

@Preview(showBackground = true, uiMode = Configuration.UI_MODE_NIGHT_YES, name = "Wallets — Dark")
@Composable
private fun DuckPayWalletsPreviewDark() {
    TextbeeTheme(darkTheme = true) {
        Surface(color = MaterialTheme.colorScheme.background) {
            DuckPayWalletsScreen(
                selectedPackages = setOf("pk.com.telenor.phoenix", "com.sadapay.app"),
                onTogglePackage = { _, _ -> },
                onSelectPakistaniPresets = {},
                onAddCustomPackage = { true },
            )
        }
    }
}
