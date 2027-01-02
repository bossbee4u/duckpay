package com.duckvg.pro.duckpay

import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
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
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.graphics.drawable.toBitmap
import com.duckvg.pro.ui.theme.Orange700
import com.duckvg.pro.ui.theme.OrangeLight
import com.duckvg.pro.ui.theme.TextbeeTheme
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
 * Filters a saved package set to only packages currently installed on this device.
 */
fun filterInstalledPackages(context: android.content.Context, packages: Set<String>): Set<String> {
    if (packages.isEmpty()) return emptySet()
    val pm = context.packageManager
    return packages.filter { pkg ->
        !SecurityGuards.isBlocked(pkg) &&
            runCatching { pm.getPackageInfo(pkg, 0) }.isSuccess
    }.toSet()
}

/**
 * Displays real installed launchable apps on the device, grouped into
 * "WATCHING" and "ALL INSTALLED APPS" sections for fast scanning.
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
                .sortedBy { it.label.lowercase() }
        }
        InstalledAppsCache.apps = loaded
        installedApps = loaded
        loading = false
    }

    val (watchingApps, otherApps) = remember(installedApps, query, selectedPackages) {
        val trimmed = query.trim().lowercase()
        val filtered = if (trimmed.isEmpty()) installedApps else installedApps.filter {
            it.label.lowercase().contains(trimmed) || it.packageName.lowercase().contains(trimmed)
        }
        val watching = filtered.filter { selectedPackages.contains(it.packageName) }
        val others = filtered.filterNot { selectedPackages.contains(it.packageName) }
        watching to others
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 16.dp),
    ) {
        item(key = "header") {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 14.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = "Apps",
                    style = MaterialTheme.typography.headlineMedium,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onBackground,
                )
                Box(
                    modifier = Modifier
                        .background(OrangeLight, RoundedCornerShape(999.dp))
                        .padding(horizontal = 12.dp, vertical = 5.dp),
                ) {
                    Text(
                        text = "${watchingApps.size} enabled",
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
                placeholder = {
                    Text(
                        text = "Search installed apps...",
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                },
                leadingIcon = {
                    Icon(
                        imageVector = Icons.Default.Search,
                        contentDescription = "Search",
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                },
                trailingIcon = {
                    if (query.isNotEmpty()) {
                        IconButton(onClick = { query = "" }) {
                            Icon(
                                imageVector = Icons.Default.Close,
                                contentDescription = "Clear search",
                                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                },
                shape = RoundedCornerShape(14.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedContainerColor = MaterialTheme.colorScheme.surface,
                    unfocusedContainerColor = MaterialTheme.colorScheme.surface,
                    focusedBorderColor = MaterialTheme.colorScheme.primary,
                    unfocusedBorderColor = MaterialTheme.colorScheme.outline,
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 18.dp),
                singleLine = true,
            )
        }

        if (loading) {
            item(key = "loading") {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text(
                        text = "Loading installed apps...",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.padding(18.dp),
                    )
                }
            }
        } else if (watchingApps.isEmpty() && otherApps.isEmpty()) {
            item(key = "empty") {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text(
                        text = if (query.isBlank()) "No apps found on this device." else "No apps match \"$query\".",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.padding(18.dp),
                    )
                }
            }
        } else {
            if (watchingApps.isNotEmpty()) {
                item(key = "section_watching") {
                    AppsSectionLabel(text = "WATCHING (${watchingApps.size})")
                }
                itemsIndexed(
                    items = watchingApps,
                    key = { _, app -> "watching_${app.packageName}" },
                    contentType = { _, _ -> "app_row" },
                ) { index, app ->
                    GroupedInstalledAppRow(
                        app = app,
                        enabled = true,
                        positionShape = groupedItemShape(index, watchingApps.size),
                        showDivider = index < watchingApps.lastIndex,
                        onToggle = { onTogglePackage(app.packageName, it) },
                    )
                }
                item(key = "spacer_sections") {
                    Spacer(modifier = Modifier.height(20.dp))
                }
            }

            if (otherApps.isNotEmpty()) {
                item(key = "section_all") {
                    AppsSectionLabel(text = "ALL INSTALLED APPS")
                }
                itemsIndexed(
                    items = otherApps,
                    key = { _, app -> "all_${app.packageName}" },
                    contentType = { _, _ -> "app_row" },
                ) { index, app ->
                    GroupedInstalledAppRow(
                        app = app,
                        enabled = false,
                        positionShape = groupedItemShape(index, otherApps.size),
                        showDivider = index < otherApps.lastIndex,
                        onToggle = { onTogglePackage(app.packageName, it) },
                    )
                }
            }
        }
    }
}

@Composable
private fun AppsSectionLabel(text: String) {
    Text(
        text = text,
        style = MaterialTheme.typography.labelSmall,
        fontWeight = FontWeight.SemiBold,
        letterSpacing = 0.6.sp,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        modifier = Modifier.padding(start = 4.dp, bottom = 8.dp),
    )
}

private fun groupedItemShape(index: Int, total: Int): Shape = when {
    total <= 1 -> RoundedCornerShape(16.dp)
    index == 0 -> RoundedCornerShape(topStart = 16.dp, topEnd = 16.dp)
    index == total - 1 -> RoundedCornerShape(bottomStart = 16.dp, bottomEnd = 16.dp)
    else -> RoundedCornerShape(0.dp)
}

@Composable
private fun GroupedInstalledAppRow(
    app: InstalledAppItem,
    enabled: Boolean,
    positionShape: Shape,
    showDivider: Boolean,
    onToggle: (Boolean) -> Unit,
) {
    Surface(
        shape = positionShape,
        color = MaterialTheme.colorScheme.surface,
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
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
                        fontWeight = FontWeight.SemiBold,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurface,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        text = app.packageName,
                        fontFamily = FontFamily.Monospace,
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }

                Switch(
                    checked = enabled,
                    onCheckedChange = onToggle,
                )
            }
            if (showDivider) {
                HorizontalDivider(
                    modifier = Modifier.padding(start = 66.dp, end = 14.dp),
                    thickness = 1.dp,
                    color = MaterialTheme.colorScheme.outline.copy(alpha = 0.55f),
                )
            }
        }
    }
}

@Preview(showBackground = true, name = "DuckVG Apps — Light")
@Composable
private fun DuckPayAppsPreviewLight() {
    TextbeeTheme(darkTheme = false) {
        Surface(color = MaterialTheme.colorScheme.background) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(16.dp),
            ) {
                AppsSectionLabel("WATCHING (1)")
                GroupedInstalledAppRow(
                    app = InstalledAppItem("Easypaisa", "pk.com.telenor.phoenix"),
                    enabled = true,
                    positionShape = RoundedCornerShape(16.dp),
                    showDivider = false,
                    onToggle = {},
                )
            }
        }
    }
}

@Preview(showBackground = true, uiMode = Configuration.UI_MODE_NIGHT_YES, name = "DuckVG Apps — Dark")
@Composable
private fun DuckPayAppsPreviewDark() {
    TextbeeTheme(darkTheme = true) {
        DuckPayAppsPreviewLight()
    }
}
