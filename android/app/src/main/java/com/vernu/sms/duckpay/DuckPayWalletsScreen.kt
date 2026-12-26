package com.vernu.sms.duckpay

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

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

    val presets = remember(query) {
        val q = query.trim().lowercase()
        if (q.isEmpty()) SecurityGuards.PRESET_PAKISTANI_WALLETS
        else SecurityGuards.PRESET_PAKISTANI_WALLETS.filter {
            it.displayName.lowercase().contains(q) || it.packageName.lowercase().contains(q)
        }
    }

    LazyColumn(
        modifier = modifier.padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Text(
                text = "Monitored Wallets",
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.SemiBold,
            )
            Text(
                text = "Choose which payment apps DuckPay forwards. Messaging and authenticator apps are always blocked.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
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
            Card(
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(wallet.displayName, fontWeight = FontWeight.Medium)
                        Text(
                            wallet.packageName,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    Switch(
                        checked = enabled,
                        onCheckedChange = { onTogglePackage(wallet.packageName, it) },
                    )
                }
            }
        }

        item {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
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
}
