package com.vernu.sms.duckpay

import android.Manifest
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Apps
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning
import com.vernu.sms.BuildConfig
import com.vernu.sms.ui.theme.Orange700
import com.vernu.sms.ui.theme.OrangeLight
import com.vernu.sms.ui.theme.StatusColors
import com.vernu.sms.ui.theme.TextbeeTheme
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.TimeUnit

private enum class DuckPayTab(val label: String, val icon: ImageVector) {
    HOME("Home", Icons.Default.Home),
    APPS("Apps", Icons.Default.Apps),
    SETTINGS("Settings", Icons.Default.Settings),
}

class DuckPayMainActivity : ComponentActivity() {

    private lateinit var settings: DuckPaySettingsManager
    private lateinit var logStore: DuckPayActivityLogStore
    private var resumeTick by mutableIntStateOf(0)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        settings = DuckPaySettingsManager(applicationContext)
        logStore = DuckPayActivityLogStore(applicationContext)

        // Seed BuildConfig API URL on first launch or migrate old local dev URL.
        val currentUrl = settings.apiBaseUrl
        if (
            currentUrl.isBlank() ||
            currentUrl.contains("192.168.119.210") ||
            currentUrl.contains("localhost:3001") ||
            currentUrl.contains("10.0.2.2:3001")
        ) {
            settings.apiBaseUrl = BuildConfig.API_BASE_URL.trimEnd('/')
        }

