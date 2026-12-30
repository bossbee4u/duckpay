# DuckPay Migration Plan

> Incremental, checkpoint-driven migration from the imported **textbee** Android SMS Gateway codebase to **DuckPay** — an instant Android Payment Notification Forwarder for Pakistani wallets with Anti-Hijacking Guard.

**Rule:** Never migrate everything at once. Every phase ends with a passing build/test checkpoint before proceeding or deleting legacy code.

---

## Locked-In Architecture & Product Decisions

| Area | Decision |
|---|---|
| **Brand & Theme** | **DuckPay** (`duckpay.com`, `com.duckpay.app`, `DP-LIVE-XXXX-XXXX-XXXX` licenses, `X-DuckPay-Signature`). Keep the exact current UI, theme, and colors in both `web/` and `android/`. **Never use Numa/Roopay green icons or emerald accents anywhere.** |
| **Backend & DB** | Keep **NestJS + MongoDB Atlas + Redis** (`api/`). No Firebase Firestore or Cloud Functions required. |
| **Product Pivot** | **100% Payment Notification Forwarder.** Remove all SMS send/receive, bulk CSV, SIM selection, SMS permissions, and Polar.sh billing. |
| **Dual Key Separation (Least Privilege)** | **Two distinct key types:** (1) **Read-only Store API Keys** (`dp_live_sec_*` / `dp_read_*`) for store transaction verification ONLY — cannot ingest payments or manage devices; (2) **Device Keys** (`dp_dev_*`) created ONLY when linking an Android phone — can ingest payment notifications, send heartbeats, and fetch parser rules, cannot read transaction history. |
| **Read-Only Store Verification API** | DuckPay stores captured transactions and exposes **strictly read-only** verification (no `CLAIMED` mutation inside DuckPay; stores manage order deduplication in their own DB). Multi-signal matching handles differing sender/receiver app TxIDs: returns `verified: true` when **(a)** `transactionId` + `amount` match (`exact_trx_id_amount`), **OR (b)** `amount` + `senderName` + `date/time` window match (`amount_name_time`). |
| **Optional Dual-Side Webhooks** | Webhooks are optional (stores can use API-only, webhook-only, or both). When configured, `payment.captured` fires immediately when a transaction is parsed (HMAC-SHA256 `X-DuckPay-Event`, `X-DuckPay-Timestamp`, `X-DuckPay-Signature` + Bull/Redis retries). Unparsed notifications (`NEEDS_CLOUD_PARSE`) stay out of webhooks and appear in dashboard as **Needs Review**. |
| **Free vs Pro Quotas & `QUOTA_LOCKED`** | **Free:** 1 collector device, 50 captured transactions/month, rate-limited read-only API calls (`30 req/min`). **Pro / Starter / Enterprise (`DP-LIVE-*`):** 3–10 devices, unlimited captured transactions, higher API rate limits (`300 req/min`), HMAC webhooks + priority support. Transactions #51+ on Free are **stored safely as `QUOTA_LOCKED`** (hidden from API/webhooks until the user activates a Pro license, which unlocks them immediately). |
| **Dashboard Setup & AI Agent Prompt** | Customize the existing `get-started/` setup section on `/dashboard` (`Create Store API Key → Link Android Device → Receive First Transaction → Optional Webhook`), plus a **1-click "Copy AI Agent Setup Prompt"** tailored for **Antigravity, Cursor, Claude Code, Codex**, etc. |
| **Auth & Pairing** | Keep existing Email/Password + Google OAuth + JWT/NextAuth for web, and short-code **Device Link** (+ optional device key) for pairing Android phones. |
| **Admin Hub** | **Web Dashboard only.** Reuse existing `UserRole` (`ADMIN` / `REGULAR`) with `BOOTSTRAP_ADMIN_EMAILS` env var (no hardcoded personal emails). Keep Android lean as a collector app. |
| **Wallets & Guard** | 4 preset Pakistani wallets (Easypaisa, JazzCash, SadaPay, NayaPay), 8 bundled bank regex rules (+ HBL, MCB, Alfalah, Meezan) merged with MongoDB `parser_rules`, and Anti-Hijacking Guard (17 blocked packages + 6 blocked substrings). |
| **Android Permissions** | Least-privilege only (9 permissions + `BIND_NOTIFICATION_LISTENER_SERVICE` + package `<queries>`). Zero SMS, Contacts, Storage, Camera, Microphone, or Accessibility permissions. |

