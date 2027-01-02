<p align="center">
  <a href="https://duckvg.pro">
    <img src="web/public/images/duckvg-logo.png" alt="DuckVG logo" width="88" height="88">
  </a>
</p>

<h1 align="center">DuckVG</h1>

<p align="center">
  Turn your Android phone into an instant payment verification gateway.<br>
  Capture incoming Wise, Revolut, Payoneer, Easypaisa, JazzCash, SadaPay, NayaPay, and bank transfer alerts — verify orders with Fast Pay links, a read-only REST API, and signed HMAC webhooks. Zero per-transaction fees.
</p>

<p align="center">
  <a href="https://duckvg.pro"><b>Website</b></a> ·
  <a href="https://duckvg.pro/docs/quickstart"><b>Quickstart Docs</b></a> ·
  <a href="https://duckvg.pro/#download"><b>Download Android App</b></a> ·
  <a href="https://github.com/bossbee4u/duckpay/releases/latest"><b>Latest Release</b></a> ·
  <a href="https://api.duckvg.pro/api/v1/health"><b>API Health</b></a>
</p>

<p align="center">
  <a href="https://github.com/bossbee4u/duckpay/releases/latest"><img src="https://img.shields.io/github/v/release/bossbee4u/duckpay?style=flat&color=c4620a" alt="Latest release"></a>
  <img src="https://img.shields.io/badge/Android-8.0%2B-c4620a?style=flat" alt="Android 8.0+">
  <img src="https://img.shields.io/badge/Stack-NestJS%20%7C%20Next.js%20%7C%20Kotlin-1c1917?style=flat" alt="Tech stack">
</p>

---

## Overview

DuckVG lets merchants and developers automatically confirm incoming wallet and bank transfers using the Android phone they already own — funds land directly in your account with **0% per-transaction fees**.

The monorepo contains all three components:

| Directory | Component | Stack |
|---|---|---|
| [`api/`](api) | REST API, device pairing, incoming parser, webhooks, admin hub | NestJS, MongoDB Atlas, Redis (Bull), Nodemailer |
| [`web/`](web) | Marketing site, merchant dashboard, Fast Pay checkout, admin hub | Next.js 16, React 19, Tailwind CSS v4, NextAuth v4 |
| [`android/`](android) | Android companion app (`com.duckvg.pro`) | Kotlin, Jetpack Compose, Material 3, Play Services Code Scanner |

---

## Key Features

- **6-Character Code & QR Pairing:** Link an Android device in seconds with a short `XXX-XXX` code or QR scan — no manual API key pasting, no `CAMERA` permission required. Credentials are stored permanently in Android KeyStore (AES-256-GCM).
- **Zero SMS / Contacts Permissions:** Uses Android's `NotificationListenerService` with an in-app Prominent Disclosure & Consent flow to read incoming notifications strictly from the apps you explicitly enable.
- **Incoming-Only Filter:** Automatically skips OTPs, promos, cashback notices, and outgoing debits so only real incoming payments count toward your monthly quota.
- **Offline Bulk Queue:** Incoming payment notifications persist locally first and flush sequentially when online so burst payments or brief dropouts are never lost.
- **Anti-Hijacking Guard:** Blocks 17 messaging/authenticator packages and 6 suspicious substrings before reading notification text.
- **Remote Parser Rules:** Add or update wallet/bank regex rules in the Admin Hub — connected Android devices sync them automatically.
- **In-App Update Checker & Force Update:** Reads the latest release from the database (`GET /api/v1/payments/app-version`), supports manual **Check for Updates** in Settings, and enforces optional/required updates on direct builds.
- **Read-Only Store API (`sk_live_*`):** Verify payments from your backend with strict `STORE_READ` keys that can never ingest or mutate data.
- **HMAC Webhooks:** Optional `payment.captured` and `payment.test` webhooks signed with SHA-256 and backed by Redis/Bull retries.
- **DB-Backed Admin Hub:** Manage users, plan orders, plans, payment methods, parser rules, and app updates directly from `/dashboard/admin`.

---

## Plans

Plans are activated directly on your account (no license keys).

| Plan | Devices | Monthly Transactions | API Rate Limit | Support |
|---|---:|---:|---:|---|
| **Free** | 1 | 40 | 5 req/min | — |
| **Starter** | 1 | 160 | 15 req/min | Basic |
| **Pro** *(Most Popular)* | 3 | 400 | 50 req/min | Priority |
| **Enterprise** | 5 | 1,000 | 100 req/min | Priority |

---

## Quick Start

