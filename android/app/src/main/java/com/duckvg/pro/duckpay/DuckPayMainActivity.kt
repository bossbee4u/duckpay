package com.duckvg.pro.duckpay

import android.Manifest
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.List
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.DialogProperties
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.duckvg.pro.BuildConfig
import com.duckvg.pro.R
import com.duckvg.pro.ui.theme.Orange700
import com.duckvg.pro.ui.theme.Orange900
import com.duckvg.pro.ui.theme.OrangeLight
import com.duckvg.pro.ui.theme.StatusColors
import com.duckvg.pro.ui.theme.TextbeeTheme
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.text.DecimalFormat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.TimeUnit

private enum class DuckPayTab(val label: String, val icon: ImageVector) {
    HOME("Home", Icons.Default.Home),
    APPS("Apps", Icons.Default.List),
    SETTINGS("Settings", Icons.Default.Settings),
}

private enum class PairingMode(val label: String) {
    CODE("Pairing Code"),
    QR("Scan QR"),
}

private val heartbeatHttpClient: OkHttpClient by lazy {
    OkHttpClient.Builder()
        .connectTimeout(8, TimeUnit.SECONDS)
        .readTimeout(10, TimeUnit.SECONDS)
        .build()
}

class DuckPayMainActivity : ComponentActivity() {

    private lateinit var settings: DuckPaySettingsManager
    private lateinit var logStore: DuckPayActivityLogStore
    private var resumeTick by mutableIntStateOf(0)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        settings = DuckPaySettingsManager(applicationContext)
        logStore = DuckPayActivityLogStore(applicationContext)

        // Seed BuildConfig API URL on first launch or migrate any stale/cleartext dev URL.
        val currentUrl = settings.apiBaseUrl
        if (
            currentUrl.isBlank() ||
            !currentUrl.startsWith("https://") ||
            currentUrl.contains("192.168.") ||
            currentUrl.contains("localhost") ||
            currentUrl.contains("10.0.2.2")
        ) {
            settings.apiBaseUrl = BuildConfig.API_BASE_URL.trimEnd('/')
        }

        setContent {
            TextbeeTheme(darkTheme = false) {
                var isLinked by remember { mutableStateOf(settings.getDeviceKey().isNotBlank()) }
                var forcedUpdate by remember { mutableStateOf<AppUpdateInfo?>(null) }
                var forcedUpdateError by remember { mutableStateOf<String?>(null) }

                LaunchedEffect(resumeTick) {
                    if (!isPlayStoreBuild()) {
                        val info = DuckPayUpdater.checkForUpdate(settings.apiBaseUrl)
                        forcedUpdate = if (info?.forceUpdate == true) info else null
                    }
                }

                if (!isLinked) {
                    DuckPayLoginScreen(
                        settings = settings,
                        onLinked = {
                            if (settings.forwardingEnabled) {
                                DuckPayForegroundService.start(applicationContext)
                            }
                            isLinked = true
                        },
                    )
                } else {
                    DuckPayShell(
                        settings = settings,
                        logStore = logStore,
                        resumeTick = resumeTick,
                        onUnlinked = {
                            DuckPayForegroundService.stop(applicationContext)
                            isLinked = false
                        },
                    )
                }

                forcedUpdate?.let { info ->
                    val ctx = LocalContext.current
                    AlertDialog(
                        onDismissRequest = {},
                        properties = DialogProperties(
                            dismissOnBackPress = false,
                            dismissOnClickOutside = false,
                        ),
                        title = {
                            Text(
                                text = "Update Required · v${info.versionName}",
                                fontWeight = FontWeight.Bold,
                            )
                        },
                        text = {
                            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text(
                                    text = info.releaseNotes,
                                    style = MaterialTheme.typography.bodyMedium,
                                )
                                forcedUpdateError?.let { err ->
                                    Text(
                                        text = err,
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.error,
                                    )
                                }
                            }
                        },
                        confirmButton = {
                            Button(
                                onClick = {
                                    forcedUpdateError = null
                                    val opened = DuckPayUpdater.openUpdateUrl(ctx, info.apkUrl)
                                    if (!opened) {
                                        forcedUpdateError = "Could not open download link."
                                    }
                                },
                                shape = RoundedCornerShape(999.dp),
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text("Download Update")
                            }
                        },
                    )
                }
            }
        }
    }

    override fun onResume() {
        super.onResume()
        resumeTick += 1
    }
}

private fun isNotificationListenerGranted(context: Context): Boolean {
    val flat = Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners")
        ?: return false
    val target = ComponentName(context, PaymentNotificationListener::class.java).flattenToString()
    return flat.split(":").any {
        it.equals(target, ignoreCase = true) ||
            it.contains(PaymentNotificationListener::class.java.simpleName)
    }
}

private fun isIgnoringBatteryOptimizations(context: Context): Boolean {
    val pm = context.getSystemService(Context.POWER_SERVICE) as? PowerManager ?: return true
    return pm.isIgnoringBatteryOptimizations(context.packageName)
}

private fun isPostNotificationsGranted(context: Context): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return true
    return ContextCompat.checkSelfPermission(
        context,
        Manifest.permission.POST_NOTIFICATIONS,
    ) == PackageManager.PERMISSION_GRANTED
}

private fun isPlayStoreBuild(): Boolean =
    BuildConfig.FLAVOR.contains("store", ignoreCase = true)

private fun requestIgnoreBatteryOptimizations(context: Context) {
    // Google Play Policy: avoid REQUEST_IGNORE_BATTERY_OPTIMIZATIONS direct prompt;
    // guide users to standard Android battery optimization settings instead.
    try {
        val intent = Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    } catch (_: Exception) {
        try {
            val appDetails = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                data = Uri.parse("package:${context.packageName}")
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(appDetails)
        } catch (_: Exception) {
            OemAutostartHelper.openVendorSettings(context)
        }
    }
}

