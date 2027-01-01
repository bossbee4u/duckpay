# DuckPay Checkout & Payment Links — Detailed Implementation Plan (`implementation-plan.md`)

Date: January 1, 2027  
Repository: `bossbee4u/duckpay`  
Spec Reference: [`new-features.md`](./new-features.md)

---

## Overview

We will build DuckPay Checkout in **2 core phases** (plus future Phase 3 backlog), verifying API tests, TypeScript typechecks, and production builds after every phase before moving to the next.

### Locked-In Decisions
- **Single account per wallet provider** (max 1 configured account per provider per merchant).
- **Dedicated Admin → Settings tab** inside `/dashboard/admin` for global platform settings (Checkout Copyright Footer + future global settings).
- **Single-use Payment Links** with industry-standard expiry options (`1h`, `24h` default, `72h`, `7d`; API Checkout Sessions default `30 min`).
- **Receipt page:** Single **Download Receipt** button exporting a crisp high-DPI **PNG** image (no Print button).
- **Store API key (`sk_live_*`)** accepts both `x-api-key` and `Authorization: Bearer` headers, allowed on `GET /payments/verify`, `POST /checkout/sessions`, and `GET /checkout/sessions/:sessionId`, with `Idempotency-Key` and `metadata` echo-back support.
- **`checkout.session.completed` webhook** included in Phase 2 alongside `payment.captured` and `payment.test`.
- **Embed script (`/checkout.js`)** and **WooCommerce / Shopify plugins** deferred to future backlog.

---

## Phase 1 — Checkout Branding, Admin Copyright Footer, Merchant Wallets & Live Preview

**Goal:** Merchants can configure their checkout branding (logo URL or compressed upload, store name, email, WhatsApp, phone), choose their confirmation page mode, set up their receiving wallets, and inspect a live interactive checkout preview in the dashboard. Admins can edit the Free-plan copyright footer from Admin Hub.

### 1.1 Backend (`api/`)

1. **Admin-Editable Copyright Footer (`SystemSettings`)**
   - **`api/src/admin/schemas/system-settings.schema.ts`**
     - Add `StoredCheckoutFooter { text: string; url: string }`.
     - Add `@Prop({ type: Object, default: {} }) checkoutFooter: StoredCheckoutFooter`.
   - **`api/src/admin/system-settings.service.ts`**
     - Add `defaultCheckoutFooter()` returning `{ text: 'Powered by DuckPay · © DuckPay', url: process.env.FRONTEND_URL || 'https://duckpay-ten.vercel.app' }`.
     - Include `checkoutFooter` in `getSettings()` cache & return payload.
     - Add `updateCheckoutFooter(input: Partial<StoredCheckoutFooter>)` (sanitizes `text` ≤ 160 chars, `url` ≤ 300 chars, clears cache).
   - **`api/src/admin/admin.controller.ts`**
     - Add `POST /admin/settings/checkout-footer` (protected by `AuthGuard, AdminGuard`).