---

## Keep / Modify / Remove Matrix

| Layer | Keep | Add / Customize | Remove (after replacement works) |
|---|---|---|---|
| **`api/`** | `auth/`, `users/`, `device-links/`, `webhook/`, `mail/`, `notifications/`, `support/`, `health/`, `common/`, `openapi/`, Redis/Bull | `licensing/` (`licenses`, `api_keys_index`, Free/Pro quotas, mint/activate/extend/unbind/revoke), `payments/` (`transactions`, `parser_rules`, fallback parser, device ingest, heartbeat, atomic `/v1/payments/verify`, `/v1/payments/check`), `admin/` (telemetry, admin delegation, parser rule CRUD), trim `Device` schema (`monitoredPackages`, `directWebhookEnabled`, `heartbeatIntervalMin`), optional Firebase init | Polar.sh (`@polar-sh/sdk` + billing webhook/checkout), SMS send/receive/bulk/part-report/SIM logic inside `gateway/`, mandatory Firebase init |
| **`web/`** | Next.js 16 shell, sidebar, mobile tab bar, command palette, theme/colors, Tailwind v4 + Radix UI components, auth pages, `/link-device`, account & webhook pages | Rebrand metadata/links/copy to DuckPay; `/dashboard` collector overview; `/dashboard/payments` history & claim drawer; `/dashboard/payments/api-guide`; update `/dashboard/webhooks` for `payment.captured`; `/dashboard/account/billing` for Free vs Pro + `DP-LIVE-*` activation; admin-only `/dashboard/admin` (Telemetry, Licenses, Admins, Parser Rules) | `/dashboard/messaging/*` (send/bulk/CSV/SMS API guide), `/checkout/[planName]`, `/dashboard/community`, unused SMS components/types/tests, `react-qr-code` (if QR pairing dropped) |
| **`android/`** | Jetpack Compose setup, theme/colors, onboarding/Device Link flow, `ApiManager`, `DeviceLog`, `DeviceHealth`, `Settings`, `Dashboard`, WorkManager & foreground survival pattern | `com.duckpay.app` / `com.duckpay.app.dev`, `SecurityGuards` (17 blocked packages + 6 substrings), `ParserEngine` (8 default rules + remote sync), `PaymentNotificationListener`, Room `alert_logs` DB, KeyStore AES-256-GCM encrypted token, `WebhookClient` (direct + retry), `OemAutostartHelper`, Wallets tab, lean Home & Settings | Legacy SMS receivers/services, `SMSFilterScreen`, `ComposeScreen`, `MessagesScreen`, SIM DTOs, SMS/Camera/Contacts permissions |

---

## Phased Migration Checklist

### Phase 0 — Clean Baseline & Safe Boot
- [x] Audit dependencies in `api/` and `web/` (remove anything genuinely unused now; track code-coupled legacy deps for Phase 5 removal).
- [x] Make `firebase-admin` initialization optional in `api/src/main.ts` so `api/` boots cleanly with just MongoDB Atlas + Redis.
- [x] Install dependencies in `api/` and `web/` using `npm`.
- [x] Confirm baseline builds (`api/` `npm run build` passed; `web/` `npm run typecheck` passed).
- [ ] Optional live smoke check: start local `redis-server` + `api/` & `web/` dev servers to verify MongoDB Atlas connectivity.

