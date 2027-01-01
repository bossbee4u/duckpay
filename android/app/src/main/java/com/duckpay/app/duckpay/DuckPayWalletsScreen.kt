package com.duckpay.app.duckpay

import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.core.graphics.drawable.toBitmap
import com.duckpay.app.ui.theme.Orange700
import com.duckpay.app.ui.theme.OrangeLight
import com.duckpay.app.ui.theme.TextbeeTheme
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

data class InstalledAppItem(
    val label: String,
    val packageName: String,
    val icon: ImageBitmap? = null,
)

private object InstalledAppsCache {
    @Volatile
    var apps: List<InstalledAppItem>? = null
}

/**
 * Displays real installed launchable apps on the device.
 * All labels and icons are preloaded once on Dispatchers.IO and cached in memory
 * so switching tabs and scrolling stay instant and 60fps smooth.
 */
@Composable
fun DuckPayWalletsScreen(
    selectedPackages: Set<String>,
    onTogglePackage: (String, Boolean) -> Unit,
) {
    val context = LocalContext.current
    var query by remember { mutableStateOf("") }
    var installedApps by remember { mutableStateOf(InstalledAppsCache.apps.orEmpty()) }
    var loading by remember { mutableStateOf(InstalledAppsCache.apps == null) }

    LaunchedEffect(Unit) {
        if (InstalledAppsCache.apps != null) return@LaunchedEffect
        val loaded = withContext(Dispatchers.IO) {
            val pm = context.packageManager
            val intent = Intent(Intent.ACTION_MAIN).apply {
                addCategory(Intent.CATEGORY_LAUNCHER)
            }
            val resolveInfos = pm.queryIntentActivities(intent, PackageManager.MATCH_ALL)
            val seen = mutableSetOf<String>()
            resolveInfos
                .mapNotNull { info ->
                    val pkg = info.activityInfo?.packageName ?: return@mapNotNull null
                    if (pkg == context.packageName) return@mapNotNull null
                    if (SecurityGuards.isBlocked(pkg)) return@mapNotNull null
                    if (!seen.add(pkg)) return@mapNotNull null
                    val label = info.loadLabel(pm).toString().trim().ifBlank { pkg }
                    val icon = runCatching {
                        info.loadIcon(pm).toBitmap(width = 64, height = 64).asImageBitmap()
                    }.getOrNull()
                    InstalledAppItem(label = label, packageName = pkg, icon = icon)
                }
                .sortedWith(
                    compareByDescending<InstalledAppItem> { selectedPackages.contains(it.packageName) }
                        .thenBy { it.label.lowercase() }
                )
        }
        InstalledAppsCache.apps = loaded
        installedApps = loaded
        loading = false
    }

    val filtered = remember(installedApps, query, selectedPackages) {
        val trimmed = query.trim().lowercase()
        val base = if (trimmed.isEmpty()) installedApps else installedApps.filter {
            it.label.lowercase().contains(trimmed) || it.packageName.lowercase().contains(trimmed)
        }
        base.sortedWith(
            compareByDescending<InstalledAppItem> { selectedPackages.contains(it.packageName) }
                .thenBy { it.label.lowercase() }
        )
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        item(key = "header") {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = "Apps",
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.SemiBold,
                )
                Box(
                    modifier = Modifier
                        .background(OrangeLight, RoundedCornerShape(999.dp))
                        .padding(horizontal = 12.dp, vertical = 4.dp),
                ) {
                    Text(
                        text = "${selectedPackages.size} enabled",
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = Orange700,
                    )
                }
            }
        }

        item(key = "search") {
            OutlinedTextField(
                value = query,
                onValueChange = { query = it },
                placeholder = { Text("Search installed apps...") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
            )
        }

        if (loading) {
            item(key = "loading") {
                Text(
                    text = "Loading installed apps...",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(vertical = 12.dp),
                )
            }
        } else if (filtered.isEmpty()) {
            item(key = "empty") {
                Text(
                    text = if (query.isBlank()) "No apps found on this device." else "No apps match \"$query\".",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(vertical = 12.dp),
                )
            }
        } else {
            items(
                items = filtered,
                key = { it.packageName },
                contentType = { "app_row" },
            ) { app ->
                val enabled = selectedPackages.contains(app.packageName)
                InstalledAppRow(
                    app = app,
                    enabled = enabled,
                    onToggle = { onTogglePackage(app.packageName, it) },
                )
            }
        }
    }
}

@Composable
private fun InstalledAppRow(
    app: InstalledAppItem,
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
            if (app.icon != null) {
                Image(
                    bitmap = app.icon,
                    contentDescription = app.label,
                    modifier = Modifier
                        .size(40.dp)
                        .clip(CircleShape),
                )
            } else {
                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .background(OrangeLight, CircleShape),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = app.label.take(2).uppercase(),
                        color = Orange700,
                        fontWeight = FontWeight.Bold,
                        style = MaterialTheme.typography.labelLarge,
                    )
                }
            }

            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = app.label,
                    fontWeight = FontWeight.Medium,
                    style = MaterialTheme.typography.bodyMedium,
                )
                Text(
                    text = app.packageName,
                    fontFamily = FontFamily.Monospace,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }

            Switch(
                checked = enabled,
                onCheckedChange = onToggle,
            )
        }
    }
}

@Preview(showBackground = true, name = "DuckPay Apps — Light")
@Composable
private fun DuckPayAppsPreviewLight() {
    TextbeeTheme(darkTheme = false) {
        Surface(color = MaterialTheme.colorScheme.background) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Text("Apps", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.SemiBold)
                InstalledAppRow(
                    app = InstalledAppItem("Easypaisa", "pk.com.telenor.phoenix"),
                    enabled = true,
                    onToggle = {},
                )
            }
        }
    }
}

@Preview(showBackground = true, uiMode = Configuration.UI_MODE_NIGHT_YES, name = "DuckPay Apps — Dark")
@Composable
private fun DuckPayAppsPreviewDark() {
    TextbeeTheme(darkTheme = true) {
        DuckPayAppsPreviewLight()
    }
}