private suspend fun sendTestPaymentPing(
    apiBaseUrl: String,
    deviceKey: String,
    deviceId: String,
    logStore: DuckPayActivityLogStore,
): Pair<Boolean, String> = withContext(Dispatchers.IO) {
    if (deviceKey.isBlank()) return@withContext false to "Device key missing"
    val url = "${apiBaseUrl.trimEnd('/')}/payments/test-ping"
    val body = JSONObject().apply {
        put("deviceId", deviceId)
        put("appVersionName", BuildConfig.VERSION_NAME)
        put("notificationAccessGranted", true)
    }.toString().toRequestBody("application/json; charset=utf-8".toMediaType())

    try {
        val req = Request.Builder()
            .url(url)
            .header("x-api-key", deviceKey)
            .header("User-Agent", "DuckVG/${BuildConfig.VERSION_NAME} (Android)")
            .post(body)
            .build()
        heartbeatHttpClient.newCall(req).execute().use { resp ->
            val raw = resp.body?.string().orEmpty()
            if (resp.isSuccessful) {
                val txObj = runCatching { JSONObject(raw).optJSONObject("transaction") }.getOrNull()
                val txId = txObj?.optString("transactionId").orEmpty().ifBlank { "TEST-PING" }
                val txDocId = txObj?.optString("txDocId").orEmpty().ifBlank { "test_${System.currentTimeMillis()}" }
                logStore.append(
                    AlertLogEntry(
                        txDocId = txDocId,
                        provider = "Test Ping",
                        amount = 100.0,
                        transactionId = txId,
                        badge = "Sent",
                        postedAtMillis = System.currentTimeMillis(),
                    )
                )
                true to "Test payment sent ($txId) · Check Dashboard (auto-deletes in 15m)"
            } else {
                false to "Server returned HTTP ${resp.code}"
            }
        }
    } catch (e: Exception) {
        false to (e.message ?: "Network error")
    }
}

private fun formatRsAmount(amount: Double?): String {
    if (amount == null) return "Payment"
    val df = if (amount % 1.0 == 0.0) DecimalFormat("#,##0") else DecimalFormat("#,##0.##")
    return "Rs. ${df.format(amount)}"
}

private fun providerDisplayName(raw: String): String {
    return when (raw.trim().lowercase()) {
        "easypaisa" -> "Easypaisa"
        "jazzcash" -> "JazzCash"
        "sadapay" -> "SadaPay"
        "nayapay" -> "NayaPay"
        "raast" -> "Raast"
        else -> raw.trim().replaceFirstChar { it.uppercase() }.ifBlank { "Payment" }
    }
}

private fun providerMonogram(raw: String): String {
    val clean = providerDisplayName(raw)
    return when (clean.lowercase()) {
        "easypaisa" -> "EP"
        "jazzcash" -> "JC"
        "sadapay" -> "SP"
        "nayapay" -> "NP"
        else -> clean.take(2).uppercase()
    }
}

private fun providerAvatarColors(raw: String): Pair<Color, Color> {
    return when (raw.trim().lowercase()) {
        "easypaisa" -> StatusColors.successContainer to StatusColors.onSuccessContainer
        "jazzcash" -> StatusColors.errorContainer to StatusColors.onErrorContainer
        "sadapay" -> Color(0xFFE6FFFA) to Color(0xFF0F766E)
        "nayapay" -> StatusColors.infoContainer to StatusColors.onInfoContainer
        else -> OrangeLight to Orange700
    }
}

private fun activityItemShape(index: Int, total: Int): Shape = when {
    total <= 1 -> RoundedCornerShape(16.dp)
    index == 0 -> RoundedCornerShape(topStart = 16.dp, topEnd = 16.dp)
    index == total - 1 -> RoundedCornerShape(bottomStart = 16.dp, bottomEnd = 16.dp)
    else -> RoundedCornerShape(0.dp)
}