### Phase 1 — Brand Foundation & Naming (`DuckPay`)
- [x] Centralize brand constants (`DuckPay`, `duckpay.com`, `DP-LIVE-`, `dp_live_sec_`, `X-DuckPay-Signature`).
- [x] Update `web/config/routes.ts`, metadata, headers/footers, and `android/app/build.gradle` (`com.duckpay.app`).
- [x] Add `BOOTSTRAP_ADMIN_EMAILS` env var support (reusing existing `UserRole.ADMIN` + `AdminGuard`).
- [x] **Checkpoint:** Rebranded shell builds cleanly with identical theme and colors (`api` build + 7/7 tests, `web` typecheck + 11/11 tests).

### Phase 2 — New Backend Core (`api/`) Alongside Old Code
- [x] `licensing/` module: `License`, `MerchantApiKey` (`api_keys_index`, SHA-256 hashed), Free/Pro quotas, mint/activate/extend/unbind/revoke, key rotation (`dp_live_sec_*`), `MerchantApiKeyGuard`.
- [x] `payments/` module: `PaymentTransaction` (unique `<provider>_<txId>`), `ParserRule` (seeded with 8 rules), `SecurityGuards` (17 blocked packages + 6 substrings), fallback parser, ingest, heartbeat, atomic `POST /v1/payments/verify` (`200`/`404`/`409`/`422`), `GET /v1/payments/check`.
- [x] `admin/` module: telemetry, delegated admins, license browser/actions, parser rule CRUD + sync-defaults.
- [x] Wire `payment.captured` & `payment.test` HMAC-SHA256 (`X-DuckPay-Event`, `X-DuckPay-Timestamp`, `X-DuckPay-Signature`) into Bull/Redis `webhook/` queue.
- [x] Unit tests for `ParserEngine`, `SecurityGuards`, atomic double-spend claim, license quotas, and key hashing.
- [x] **Checkpoint:** `npm run build` + Jest suite passed (`4/4` suites, `18/18` tests).

### Phase 3 — Web Dashboard Customization (`web/`)
- [x] `/dashboard/payments`: searchable transactions table, status badges (`PARSED`/`CLOUD_PARSED`/`NEEDS_CLOUD_PARSE`/`CLAIMED`), raw payload drawer, test event.
- [x] `/dashboard/payments/api-guide`: copy-ready snippets for `/v1/payments/verify`, `/v1/payments/check`, and HMAC signature verification.
- [x] `/dashboard/webhooks`: added `payment.captured` & `payment.test` event options.
- [x] `/dashboard/account/billing`: Free vs Pro overview + `DP-LIVE-*` License Key activation + one-time `dp_live_sec_*` Merchant API Key rotation.
- [x] `/dashboard/admin`: admin-only hub (Telemetry, Licenses, Admins, Parser Rules).
- [x] Update `nav-items.ts` (and filter `adminOnly` in `dashboard/layout.tsx`).
- [x] **Checkpoint:** `npm run typecheck` + `npm run build` passed in `web/` (Next.js 16 Turbopack, 30/30 pages).

### DuckPay v2 Contract Alignment (Completed before Phase 4)
- [x] Dual least-privilege key separation: `STORE_READ` (`dp_live_sec_*`) vs `DEVICE_INGEST` (`dp_dev_*`) with scope-enforcing guards & per-tier read API rate limits (`FREE`: 30/min, `STARTER`: 120/min, `PRO`: 300/min, `ENTERPRISE`: 600/min).
- [x] Strictly read-only multi-signal verification (`GET`/`POST /v1/payments/verify`): `exact_trx_id_amount` OR `amount_name_time` fallback (no `CLAIMED` mutation).
- [x] Free 50/mo captured limit with `QUOTA_LOCKED` storage (hidden from API/webhooks) and automatic unlock via `LICENSE_ACTIVATED_EVENT` on Pro license activation.
- [x] Customized `/dashboard` setup checklist (`Create Store API Key → Link Android Device → Receive First Transaction → Optional Webhook`) + 1-click **AI Agent Setup Prompt** (Antigravity, Cursor, Claude Code, Codex, Other).
- [x] **Checkpoint:** `api` build + `5/5` Jest suites (`26/26` tests), `web` typecheck + `next build` (`30/30` pages) passed.

