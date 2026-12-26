# DuckPay Migration Plan

> Incremental, checkpoint-driven migration from the imported **textbee** Android SMS Gateway codebase to **DuckPay** — an instant Android Payment Notification Forwarder for Pakistani wallets with Anti-Hijacking Guard.

**Rule:** Never migrate everything at once. Every phase ends with a passing build/test checkpoint before proceeding or deleting legacy code.

---

## Locked-In Architecture & Product Decisions

| Area | Decision |
|---|---|
| **Brand & Theme** | **DuckPay** (`duckpay.com`, `com.duckpay.app`, `DP-LIVE-XXXX-XXXX-XXXX` licenses, `dp_live_sec_*` API keys, `X-DuckPay-Signature`). Keep the exact current UI, theme, and colors in both `web/` and `android/`. **Never use Numa/Roopay green icons or emerald accents anywhere.** |
| **Backend & DB** | Keep **NestJS + MongoDB Atlas + Redis** (`api/`). No Firebase Firestore or Cloud Functions required. |
| **Product Pivot** | **100% Payment Notification Forwarder.** Remove all SMS send/receive, bulk CSV, SIM selection, SMS permissions, and Polar.sh billing. |
| **Auth & Pairing** | Keep existing Email/Password + Google OAuth + JWT/NextAuth for web, and short-code **Device Link** (+ optional API key) for pairing Android phones. |
| **Admin Hub** | **Web Dashboard only.** Reuse existing `UserRole` (`ADMIN` / `REGULAR`) with `BOOTSTRAP_ADMIN_EMAILS` env var (no hardcoded personal emails). Keep Android lean as a collector app. |
| **Plans & Licensing** | **Free** (default for all users: 1 device, 50 verified payments/month, basic webhook) and **Pro** (`DP-LIVE-*` license keys: 3–10 devices by tier, unlimited payments, HMAC webhooks + priority support). |
| **Forwarding Modes** | **Dual Mode:** Cloud Sync to DuckPay API by default (idempotent `<provider>_<txId>`, fallback regex parsing, atomic `POST /v1/payments/verify`, `GET /v1/payments/check`, Bull/Redis HMAC-SHA256 `payment.captured` webhooks) + optional Direct Webhook toggle on Android. |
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

### Phase 4 — Android Collector App (`android/`)
- [ ] Core non-UI modules + unit tests: `SecurityGuards`, `ParserEngine`, Room `alert_logs`, `EncryptedSettingsManager` (KeyStore AES-256-GCM), `PaymentNotificationListener`, `WebhookClient`, `OemAutostartHelper`.
- [ ] Adapt existing Compose UI (`Dashboard`, `Wallets`, `Settings`) + Device Link onboarding to DuckPay API.
- [ ] Strip SMS/SIM/Camera permissions from `AndroidManifest.xml` down to 9 least-privilege permissions + `BIND_NOTIFICATION_LISTENER_SERVICE` + package `<queries>`.
- [ ] **Checkpoint:** Debug APK builds + unit tests pass.

### Phase 5 — Remove Legacy SMS & Polar.sh Code + Unused Dependencies
- [ ] `api/`: remove Polar.sh billing, SMS send/receive/bulk/part-report/SIM routes/schemas/tasks, and uninstall `@polar-sh/sdk`, `firebase-admin` (if push unused), etc.
- [ ] `web/`: remove `/dashboard/messaging/*`, `/checkout/[planName]`, `/dashboard/community`, unused SMS components/types/tests, and uninstall unused npm packages (`papaparse`, `react-dropzone`, `react-day-picker`, `react-qr-code`, etc. where unused).
- [ ] `android/`: remove legacy SMS receivers/services/screens/DTOs and unused Textbee assets.
- [ ] **Checkpoint:** Zero dead references + `api` build/tests + `web` typecheck/build + `android` build.

### Phase 6 — Production Hardening & Launch Readiness
- [ ] Security audit: rate limits, HMAC timestamp replay checks, anti-hijacking validation on device & server ingest, key hashing, CORS, env validation.
- [ ] Configure production env keys (Atlas prod DB, Redis Cloud/Upstash, SMTP, Turnstile, Google OAuth, `duckpay.com`).
- [ ] Full smoke test: register (Free) -> pair Android -> capture wallet notification -> verify `payment.captured` webhook + atomic `/v1/payments/verify` (`200` then `409`) -> activate Pro license -> confirm quota upgrade.

---

## Deferred Dependency Cleanup Tracker (Removed in Phase 5)
Dependencies that are **still imported by legacy code today** (must stay until their importing code is deleted in Phase 5 so builds stay green):

### Removed in Phase 0
- `api/`: `@nestjs/mapped-types` (0 imports across `src/`, `test/`, `scripts/`).
- `web/`: `@radix-ui/react-navigation-menu`, `@radix-ui/react-scroll-area`, `react-day-picker` (along with unused `components/ui/navigation-menu.tsx`, `scroll-area.tsx`, `calendar.tsx`).

### Kept for Phase 5 Removal (still imported by legacy SMS / Polar code)
- `api/`:
  - `@polar-sh/sdk` (4 files in `api/src/billing/`)
  - `firebase-admin` (18 files across `api/src/gateway/` and `api/src/device-links/` — drop if push notifications are no longer needed after SMS removal)
- `web/`:
  - `papaparse` & `@types/papaparse` (used only in `bulk-send/`)
  - `react-dropzone` (used only in `bulk-send/`)
  - `react-qr-code` (used only in API key / device QR registration — drop if short-code Device Link only)
  - Note: `nodemailer`, `passport`, `reflect-metadata`, `swagger-ui-express`, and `rimraf` in `api/` are runtime/peer/script dependencies and must be kept.