2. **New Module: `api/src/checkout/`**
   - **`api/src/checkout/wallet-templates.ts`**
     - Predefined catalog of supported Pakistan + International wallets (Easypaisa, JazzCash, SadaPay, NayaPay, Meezan, HBL, MCB, Bank Alfalah, UBL, Allied, Faysal, Askari, Zindigi, UPaisa, Wise, PayPal, Payoneer, Revolut, Cash App, Venmo, GCash, bKash, UPI, Binance).
     - Each template defines:
       - `provider`, `displayName`, `region` (`'PK' | 'INTL'`), `defaultCurrency`
       - `merchantFields`: required/optional fields the merchant fills in when setting up the wallet (e.g., `accountTitle`, `accountNumber`, `iban`, `handle`)
       - `buyerInputs` (**predefined, non-editable by merchant**):
         - Primary: `{ key: 'transactionId', label, placeholder, helperText, required: true }`
         - Fallback: `{ key: 'senderName', label: 'Sender Name', placeholder: 'Name on your wallet/bank account', helperText: 'Use if Transaction ID is different or unavailable', required: true }`
   - **`api/src/checkout/schemas/store-checkout-config.schema.ts`** (`store_checkout_configs` collection)
     - `user: ObjectId` (unique index `{ user: 1 }`)
     - `branding`:
       - `storeName: string` (max 80)
       - `logoUrl: string` (max 140,000 chars — accepts `https://`, `http://`, or `data:image/webp;base64,...` / `png` / `jpeg` ≤ 100 KB raw)
       - `email: string` (max 120)
       - `whatsapp: string` (max 40)
       - `phone: string` (max 40)
     - `confirmation`:
       - `mode: 'DUCKPAY' | 'REDIRECT'` (default `'DUCKPAY'`)
       - `customUrl: string` (max 500, validated `https://` or `http://localhost`)
     - `wallets: StoredMerchantWallet[]`:
       - `id: string` (short stable ID, e.g., `w_...`)
       - `provider: string`
       - `label: string` (display name on checkout)
       - `currency: string` (uppercase, default `'PKR'`)
       - `accountTitle: string`
       - `accountNumber: string`
       - `iban?: string`
       - `instructions?: string` (max 200)
       - `enabled: boolean`
       - `sortOrder: number`
   - **`api/src/checkout/checkout.dto.ts`**
     - `UpdateCheckoutConfigDto` with `class-validator` + custom safe URL/data-URI validator (rejects `javascript:`, `data:image/svg+xml`, or >100 KB images).
   - **`api/src/checkout/checkout.service.ts`**
     - `getMerchantConfig(userId)`:
       - Loads `StoreCheckoutConfig` (or default empty config), `LicensingService.getEffectivePlan(userId)`, and `SystemSettingsService.getSettings()`.
       - Returns `{ config, walletTemplates, plan: { tier, isPaid }, footer: { show: !plan.isPaid, text, url } }`.
     - `updateMerchantConfig(userId, dto)`:
       - Validates logo size/protocol, confirmation URL protocol, and wallet fields; upserts `StoreCheckoutConfig`.
   - **`api/src/checkout/checkout.controller.ts`**
     - `GET /checkout/config` (`AuthGuard`)
     - `PUT /checkout/config` (`AuthGuard`)
   - **`api/src/checkout/checkout.module.ts`** + register `CheckoutModule` in `api/src/app.module.ts`.

### 1.2 Frontend (`web/`)

1. **Admin Hub Settings Tab (`/dashboard/admin`)**
   - **`web/app/(app)/dashboard/admin/settings-panel.tsx`**
     - Dedicated **Settings** tab inside `/dashboard/admin` to edit `checkoutFooter.text` and `checkoutFooter.url` (with live 1-line preview + Save button + toast feedback), plus room for future global platform settings.
   - Wire into `web/app/(app)/dashboard/admin/page.tsx`.
2. **API Config & Hooks**
   - **`web/config/api.ts`**: Add `checkout.getConfig`, `checkout.updateConfig`, `admin.updateCheckoutFooter`.
   - **`web/lib/api/duckpay.ts`**: Add `StoreCheckoutConfigResponse`, `useCheckoutConfig()`, `useUpdateCheckoutConfig()`, `useUpdateCheckoutFooter()`.
3. **Client-Side Logo Image Compressor**
   - **`web/lib/compress-logo.ts`**
     - Pure browser `<canvas>` utility: takes a `File` (PNG/JPG/WebP), scales proportionally inside `256×256`, exports `image/webp` (quality `0.85`, fallback `image/png`), and verifies output is `< 100 KB` before storing in form state.
4. **Reusable Checkout View Component (Shared between Preview & Phase 2 Public Page!)**
   - **`web/components/checkout/duckpay-checkout-view.tsx`**
     - Pure presentational/interactive component accepting `{ branding, wallets, walletTemplates, amount, currency, orderId?, footer, previewMode? }`.
     - Renders:
       - Store header (logo or initials monogram + Store Name + Amount badge)
       - Wallet selector cards (only enabled wallets)
       - Selected wallet's copyable details (`Account Title`, `Account Number`, `IBAN`, `Amount`, optional note)
       - Predefined buyer verification inputs for that wallet (`Transaction ID` + toggle to `Sender Name` fallback)
       - Verify Payment button
       - Support contact strip (Email / WhatsApp / Phone links if provided)
       - Copyright footer (rendered **only** when `footer.show === true`)
5. **Merchant Dashboard Page: `/dashboard/store-checkout`**
   - **`web/app/(app)/dashboard/(components)/nav-items.ts`**: Add **Store Checkout** nav item right below **Payments**.
   - **`web/app/(app)/dashboard/store-checkout/page.tsx`**:
     - Left column:
       - **Branding & Confirmation** card: Store Name, Logo (URL input + Upload button using `compress-logo.ts` + Remove button), Email, WhatsApp, Phone, Confirmation Page toggle (*Use DuckPay confirmation page* vs *Redirect to my own link* + URL input).
       - **Receiving Wallets** card: Add wallet from Pakistan/International catalog, fill merchant details (`Account Title`, `Account Number`, optional `IBAN`, optional `Note`), toggle enabled, reorder/delete, and display read-only preview of the predefined buyer inputs for each wallet.
     - Right column (sticky on desktop):
       - **Live Checkout Preview** powered by `DuckPayCheckoutView` (with a sample Rs. 1,500 order and Free vs. Paid footer badge).

