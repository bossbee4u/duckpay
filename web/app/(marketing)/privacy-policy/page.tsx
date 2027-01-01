import type { Metadata } from 'next'
import { Brand } from '@/config/brand'
import { Routes } from '@/config/routes'
import { LegalPageShell } from '../_components/legal-page-shell'

export const metadata: Metadata = {
  title: `Privacy Policy — ${Brand.name}`,
  description: `How ${Brand.name} collects, protects, and deletes account, device, and payment notification data.`,
}

export default function PrivacyPolicyPage() {
  return (
    <LegalPageShell
      activeHref={Routes.privacyPolicy}
      eyebrow='Legal'
      title='Privacy Policy'
      summary={`How ${Brand.name} handles your account details, Android payment notifications, and buyer verification data.`}
      updatedAt='January 1, 2027'
      highlights={[
        { label: 'Android Permissions', value: 'Notification access only' },
        { label: 'API & Device Keys', value: 'SHA-256 hashed, shown once' },
        { label: 'Expired Fast Pay Links', value: 'Auto-deleted automatically' },
      ]}
      sections={[
        {
          title: 'Account & Store Information',
          body: (
            <p>
              When you register with email/password or Google Sign-In, we store
              your name, email address, and account plan status. If you configure
              Brand Settings or Receiving Wallets, we store your store name,
              optional logo, support contact details, and public receiving
              account numbers so they can be displayed on your Fast Pay and
              hosted checkout pages.
            </p>
          ),
        },
        {
          title: 'Android Notification Access',
          body: (
            <>
              <p>
                The {Brand.name} Android app uses least-privilege permissions: it
                never requests SMS, Contacts, Camera, Microphone, Storage, or
                Accessibility access.
              </p>
              <p>
                Only notifications from the specific wallet and bank apps you
                explicitly enable in the app are parsed for incoming payment
                details (amount, currency, transaction ID, sender name, and
                timestamp). OTPs, promotional messages, and outgoing transfers
                are ignored.
              </p>
            </>
          ),
        },
        {
          title: 'Hosted Checkout & Fast Pay Buyer Data',
          body: (
            <p>
              When a buyer verifies a payment on a hosted checkout or Fast Pay
              page, we process their selected wallet, Transaction ID, and
              optional Sender Name solely to match the transfer against the
              merchant&apos;s captured payment notifications. Unpaid Fast Pay
              links are automatically deleted once they expire.
            </p>
          ),
        },
        {
          title: 'Data Security & Retention',
          body: (
            <p>
              Store API keys ({Brand.apiKeyPrefix}*) and device keys are stored
              using one-way SHA-256 hashes and are never readable after creation.
              On Android, credentials are encrypted via Android KeyStore
              (AES-256-GCM). Webhook deliveries are signed with HMAC-SHA256.
            </p>
          ),
        },
        {
          title: 'Your Rights & Account Deletion',
          body: (
            <p>
              You may export your payment records or request permanent account
              deletion at any time from{' '}
              <strong className='font-medium text-foreground'>
                Dashboard → Account
              </strong>
              , or by emailing{' '}
              <a
                href={`mailto:${Brand.supportEmail}`}
                className='text-foreground underline underline-offset-4'
              >
                {Brand.supportEmail}
              </a>
              .
            </p>
          ),
        },
      ]}
    />
  )
}