1. **Create an account** at [duckvg.pro](https://duckvg.pro).
2. **Download & install** the Android app: [duckpay-v1.1.1.apk](https://github.com/bossbee4u/duckpay/releases/download/v1.1.1/duckpay-v1.1.1.apk) (Android 8.0+).
3. **Grant Notification Access** after reviewing the in-app disclosure.
4. **Link your device:** open the app, tap **Get Pairing Code** or **Scan Dashboard QR Code**, and approve it in your dashboard.
5. **Select apps to monitor** under the **Apps** tab (e.g., Wise, Revolut, Easypaisa, JazzCash, SadaPay, NayaPay, HBL, Meezan).
6. **Generate a read-only Store API key** (`sk_live_*`) under **API Keys** in your dashboard.

---

## Verify a Payment (API)

Your backend queries `GET /api/v1/payments/verify` with your `sk_live_*` key in the `x-api-key` header:

```bash
curl -G "https://api.duckvg.pro/api/v1/payments/verify" \
  -H "x-api-key: sk_live_YOUR_API_KEY" \
  --data-urlencode "transactionId=TID8842103" \
  --data-urlencode "amount=1500" \
  --data-urlencode "provider=easypaisa"
```

```js
// Node.js (fetch)
const params = new URLSearchParams({
  transactionId: 'TID8842103',
  amount: '1500',
  provider: 'easypaisa',
})

const res = await fetch(
  `https://api.duckvg.pro/api/v1/payments/verify?${params}`,
  { headers: { 'x-api-key': process.env.DUCKVG_API_KEY } },
)
const data = await res.json()
```

---

## Webhooks

Configure webhooks in **Dashboard → API Keys**. Supported events:

| Event | Description |
|---|---|
| `payment.captured` | Fired when a verified incoming payment notification is stored |
| `payment.test` | Fired when triggering a test delivery from the dashboard |

Every webhook request includes:
- `X-DuckPay-Event` — event type (`payment.captured` or `payment.test`)
- `X-DuckPay-Timestamp` — Unix timestamp in seconds
- `X-DuckPay-Signature` — `t=<timestamp>,v1=<hex_hmac_sha256>`

Verify the signature against the raw request body using your signing secret before trusting the payload.

---

## Architecture

1. Customer sends money directly to your wallet or bank account.
2. Android receives the payment notification → **DuckVG** filters incoming-only alerts, checks anti-hijacking rules, queues locally, and posts to `POST /api/v1/payments/ingest` with the device's paired credential.
3. The **NestJS API** parses the transaction (`provider`, `amount`, `transactionId`, `senderName`), deduplicates it, stores it in MongoDB, and dispatches any matching signed webhooks via Redis/Bull.
4. Your store verifies the order using `GET /api/v1/payments/verify` (with a `sk_live_*` key) and/or the `payment.captured` webhook.

---

## Local Development

Both `api/` and `web/` use **`npm`** (Node.js 24+).

### API (`api/`)

```bash
cd api
npm install
npm run start:dev     # http://localhost:3001
npm run build         # production compile
npm test              # Jest unit tests
```

Required env vars: `MONGO_URI`, `REDIS_URL`, `JWT_SECRET`, `FRONTEND_URL`, `APP_PUBLIC_URL`, `API_PUBLIC_URL`, `CORS_ORIGINS`, `MAIL_*`.

### Web (`web/`)

```bash
cd web
npm install
npm run dev           # http://localhost:3000
npm run typecheck     # tsc --noEmit
npm run build         # production build
```

Required env vars: `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_API_BASE_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`.

### Android (`android/`)

Open `android/` in Android Studio or build via Gradle:

```bash
cd android
./gradlew testDevDirectDebugUnitTest assembleDevDirectDebug
```

For a signed production release APK (`com.duckvg.pro`), place `keystore.properties` and your `.jks` file in `android/` (both gitignored) and run:

```bash
./gradlew assembleProdDirectRelease   # Direct APK
./gradlew bundleProdStoreRelease      # Google Play Store AAB
```

---

## Deployment

- **Web:** Deployed on Vercel (`web/` root directory, `npm`). Uses `web/vercel.json` ignore command so API-only commits skip web rebuilds.
- **API:** Deployed on Render (`api/` root directory, `npm start`). Set **Build Filters → Included Paths: `api/**`** so web-only commits skip API rebuilds.
- **Android Releases:** Published via GitHub Releases (direct) and Google Play Console (store AAB). Saving a new `versionCode`, `versionName`, `apkUrl`, and `releaseNotes` in `/dashboard/admin` → **App Updates** immediately updates both the homepage download button/QR code and the in-app updater.

---

## Support

- Email: [support@duckvg.pro](mailto:support@duckvg.pro)
- Website: [duckvg.pro](https://duckvg.pro)
- Issues: [GitHub Issues](https://github.com/bossbee4u/duckpay/issues)