@Composable
private fun DuckPayLoginScreen(
    settings: DuckPaySettingsManager,
    onLinked: () -> Unit,
) {
    Surface(
        modifier = Modifier.fillMaxSize(),
        color = MaterialTheme.colorScheme.background,
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 24.dp, vertical = 32.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Image(
                painter = painterResource(id = R.drawable.ic_app_logo),
                contentDescription = "DuckVG",
                modifier = Modifier
                    .size(64.dp)
                    .clip(RoundedCornerShape(16.dp)),
            )
            Spacer(modifier = Modifier.height(14.dp))
            Text(
                text = "DuckVG",
                style = MaterialTheme.typography.headlineLarge,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onBackground,
            )
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "Link this Android device once to start forwarding payment alerts.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center,
            )
            Spacer(modifier = Modifier.height(24.dp))
            DuckPayLinkDeviceCard(
                settings = settings,
                onLinked = onLinked,
            )
            Spacer(modifier = Modifier.height(20.dp))
            val context = LocalContext.current
            Row(
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                TextButton(
                    onClick = { DuckPayPolicyLinks.openUrl(context, DuckPayPolicyLinks.PRIVACY_POLICY_URL) },
                ) {
                    Text(
                        text = "Privacy Policy",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                Text(
                    text = "·",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                TextButton(
                    onClick = { DuckPayPolicyLinks.openUrl(context, DuckPayPolicyLinks.TERMS_OF_SERVICE_URL) },
                ) {
                    Text(
                        text = "Terms of Service",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        }
    }
}

@Composable
private fun DuckPayShell(
    settings: DuckPaySettingsManager,
    logStore: DuckPayActivityLogStore,
    resumeTick: Int,
    onUnlinked: () -> Unit,
) {
    val context = LocalContext.current
    var activeTab by remember { mutableStateOf(DuckPayTab.HOME) }
    var forwardingEnabled by remember { mutableStateOf(settings.forwardingEnabled) }
    var selectedPackages by remember {
        mutableStateOf(filterInstalledPackages(context, settings.selectedPackages))
    }
    val logChangeTick by DuckPayActivityLogStore.changes.collectAsState()
    var logs by remember { mutableStateOf(logStore.getRecent(50)) }

    val notifPermLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission(),
    ) { }

    // Ask for required runtime notification permission automatically on launch.
    LaunchedEffect(Unit) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !isPostNotificationsGranted(context)) {
            notifPermLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }

    // Flush any queued offline payments whenever the app opens or resumes.
    LaunchedEffect(resumeTick) {
        withContext(Dispatchers.IO) {
            val forwarder = DuckPayForwarderClient(settings)
            DuckPayQueueStore.flushQueue(context.applicationContext, settings, forwarder, logStore)
        }
    }

    LaunchedEffect(resumeTick, activeTab, logChangeTick) {
        logs = logStore.getRecent(50)
        val installedSelected = filterInstalledPackages(context, settings.selectedPackages)
        if (installedSelected != settings.selectedPackages) {
            settings.selectedPackages = installedSelected
        }
        selectedPackages = installedSelected
        forwardingEnabled = settings.forwardingEnabled
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        bottomBar = {
            NavigationBar(
                containerColor = MaterialTheme.colorScheme.surface,
                tonalElevation = 0.dp,
            ) {
                DuckPayTab.entries.forEach { tab ->
                    NavigationBarItem(
                        selected = activeTab == tab,
                        onClick = { activeTab = tab },
                        icon = { Icon(tab.icon, contentDescription = tab.label) },
                        label = { Text(tab.label) },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = MaterialTheme.colorScheme.primary,
                            selectedTextColor = MaterialTheme.colorScheme.primary,
                            indicatorColor = MaterialTheme.colorScheme.primaryContainer,
                        ),
                    )
                }
            }
        },
    ) { innerPadding ->
        Surface(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
            color = MaterialTheme.colorScheme.background,
        ) {
            when (activeTab) {
                DuckPayTab.HOME -> DuckPayHomeScreen(
                    settings = settings,
                    forwardingEnabled = forwardingEnabled,
                    onToggleForwarding = { enabled ->
                        forwardingEnabled = enabled
                        settings.forwardingEnabled = enabled
                        if (enabled) DuckPayForegroundService.start(context)
                        else DuckPayForegroundService.stop(context)
                    },
                    selectedCount = selectedPackages.size,
                    logs = logs,
                    onClearLogs = {
                        logStore.clear()
                        logs = emptyList()
                    },
                    resumeTick = resumeTick,
                )

                DuckPayTab.APPS -> DuckPayWalletsScreen(
                    selectedPackages = selectedPackages,
                    onTogglePackage = { pkg, enabled ->
                        if (SecurityGuards.isBlocked(pkg)) return@DuckPayWalletsScreen
                        val next = if (enabled) selectedPackages + pkg else selectedPackages - pkg
                        selectedPackages = next
                        settings.selectedPackages = next
                    },
                )

                DuckPayTab.SETTINGS -> DuckPaySettingsScreen(
                    settings = settings,
                    logStore = logStore,
                    forwardingEnabled = forwardingEnabled,
                    onToggleForwarding = { enabled ->
                        forwardingEnabled = enabled
                        settings.forwardingEnabled = enabled
                        if (enabled) DuckPayForegroundService.start(context)
                        else DuckPayForegroundService.stop(context)
                    },
                    selectedCount = selectedPackages.size,
                    resumeTick = resumeTick,
                    onUnlinked = onUnlinked,
                )
            }
        }
    }
}

@Composable
private fun DuckPayHomeScreen(
    settings: DuckPaySettingsManager,
    forwardingEnabled: Boolean,
    onToggleForwarding: (Boolean) -> Unit,
    selectedCount: Int,
    logs: List<AlertLogEntry>,
    onClearLogs: () -> Unit,
    resumeTick: Int,
) {
    val context = LocalContext.current
    val hasNotifAccess = remember(resumeTick) { isNotificationListenerGranted(context) }
    val fmt = remember { SimpleDateFormat("HH:mm:ss", Locale.getDefault()) }

    var updateInfo by remember { mutableStateOf<AppUpdateInfo?>(null) }
    var updateError by remember { mutableStateOf<String?>(null) }
    var showNotifDisclosure by remember { mutableStateOf(false) }

    val sentCount = remember(logs) {
        logs.count {
            it.badge.equals("Sent", ignoreCase = true) ||
                it.badge.contains("OK", ignoreCase = true)
        }
    }

    LaunchedEffect(Unit) {
        if (!isPlayStoreBuild()) {
            updateInfo = DuckPayUpdater.checkForUpdate(settings.apiBaseUrl)
        }
    }

    if (showNotifDisclosure) {
        NotificationAccessDisclosureDialog(
            onDismiss = { showNotifDisclosure = false },
            onAgreeAndContinue = {
                showNotifDisclosure = false
                OemAutostartHelper.openNotificationListenerSettings(context)
            },
        )
    }

    val isOnline = forwardingEnabled && hasNotifAccess

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 16.dp),
    ) {
        item(key = "home_header") {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 16.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(10.dp)
                            .background(MaterialTheme.colorScheme.primary, CircleShape),
                    )
                    Text(
                        text = "DuckVG",
                        style = MaterialTheme.typography.headlineMedium,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onBackground,
                    )
                }

                StatusPill(
                    label = if (isOnline) "Online" else "Paused",
                    dotColor = if (isOnline) StatusColors.success else StatusColors.warning,
                    containerColor = if (isOnline) StatusColors.successContainer else StatusColors.warningContainer,
                    contentColor = if (isOnline) StatusColors.onSuccessContainer else StatusColors.onWarningContainer,
                )
            }
        }

        item(key = "hero_status_card") {
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 16.dp),
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(
                            modifier = Modifier.weight(1f),
                            verticalArrangement = Arrangement.spacedBy(2.dp),
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(9.dp)
                                        .background(
                                            color = if (forwardingEnabled) StatusColors.success else StatusColors.warning,
                                            shape = CircleShape,
                                        ),
                                )
                                Text(
                                    text = if (forwardingEnabled) "Forwarding Active" else "Forwarding Paused",
                                    style = MaterialTheme.typography.titleLarge,
                                    fontWeight = FontWeight.SemiBold,
                                    color = MaterialTheme.colorScheme.onSurface,
                                )
                            }
                            Text(
                                text = if (forwardingEnabled) "24/7 keep-alive listening for alerts" else "Tap switch to resume forwarding",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        Switch(
                            checked = forwardingEnabled,
                            onCheckedChange = onToggleForwarding,
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        MetricChip(
                            label = "$selectedCount Apps Watched",
                            modifier = Modifier.weight(1f),
                        )
                        MetricChip(
                            label = "$sentCount Forwarded",
                            modifier = Modifier.weight(1f),
                        )
                    }
                }
            }
        }

        updateInfo?.let { info ->
            item(key = "update_card") {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = MaterialTheme.colorScheme.primaryContainer,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(bottom = 14.dp),
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Text(
                            text = "Update Available · v${info.versionName}",
                            fontWeight = FontWeight.SemiBold,
                            color = MaterialTheme.colorScheme.onPrimaryContainer,
                        )
                        if (info.releaseNotes.isNotBlank()) {
                            Text(
                                text = info.releaseNotes,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onPrimaryContainer,
                            )
                        }
                        Button(
                            onClick = {
                                updateError = null
                                val opened = DuckPayUpdater.openUpdateUrl(context, info.apkUrl)
                                if (!opened) {
                                    updateError = "Could not open download link."
                                }
                            },
                            shape = RoundedCornerShape(999.dp),
                        ) {
                            Text("Download Update")
                        }
                        updateError?.let {
                            Text(
                                text = it,
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.error,
                            )
                        }
                    }
                }
            }
        }

        if (!hasNotifAccess) {
            item(key = "notif_banner") {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = StatusColors.warningContainer,
                    border = BorderStroke(1.dp, StatusColors.warning.copy(alpha = 0.4f)),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(bottom = 16.dp),
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Icon(
                                imageVector = Icons.Default.Warning,
                                contentDescription = null,
                                tint = StatusColors.onWarningContainer,
                                modifier = Modifier.size(18.dp),
                            )
                            Text(
                                text = "Notification Access Required",
                                fontWeight = FontWeight.SemiBold,
                                color = StatusColors.onWarningContainer,
                            )
                        }
                        Button(
                            onClick = { showNotifDisclosure = true },
                            shape = RoundedCornerShape(999.dp),
                        ) {
                            Text("Enable Notification Access")
                        }
                    }
                }
            }
        }

        item(key = "activity_header") {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 10.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = "Recent Activity",
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.SemiBold,
                    color = MaterialTheme.colorScheme.onBackground,
                )
                if (logs.isNotEmpty()) {
                    TextButton(
                        onClick = onClearLogs,
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 4.dp),
                    ) {
                        Text(
                            text = "Clear",
                            color = MaterialTheme.colorScheme.primary,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                }
            }
        }

        if (logs.isEmpty()) {
            item(key = "empty_logs") {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 24.dp, vertical = 28.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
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
                        Text(
                            text = "Listening for payment alerts",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.SemiBold,
                            color = MaterialTheme.colorScheme.onSurface,
                        )
                        Text(
                            text = "Incoming notifications from your watched apps will appear here automatically.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            textAlign = TextAlign.Center,
                        )
                    }
                }
            }
        } else {
            itemsIndexed(
                items = logs,
                key = { _, it -> "${it.transactionId}_${it.postedAtMillis}" },
            ) { index, entry ->
                val isSent = entry.badge.equals("Sent", ignoreCase = true) ||
                    entry.badge.contains("OK", ignoreCase = true)
                val (avatarBg, avatarFg) = providerAvatarColors(entry.provider)

                Surface(
                    shape = activityItemShape(index, logs.size),
                    color = MaterialTheme.colorScheme.surface,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(modifier = Modifier.fillMaxWidth()) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 14.dp, vertical = 13.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(40.dp)
                                    .background(avatarBg, CircleShape),
                                contentAlignment = Alignment.Center,
                            ) {
                                Text(
                                    text = providerMonogram(entry.provider),
                                    style = MaterialTheme.typography.labelLarge,
                                    fontWeight = FontWeight.Bold,
                                    color = avatarFg,
                                )
                            }

                            Column(
                                modifier = Modifier.weight(1f),
                                verticalArrangement = Arrangement.spacedBy(2.dp),
                            ) {
                                Text(
                                    text = providerDisplayName(entry.provider),
                                    style = MaterialTheme.typography.bodyMedium,
                                    fontWeight = FontWeight.SemiBold,
                                    color = MaterialTheme.colorScheme.onSurface,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                Text(
                                    text = "${entry.transactionId} · ${fmt.format(Date(entry.postedAtMillis))}",
                                    style = MaterialTheme.typography.labelSmall,
                                    fontFamily = FontFamily.Monospace,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }

                            Column(
                                horizontalAlignment = Alignment.End,
                                verticalArrangement = Arrangement.spacedBy(4.dp),
                            ) {
                                Text(
                                    text = formatRsAmount(entry.amount),
                                    style = MaterialTheme.typography.bodyMedium,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.onSurface,
                                )
                                Box(
                                    modifier = Modifier
                                        .background(
                                            color = if (isSent) StatusColors.successContainer else StatusColors.warningContainer,
                                            shape = RoundedCornerShape(999.dp),
                                        )
                                        .padding(horizontal = 9.dp, vertical = 2.dp),
                                ) {
                                    Text(
                                        text = if (isSent) "Sent" else "Waiting",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = if (isSent) StatusColors.onSuccessContainer else StatusColors.onWarningContainer,
                                        fontWeight = FontWeight.SemiBold,
                                    )
                                }
                            }
                        }

                        if (index < logs.lastIndex) {
                            HorizontalDivider(
                                modifier = Modifier.padding(start = 66.dp, end = 14.dp),
                                thickness = 1.dp,
                                color = MaterialTheme.colorScheme.outline.copy(alpha = 0.55f),
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun StatusPill(
    label: String,
    dotColor: Color,
    containerColor: Color,
    contentColor: Color,
) {
    Row(
        modifier = Modifier
            .background(containerColor, RoundedCornerShape(999.dp))
            .padding(horizontal = 12.dp, vertical = 5.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Box(
            modifier = Modifier
                .size(7.dp)
                .background(dotColor, CircleShape),
        )
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium,
            fontWeight = FontWeight.SemiBold,
            color = contentColor,
        )
    }
}

@Composable
private fun MetricChip(
    label: String,
    modifier: Modifier = Modifier,
) {
    Surface(
        shape = RoundedCornerShape(10.dp),
        color = MaterialTheme.colorScheme.background,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.7f)),
        modifier = modifier,
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium,
            fontWeight = FontWeight.Medium,
            color = MaterialTheme.colorScheme.onSurface,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
        )
    }
}

@Composable
private fun DuckPaySettingsScreen(
    settings: DuckPaySettingsManager,
    logStore: DuckPayActivityLogStore,
    forwardingEnabled: Boolean,
    onToggleForwarding: (Boolean) -> Unit,
    selectedCount: Int,
    resumeTick: Int,
    onUnlinked: () -> Unit,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val lifecycleOwner = LocalLifecycleOwner.current
    var localTick by remember { mutableIntStateOf(0) }

    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                localTick += 1
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    val combinedTick = resumeTick + localTick
    val notifAccess = remember(combinedTick) { isNotificationListenerGranted(context) }
    val batteryUnrestricted = remember(combinedTick) { isIgnoringBatteryOptimizations(context) }
    val pushPermGranted = remember(combinedTick) { isPostNotificationsGranted(context) }
    var keepAlive by remember { mutableStateOf(settings.forwardingEnabled) }
    var pinging by remember { mutableStateOf(false) }
    var pingStatus by remember { mutableStateOf<Pair<Boolean, String>?>(null) }
    var checkingUpdate by remember { mutableStateOf(false) }
    var updateCheckResult by remember { mutableStateOf<UpdateCheckResult?>(null) }
    var updateOpenError by remember { mutableStateOf<String?>(null) }
    var showUnlinkDialog by remember { mutableStateOf(false) }
    var showNotifDisclosure by remember { mutableStateOf(false) }
    var showDataPolicyDialog by remember { mutableStateOf(false) }

    val notifPermLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission(),
    ) {
        localTick += 1
    }

    if (showNotifDisclosure) {
        NotificationAccessDisclosureDialog(
            onDismiss = { showNotifDisclosure = false },
            onAgreeAndContinue = {
                showNotifDisclosure = false
                OemAutostartHelper.openNotificationListenerSettings(context)
            },
        )
    }

    if (showDataPolicyDialog) {
        DataSafetyPolicyDialog(onDismiss = { showDataPolicyDialog = false })
    }

    if (showUnlinkDialog) {
        AlertDialog(
            onDismissRequest = { showUnlinkDialog = false },
            title = { Text("Unlink Device?") },
            text = { Text("This will stop payment forwarding on this phone until you pair it again.") },
            confirmButton = {
                TextButton(
                    onClick = {
                        showUnlinkDialog = false
                        settings.clearPairing()
                        onUnlinked()
                    },
                ) {
                    Text("Unlink", color = MaterialTheme.colorScheme.error, fontWeight = FontWeight.SemiBold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showUnlinkDialog = false }) {
                    Text("Cancel")
                }
            },
        )
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        item(key = "settings_title") {
            Text(
                text = "Settings",
                style = MaterialTheme.typography.headlineMedium,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onBackground,
            )
        }

        item(key = "device_card") {
            Surface(
                shape = RoundedCornerShape(16.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(
                    modifier = Modifier.padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        Box(
                            modifier = Modifier
                                .size(42.dp)
                                .background(OrangeLight, CircleShape),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                imageVector = Icons.Default.Phone,
                                contentDescription = null,
                                tint = Orange700,
                                modifier = Modifier.size(20.dp),
                            )
                        }

                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = settings.linkedDeviceName.ifBlank { Build.MODEL ?: settings.deviceId },
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.SemiBold,
                                color = MaterialTheme.colorScheme.onSurface,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Text(
                                text = settings.accountEmail.ifBlank { settings.deviceId },
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }

                        OutlinedButton(
                            enabled = !pinging,
                            onClick = {
                                pinging = true
                                pingStatus = null
                                scope.launch {
                                    pingStatus = sendTestPaymentPing(
                                        apiBaseUrl = settings.apiBaseUrl,
                                        deviceKey = settings.getDeviceKey(),
                                        deviceId = settings.deviceId,
                                        logStore = logStore,
                                    )
                                    pinging = false
                                }
                            },
                            shape = RoundedCornerShape(999.dp),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary),
                            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp),
                        ) {
                            Text(
                                text = if (pinging) "Sending..." else "Test Ping",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.SemiBold,
                                color = MaterialTheme.colorScheme.primary,
                            )
                        }
                    }

                    pingStatus?.let { (ok, msg) ->
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(
                                    color = if (ok) StatusColors.successContainer else StatusColors.errorContainer,
                                    shape = RoundedCornerShape(10.dp),
                                )
                                .padding(horizontal = 12.dp, vertical = 8.dp),
                        ) {
                            Text(
                                text = msg,
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Medium,
                                color = if (ok) StatusColors.onSuccessContainer else StatusColors.onErrorContainer,
                            )
                        }
                    }
                }
            }
        }

        item(key = "section_service") {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                SettingsSectionHeader("FORWARDING & SERVICE")
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(modifier = Modifier.fillMaxWidth()) {
                        SettingsSwitchRow(
                            icon = Icons.Default.PlayArrow,
                            title = "Payment Forwarding",
                            subtitle = if (forwardingEnabled) "Active · Listening to $selectedCount apps" else "Paused",
                            checked = forwardingEnabled,
                            onCheckedChange = onToggleForwarding,
                        )
                        HorizontalDivider(
                            modifier = Modifier.padding(start = 52.dp, end = 14.dp),
                            thickness = 1.dp,
                            color = MaterialTheme.colorScheme.outline.copy(alpha = 0.55f),
                        )
                        SettingsSwitchRow(
                            icon = Icons.Default.Refresh,
                            title = "24/7 Keep-Alive Service",
                            subtitle = "Runs continuously in background",
                            checked = keepAlive,
                            onCheckedChange = { enabled ->
                                keepAlive = enabled
                                if (enabled) DuckPayForegroundService.start(context)
                                else DuckPayForegroundService.stop(context)
                            },
                        )
                    }
                }
            }
        }

        item(key = "section_permissions") {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                SettingsSectionHeader("SYSTEM PERMISSIONS")
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(modifier = Modifier.fillMaxWidth()) {
                        SettingsPermissionRow(
                            icon = Icons.Default.Notifications,
                            title = "Notification Access",
                            subtitle = "Reads payment alerts",
                            granted = notifAccess,
                            onClick = {
                                if (notifAccess) {
                                    OemAutostartHelper.openNotificationListenerSettings(context)
                                } else {
                                    showNotifDisclosure = true
                                }
                            },
                        )
                        HorizontalDivider(
                            modifier = Modifier.padding(start = 52.dp, end = 14.dp),
                            thickness = 1.dp,
                            color = MaterialTheme.colorScheme.outline.copy(alpha = 0.55f),
                        )
                        SettingsPermissionRow(
                            icon = Icons.Default.Lock,
                            title = "Unrestricted Battery",
                            subtitle = "Prevents OS sleep",
                            granted = batteryUnrestricted,
                            onClick = { requestIgnoreBatteryOptimizations(context) },
                        )
                        HorizontalDivider(
                            modifier = Modifier.padding(start = 52.dp, end = 14.dp),
                            thickness = 1.dp,
                            color = MaterialTheme.colorScheme.outline.copy(alpha = 0.55f),
                        )
                        SettingsPermissionRow(
                            icon = Icons.Default.Notifications,
                            title = "App Notifications",
                            subtitle = "Required for keep-alive",
                            granted = pushPermGranted,
                            onClick = {
                                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !pushPermGranted) {
                                    notifPermLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                                } else {
                                    val intent = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                                        putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
                                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                                    }
                                    runCatching { context.startActivity(intent) }
                                }
                            },
                        )
                    }
                }
            }
        }

        if (!isPlayStoreBuild()) {
            item(key = "section_updates") {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    SettingsSectionHeader("APP UPDATES")
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = MaterialTheme.colorScheme.surface,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Column(
                            modifier = Modifier.padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Refresh,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.primary,
                                    modifier = Modifier.size(22.dp),
                                )
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = "Check for Updates",
                                        style = MaterialTheme.typography.bodyMedium,
                                        fontWeight = FontWeight.SemiBold,
                                        color = MaterialTheme.colorScheme.onSurface,
                                    )
                                    Text(
                                        text = when (val res = updateCheckResult) {
                                            is UpdateCheckResult.Available -> "v${res.info.versionName} available"
                                            is UpdateCheckResult.UpToDate -> "Up to date · v${res.currentVersionName}"
                                            is UpdateCheckResult.Failed -> res.message
                                            null -> "Installed: v${BuildConfig.VERSION_NAME}"
                                        },
                                        style = MaterialTheme.typography.bodySmall,
                                        color = when (updateCheckResult) {
                                            is UpdateCheckResult.Available -> MaterialTheme.colorScheme.primary
                                            is UpdateCheckResult.UpToDate -> StatusColors.onSuccessContainer
                                            is UpdateCheckResult.Failed -> MaterialTheme.colorScheme.error
                                            null -> MaterialTheme.colorScheme.onSurfaceVariant
                                        },
                                    )
                                }

                                val availableInfo = (updateCheckResult as? UpdateCheckResult.Available)?.info
                                if (availableInfo != null) {
                                    Button(
                                        onClick = {
                                            updateOpenError = null
                                            val opened = DuckPayUpdater.openUpdateUrl(context, availableInfo.apkUrl)
                                            if (!opened) {
                                                updateOpenError = "Could not open download link."
                                            }
                                        },
                                        shape = RoundedCornerShape(999.dp),
                                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp),
                                    ) {
                                        Text(
                                            text = "Update",
                                            style = MaterialTheme.typography.labelMedium,
                                            fontWeight = FontWeight.SemiBold,
                                        )
                                    }
                                } else {
                                    OutlinedButton(
                                        enabled = !checkingUpdate,
                                        onClick = {
                                            checkingUpdate = true
                                            updateOpenError = null
                                            scope.launch {
                                                updateCheckResult = DuckPayUpdater.checkForUpdateDetailed(settings.apiBaseUrl)
                                                checkingUpdate = false
                                            }
                                        },
                                        shape = RoundedCornerShape(999.dp),
                                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp),
                                    ) {
                                        Text(
                                            text = if (checkingUpdate) "Checking..." else "Check",
                                            style = MaterialTheme.typography.labelMedium,
                                            fontWeight = FontWeight.SemiBold,
                                            color = MaterialTheme.colorScheme.onSurface,
                                        )
                                    }
                                }
                            }

                            val availableInfo = (updateCheckResult as? UpdateCheckResult.Available)?.info
                            if (availableInfo != null && availableInfo.releaseNotes.isNotBlank()) {
                                Text(
                                    text = availableInfo.releaseNotes,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                            updateOpenError?.let { err ->
                                Text(
                                    text = err,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.error,
                                )
                            }
                        }
                    }
                }
            }
        }

        item(key = "section_legal") {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                SettingsSectionHeader("PRIVACY & LEGAL")
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(modifier = Modifier.fillMaxWidth()) {
                        SettingsLinkRow(
                            title = "Data & Permissions Policy",
                            subtitle = "What DuckVG reads, blocks, and encrypts",
                            onClick = { showDataPolicyDialog = true },
                        )
                        HorizontalDivider(
                            modifier = Modifier.padding(horizontal = 14.dp),
                            thickness = 1.dp,
                            color = MaterialTheme.colorScheme.outline.copy(alpha = 0.55f),
                        )
                        SettingsLinkRow(
                            title = "Privacy Policy",
                            subtitle = "duckvg.pro/privacy-policy",
                            onClick = { DuckPayPolicyLinks.openUrl(context, DuckPayPolicyLinks.PRIVACY_POLICY_URL) },
                        )
                        HorizontalDivider(
                            modifier = Modifier.padding(horizontal = 14.dp),
                            thickness = 1.dp,
                            color = MaterialTheme.colorScheme.outline.copy(alpha = 0.55f),
                        )
                        SettingsLinkRow(
                            title = "Terms of Service",
                            subtitle = "duckvg.pro/terms-of-service",
                            onClick = { DuckPayPolicyLinks.openUrl(context, DuckPayPolicyLinks.TERMS_OF_SERVICE_URL) },
                        )
                    }
                }
            }
        }

        item(key = "unlink_and_version") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 4.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                OutlinedButton(
                    onClick = { showUnlinkDialog = true },
                    shape = RoundedCornerShape(14.dp),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.error.copy(alpha = 0.6f)),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp),
                ) {
                    Text(
                        text = "Unlink Device",
                        color = MaterialTheme.colorScheme.error,
                        fontWeight = FontWeight.SemiBold,
                    )
                }
                Text(
                    text = "DuckVG v${BuildConfig.VERSION_NAME}",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
    }
}

