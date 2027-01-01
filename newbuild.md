# DuckPay — New Build & Session Notes

Date: January 1, 2027  
Repository: `bossbee4u/duckpay`

---

## 1. Discussion Summary

### A. Codebase Index & Architecture
- Indexed the full monorepo (`api/` NestJS 12 + MongoDB + Redis/Bull, `web/` Next.js 16 + React 19 + Tailwind v4 + NextAuth v4, `android/` Kotlin + Jetpack Compose + Material 3) and saved the architecture map to persistent memory.

### B. iOS App Feasibility (Decided: Skip iOS Collector App)
- **Why an identical iOS collector app is not possible:** DuckPay's core feature relies on Android's `NotificationListenerService` to read incoming notifications from third-party wallet/bank apps, list installed apps, and run a 24/7 background listener. iOS sandboxing forbids reading other apps' notifications, enumerating installed apps, running persistent background listeners, and self-updating binaries outside the App Store.
- **Viable alternatives for iPhone merchants (if needed later):**
  1. iOS Merchant Companion App (dashboard, live alerts, pairing approval — paired with an inexpensive Android collector phone).
  2. iOS Shortcuts personal automation for bank/wallet **SMS or Email** alerts (manual setup, cannot trigger on app-only push notifications).
  3. Server-side inbound email forwarding for bank email alerts.

### C. Why Users Were Confused During Setup
1. **Missing mental model:** Merchants expected a hosted redirect gateway (like Stripe/PayFast) instead of understanding that customers pay their own wallet/bank directly and DuckPay simply confirms receipt for their store.
2. **Wrong onboarding order:** Dashboard checklist asked users to "Create API Key" before installing and pairing their Android phone or capturing a Rs. 1 test payment.
3. **Hard developer jargon & doc bugs:**
   - Mixed key prefixes (`dp_live_sec_*` vs `sk_live_*`) and exposed `dp_dev_*` keys users never touch manually.
   - Technical terms like "HMAC-SHA256", "least privilege", "ingest", and "multi-signal" confused non-technical store owners.
   - Fallback verification examples omitted the required `date` field, and response examples listed `matchMethod`/`capturedAt` instead of `matchType`/`postedAt`.

### D. Scaling & Training `ParserEngine` for Pakistan + International Wallets
Adopted a **3-Layer Parsing Architecture**:
1. **Layer 1 — Fast Per-Wallet Rules (Android + Server):** Deterministic rules per wallet (multi-currency, multiple Android package names, per-wallet incoming/ignore filters) synced from MongoDB `parser_rules`.
2. **Layer 2 — Optional Cloud AI Fallback:** Runs *only* when Layer 1 returns `NEEDS_CLOUD_PARSE` and an AI API key is configured in environment variables, so unrecognized wallets still verify immediately.
3. **Layer 3 — Admin Unparsed Inbox → Live Rule Builder & Re-parse:** Real `NEEDS_CLOUD_PARSE` notifications act as the live training dataset. Admins inspect samples, test patterns live against real text, save the rule to MongoDB (auto-syncing to Android phones), and retroactively re-parse waiting transactions.

---

## 2. Everything Implemented in This Session

### A. Plain-Language Quickstart Redesign & Doc Fixes (`web/`)
- **Redesigned `/docs/quickstart`**
  - `web/app/(marketing)/docs/quickstart/page.tsx`
  - `web/app/(marketing)/docs/quickstart/quickstart-store-tabs.tsx`
  - Added a 4-step **"How it works"** overview, **Part 1: Android phone setup (5 steps)**, **Part 2: Store checkout visual preview**, and **Part 3: Connect your store** tabs (**AI Helper**, **Custom Website** with Node.js/Next.js, PHP/Laravel, Python, Backup Match, Reply Format, **Auto Alerts**, and **Shopify / WP**).
  - Removed developer jargon ("HMAC", "ingest", "least privilege", `dp_dev_*`) from user-facing copy.
- **Upgraded Dashboard Setup Checklist & AI Prompt**
  - `web/app/(app)/dashboard/(components)/get-started/duckpay-setup-checklist.tsx`: Reordered to **1. Install & pair your Android phone** (with direct **Download app** button + Apps-tab tip) → **2. Send a Rs. 1 test payment** → **3. Create your Store API key** → **4. Optional: Turn on instant store alerts**, plus a direct **Setup guide** link.
  - `web/app/(app)/dashboard/(components)/get-started/agent-setup-prompt.tsx`: Simplified heading/copy to **"Connect your store with AI"**.
  - `web/lib/duckpay-agent-prompt.ts`: Updated prompt so AI coding tools also build the store checkout UI (showing merchant account details + Transaction ID input), not just the backend check.
- **Fixed API Key & Payments Guide Docs**
  - `web/app/(app)/dashboard/(components)/webhooks/store-api-key-card.tsx`
  - `web/app/(app)/dashboard/payments/api-guide/page.tsx`
  - Standardized key prefix to `sk_live_` (`Brand.apiKeyPrefix`), added required `date` to fallback verify examples, aligned response fields (`matchType`, `readOnly`, `txDocId`, `status`, `postedAt`), and simplified headings/descriptions.