### Phase 4 — Android Collector App (`android/`)
- [x] Core non-UI modules + pure JVM unit tests under `android/app/src/main/java/com/vernu/sms/duckpay/` & `src/test/.../duckpay/`:
  - `SecurityGuards.kt` & `SecurityGuardsTest.kt` (17 blocked packages + 6 substrings + 4 Pakistani wallet presets)
  - `ParserEngine.kt` & `ParserEngineTest.kt` (8 bundled bank/wallet regex rules + remote rule merging + deterministic `RAW_<sha256-16>` fallback)
  - `DuckPaySettingsManager.kt` (Android KeyStore AES-256-GCM encryption for `dp_dev_*` device key & optional direct webhook token)
  - `DuckPayForwarderClient.kt` (Dual Mode: Cloud Sync `POST /payments/ingest` with `x-api-key: dp_dev_*` + optional Direct Webhook)
  - `DuckPayActivityLogStore.kt` (100 recent captured logs)
  - `OemAutostartHelper.kt` (Transsion/itel/Infinix/Tecno, Xiaomi, Oppo/Realme, Vivo/iQOO, Huawei/Honor)
  - `PaymentNotificationListener.kt` (evaluates `SecurityGuards` BEFORE reading notification extras)
  - `DuckPayWalletsScreen.kt` (styled with existing `Orange700` theme — zero Numa green icons)
- [x] Updated `AndroidManifest.xml` to register `PaymentNotificationListener`, `<queries>` for Pakistani wallet/bank apps, `FOREGROUND_SERVICE_SPECIAL_USE`, `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`, and `duckpay://device-link/done`.
- [x] **Android SDK build check:** Installed `adb` + `android-clt` (`platforms/android-37.0`, `build-tools/36.0.0`), removed legacy SMS/Firebase Kotlin/Java files, wired `DuckPayMainActivity` (`Home`/`Wallets`/`Settings` with `Orange700` theme), passed `./gradlew testDevDirectDebugUnitTest assembleDevDirectDebug` (`BUILD SUCCESSFUL`), installed & launched `com.duckpay.app.dev` on USB-connected **`itel A6610L`** (`139477053P003954`).
- [x] **Android polish & 24/7 keep-alive:** Added `DuckPayForegroundService` (`FOREGROUND_SERVICE_TYPE_SPECIAL_USE`, `START_STICKY`) and `DuckPayBootReceiver`, upgraded `DuckPayWalletsScreen` (circular `OrangeLight`/`Orange700` wallet monograms, custom bank section, collapsible Anti-Hijacking Guard blocked-package viewer, Light/Dark `@Preview`s) and `DuckPayMainActivity` (24/7 Keep-Alive toggle, `BatteryManager` % + forwarded `ok / total` counter, Light/Dark `@Preview`s). Verified via `./gradlew.bat --no-daemon testDevDirectDebugUnitTest assembleDevDirectDebug` (`BUILD SUCCESSFUL`, 46 tasks).

