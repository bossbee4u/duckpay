package com.vernu.sms.duckpay

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.os.BatteryManager
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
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
import androidx.compose.runtime.LaunchedEffect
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
    WALLETS("Wallets", Icons.Default.AccountBalanceWallet),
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

        // Seed dev/prod BuildConfig API URL on first launch when unset.
        val prefs = getSharedPreferences("duckpay_collector_prefs", Context.MODE_PRIVATE)
        if (!prefs.contains("api_base_url")) {
            settings.apiBaseUrl = BuildConfig.API_BASE_URL.trimEnd('/')
        }

        setContent {
            TextbeeTheme {
                DuckPayShell(
                    settings = settings,
                    logStore = logStore,
                    resumeTick = resumeTick,
                )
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
private fun DuckPayShell(
    settings: DuckPaySettingsManager,
    logStore: DuckPayActivityLogStore,
    resumeTick: Int,
) {
    var activeTab by remember { mutableStateOf(DuckPayTab.HOME) }
    var forwardingEnabled by remember { mutableStateOf(settings.forwardingEnabled) }
    var selectedPackages by remember { mutableStateOf(settings.selectedPackages) }
    var logs by remember { mutableStateOf(logStore.getRecent(15)) }

    LaunchedEffect(resumeTick, activeTab) {
        logs = logStore.getRecent(15)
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

                DuckPayTab.WALLETS -> DuckPayWalletsScreen(
                    selectedPackages = selectedPackages,
                    onTogglePackage = { pkg, enabled ->
                        if (SecurityGuards.isBlocked(pkg)) return@DuckPayWalletsScreen
                        val next = if (enabled) selectedPackages + pkg else selectedPackages - pkg
                        selectedPackages = next
                        settings.selectedPackages = next
                    },
                    onSelectPakistaniPresets = {
                        val all = SecurityGuards.PRESET_PAKISTANI_WALLETS.map { it.packageName }.toSet()
                        val next = selectedPackages + all
                        selectedPackages = next
                        settings.selectedPackages = next
                    },
                    onAddCustomPackage = { raw ->
                        if (!SecurityGuards.isValidCustomPackage(raw)) return@DuckPayWalletsScreen false
                        val next = selectedPackages + raw.trim().lowercase(Locale.US)
                        selectedPackages = next
                        settings.selectedPackages = next
                        true
                    },
                )

                DuckPayTab.SETTINGS -> DuckPaySettingsScreen(settings = settings)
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
    val ignoringBattery = remember(resumeTick) { isIgnoringBatteryOptimizations(context) }
    val batteryPct = remember(resumeTick) { getBatteryPercent(context) }
    val hasDeviceKey = remember(resumeTick) { settings.getDeviceKey().isNotBlank() }
    var keepAlive by remember { mutableStateOf(settings.forwardingEnabled) }
    var pingStatus by remember { mutableStateOf<String?>(null) }
    var pinging by remember { mutableStateOf(false) }

    val okCount = remember(logs) { logs.count { it.badge.contains("OK") } }
    val fmt = remember { SimpleDateFormat("HH:mm:ss", Locale.getDefault()) }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Text(
                text = "DuckPay",
                style = MaterialTheme.typography.headlineMedium,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.primary,
            )
            Text(
                text = "Payment Notification Collector · ${Build.MODEL}",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }

        if (!hasNotifAccess) {
            item {
                Card(
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("Notification Access Required", fontWeight = FontWeight.SemiBold)
                        Text(
                            "Grant Notification Access to DuckPay so it can capture Easypaisa, JazzCash, SadaPay, and NayaPay alerts.",
                            style = MaterialTheme.typography.bodySmall,
                        )
                        Button(onClick = { OemAutostartHelper.openNotificationListenerSettings(context) }) {
                            Text("Enable Notification Access")
                        }
                    }
                }
            }
        }

        if (!hasDeviceKey) {
            item {
                DuckPayLinkDeviceCard(
                    settings = settings,
                    onLinked = {
                        pingStatus = "Device linked! Ready to forward payments."
                    },
                )
            }
        }

        item {
            Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column {
                            Text("Forwarding Active", fontWeight = FontWeight.Medium)
                            Text(
                                if (forwardingEnabled) "Watching $selectedCount wallet(s)" else "Paused",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        Switch(checked = forwardingEnabled, onCheckedChange = onToggleForwarding)
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column {
                            Text("24/7 Keep-Alive Service", fontWeight = FontWeight.Medium)
                            Text(
                                "Prevents OEM battery killers from stopping capture",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        Switch(
                            checked = keepAlive,
                            onCheckedChange = { enabled ->
                                keepAlive = enabled
                                if (enabled) DuckPayForegroundService.start(context)
                                else DuckPayForegroundService.stop(context)
                            },
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text("Battery / Forwarded", style = MaterialTheme.typography.bodyMedium)
                        Text(
                            "${if (batteryPct >= 0) "$batteryPct%" else "—"} · $okCount / ${logs.size} OK",
                            style = MaterialTheme.typography.bodyMedium,
                            fontWeight = FontWeight.Medium,
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text("Notification Access", style = MaterialTheme.typography.bodyMedium)
                        Text(
                            if (hasNotifAccess) "Granted" else "Missing",
                            color = if (hasNotifAccess) StatusColors.success else StatusColors.error,
                            fontWeight = FontWeight.Medium,
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text("Background Battery", style = MaterialTheme.typography.bodyMedium)
                        Text(
                            if (ignoringBattery) "Unrestricted" else "Restricted",
                            color = if (ignoringBattery) StatusColors.success else StatusColors.warning,
                            fontWeight = FontWeight.Medium,
                        )
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(
                            onClick = { OemAutostartHelper.openVendorSettings(context) },
                            modifier = Modifier.weight(1f),
                        ) {
                            Text("Battery Setup")
                        }
                        Button(
                            enabled = !pinging,
                            onClick = {
                                pinging = true
                                pingStatus = "Pinging server..."
                                scope.launch {
                                    val (_, msg) = sendHeartbeatPing(
                                        settings.apiBaseUrl,
                                        settings.getDeviceKey(),
                                        settings.deviceId,
                                    )
                                    pingStatus = msg
                                    pinging = false
                                }
                            },
                            modifier = Modifier.weight(1f),
                        ) {
                            Text("Test Ping")
                        }
                    }

                    pingStatus?.let {
                        Text(
                            text = it,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
        }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("Recent Activity", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                if (logs.isNotEmpty()) {
                    TextButton(onClick = onClearLogs) { Text("Clear") }
                }
            }
        }

        if (logs.isEmpty()) {
            item {
                Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
                    Text(
                        text = "No payments captured yet. Once Notification Access & Device Key are set, incoming wallet payments appear here.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.padding(16.dp),
                    )
                }
            }
        } else {
            items(logs) { entry ->
                Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(14.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "${entry.provider.uppercase()} · ${entry.amount?.let { "Rs. $it" } ?: "Unparsed"}",
                                fontWeight = FontWeight.Medium,
                            )
                            Text(
                                text = "${entry.transactionId} · ${fmt.format(Date(entry.postedAtMillis))}",
                                style = MaterialTheme.typography.bodySmall,
                                fontFamily = FontFamily.Monospace,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        Text(
                            text = entry.badge,
                            style = MaterialTheme.typography.labelMedium,
                            color = if (entry.badge.contains("OK")) StatusColors.success else StatusColors.error,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun DuckPaySettingsScreen(settings: DuckPaySettingsManager) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var apiBaseUrl by remember { mutableStateOf(settings.apiBaseUrl) }
    var deviceKey by remember { mutableStateOf(settings.getDeviceKey()) }
    var showKey by remember { mutableStateOf(false) }
    var deviceId by remember { mutableStateOf(settings.deviceId) }
    var cloudSync by remember { mutableStateOf(settings.cloudSyncEnabled) }
    var directEnabled by remember { mutableStateOf(settings.directWebhookEnabled) }
    var directUrl by remember { mutableStateOf(settings.directWebhookUrl) }
    var directToken by remember { mutableStateOf(settings.getDirectWebhookToken()) }
    var statusMessage by remember { mutableStateOf<String?>(null) }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Text("Settings", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.SemiBold)
            Text(
                "Pair this device with a 6-character code or QR code from your DuckPay dashboard.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }

        item {
            DuckPayLinkDeviceCard(
                settings = settings,
                onLinked = {
                    apiBaseUrl = settings.apiBaseUrl
                    deviceKey = settings.getDeviceKey()
                    deviceId = settings.deviceId
                    statusMessage = "Linked successfully!"
                },
            )
        }

        item {
            Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Cloud Sync (Recommended)", fontWeight = FontWeight.SemiBold)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text("Sync to DuckPay API")
                        Switch(checked = cloudSync, onCheckedChange = { cloudSync = it })
                    }
                    OutlinedTextField(
                        value = apiBaseUrl,
                        onValueChange = { apiBaseUrl = it },
                        label = { Text("API Base URL") },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                    )
                    OutlinedTextField(
                        value = deviceKey,
                        onValueChange = { deviceKey = it },
                        label = { Text("Device Key (dp_dev_*)") },
                        visualTransformation = if (showKey) VisualTransformation.None else PasswordVisualTransformation(),
                        trailingIcon = {
                            TextButton(onClick = { showKey = !showKey }) {
                                Text(if (showKey) "Hide" else "Show")
                            }
                        },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                    )
                    OutlinedTextField(
                        value = deviceId,
                        onValueChange = { deviceId = it },
                        label = { Text("Device ID") },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                    )
                }
            }
        }

        item {
            Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Direct Webhook (Optional)", fontWeight = FontWeight.SemiBold)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text("Enable Direct POST")
                        Switch(checked = directEnabled, onCheckedChange = { directEnabled = it })
                    }
                    if (directEnabled) {
                        OutlinedTextField(
                            value = directUrl,
                            onValueChange = { directUrl = it },
                            label = { Text("Webhook URL (https://...)") },
                            modifier = Modifier.fillMaxWidth(),
                            singleLine = true,
                        )
                        OutlinedTextField(
                            value = directToken,
                            onValueChange = { directToken = it },
                            label = { Text("Bearer Token (optional)") },
                            visualTransformation = PasswordVisualTransformation(),
                            modifier = Modifier.fillMaxWidth(),
                            singleLine = true,
                        )
                    }
                }
            }
        }

        item {
            Button(
                onClick = {
                    settings.apiBaseUrl = apiBaseUrl.trim()
                    settings.setDeviceKey(deviceKey.trim())
                    settings.deviceId = deviceId.trim()
                    settings.cloudSyncEnabled = cloudSync
                    settings.directWebhookEnabled = directEnabled
                    settings.directWebhookUrl = directUrl.trim()
                    settings.setDirectWebhookToken(directToken.trim())
                    statusMessage = "Saved securely (KeyStore AES-256-GCM)."
                    scope.launch {
                        val (ok, msg) = sendHeartbeatPing(
                            settings.apiBaseUrl,
                            settings.getDeviceKey(),
                            settings.deviceId,
                        )
                        statusMessage = if (ok) "Saved · $msg" else "Saved · $msg"
                    }
                },
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text("Save & Test Connection")
            }

            Spacer(modifier = Modifier.height(6.dp))

            OutlinedButton(
                onClick = { OemAutostartHelper.openNotificationListenerSettings(context) },
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text("Open Notification Access Settings")
            }

            OutlinedButton(
                onClick = { OemAutostartHelper.openVendorSettings(context) },
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text("Open Battery / Autostart Settings")
            }

            statusMessage?.let {
                Text(
                    text = it,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(top = 6.dp),
                )
            }
        }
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
