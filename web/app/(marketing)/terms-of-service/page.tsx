import type { Metadata } from 'next'
import { Brand } from '@/config/brand'

export const metadata: Metadata = {
  title: `Terms of Service — ${Brand.name}`,
  description: `Terms governing your use of the ${Brand.name} platform, API, and Android device app.`,
}

export default function TermsOfServicePage() {
  return (
    <div className='mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8'>
      <p className='label-mono'>Legal</p>
      <h1 className='mt-2 text-3xl font-semibold tracking-tight'>
        Terms of Service
      </h1>
      <p className='mt-2 text-sm text-muted-foreground'>
        Effective date: December 30, 2026
      </p>

      <div className='mt-8 space-y-6 text-sm leading-relaxed text-muted-foreground'>
        <section>
          <h2 className='text-base font-semibold text-foreground'>
            1. Service Overview
          </h2>
          <p className='mt-2'>
            {Brand.name} provides software tools that forward payment
            notifications from your own Android device to your dashboard, API,
            and optional webhooks. {Brand.name} is not a bank, wallet provider,
            or payment processor and never holds merchant funds.
          </p>
        </section>

        <section>
          <h2 className='text-base font-semibold text-foreground'>
            2. Merchant Responsibilities
          </h2>
          <p className='mt-2'>
            You are responsible for securing your API keys, validating webhook
            HMAC signatures, maintaining order deduplication in your own store
            database, and using {Brand.name} only with accounts you are
            authorized to operate.
          </p>
        </section>

        <section>
          <h2 className='text-base font-semibold text-foreground'>
            3. Plans & License Keys
          </h2>
          <p className='mt-2'>
            Free accounts include 1 device and 50 captured transactions per
            month. Additional transactions are stored safely as QUOTA_LOCKED and
            unlocked when a valid paid license key is activated.
          </p>
        </section>

        <section>
          <h2 className='text-base font-semibold text-foreground'>
            4. Contact
          </h2>
          <p className='mt-2'>
            Questions about these terms can be sent to{' '}
            <a
              href={`mailto:${Brand.supportEmail}`}
              className='text-foreground underline'
            >
              {Brand.supportEmail}
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  )
}