### B. Backward-Compatible DB Schema Upgrades (`api/`)
- **`ParserRule` (`api/src/payments/schemas/parser-rule.schema.ts`):**
  - Added `packageNames: string[]`, `region: string` (`PK` / `INTL`), `defaultCurrency: string`, `currencyPatterns: string[]`, `incomingPatterns: string[]`, and `ignorePatterns: string[]`.
  - Added indexes on `packageName` and `packageNames`.
- **`PaymentTransaction` (`api/src/payments/schemas/payment-transaction.schema.ts`):**
  - Added optional `parseSource` (`RULE` | `AI_CLOUD` | `CLIENT` | `MANUAL`).
  - Added index `{ status: 1, createdAt: -1 }` for fast Admin Unparsed Inbox queries.

### C. Multi-Currency & Expanded Pakistan + International Parser Engine (`api/` & `android/`)
- **24 Built-In Wallet/Bank Rules (`api/src/payments/default-parser-rules.ts`):**
  - **Pakistan (14):** Easypaisa (+ Merchant), JazzCash (+ Business), SadaPay, NayaPay, HBL (+ Konnect), MCB Live, Bank Alfalah, Meezan Bank, UBL Digital, Allied Bank (myABL), Faysal Digibank, Zindigi (JS Bank), Askari Bank, UPaisa.
  - **International (10):** Wise, PayPal (+ Business), Payoneer, Revolut (+ Business), Cash App, Venmo, GCash (PH), bKash (BD), UPI (GPay / PhonePe / Paytm), Binance Pay.
- **Upgraded Parser Logic (`api/src/payments/parser-engine.ts` & `android/app/src/main/java/com/vernu/sms/duckpay/ParserEngine.kt`):**
  - Multi-currency detection (`PKR`, `USD`, `EUR`, `GBP`, `AED`, `SAR`, `CAD`, `AUD`, `INR`, `BDT`, `PHP`, `KES`, `USDT`, `USDC`).
  - Supports both standard (`1,500.50`) and European (`1.250,50`) number formats.
  - Matches both primary `packageName` and secondary `packageNames[]`.
  - Supports per-wallet `incomingPatterns` and `ignorePatterns`.
  - Extracts sender name from notification body text first so titles like `"Payment Received"` do not pollute `senderName`.
- **Android Remote Sync (`android/app/src/main/java/com/vernu/sms/duckpay/DuckPayForwarderClient.kt`):**
  - Deserializes `packageNames`, `defaultCurrency`, `currencyPatterns`, `incomingPatterns`, and `ignorePatterns` from `GET /api/v1/payments/parser-rules`.
- **Golden Regression Tests (`api/src/payments/parser-engine.spec.ts`):**
  - Added tests covering JazzCash Business (`packageNames[]`), Wise (USD), Revolut (EUR European decimals), bKash (BDT), PhonePe UPI (INR), Binance (USDT), outgoing international debits, and per-wallet `ignorePatterns`.

### D. Optional Cloud AI Fallback (`api/`)
- Added `api/src/payments/cloud-parser.service.ts` and registered it in `api/src/payments/payments.module.ts` and `api/src/payments/payments.service.ts`.
- Automatically disabled unless an API key is set in env. To enable on Render:
  - `DUCKPAY_AI_PARSER_API_KEY` (or `OPENAI_API_KEY`)
  - Optional: `DUCKPAY_AI_PARSER_URL` (defaults to OpenAI chat completions; supports any OpenAI-compatible endpoint)
  - Optional: `DUCKPAY_AI_PARSER_MODEL` (defaults to `gpt-4o-mini`)

### E. Admin Unparsed Inbox, Live Rule Builder & Re-parse (`api/` & `web/`)
- **API Endpoints (`api/src/admin/admin.controller.ts`, `api/src/payments/payments.dto.ts`, `api/src/payments/payments.service.ts`):**
  - `GET /api/v1/admin/parser-rules/unparsed` — Lists waiting `NEEDS_CLOUD_PARSE` notifications + grouped counts by Android package + Cloud AI status.
  - `POST /api/v1/admin/parser-rules/test` — Tests a draft or saved rule live against a sample notification.
  - `POST /api/v1/admin/parser-rules/reparse` — Retroactively re-parses `NEEDS_CLOUD_PARSE` notifications after saving/updating rules.
- **Web Admin Panel (`web/app/(app)/dashboard/admin/parser-rules-panel.tsx`, `web/app/(app)/dashboard/admin/page.tsx`, `web/config/api.ts`, `web/lib/api/duckpay.ts`):**
  - Unparsed Notifications Inbox with 1-click **Build rule** and **Re-parse all**.
  - Live Rule Builder & Tester with **Run Test**, **Save Rule**, and **Save & Re-parse Unmatched**.
  - Supported Wallets & Banks table with **All / Pakistan / International** filter, toggle, edit, delete, and **Sync Defaults**.

---

## 3. Verification Results

- `api/`: `npm test -- --runTestsByPath src/payments/parser-engine.spec.ts` → **8/8 passed**; `npm run build` → **passed**.
- `web/`: `npm run typecheck` → **passed**; `npm run build` → **passed (all 31 routes built)**.
- After deploying to Render/Vercel, open **Dashboard → Admin Hub → Parser Rules** and click **Sync Defaults** to seed all 24 Pakistan + International wallet rules into MongoDB.