### 1.3 Phase 1 Verification
- Unit tests for `CheckoutService` (logo validation, Free vs. Paid footer visibility, wallet sanitization).
- `api`: `npm run build` + Jest tests.
- `web`: `npm run typecheck` + `npm run build`.

---

## Phase 2 — Hosted Checkout Sessions (`/pay/[sessionId]`) & Dashboard Payment Links

**Goal:** Online stores can create tamper-proof Checkout Sessions via API, merchants can generate Payment Links from the dashboard, and buyers can complete real payment verification on `/pay/[sessionId]` with auto-retry polling and atomic double-spend protection.

### 2.1 Backend (`api/`)

1. **`CheckoutSession` Schema (`api/src/checkout/schemas/checkout-session.schema.ts`, `checkout_sessions` collection)**
   - `sessionId: string` (unique index, format `cs_<random_24_hex>`)
   - `user: ObjectId` (merchant)
   - `source: 'API' | 'PAYMENT_LINK'`
   - `status: 'PENDING' | 'PAID' | 'EXPIRED' | 'CANCELLED'`
   - `amount: number` (positive, locked server-side)
   - `currency: string` (uppercase, default `'PKR'`)
   - `orderId?: string | null` (merchant's store order reference)
   - `description?: string | null`
   - `customerName?: string | null`
   - `allowedWalletIds?: string[]` (optional subset selected for a Payment Link)
   - `confirmationMode: 'DUCKPAY' | 'REDIRECT'` (forced `'DUCKPAY'` when `source === 'PAYMENT_LINK'`)
   - `successUrl?: string | null`
   - `cancelUrl?: string | null`
   - `expiresAt: Date` (default `+30 min` for API sessions; configurable for Payment Links)
   - `verifyAttempts: number` (default `0`, capped at `20` per session)
   - `matchedTxDocId?: string | null`
   - `matchedProvider?: string | null`
   - `matchedTransactionId?: string | null`
   - `paidAt?: Date | null`
   - **Indexes:**
     - `{ sessionId: 1 }` (`unique: true`)
     - `{ user: 1, createdAt: -1 }`
     - `{ user: 1, matchedTxDocId: 1 }` (`unique: true`, `partialFilterExpression: { matchedTxDocId: { $type: 'string' } }`) — **atomic double-spend guarantee**.

2. **Endpoints in `CheckoutController`**
   - **Merchant / Store Server Endpoints:**
     - `POST /api/v1/checkout/sessions` — accepts **either** `sk_live_*` (`MerchantApiKeyGuard` or combined guard) **or** Dashboard JWT (`AuthGuard`):
       - When called via Store API key: `source = 'API'`, uses `successUrl` or merchant's `confirmation.customUrl`.
       - When called via Dashboard JWT: `source = 'PAYMENT_LINK'`, forces `confirmationMode = 'DUCKPAY'`.
       - Returns `{ sessionId, checkoutUrl, status, amount, currency, expiresAt }`.
     - `GET /api/v1/checkout/sessions` (`AuthGuard`) — lists merchant's recent sessions & Payment Links for the dashboard table.
     - `GET /api/v1/checkout/sessions/:sessionId/status` (`MerchantApiKeyGuard` or `AuthGuard`) — allows store backend to confirm `status === 'PAID'` + matched transaction details.
   - **Public Buyer Endpoints (No Auth, Strictly Scoped to `:sessionId`, IP-Throttled):**
     - `GET /api/v1/checkout/public/:sessionId` — returns safe public view: `{ sessionId, status, amount, currency, orderId, description, expiresAt, branding, wallets, walletTemplates, footer, confirmation, receipt? }`. Automatically transitions expired sessions to `EXPIRED`.
     - `POST /api/v1/checkout/public/:sessionId/verify` — accepts `{ provider, mode: 'transaction_id' | 'sender_name', transactionId?, senderName? }`:
       - Rejects if `EXPIRED`, `CANCELLED`, or `verifyAttempts >= 20`.
       - If already `PAID`, returns `{ verified: true, status: 'PAID', receipt, redirectUrl }` idempotently.
       - Increments `verifyAttempts`.
       - Calls `PaymentsService.verifyPayment` with locked `amount` + `provider` + (`transactionId` OR `senderName` + session `createdAt` + `windowMinutes: 60`).
       - If matched, atomically updates `CheckoutSession` (`status: 'PAID'`, `matchedTxDocId`, `paidAt`) — if MongoDB throws duplicate key error (`11000`) on `{ user, matchedTxDocId }`, returns `{ verified: false, code: 'PAYMENT_ALREADY_USED', message: 'This payment was already used for another order.' }`.
       - Returns `{ verified: true, status: 'PAID', receipt, redirectUrl }`.

### 2.2 Frontend (`web/`)

1. **Public Hosted Checkout Page (`web/app/(pay)/pay/[sessionId]/page.tsx`)**
   - Clean, distraction-free mobile-first layout (no marketing navbar/footer; supports `?embed=1` compact mode for Phase 3).
   - Fetches `GET /api/v1/checkout/public/:sessionId`.
   - Handles states cleanly:
     - **Loading** / **Not Found** / **Expired**
     - **Pending:** Renders `DuckPayCheckoutView` wired to `POST /checkout/public/:sessionId/verify`.
     - **Auto-Retry Polling:** If first verify returns `verified: false` (and not `PAYMENT_ALREADY_USED`), shows *"Checking your wallet notification…"* and retries every 3s for up to 30s (with a Cancel button).
     - **Paid (Built-in Confirmation Page):** Clean receipt card (green checkmark, Store Name, Amount, Wallet, Transaction ID, Paid time, Order ID, Store Support links).
     - **Paid (Custom Redirect Mode):** Shows *"Payment confirmed! Redirecting you back to {storeName}…"* and redirects to `{redirectUrl}` after 1.5s (with a manual "Continue now" button).
2. **Dashboard Payment Links Tab (`/dashboard/store-checkout`)**
   - Add a **Payment Links** tab/section right inside `/dashboard/store-checkout`:
     - **Create Payment Link** form (Amount, Currency, Order label, Wallet checkboxes, Expiry dropdown).
     - Instant shareable URL with **Copy Link** and **Open** buttons.
     - Table of recent Payment Links & Store Checkout Sessions with live status badges (`Pending`, `Paid`, `Expired`).

### 2.3 Phase 2 Verification
- Unit tests for `CheckoutService`: session creation, expiry, double-spend rejection (`11000` conflict), attempt limit cap, Payment Link always forcing `DUCKPAY` confirmation mode.
- End-to-end manual test: create session → open `/pay/cs_...` → verify against captured payment → confirm receipt / redirect.
- `api` build + Jest tests, `web` typecheck + build.

---

## Phase 3 — Drop-In Embed Script (`/checkout.js`) & Updated Docs

**Goal:** Store owners can embed DuckPay Checkout directly inside their website as a modal popup (like PayPal/Stripe) with 3 lines of HTML/JS.

### 3.1 Embed Script (`web/public/checkout.js`)
- Tiny zero-dependency browser script exposing `window.DuckPay`:
  - `DuckPay.open(sessionId, { onSuccess, onCancel, onClose })`
    - Opens a responsive backdrop modal with `<iframe src="{origin}/pay/{sessionId}?embed=1">`.
    - Listens to verified `window.postMessage` events from DuckPay's origin (`duckpay:paid`, `duckpay:cancel`, `duckpay:close`).
    - Calls `onSuccess({ sessionId, orderId, receipt })` and closes cleanly.
  - `DuckPay.mount(selector, sessionId, { onSuccess })`
    - Embeds the checkout inline inside a container element on the merchant's checkout page.
- Update `/pay/[sessionId]` to emit `window.parent.postMessage(...)` when `?embed=1` is present.

### 3.2 Docs & AI Setup Prompt Updates
- Update `/docs/quickstart` (`web/app/(marketing)/docs/quickstart/quickstart-store-tabs.tsx`) to showcase **DuckPay Checkout** as the easiest way to integrate (1 server call + redirect or 3-line popup script).
- Update `web/lib/duckpay-agent-prompt.ts` so AI coding tools can wire `POST /api/v1/checkout/sessions` + Hosted Checkout / Popup automatically.

---

## Phase 4 — Future Enhancements (Backlog)
- `checkout.session.completed` webhook event (reusing existing Bull webhook queue).
- Checkout conversion analytics (Created vs. Paid sessions, most popular wallets).
- Lightweight WooCommerce plugin / Shopify checkout snippet using `POST /api/v1/checkout/sessions`.
- Optional Cloudflare R2 storage adapter if larger file uploads (e.g. payment screenshots) are added later.
