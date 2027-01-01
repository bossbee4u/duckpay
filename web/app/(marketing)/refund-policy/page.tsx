import type { Metadata } from 'next'
import { Brand } from '@/config/brand'
import { Routes } from '@/config/routes'
import { LegalPageShell } from '../_components/legal-page-shell'

export const metadata: Metadata = {
  title: `Refund Policy — ${Brand.name}`,
  description: `Refund policy for ${Brand.name} paid plans and buyer-to-merchant payment clarity.`,
}

export default function RefundPolicyPage() {
  return (
    <LegalPageShell
      activeHref={Routes.refundPolicy}
      eyebrow='Legal'
      title='Refund Policy'
      summary={`Clear refund rules for ${Brand.name} subscription upgrades and buyer purchases made through merchant checkouts.`}
      updatedAt='January 1, 2027'
      highlights={[
        { label: 'Plan Refund Window', value: '7 days from activation' },
        { label: 'Processing Time', value: '3–5 business days' },
        { label: 'Store Purchases', value: 'Handled by the merchant directly' },
      ]}
      sections={[
        {
          title: 'DuckPay Subscription Upgrades',
          body: (
            <p>
              Paid plans (Starter, Pro, and Enterprise) are eligible for a full
              refund within <strong className='font-medium text-foreground'>7 days</strong>{' '}
              of purchase if your account has not exceeded the Free tier limits
              during that billing cycle (e.g., unlocking quota-locked
              transactions or using multiple active devices).
            </p>
          ),
        },
        {
          title: 'Duplicate or Accidental Transfers',
          body: (
            <p>
              If you accidentally sent a duplicate upgrade payment or paid the
              wrong amount while upgrading your {Brand.name} plan, contact us
              with your Transaction ID and we will refund the extra amount in
              full after verification.
            </p>
          ),
        },
        {
          title: 'Buyer Payments to Merchant Stores',
          body: (
            <p>
              {Brand.name} never collects or holds money paid to merchants via
              Fast Pay links or hosted checkout pages. If you are a customer
              requesting a refund for a product or order, please contact the
              store directly using the support links shown on your receipt.
            </p>
          ),
        },
        {
          title: 'How to Request a Refund',
          body: (
            <p>
              Email{' '}
              <a
                href={`mailto:${Brand.supportEmail}`}
                className='text-foreground underline underline-offset-4'
              >
                {Brand.supportEmail}
              </a>{' '}
              from your registered account email with your order reference,
              Transaction ID, and return wallet/bank details. Approved refunds
              are sent within 3–5 business days.
            </p>
          ),
        },
      ]}
    />
  )
}
