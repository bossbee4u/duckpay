import type { Metadata } from 'next'
import { Brand } from '@/config/brand'
import { Routes } from '@/config/routes'
import { LegalPageShell } from '../_components/legal-page-shell'

export const metadata: Metadata = {
  title: `Terms of Service — ${Brand.name}`,
  description: `Terms governing your use of the ${Brand.name} platform, Fast Pay links, API, and Android app.`,
}

export default function TermsOfServicePage() {
  return (
    <LegalPageShell
      activeHref={Routes.termsOfService}
      eyebrow='Legal'
      title='Terms of Service'
      summary={`The terms that govern your use of ${Brand.name}'s Android app, Fast Pay links, hosted checkout, and verification API.`}
      updatedAt='January 1, 2027'
      highlights={[
        { label: 'Role', value: 'Verification software only' },
        { label: 'Merchant Funds', value: '0% custody — paid directly to you' },
        { label: 'Plan Billing', value: 'Direct account upgrades, no lock-in' },
      ]}
      sections={[
        {
          title: 'Software-Only Service',
          body: (
            <p>
              {Brand.name} provides payment notification forwarding, Fast Pay
              links, hosted checkout pages, and read-only verification APIs.{' '}
              {Brand.name} is not a bank, wallet operator, money transmitter, or
              payment processor and never holds, settles, or touches merchant or
              buyer funds.
            </p>
          ),
        },
        {
          title: 'Merchant Responsibilities',
          body: (
            <ul className='list-disc space-y-1.5 pl-5'>
              <li>
                Link only Android devices and wallet/bank accounts that you own
                or are authorized to operate.
              </li>
              <li>
                Keep your Store API keys ({Brand.apiKeyPrefix}*) strictly on
                your backend server and verify HMAC signatures on webhook
                endpoints.
              </li>
              <li>
                Fulfill buyer orders, handle customer support, and resolve
                disputes or refunds directly with your customers.
              </li>
            </ul>
          ),
        },
        {
          title: 'Plans, Quotas & Direct Activation',
          body: (
            <p>
              Free accounts include 1 linked device and 40 captured transactions
              per month, with {Brand.name} branding displayed on hosted checkout
              footers. Transactions beyond your monthly limit are preserved
              safely as{' '}
              <code className='rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground'>
                QUOTA_LOCKED
              </code>{' '}
              and unlocked automatically when you upgrade to Starter, Pro, or
              Enterprise. Paid plans are activated directly on your account and
              remove {Brand.name} checkout branding.
            </p>
          ),
        },
        {
          title: 'Acceptable Use',
          body: (
            <p>
              You may not use {Brand.name} for fraudulent activity, unauthorized
              interception of third-party notifications, or to bypass rate
              limits and anti-replay protections. We reserve the right to
              suspend accounts that violate these terms.
            </p>
          ),
        },
        {
          title: 'Availability & Limitation of Liability',
          body: (
            <p>
              Payment notification delivery depends on your Android device&apos;s
              connectivity, battery settings, and third-party banking apps.{' '}
              {Brand.name} is provided &quot;as is&quot; and is not liable for
              delayed notifications, third-party bank outages, or indirect
              business losses.
            </p>
          ),
        },
      ]}
    />
  )
}