@Composable
private fun SettingsLinkRow(
    title: String,
    subtitle: String,
    onClick: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 13.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.onSurface,
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        Icon(
            imageVector = Icons.AutoMirrored.Filled.KeyboardArrowRight,
            contentDescription = null,
            tint = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.size(20.dp),
        )
    }
}

@Composable
private fun SettingsSectionHeader(text: String) {
    Text(
        text = text,
        style = MaterialTheme.typography.labelSmall,
        fontWeight = FontWeight.SemiBold,
        letterSpacing = 0.6.sp,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        modifier = Modifier.padding(start = 4.dp),
    )
}

@Composable
private fun SettingsSwitchRow(
    icon: ImageVector,
    title: String,
    subtitle: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 14.dp, vertical = 12.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = MaterialTheme.colorScheme.primary,
            modifier = Modifier.size(22.dp),
        )
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.onSurface,
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        Switch(checked = checked, onCheckedChange = onCheckedChange)
    }
}

@Composable
private fun SettingsPermissionRow(
    icon: ImageVector,
    title: String,
    subtitle: String,
    granted: Boolean,
    onClick: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 13.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = MaterialTheme.colorScheme.primary,
            modifier = Modifier.size(22.dp),
        )
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.onSurface,
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        Box(
            modifier = Modifier
                .background(
                    color = if (granted) StatusColors.successContainer else StatusColors.warningContainer,
                    shape = RoundedCornerShape(999.dp),
                )
                .padding(horizontal = 10.dp, vertical = 4.dp),
        ) {
            Text(
                text = if (granted) "Granted" else "Allow",
                style = MaterialTheme.typography.labelSmall,
                fontWeight = FontWeight.SemiBold,
                color = if (granted) StatusColors.onSuccessContainer else StatusColors.onWarningContainer,
            )
        }
        Icon(
            imageVector = Icons.AutoMirrored.Filled.KeyboardArrowRight,
            contentDescription = null,
            tint = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.size(20.dp),
        )
    }
}