### Phase 5 — Remove Legacy SMS & Polar.sh Code + Unused Dependencies
- [x] `web/`: removed `/dashboard/messaging/*`, `/dashboard/community`, `/checkout/*`, `/contribute`, legacy component folders (`bulk-send`, `send-sms`, `message-history`, `community`), `bulk-sms-sample.csv`, and legacy SMS E2E specs; updated `search-registry.ts` & `breadcrumbs.ts` to DuckPay routes; uninstalled `papaparse`, `@types/papaparse`, `react-dropzone`.
- [x] `android/`: stripped `READ_PHONE_STATE`, `SEND_SMS`, `RECEIVE_SMS` permissions, `SMSBroadcastReceiver`, `SMSStatusReceiver`, `FCMService`, and `textbee://` scheme from `AndroidManifest.xml` (now **9 least-privilege permissions** + `PaymentNotificationListener` + `<queries>` + `duckpay://device-link/done`).
- [x] `api/` Polar.sh deep purge: uninstalled `@polar-sh/sdk`, replaced `billing.service.ts` / `billing.controller.ts` / `billing.module.ts` / `billing-notifications.processor.ts` with lean Polar-free implementations (legacy Polar `checkout`, `change-plan`, and `webhook/polar` return `410 GONE` with `POLAR_REMOVED`), deleted 8 unused Polar files/specs, and removed Polar raw-body middleware from `api/src/main.ts`. (`Device`/`SMS` schemas kept for legacy cross-module references in `gateway/`, `device-links/`, `webhook/`, `notifications/`.)
- [x] **Checkpoint:** `web/` clean `next build` (`24/24` pages) + `tsc --noEmit` passed with 0 errors; `api/` `nest build` + `7/7` Jest suites (`33/33` tests) passed with 0 errors.

### Phase 6 — Production Hardening & Launch Readiness
- [x] Security audit: scanned `payments/`, `licensing/`, and `admin/` (zero `eval`, `new Function`, `console.log`, or leaked secrets); hardened `api/src/main.ts` with fail-fast `NODE_ENV=production` env validation (`MONGO_URI`, non-default `JWT_SECRET`, `REDIS_URL`) and explicit `CORS_ORIGINS` (defaults to `[FRONTEND_URL]` in prod, `true` in dev); replaced `POLAR_*` vars in `api/.env.example` with `CORS_ORIGINS=`.
- [ ] Configure production env keys (rotate Atlas prod DB password, hosted `REDIS_URL`, SMTP, Turnstile, Google OAuth, `BOOTSTRAP_ADMIN_EMAILS`, `CORS_ORIGINS`, `duckpay.com`).
- [ ] Full smoke test: register (Free) -> pair Android -> capture wallet notification -> verify `payment.captured` webhook + read-only multi-signal `/v1/payments/verify` (`exact_trx_id_amount` + `amount_name_time`) -> verify Free >50/mo `QUOTA_LOCKED` overflow -> activate Pro license -> confirm automatic `QUOTA_LOCKED` unlock.

---

## Deferred Dependency Cleanup Tracker (Removed in Phase 5)
Dependencies that are **still imported by legacy code today** (must stay until their importing code is deleted in Phase 5 so builds stay green):

### Removed in Phase 0
- `api/`: `@nestjs/mapped-types` (0 imports across `src/`, `test/`, `scripts/`).
- `web/`: `@radix-ui/react-navigation-menu`, `@radix-ui/react-scroll-area`, `react-day-picker` (along with unused `components/ui/navigation-menu.tsx`, `scroll-area.tsx`, `calendar.tsx`).

### Removed in Phase 5
- `api/`: `@polar-sh/sdk` (replaced with lean Polar-free `BillingService`; legacy Polar endpoints return `410 GONE` / `POLAR_REMOVED`).
- `web/`: `papaparse`, `@types/papaparse`, `react-dropzone` (removed along with legacy `bulk-send/` and SMS routes).

### Still Kept (Legacy Cross-Module References)
- `api/`:
  - `firebase-admin` (still imported across `api/src/gateway/` and `api/src/device-links/` — drop if push notifications are no longer needed after full SMS removal)
- `web/`:
  - `react-qr-code` (still used in `generate-api-key.tsx` and `inline-register-panel.tsx` via `AddDeviceDialog` on `/dashboard`)
  - Note: `nodemailer`, `passport`, `reflect-metadata`, `swagger-ui-express`, and `rimraf` in `api/` are runtime/peer/script dependencies and must be kept.
