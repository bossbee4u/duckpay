Roopay — Implemented Features, Screens & Core Details
Snapshot of the current Roopay Android project and Firebase backend implementation in this workspace.
1. Overview & App Identity
Field	Value
App Name	Roopay
Description	Instant Android Payment Notification Forwarder for Pakistani Wallets with Anti-Hijacking Guard
Application ID	com.aistudio.numacollector.pkpay
Namespace	com.example
Version	1.0.0 (versionCode = 1)
SDK Targets	minSdk = 26, targetSdk = 36, compileSdk = 36.1
JVM / UI	Java 11, Kotlin 2.2.10, Jetpack Compose (Material 3 base with iOS Settings design language)
Firebase Project ID	gen-lang-client-0774815329
Named Firestore Database	ai-studio-android-roopay-52f9203c-6991-4f21-b52e-763900456f46
Launch Login Gate	Disabled (REQUIRE_LOGIN_ON_LAUNCH = false in MainActivity.kt) so all screens can be opened and customized without signing in
Current Operational Notes
Preview / Customization Mode: Cold launch skips AuthScreen and enters the 4-tab main shell directly (Home, Wallets, Settings, Admin). GatewayViewModel is only initialized when Firebase.auth.currentUser != null. Flip REQUIRE_LOGIN_ON_LAUNCH back to true in MainActivity.kt to restore mandatory Google Sign-In on launch.
Cloud Functions Deployment: The TypeScript Cloud Functions backend under /functions is implemented and locally tested, not auto-deployed by AI Studio. cloudApiBaseUrl defaults to "".
Authentication Method: Real Google Sign-In via Jetpack CredentialManager (GetSignInWithGoogleOption). Anonymous auth and email/password auth are not used.
2. Navigation & Screens
The app uses a swipeable HorizontalPager with beyondViewportPageCount = 0 and an isolated bottom tab bar (IosBottomTabBar). All screens avoid top app bars and extra in-app logos for a clean iOS Settings layout.
Tab Index	Tab	Screen File	Visibility
0	Home	HomeScreen.kt	Always
1	Wallets	AppSelectorScreen.kt	Always
2	Settings	SettingsScreen.kt	Always
3	Admin	AdminHubScreen.kt	Admins or signed-out preview mode
Overlay	Auth	AuthScreen.kt	Bypassed on launch; used when REQUIRE_LOGIN_ON_LAUNCH = true
Overlay	License Activation	LicenseActivationScreen.kt	Opened from Settings → Activate License, or initial gate for signed-in non-admin users without an active merchant/license
Screen-by-Screen Breakdown
2.1 AuthScreen.kt (Login Overlay)
White edge-to-edge canvas with layered organic emerald wave accents (#00D66B, #00B248, #008F4C).
Title "Login" and subtitle "Please sign in to continue.".
Elevated Google Account card with VERIFIED ACCESS / ROOPAY row.
Primary gradient pill button (btn_google_sign_in, "LOGIN →") launching GoogleAuthHelper (CredentialManager).
Footer: "Secured by Roopay".
2.2 LicenseActivationScreen.kt (License Overlay)
Account avatar card showing active Google user (or "Local Mode" / "Not Signed In" when signed out).
LICENSE grouped form:
License key input (input_license_key, format RP-LIVE-XXXX-XXXX-XXXX)
Business name input (input_business_name)
Activate button (btn_activate_license)
Dismissible status/error banner.
Quick action rows: Admin Hub (when admin), Direct Webhook Mode (continue locally), and Sign Out (when signed in).
When gatewayViewModel == null (signed out), displays a prompt to sign in with Google in Settings for cloud actions.
2.3 HomeScreen.kt (Tab 0 — Dashboard)
Profile Card: Circular initial/person avatar, business name or deviceId, role/tier/email subtitle, Sync Status row with attention count badge, and Admin Hub shortcut (when admin or signed out).
Attention Banners: Shown only when Notification Access or Background Activity (battery optimization exemption) needs action.
System Toggle Group:
Forwarding (master forwarding toggle)
Notification Access (deep-links to system Notification Listener settings)
24/7 Service (CollectorForegroundService toggle)
Screen-Off Run (wake-lock / background survival)
Keep Screen Awake
WEBHOOK Group: Selected Wallets count, Endpoint domain (numastore.pro), and Test Webhook Ping.
DEVICE Group: Battery level, hardware model, and Forwarded ratio (success / total).
ACTIVITY Group: Virtualized LazyColumn showing up to the 15 most recent Room alert_logs entries with status badges (Dual OK, Cloud OK, 200 OK, Failed) and a Clear History action.
2.4 AppSelectorScreen.kt (Tab 1 — Wallet & App Filter)
Pill search bar (input_search_apps) filtering installed apps.
Presets Group:
Pakistani Wallets one-tap auto-select (Easypaisa, JazzCash, SadaPay, NayaPay)
Add Bank Package dialog for adding custom package names validated through SecurityGuards
Virtualized Sections (LazyColumn + iosGroupedItem):
ALLOWED — currently monitored wallet/bank apps
INSTALLED — other selectable launcher apps
BLOCKED — anti-hijacking protected messaging/OTP/authenticator apps (forced disabled)
Monogram badges (EP, JC, SP, NP, or app initial) and custom IosSwitch toggles.
2.5 SettingsScreen.kt (Tab 2 — Endpoint, Heartbeat & Cloud)
ENDPOINT Group:
Webhook URL (input_webhook_url, HTTPS-validated)
Device Bearer Token (input_device_token, masked with show/hide toggle)
Device ID (input_device_id)
Save Settings action
HEARTBEAT Group:
Segmented interval selector (15m, 30m, 1h, Off)
Test Webhook Ping with dismissible result banner
OPTIMIZATION Group:
Battery Optimization status & exemption launcher
itel & Transsion Setup guide dialog + Open Settings via OemAutostartHelper
CLOUD & API Group:
When signed in: Role row, Direct Webhook toggle, Cloud Sync toggle, License Key, Business Name, Outbound Webhook URL, Cloud API Base URL, Save Cloud Config, API Key rotation with tap-to-copy, Signed Test Webhook (HMAC-SHA256), Unlink Terminal, and status banner.
When signed out: Sign in with Google (btn_settings_google_sign_in) and Activate License (btn_settings_activate_license).
Footer Actions: Reset to Defaults, and Sign Out (when signed in).
2.6 AdminHubScreen.kt (Tab 3 — Admin Console)
Telemetry Overview: Active Licenses, Unclaimed / Revoked, and Parser Rules (Sync Defaults).
Dismissible status banner and Last Minted card with copy & share actions.
MINT LICENSE Form: Tier segmented control (STARTER / PRO / ENTERPRISE), Validity (30d / 90d / 1y), Terminals (1 / 3 / 10), Note input, and Generate License Key button.
ADMINS Delegation: Email input (input_admin_email), Grant Admin button (btn_grant_admin), and list of owner/admin/revoked accounts.
LICENSES Browser: Search bar + status filter segmented control + virtualized license list + modal inspector supporting +30d / +90d / +365d extend, paired device unbind, copy key, and revoke.
When signed out (gatewayViewModel == null), displays a local notice prompting Google Sign-In in Settings for live cloud operations.
3. Design System & Performance Optimizations
iOS Settings Aesthetic (Color.kt, Theme.kt, IosComponents.kt)
Surfaces: Grouped background #F2F2F7, card surface #FFFFFF with 20.dp rounded corners, hairline dividers #E5E5EA, search pill #E3E3E8, secondary text #8E8E93.
Accents: Green toggles #34C759, primary blue #007AFF, orange #FF9500, red #FF3B30, purple #AF52DE, teal #30B0C7, indigo #5856D6, yellow #FFCC00.
Reusable Components (IosComponents.kt): IosSectionHeader, IosSectionFooter, IosSection, iosGroupedItem, IosIconBadge, IosSwitch, IosSegmentedControl, IosRow, IosToggleRow, IosActionRow, IosInputRow, IosSearchBar.
Anti-Lag & Smoothness Architecture
HorizontalPager uses beyondViewportPageCount = 0 so off-screen tabs aren't kept composed unnecessarily.
Tab taps use pagerState.scrollToPage(...) for instant switching (swipe gesture remains enabled).
IosBottomTabBar is isolated to minimize full-shell recompositions; BackHandler uses derivedStateOf.
IosSwitch (51.dp × 31.dp) draws via animateFloatAsState, drawBehind, graphicsLayer { translationX }, and hairline border (avoiding layout-pass offset and shadow() RenderNode overhead). IosSegmentedControl avoids shadow().
HomeScreen, AppSelectorScreen, and AdminHubScreen use keyed LazyColumn itemsIndexed with contentType and Modifier.iosGroupedItem(index, totalCount) instead of eager forEachIndexed inside a single Column.
filteredApps partitions and alertLogs.take(15) are memoized.
MainViewModel initializes _deviceToken as "" and offloads KeyStore decryption, status refresh, foreground service start, heartbeat scheduling, and settings persistence to Dispatchers.IO.
CollectorForegroundService schedules WatchdogManager alarms on serviceScope (Dispatchers.IO).
Theme.kt updates system bar styling via LaunchedEffect(view, darkTheme) instead of SideEffect.
Cold launch no longer auto-opens the system battery-optimization modal dialog.
4. Core Features & Data Flows
4.1 Notification Capture & Anti-Hijacking Guard (PaymentNotificationListener.kt, SecurityGuards.kt)
Checks the package against SecurityGuards before reading notification extras.
17 Hardcoded Blocked Packages: WhatsApp, WhatsApp Business, Telegram, Telegram Web, Signal, Messenger, Messenger Lite, Google Messages, Samsung Messages, AOSP MMS, Google Authenticator, Microsoft Authenticator, Duo, Authy, Viber, Discord, Skype.
Blocked Substring Guards: whatsapp, telegram, authenticator, securesms, mms, .messaging.
4 Preset Pakistani Wallets:
Easypaisa (pk.com.telenor.phoenix)
JazzCash (com.techlogix.mobilinkcustomer)
SadaPay (com.sadapay.app)
NayaPay (com.nayapay.app)
4.2 Dynamic Regex Parser Engine (ParserEngine.kt)
Ships with 8 bundled default rules: easypaisa, jazzcash, sadapay, nayapay, hbl, mcb, alfalah, meezan.
Merges updated rules synced from Firestore /parser_rules.
Extracts amount, transactionId, and senderName:
PARSED when amount > 0 and a transaction ID is matched.
NEEDS_CLOUD_PARSE with fallback ID RAW_<sha256-16> otherwise.
Generates deterministic Firestore document IDs: <provider>_<finalTxId> (capped at 120 chars).
4.3 Dual-Mode Forwarding (WebhookClient.kt, CloudFunctionsClient.kt)
Direct Webhook Mode: HTTPS POST to configured endpoint with Authorization: Bearer <token>, x-device-token, and User-Agent: Roopay/1.0.0 (...). Uses OkHttp (8s/10s/10s timeouts) with 3 attempts and 800ms retry delay.
Firestore Cloud Sync: Active only when isCloudSyncEnabled && Firebase.auth.currentUser != null && merchantId.isNotBlank().
Idempotent upsert to merchants/{merchantId}/transactions/{txDocId} (skips overwrite if existing status == CLAIMED).
Terminal heartbeat update to merchants/{merchantId}/terminals/{deviceId}.
Signed Test Webhook: Sends HMAC-SHA256 headers (X-Roopay-Event, X-Roopay-Timestamp, X-Roopay-Signature) signing <timestamp>.<rawBody>.
Client-Side Admin Fallbacks (CloudFunctionsClient): When cloudApiBaseUrl is empty, admins can activate licenses directly in Firestore, and API key rotation falls back to local key generation + merchant metadata update.
4.4 24/7 Background Survival & OEM Autostart
CollectorForegroundService (foregroundServiceType="specialUse") keeps the collector alive.
BootReceiver restarts monitoring on BOOT_COMPLETED, MY_PACKAGE_REPLACED, QUICKBOOT_POWERON, HTC quickboot, ACTION_POWER_CONNECTED, and ACTION_POWER_DISCONNECTED.
WatchdogManager / WatchdogReceiver schedules RTC_WAKEUP setAndAllowWhileIdle alarms (request code 8801).
HeartbeatWorker (numa_heartbeat_periodic_work) runs periodically (>= 15m) with CONNECTED network constraint.
RetryForwardWorker (numa_retry_forward_work) retries unsynced records (up to 3 attempts, 1m exponential backoff).
OemAutostartHelper.kt opens vendor battery/autostart screens for Transsion (itel / Infinix / Tecno Phone Master), Xiaomi/Redmi, Samsung, Huawei/Honor, Oppo/Realme, and Vivo/iQOO, with fallback to App Details.
4.5 Local Storage & Encryption
EncryptedSettingsManager.kt: SharedPreferences (numa_collector_prefs) storing configuration and an Android KeyStore AES-256-GCM encrypted device Bearer token (plain_fallback if KeyStore is unavailable).
Auto-heals legacy numastore.com URLs to numastore.pro.
Default webhook: https://numastore.pro/api/inbound/easypaisa.
Default device token: pre-configured masked placeholder (numa_dev_*** — stored as DEFAULT_DEVICE_TOKEN in EncryptedSettingsManager.kt).
Default device ID: itel-collector-01 (or hardware model slug when unset).
Default heartbeat: 15 min. Default selected packages: Easypaisa + JazzCash.
Room Database (AppDatabase.kt, numa_collector.db, v2):
Single table alert_logs (21 columns), indexed on postedAt, isSynced, and firestoreSynced.
Includes MIGRATION_1_2 with destructive migration fallback.
AlertLogDao caps recent flow queries at 100 rows and retry batches at 25 rows.
5. Authentication, Admin Delegation & Firestore
Bootstrapped Admins
Verified Google email required in rules, functions, and app logic:
filmipovdomains@gmail.com
pikahd100@gmail.com
Firestore Collections & Access Model (firebase-blueprint.json, firestore.rules)
Default-deny root rule, strict hasAll / hasOnly field validation, server timestamp bounds (<= request.time), immutable field checks (createdAt, ownerUid, licenseKey, merchantId, deviceId), and ownerUid == request.auth.uid scoping.
Collection	Purpose	Access
/system_admins/{email}	Delegated admin roles & revocation state	Bootstrapped/active verified admins
/parser_rules/{provider}	Remote regex rules merged into ParserEngine	Read authenticated; write admin
/licenses/{licenseKey}	Tier, validity, terminal quota, binding & status	Admin full control; owner read/claim rules
/merchants/{merchantId}	Merchant profile, outbound webhook & metadata	Owner or admin
/merchants/{merchantId}/terminals/{terminalId}	Paired devices & heartbeat status	Owner or admin
/merchants/{merchantId}/transactions/{txDocId}	Captured/parsed payments & claim status	Owner or admin (no overwrite once CLAIMED)
/api_keys_index/{keyHash}	SHA-256 hash lookup for merchant API keys	Server-only (client read & write denied)
Local Firebase Emulators (firebase.json)
Firestore: 127.0.0.1:8085
Auth: 127.0.0.1:9099
Emulator UI: Disabled
6. Cloud Functions v2 API Reference (functions/src/index.ts, us-central1)
Admin Endpoints (requireAdmin)
POST /v1/admin/licenses/generate — Mint new license keys
GET /v1/admin/licenses — List licenses
POST /v1/admin/licenses/extend — Extend license expiration
POST /v1/admin/licenses/unbind-device — Unbind paired device
POST /v1/admin/licenses/revoke — Revoke license
GET /v1/admin/telemetry — Aggregate telemetry
User / Merchant Endpoints (requireFirebaseUser)
POST /v1/license/activate — Claim and activate a license
POST /v1/terminal/heartbeat — Update terminal online status
POST /v1/merchant/api-keys/rotate — Issue new rp_live_sec_... key and store SHA-256 hash in /api_keys_index
POST /v1/merchant/webhook/test — Dispatch signed HMAC-SHA256 test webhook
Merchant API Key Endpoints (requireMerchantApiKey)
POST /v1/payments/verify — Atomic double-spend claim transaction (200 claimed, 404 not found, 409 already claimed, 422 invalid/unmatched)
GET /v1/payments/check — Read-only payment status lookup
Firestore Trigger
onTransactionCreated (merchants/{merchantId}/transactions/{txDocId}):
Runs fallback regex parser if status is NEEDS_CLOUD_PARSE → updates to CLOUD_PARSED.
Dispatches outbound HMAC-SHA256 webhook (payment.captured) with 3 attempts and exponential backoff (1s, 2s).
7. Android Manifest Permissions & Components
Permissions (Least-Privilege — 9 Total)
INTERNET
ACCESS_NETWORK_STATE
ACCESS_WIFI_STATE
WAKE_LOCK
FOREGROUND_SERVICE
FOREGROUND_SERVICE_SPECIAL_USE
RECEIVE_BOOT_COMPLETED
REQUEST_IGNORE_BATTERY_OPTIMIZATIONS
POST_NOTIFICATIONS
Zero SMS, Contacts, Storage, Camera, Microphone, or Accessibility permissions.
Package Visibility <queries>
pk.com.telenor.phoenix, com.techlogix.mobilinkcustomer, com.sadapay.app, com.nayapay.app, com.hbl.mobilebanking, com.mcb.mobilebanking, com.bankalfalah.alfa, com.softech.shajar, com.finja.customer, plus standard launcher intent.
Registered Services & Receivers
PaymentNotificationListener (BIND_NOTIFICATION_LISTENER_SERVICE)
CollectorForegroundService (foregroundServiceType="specialUse")
BootReceiver (boot, package replace, quickboot, power connect/disconnect)
WatchdogReceiver (AlarmManager watchdog)
8. Tech Stack & Dependency Versions
Android (gradle/libs.versions.toml)
AGP: 9.1.1 | Kotlin: 2.2.10 | KSP: 2.3.5
Jetpack Compose BOM: 2024.09.00 | Activity Compose: 1.10.1 | Lifecycle: 2.8.7 | Core KTX: 1.18.0
Room: 2.7.0 | WorkManager: 2.9.1 | Coroutines: 1.10.2
Firebase BoM: 34.17.0 | Google Services Plugin: 4.5.0 | Secrets Plugin: 2.0.1
Credentials: 1.5.0 | GoogleId: 1.1.1
Retrofit: 2.12.0 | OkHttp: 4.10.0 | Moshi: 1.15.2
Testing: JUnit 4.13.2, Robolectric 4.16.1
Cloud Functions (functions/package.json)
Package: roopay-functions 1.0.0 (Node 20, TypeScript ^5.5.4)
Deps: firebase-admin ^12.5.0, firebase-functions ^5.1.1, express ^4.19.2, crypto-js ^4.2.0
9. Verification Summary
Android Build: compile_applet — passed.
Unit & Robolectric Tests: ParserAndMigrationTest, SettingsManagerTest, SecurityGuardsTest, NumaCollectorRobolectricTest — 19/19 passed.
Firestore Rules Tests: firestore.test.js — 7/7 passed (rules deployed to gen-lang-client-0774815329); *Rule* tests — 3/3 passed.
Cloud Functions Tests: functions/test/core.test.js — 2/2 passed.
Auth Hygiene Scan: Zero matches in app/src/main/ for signInAnonymously, signInWithEmailAndPassword, .apps.googleusercontent.com, Firebase.firestore, or FirebaseFirestore.getInstance().