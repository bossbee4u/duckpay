# DuckPay Checkout & Payment Links — Product Spec & Logic (`new-features.md`)

Date: January 1, 2027  
Repository: `bossbee4u/duckpay`

---

## 1. Vision & Goal

Give every DuckPay merchant a **drop-in checkout experience like Stripe Checkout and PayPal Buttons**, tailored for **Pakistani and International wallets/banks** with **0% per-transaction fees**.

Instead of forcing store owners to design their own payment instructions box, display account numbers, build a Transaction ID form, handle notification delays, and manually prevent double-spend, DuckPay provides:
1. A **merchant-configured Checkout** (their own receiving wallets + store branding).
2. **Server-Created Checkout Sessions** for online stores (tamper-proof amount, hosted page OR embedded modal popup).
3. **Dashboard Payment Links** for one-off orders (WhatsApp, Instagram, Facebook, freelance invoices) that always use DuckPay's built-in receipt/confirmation page.

---

## 2. Core Product Decisions & Business Logic

### A. Editable Checkout Branding (Simple & Focused)
Merchants configure their store identity once in **Dashboard → Store Checkout**:
- **Store Name** (required when branding is set; shown at the top of the checkout header).
- **Store Logo** (optional; supports **both** pasting an external image URL **and** uploading an image file).
  - **Image Storage Decision:** Uploaded logos are resized & compressed on the client to max **`256×256` WebP** (typically 10–25 KB, hard server limit **≤ 100 KB** data URL) and stored directly in MongoDB inside the merchant's checkout config document (`store_checkout_configs`). Zero extra object storage infra needed, survives Render redeploys, and loads in the same single API response as the checkout config.
  - **Fallback:** If no logo is set, the checkout automatically renders a clean circular monogram badge using the Store Name's initials.
- **Support Contact Details (all optional, shown in a clean "Need help?" strip on checkout):**
  - **Email** (`supportEmail` — `mailto:` link)
  - **WhatsApp** (`whatsapp` — normalized `https://wa.me/...` link)
  - **Phone** (`phone` — `tel:` link)
- **Explicitly Excluded for Now:** No QR code uploads/generation per wallet yet (kept clean with one-tap copy buttons for Account Title, Account Number / IBAN, and Amount).

### B. Plan-Based Copyright Footer (Admin-Editable)
- **Free Plan (`!plan.isPaid`):** Always displays the DuckPay copyright footer at the bottom of the checkout page (merchant cannot hide it).
- **All Paid Plans (`Starter`, `Pro`, `Enterprise` — `plan.isPaid === true`):** Copyright footer is **automatically hidden** (clean white-label checkout).
- **Admin Control:** Stored globally in MongoDB `system_settings.checkoutFooter` (`{ text, url }`, default `"Powered by DuckPay · © DuckPay"`). Admin can edit the text and optional link anytime from **Dashboard → Admin Hub** without redeploying.

