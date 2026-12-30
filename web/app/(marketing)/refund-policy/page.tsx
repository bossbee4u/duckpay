import type { Metadata } from 'next'
import { Brand } from '@/config/brand'

export const metadata: Metadata = {
  title: `Refund Policy — ${Brand.name}`,
  description: `Refund policy for ${Brand.name} license keys and paid plans.`,
}

export default function RefundPolicyPage() {
  return (
    <div className='mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8'>
      <p className='label-mono'>Legal</p>
      <h1 className='mt-2 text-3xl font-semibold tracking-tight'>
        Refund Policy
      </h1>
      <p className='mt-2 text-sm text-muted-foreground'>
        Effective date: December 30, 2026
      </p>

      <div className='mt-8 space-y-6 text-sm leading-relaxed text-muted-foreground'>
        <section>
          <h2 className='text-base font-semibold text-foreground'>
            1. Eligibility
          </h2>
          <p className='mt-2'>
            Unused {Brand.name} license keys ({Brand.licensePrefix}*) are
            eligible for a full refund within 7 days of purchase. Once a license
            key is activated and unlocks transactions or additional device
            slots, refunds are evaluated case by case.
          </p>
        </section>

        <section>
          <h2 className='text-base font-semibold text-foreground'>
            2. How to Request a Refund
          </h2>
          <p className='mt-2'>
            Email{' '}
            <a
              href={`mailto:${Brand.supportEmail}`}
              className='text-foreground underline'
            >
              {Brand.supportEmail}
            </a>{' '}
            from your registered account email with your order reference and
            reason for the request.
          </p>
        </section>
      </div>
    </div>
  )
}