@Composable
private fun DuckPayLinkDeviceCard(
    settings: DuckPaySettingsManager,
    onLinked: () -> Unit,
) {
    val context = LocalContext.current
    val clipboard = LocalClipboardManager.current
    val scope = rememberCoroutineScope()

    var mode by remember { mutableStateOf(PairingMode.CODE) }
    var activeCode by remember { mutableStateOf<String?>(null) }
    var pollToken by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    var copied by remember { mutableStateOf(false) }
    var isError by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf<String?>(null) }

    val requestPairingCode: () -> Unit = {
        busy = true
        copied = false
        isError = false
        message = "Connecting to server..."
        scope.launch {
            DuckPayPairingClient.startCodePairing(settings.apiBaseUrl)
                .onSuccess {
                    activeCode = it.displayCode
                    pollToken = it.pollToken
                    isError = false
                    message = "Waiting for approval in browser..."
                }
                .onFailure {
                    isError = true
                    message = it.message ?: "Could not start pairing. Check internet & retry."
                }
            busy = false
        }
    }

    val startQrScan: () -> Unit = {
        val options = GmsBarcodeScannerOptions.Builder()
            .setBarcodeFormats(Barcode.FORMAT_QR_CODE)
            .enableAutoZoom()
            .build()
        GmsBarcodeScanning.getClient(context, options)
            .startScan()
            .addOnSuccessListener { barcode ->
                val raw = barcode.rawValue.orEmpty()
                if (raw.isBlank()) {
                    message = "Empty QR code"
                    return@addOnSuccessListener
                }
                busy = true
                message = "Registering device..."
                scope.launch {
                    DuckPayPairingClient.registerWithQrPayload(raw, settings.apiBaseUrl)
                        .onSuccess { res ->
                            settings.apiBaseUrl = res.apiBaseUrl
                            settings.setDeviceKey(res.apiKey)
                            settings.deviceId = res.deviceId
                            settings.linkedDeviceName = res.deviceName
                            settings.cloudSyncEnabled = true
                            activeCode = null
                            pollToken = null
                            message = "Linked as ${res.deviceName}"
                            onLinked()
                        }
                        .onFailure {
                            message = it.message ?: "QR linking failed"
                        }
                    busy = false
                }
            }
            .addOnFailureListener {
                message = "QR scanner cancelled or unavailable"
            }
    }

    // Poll every ~3 seconds while a pairing code is active.
    LaunchedEffect(pollToken) {
        val token = pollToken ?: return@LaunchedEffect
        while (true) {
            when (val res = DuckPayPairingClient.pollCodePairing(settings.apiBaseUrl, token)) {
                is PairingPollResult.Pending -> delay(res.pollIntervalSeconds * 1000L)
                is PairingPollResult.Approved -> {
                    settings.setDeviceKey(res.apiKey)
                    settings.deviceId = res.deviceId
                    settings.linkedDeviceName = res.deviceName
                    settings.accountEmail = res.accountEmail
                    settings.cloudSyncEnabled = true
                    activeCode = null
                    pollToken = null
                    message = "Linked to ${res.accountEmail.ifBlank { res.deviceName }}"
                    onLinked()
                    break
                }
                is PairingPollResult.Stopped -> {
                    activeCode = null
                    pollToken = null
                    message = res.message
                    break
                }
            }
        }
    }

    Column(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(18.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        // Segmented Pairing Mode Selector
        Surface(
            shape = RoundedCornerShape(999.dp),
            color = MaterialTheme.colorScheme.surfaceVariant,
            modifier = Modifier.fillMaxWidth(),
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(4.dp),
            ) {
                PairingMode.entries.forEach { tab ->
                    val selected = mode == tab
                    Surface(
                        shape = RoundedCornerShape(999.dp),
                        color = if (selected) MaterialTheme.colorScheme.surface else Color.Transparent,
                        shadowElevation = if (selected) 1.dp else 0.dp,
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(999.dp))
                            .clickable { mode = tab },
                    ) {
                        Text(
                            text = tab.label,
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium,
                            color = if (selected) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant,
                            textAlign = TextAlign.Center,
                            modifier = Modifier.padding(vertical = 10.dp),
                        )
                    }
                }
            }
        }

        if (mode == PairingMode.CODE) {
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    // OTP Box (no label above and no description below per design approval)
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = MaterialTheme.colorScheme.primaryContainer,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.22f)),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 16.dp, vertical = 14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                text = when {
                                    activeCode != null -> activeCode!!
                                    busy -> "•••-•••"
                                    else -> "•••-•••"
                                },
                                fontSize = 22.sp,
                                lineHeight = 28.sp,
                                fontFamily = FontFamily.Monospace,
                                fontWeight = FontWeight.Bold,
                                letterSpacing = 1.5.sp,
                                maxLines = 1,
                                softWrap = false,
                                overflow = TextOverflow.Clip,
                                color = if (activeCode != null) {
                                    MaterialTheme.colorScheme.onPrimaryContainer
                                } else {
                                    MaterialTheme.colorScheme.onPrimaryContainer.copy(alpha = 0.45f)
                                },
                                modifier = Modifier.weight(1f),
                            )

                            if (activeCode != null) {
                                Spacer(modifier = Modifier.width(10.dp))
                                Surface(
                                    shape = RoundedCornerShape(999.dp),
                                    color = MaterialTheme.colorScheme.surface,
                                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(999.dp))
                                        .clickable {
                                            activeCode?.let {
                                                clipboard.setText(AnnotatedString(it))
                                                copied = true
                                            }
                                        },
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(5.dp),
                                    ) {
                                        if (copied) {
                                            Icon(
                                                imageVector = Icons.Default.Check,
                                                contentDescription = null,
                                                tint = StatusColors.onSuccessContainer,
                                                modifier = Modifier.size(15.dp),
                                            )
                                        }
                                        Text(
                                            text = if (copied) "Copied" else "Copy",
                                            style = MaterialTheme.typography.labelMedium,
                                            fontWeight = FontWeight.SemiBold,
                                            color = MaterialTheme.colorScheme.onSurface,
                                        )
                                    }
                                }
                            }
                        }
                    }

                    HorizontalDivider(
                        thickness = 1.dp,
                        color = MaterialTheme.colorScheme.outline.copy(alpha = 0.55f),
                    )

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        if (busy) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(14.dp),
                                strokeWidth = 2.dp,
                                color = MaterialTheme.colorScheme.primary,
                            )
                        } else {
                            Box(
                                modifier = Modifier
                                    .size(10.dp)
                                    .background(
                                        color = when {
                                            isError -> MaterialTheme.colorScheme.error
                                            pollToken != null -> Orange700
                                            else -> MaterialTheme.colorScheme.outline
                                        },
                                        shape = CircleShape,
                                    ),
                            )
                        }
                        Text(
                            text = message ?: "Tap below to generate a pairing code.",
                            style = MaterialTheme.typography.bodySmall,
                            color = if (isError) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }

            Button(
                enabled = !busy,
                onClick = requestPairingCode,
                shape = RoundedCornerShape(999.dp),
                colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp),
            ) {
                if (busy) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(18.dp),
                        strokeWidth = 2.dp,
                        color = MaterialTheme.colorScheme.onPrimary,
                    )
                    Spacer(modifier = Modifier.width(10.dp))
                }
                Text(
                    text = when {
                        busy -> "Generating Code..."
                        activeCode != null -> "Generate New Code"
                        else -> "Get Pairing Code"
                    },
                    style = MaterialTheme.typography.labelLarge,
                    fontWeight = FontWeight.SemiBold,
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                HorizontalDivider(modifier = Modifier.weight(1f), color = MaterialTheme.colorScheme.outline)
                Text(
                    text = "OR",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                HorizontalDivider(modifier = Modifier.weight(1f), color = MaterialTheme.colorScheme.outline)
            }

            OutlinedButton(
                enabled = !busy,
                onClick = startQrScan,
                shape = RoundedCornerShape(999.dp),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                colors = ButtonDefaults.outlinedButtonColors(containerColor = MaterialTheme.colorScheme.surface),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp),
            ) {
                Text(
                    text = "Scan Dashboard QR Code",
                    style = MaterialTheme.typography.labelLarge,
                    fontWeight = FontWeight.SemiBold,
                    color = MaterialTheme.colorScheme.onSurface,
                )
            }
        } else {
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(20.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Text(
                        text = "Scan QR from DuckVG Dashboard",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = MaterialTheme.colorScheme.onSurface,
                    )
                    Text(
                        text = "Open Add Device in your web dashboard and point your camera at the QR code.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        textAlign = TextAlign.Center,
                    )
                    message?.let {
                        Spacer(modifier = Modifier.width(0.dp))
                        Text(
                            text = it,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.primary,
                            textAlign = TextAlign.Center,
                        )
                    }
                }
            }

            Button(
                enabled = !busy,
                onClick = startQrScan,
                shape = RoundedCornerShape(999.dp),
                colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp),
            ) {
                Text(
                    text = "Scan Dashboard QR Code",
                    style = MaterialTheme.typography.labelLarge,
                    fontWeight = FontWeight.SemiBold,
                )
            }

            OutlinedButton(
                enabled = !busy,
                onClick = { mode = PairingMode.CODE },
                shape = RoundedCornerShape(999.dp),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                colors = ButtonDefaults.outlinedButtonColors(containerColor = MaterialTheme.colorScheme.surface),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp),
            ) {
                Text(
                    text = "Use Pairing Code Instead",
                    style = MaterialTheme.typography.labelLarge,
                    fontWeight = FontWeight.SemiBold,
                    color = MaterialTheme.colorScheme.onSurface,
                )
            }
        }
    }
}

@Preview(showBackground = true, name = "DuckVG Home — Light")
@Composable
private fun DuckPayPreviewLight() {
    TextbeeTheme(darkTheme = false) {
        Surface(color = MaterialTheme.colorScheme.background) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = "DuckVG",
                        style = MaterialTheme.typography.headlineMedium,
                        fontWeight = FontWeight.Bold,
                    )
                    StatusPill(
                        label = "Online",
                        dotColor = StatusColors.success,
                        containerColor = StatusColors.successContainer,
                        contentColor = StatusColors.onSuccessContainer,
                    )
                }
            }
        }
    }
}

@Preview(showBackground = true, uiMode = Configuration.UI_MODE_NIGHT_YES, name = "DuckVG Home — Dark")
@Composable
private fun DuckPayPreviewDark() {
    TextbeeTheme(darkTheme = true) {
        DuckPayPreviewLight()
    }
}
