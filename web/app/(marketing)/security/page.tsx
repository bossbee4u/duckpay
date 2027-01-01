import type { Metadata } from 'next'
import { Brand } from '@/config/brand'
import { Routes } from '@/config/routes'
import { LegalPageShell } from '../_components/legal-page-shell'

export const metadata: Metadata = {
  title: `Security — ${Brand.name}`,
  description: `How ${Brand.name} protects merchant API keys, Android devices, hosted checkouts, and webhooks.`,
}

export default function SecurityPage() {
  return (
    <LegalPageShell
      activeHref={Routes.security}
      eyebrow='Trust & Security'
      title='Security at DuckPay'
      summary={`Built from the ground up with zero fund custody, read-only store keys, and strict anti-replay protection.`}
      updatedAt='January 1, 2027'
      highlights={[
        { label: 'Fund Custody', value: 'Zero — direct to your account' },
        { label: 'Store API Keys', value: 'Read-only & SHA-256 hashed' },
        { label: 'Checkout Protection', value: 'Anti-replay & rate-limited' },
      ]}
      sections={[
        {
          title: 'Zero Custody & Read-Only Verification',
          body: (
            <p>
              {Brand.name} cannot initiate transfers, access your wallet PIN, or
              move funds. Store API keys ({Brand.apiKeyPrefix}*) are strictly
              read-only — they can only check whether a payment arrived and
              create checkout sessions, never modify your account or linked
              devices.
            </p>
          ),
        },
        {
          title: 'Minimal Android Permissions',
          body: (
            <p>
              The Android app only requests Notification Listener access for the
              specific wallet/bank apps you toggle on. Device credentials are
              stored inside the hardware-backed Android KeyStore using
              AES-256-GCM encryption.
            </p>
          ),
        },
        {
          title: 'Anti-Replay & Brute-Force Protection',
          body: (
            <ul className='list-disc space-y-1.5 pl-5'>
              <li>
                Every checkout session locks the expected amount and allowed
                wallets on the server — clients cannot tamper with prices.
              </li>
              <li>
                A unique database index guarantees one wallet transfer can never
                be reused to pay a second order.
              </li>
              <li>
                Public checkout verification enforces IP rate limiting and a
                per-session attempt cap to block Transaction ID guessing.
              </li>
            </ul>
          ),
        },
        {
          title: 'Signed Webhooks (HMAC-SHA256)',
          body: (
            <p>
              Every webhook event includes a timestamped HMAC-SHA256 signature
              header (
              <code className='rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground'>
                {Brand.webhookHeaders.signature}
              </code>
              ) so your server can verify authenticity and reject replayed
              requests.
            </p>
          ),
        },
        {
          title: 'Responsible Disclosure',
          body: (
            <p>
              Found a security issue? Please email{' '}
              <a
                href={`mailto:${Brand.supportEmail}`}
                className='text-foreground underline underline-offset-4'
              >
                {Brand.supportEmail}
              </a>{' '}
              with details and we will respond promptly.
            </p>
          ),
        },
      ]}
    />
  )
}