### C. Receiving Wallets & Predefined Buyer Verification Inputs
- **Merchant Configures Receiving Details Only:**
  - Merchants choose which wallets/banks they accept (from DuckPay's Pakistan + International wallet catalog) and toggle them on/off.
  - Each wallet has **merchant setup fields** appropriate to that wallet type:
    - **Mobile Wallets** (Easypaisa, JazzCash, SadaPay, NayaPay, UPaisa, bKash, GCash): `Account Title`, `Mobile / Account Number`, optional `Instructions`.
    - **Banks** (Meezan, HBL, MCB, Alfalah, UBL, Allied, Faysal, Askari, Zindigi): `Account Title`, `Account Number`, `IBAN`, optional `Instructions`.
    - **International Wallets** (Wise, PayPal, Payoneer, Revolut, Cash App, Venmo, UPI, Binance): `Account Holder Name`, `Email / Handle / Tag / ID`, optional `Instructions`.
  - Each wallet carries a `currency` (e.g., `PKR`, `USD`, `EUR`, `GBP`, `INR`, `BDT`, `PHP`, `USDT`). At checkout, only enabled wallets matching the session's currency are displayed (or the specific wallet subset chosen when creating a Payment Link).
- **Buyer Verification Inputs Are Predefined Per Wallet (Not Editable by Merchant):**
  - Merchants **cannot** remove or alter the required buyer verification fields. This guarantees every checkout session maps cleanly to DuckPay's `PaymentsService.verifyPayment` rules and prevents merchants from accidentally breaking payment verification.
  - **Predefined inputs per wallet:**
    - **Primary input:** `Transaction ID` (required by default), with wallet-specific label and helper hint (e.g., *"Easypaisa Trx ID (e.g. 9876543210)"*, *"JazzCash TID"*, *"UTR / Reference Number"*).
    - **Fallback toggle ("Can't find Transaction ID? Verify with your name instead"):** Switches to `Sender Name` (required when fallback mode is active) and automatically uses the Checkout Session's creation timestamp + 60-minute window as the date bound—so the buyer never has to manually select a date/time.

### D. Confirmation Page Logic (Built-in vs. Custom Redirect)
- **Merchant Setting (`confirmation.mode`):**
  - `'DUCKPAY'` (default): After verification succeeds, stays on DuckPay's clean **Payment Confirmed** receipt view showing Store Name, Amount, Wallet, Transaction ID, Timestamp, Order Reference, and Store Support links.
  - `'REDIRECT'`: Merchant configures a `customConfirmationUrl` (e.g., `https://mystore.com/thank-you`). After verification succeeds, DuckPay shows a brief "Payment Confirmed ✓ — Redirecting…" state and redirects the buyer to:
    `{customConfirmationUrl}?sessionId={sessionId}&orderId={orderId}&status=paid`
- **Per-Session Override (Online Stores):** When an online store creates a Checkout Session via API, it may pass a per-order `successUrl` (which overrides the merchant's default `customConfirmationUrl`) and optional `cancelUrl`.
- **Dashboard Payment Links Rule:** Payment Links created directly from the merchant's Dashboard for separate/one-off orders **always use DuckPay's built-in confirmation/receipt page** (never redirect away), because there is no external store checkout waiting for a redirect.

---

## 3. Two Checkout Flows & Security Model

### Flow 1: Online Store (Server-Created Checkout Session)
1. Customer clicks **Pay** on the merchant's store.
2. **Merchant's backend server** calls `POST /api/v1/checkout/sessions` with their read-only/store API key (`sk_live_*`):
   ```json
   {
     "amount": 1500,
     "currency": "PKR",
     "orderId": "ORD-1042",
     "description": "Order #1042 — Running Shoes",
     "customerName": "Ali Khan",
     "successUrl": "https://mystore.com/orders/ORD-1042/confirmed",
     "cancelUrl": "https://mystore.com/checkout"
   }
   ```
3. DuckPay creates a tamper-proof `CheckoutSession` (`cs_...`, default expiry **30 minutes**) and returns:
   ```json
   {
     "sessionId": "cs_01J...",
     "checkoutUrl": "https://duckpay-ten.vercel.app/pay/cs_01J...",
     "expiresAt": "2027-01-01T12:54:00.000Z"
   }
   ```
4. Merchant either:
   - **Redirects** the buyer to `checkoutUrl` (Hosted Checkout — zero frontend work), **OR**
   - **Opens the embeddable popup/iframe** via `/checkout.js`: `DuckPay.open(sessionId, { onSuccess, onCancel })`.
5. Buyer selects a wallet → copies Account Title / Account Number / Exact Amount → sends money → enters Transaction ID (or Sender Name fallback) → clicks **Verify Payment**.
6. **Smart Auto-Retry Polling (30s):** Because bank/wallet notifications sometimes take 5–15 seconds to reach the merchant's Android phone and sync to DuckPay, if the first verification check returns `verified: false`, the checkout UI automatically shows *"Waiting for payment confirmation from wallet…"* and retries every **3 seconds** for up to **30 seconds** before asking the buyer to double-check their Transaction ID or retry.
7. **Atomic Double-Spend Lock:** When matched, DuckPay atomically links `matchedTxDocId` to this `CheckoutSession` (enforced by a unique partial index on `{ user: 1, matchedTxDocId: 1 }` in `checkout_sessions`) and marks the session `PAID`. Even under concurrent requests, **one captured payment can never pay for two checkout sessions**.
8. DuckPay dispatches the optional `checkout.session.completed` alert to the store's webhook URL (if configured) and redirects to `successUrl` (or notifies the embed via `postMessage` `onSuccess`).
9. Merchant's server can also verify final status anytime via `GET /api/v1/checkout/sessions/:sessionId` (`status === 'PAID'`).

### Flow 2: Dashboard Payment Link (One-Off / Social Media Orders)
1. Merchant opens **Dashboard → Store Checkout → Payment Links** and clicks **Create Payment Link**.
2. Merchant fills in:
   - **Amount** & **Currency**
   - **Order Reference / Description** (optional, e.g., `"Invoice #12 — Custom Jacket"`)
   - **Wallets to Show** (defaults to all enabled wallets for that currency; merchant can uncheck any for this specific order)
   - **Expiry** (e.g., 30 min, 2 hours, 24 hours, or 7 days)
3. DuckPay creates a `CheckoutSession` with `source: 'PAYMENT_LINK'` and `confirmationMode: 'DUCKPAY'`.
4. Merchant copies the shareable link (`https://duckpay-ten.vercel.app/pay/cs_...`) and sends it on WhatsApp/Instagram.
5. Buyer pays, verifies, and lands on **DuckPay's built-in confirmation receipt page**. Merchant sees the link status flip to **Paid** in Dashboard.

---

## 4. Security & Abuse Prevention Invariants

1. **No Secret Keys in Browser:** The public checkout page (`/pay/[sessionId]`) and `/checkout.js` never touch `sk_live_*`. They only interact with public session endpoints scoped strictly to that single `sessionId`.
2. **Server-Locked Amount:** Buyers cannot modify the payment amount or currency from the browser—those values are fixed when the session is created.
3. **Strict Anti-Brute-Force Rate Limiting:** Public `POST /api/v1/checkout/sessions/:sessionId/verify` enforces both IP throttling and a per-session attempt counter (e.g., max 20 verification attempts per session) so attackers cannot guess Transaction IDs.
4. **Atomic Double-Spend Lock:** Unique partial MongoDB index `{ user: 1, matchedTxDocId: 1 }` on `checkout_sessions` guarantees a captured `PaymentTransaction` can only ever settle **one** `CheckoutSession`.
5. **Safe URLs & Uploaded Images:**
   - `logoUrl` accepts only `https://`, `http://`, or `data:image/(webp|png|jpeg);base64,...` (strictly rejecting `javascript:` or SVG scripts) and caps base64 uploads at **100 KB**.
   - `customConfirmationUrl`, `successUrl`, and `cancelUrl` accept only `https://` (or `http://localhost` for dev).
6. **Zero PII Leakage:** Public `GET /api/v1/checkout/sessions/:sessionId` returns *only* the merchant's public branding, enabled wallets for that session, session amount/currency/status/expiry, and footer config—never merchant email/user ID/keys or other transactions.

---

## 5. Phased Rollout Strategy

To keep each milestone small, testable, and low-risk:
- **Phase 1:** Admin-editable Checkout Copyright Footer + Merchant Store Checkout Config (Branding, Logo URL/Upload to MongoDB, Confirmation Page mode, Receiving Wallets) + **Live Interactive Checkout Preview** in Dashboard.
- **Phase 2:** `CheckoutSession` backend + Public Hosted Checkout Page (`/pay/[sessionId]`) with auto-retry verification, atomic double-spend lock, built-in Confirmation Page / Custom Redirect + Dashboard **Create Payment Link** flow.
- **Phase 3:** Drop-in Embed Script (`/checkout.js` modal popup & inline iframe via `postMessage`) + updated plain-language `/docs/quickstart` and AI Setup Prompt.
- **Phase 4 (Future):** `checkout.session.completed` webhook event, checkout conversion analytics, and copy-paste WooCommerce/Shopify snippets.