        setContent {
            TextbeeTheme {
                var isLinked by remember { mutableStateOf(settings.getDeviceKey().isNotBlank()) }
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
    return flat.split(":").any { it.equals(target, ignoreCase = true) || it.contains(PaymentNotificationListener::class.java.simpleName) }
}

private fun getBatteryPercent(context: Context): Int {
    val bm = context.getSystemService(Context.BATTERY_SERVICE) as? BatteryManager ?: return -1
    return bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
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

private fun requestIgnoreBatteryOptimizations(context: Context) {
    try {
        val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
            data = Uri.parse("package:${context.packageName}")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    } catch (_: Exception) {
        try {
            val fallback = Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(fallback)
        } catch (_: Exception) {
            OemAutostartHelper.openVendorSettings(context)
        }
    }
}

private suspend fun sendHeartbeatPing(
    apiBaseUrl: String,
    deviceKey: String,
    deviceId: String,
): Pair<Boolean, String> = withContext(Dispatchers.IO) {
    if (deviceKey.isBlank()) return@withContext false to "Save your dp_dev_* Device Key in Settings first"
    val client = OkHttpClient.Builder()
        .connectTimeout(8, TimeUnit.SECONDS)
        .readTimeout(10, TimeUnit.SECONDS)
        .build()
    val url = "${apiBaseUrl.trimEnd('/')}/payments/heartbeat"
    val body = JSONObject().apply {
        put("deviceId", deviceId)
        put("appVersionName", BuildConfig.VERSION_NAME)
        put("notificationAccessGranted", true)
    }.toString().toRequestBody("application/json; charset=utf-8".toMediaType())

    try {
        val req = Request.Builder()
            .url(url)
            .header("x-api-key", deviceKey)
            .header("User-Agent", "DuckPay/${BuildConfig.VERSION_NAME} (Android)")
            .post(body)
            .build()
        client.newCall(req).execute().use { resp ->
            if (resp.isSuccessful) true to "Connected (HTTP ${resp.code})"
            else false to "Server returned HTTP ${resp.code}"
        }
    } catch (e: Exception) {
        false to (e.message ?: "Network error")
    }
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
                .padding(24.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text(
                text = "DuckPay",
                style = MaterialTheme.typography.displaySmall,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.primary,
            )
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "Link this device once to start forwarding payments",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Spacer(modifier = Modifier.height(24.dp))
            DuckPayLinkDeviceCard(
                settings = settings,
                onLinked = onLinked,
            )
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
    var selectedPackages by remember { mutableStateOf(settings.selectedPackages) }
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
        selectedPackages = settings.selectedPackages
        forwardingEnabled = settings.forwardingEnabled
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        bottomBar = {
            NavigationBar(containerColor = MaterialTheme.colorScheme.surface) {
                DuckPayTab.entries.forEach { tab ->
                    NavigationBarItem(
                        selected = activeTab == tab,
                        onClick = { activeTab = tab },
                        icon = { Icon(tab.icon, contentDescription = tab.label) },
                        label = { Text(tab.label) },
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
                    onToggleForwarding = {
                        forwardingEnabled = it
                        settings.forwardingEnabled = it
                    },
                    selectedCount = selectedPackages.size,
                    logs = logs,
                    onClearLogs = {
                        logStore.clear()
                        logs = emptyList()
                    },
                    onOpenSettings = { activeTab = DuckPayTab.SETTINGS },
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
                    forwardingEnabled = forwardingEnabled,
                    onToggleForwarding = {
                        forwardingEnabled = it
                        settings.forwardingEnabled = it
                    },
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
    onOpenSettings: () -> Unit,
    resumeTick: Int,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val hasNotifAccess = remember(resumeTick) { isNotificationListenerGranted(context) }
    val fmt = remember { SimpleDateFormat("HH:mm:ss", Locale.getDefault()) }

    var updateInfo by remember { mutableStateOf<AppUpdateInfo?>(null) }
    var downloading by remember { mutableStateOf(false) }
    var downloadProgress by remember { mutableStateOf(0f) }
    var downloadPercent by remember { mutableIntStateOf(0) }
    var updateError by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        updateInfo = DuckPayUpdater.checkForUpdate(settings.apiBaseUrl)
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        item(key = "home_header") {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = "DuckPay",
                    style = MaterialTheme.typography.headlineMedium,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.primary,
                )
                if (logs.isNotEmpty()) {
                    TextButton(onClick = onClearLogs) { Text("Clear") }
                }
            }
        }

        updateInfo?.let { info ->
            item(key = "update_card") {
                Card(
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(
                            text = "Update Available · v${info.versionName}",
                            fontWeight = FontWeight.SemiBold,
                            color = MaterialTheme.colorScheme.onPrimaryContainer,
                        )
                        Text(
                            text = info.releaseNotes,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onPrimaryContainer,
                        )
                        if (downloading) {
                            LinearProgressIndicator(
                                progress = { downloadProgress },
                                modifier = Modifier.fillMaxWidth(),
                            )
                            Text(
                                text = "Downloading update… $downloadPercent%",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onPrimaryContainer,
                            )
                        } else {
                            Button(
                                onClick = {
                                    downloading = true
                                    downloadProgress = 0f
                                    downloadPercent = 0
                                    updateError = null
                                    scope.launch {
                                        DuckPayUpdater.downloadApk(context, info.apkUrl) { frac, pct ->
                                            downloadProgress = frac
                                            downloadPercent = pct
                                        }.onSuccess { apkFile ->
                                            downloading = false
                                            val launched = DuckPayUpdater.installApk(context, apkFile)
                                            if (!launched) {
                                                updateError = "Allow 'Install unknown apps' then tap Update again."
                                            }
                                        }.onFailure { err ->
                                            downloading = false
                                            updateError = err.message ?: "Download failed"
                                        }
                                    }
                                },
                            ) {
                                Text("Update Now")
                            }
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
                Card(
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("Notification Access Required", fontWeight = FontWeight.SemiBold)
                        Button(onClick = { OemAutostartHelper.openNotificationListenerSettings(context) }) {
                            Text("Enable Notification Access")
                        }
                    }
                }
            }
        }

        if (logs.isEmpty()) {
            item(key = "empty_logs") {
                Card(
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text(
                        text = "No notifications captured yet.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.padding(16.dp),
                    )
                }
            }
        } else {
            items(items = logs, key = { "${it.transactionId}_${it.postedAtMillis}" }) { entry ->
                val isSent = entry.badge.equals("Sent", ignoreCase = true) ||
                    entry.badge.contains("OK", ignoreCase = true)
                Card(
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(14.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "${entry.provider.uppercase()} · ${entry.amount?.let { "Rs. $it" } ?: "Payment"}",
                                fontWeight = FontWeight.Medium,
                            )
                            Text(
                                text = "${entry.transactionId} · ${fmt.format(Date(entry.postedAtMillis))}",
                                style = MaterialTheme.typography.bodySmall,
                                fontFamily = FontFamily.Monospace,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        Box(
                            modifier = Modifier
                                .background(
                                    color = if (isSent) OrangeLight else MaterialTheme.colorScheme.surfaceVariant,
                                    shape = RoundedCornerShape(999.dp),
                                )
                                .padding(horizontal = 10.dp, vertical = 4.dp),
                        ) {
                            Text(
                                text = if (isSent) "Sent" else "Waiting",
                                style = MaterialTheme.typography.labelSmall,
                                color = if (isSent) Orange700 else MaterialTheme.colorScheme.onSurfaceVariant,
                                fontWeight = FontWeight.SemiBold,
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun DuckPaySettingsScreen(
    settings: DuckPaySettingsManager,
    forwardingEnabled: Boolean,
    onToggleForwarding: (Boolean) -> Unit,
    resumeTick: Int,
    onUnlinked: () -> Unit,
) {
    val context = LocalContext.current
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

    val notifPermLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission(),
    ) {
        localTick += 1
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Text(
                text = "Settings",
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.SemiBold,
            )
        }

        item {
            Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                    SettingsToggleRow(
                        title = "Payment Forwarding",
                        subtitle = if (forwardingEnabled) "Active" else "Paused",
                        checked = forwardingEnabled,
                        onCheckedChange = onToggleForwarding,
                    )
                    SettingsToggleRow(
                        title = "24/7 Keep-Alive Service",
                        subtitle = "Keep running in background",
                        checked = keepAlive,
                        onCheckedChange = { enabled ->
                            keepAlive = enabled
                            if (enabled) DuckPayForegroundService.start(context)
                            else DuckPayForegroundService.stop(context)
                        },
                    )
                    SettingsToggleRow(
                        title = "Notification Access",
                        subtitle = if (notifAccess) "Granted" else "Required",
                        checked = notifAccess,
                        onCheckedChange = { OemAutostartHelper.openNotificationListenerSettings(context) },
                    )
                    SettingsToggleRow(
                        title = "Unrestricted Battery",
                        subtitle = if (batteryUnrestricted) "Granted" else "Tap to allow background use",
                        checked = batteryUnrestricted,
                        onCheckedChange = { requestIgnoreBatteryOptimizations(context) },
                    )
                    SettingsToggleRow(
                        title = "App Notifications",
                        subtitle = if (pushPermGranted) "Granted" else "Required for keep-alive",
                        checked = pushPermGranted,
                        onCheckedChange = {
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !pushPermGranted) {
                                notifPermLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                            }
                        },
                    )
                }
            }
        }

        item {
            OutlinedButton(
                onClick = {
                    settings.clearPairing()
                    onUnlinked()
                },
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text("Unlink Device", color = MaterialTheme.colorScheme.error)
            }
        }
    }
}

@Composable
private fun SettingsToggleRow(
    title: String,
    subtitle: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(title, fontWeight = FontWeight.Medium)
            Text(
                subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        Switch(checked = checked, onCheckedChange = onCheckedChange)
    }
}

@Composable
private fun DuckPayLinkDeviceCard(
    settings: DuckPaySettingsManager,
    onLinked: () -> Unit,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var activeCode by remember { mutableStateOf<String?>(null) }
    var pollToken by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf<String?>(null) }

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

    Card(
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text("Link Device", fontWeight = FontWeight.SemiBold)
            Text(
                if (settings.accountEmail.isNotBlank()) "Linked: ${settings.accountEmail}"
                else "Get a 6-character code or scan the QR code from DuckPay web dashboard.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )

            activeCode?.let { code ->
                Card(
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(
                        modifier = Modifier.fillMaxWidth().padding(14.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Text(
                            text = code,
                            style = MaterialTheme.typography.headlineMedium,
                            fontFamily = FontFamily.Monospace,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onPrimaryContainer,
                        )
                        Text(
                            text = "Enter this code in Dashboard → Add device",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onPrimaryContainer,
                        )
                    }
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    enabled = !busy,
                    modifier = Modifier.weight(1f),
                    onClick = {
                        busy = true
                        message = "Requesting pairing code..."
                        scope.launch {
                            DuckPayPairingClient.startCodePairing(settings.apiBaseUrl)
                                .onSuccess {
                                    activeCode = it.displayCode
                                    pollToken = it.pollToken
                                    message = "Waiting for approval in browser..."
                                }
                                .onFailure {
                                    message = it.message ?: "Could not start pairing"
                                }
                            busy = false
                        }
                    },
                ) {
                    Text(if (activeCode != null) "New code" else "Get code")
                }

                OutlinedButton(
                    enabled = !busy,
                    modifier = Modifier.weight(1f),
                    onClick = {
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
                    },
                ) {
                    Text("Scan QR")
                }
            }

            message?.let {
                Text(
                    text = it,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
    }
}

@Preview(showBackground = true, name = "DuckPay Home — Light")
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
                Text(
                    text = "DuckPay",
                    style = MaterialTheme.typography.headlineMedium,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.primary,
                )
                Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column {
                            Text("Forwarding Active", fontWeight = FontWeight.Medium)
                            Text(
                                "Watching 4 wallets · 24/7 service on",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        Switch(checked = true, onCheckedChange = {})
                    }
                }
            }
        }
    }
}

@Preview(showBackground = true, uiMode = Configuration.UI_MODE_NIGHT_YES, name = "DuckPay Home — Dark")
@Composable
private fun DuckPayPreviewDark() {
    TextbeeTheme(darkTheme = true) {
        DuckPayPreviewLight()
    }
}
