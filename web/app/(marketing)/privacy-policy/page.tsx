import type { Metadata } from 'next'
import { Brand } from '@/config/brand'

export const metadata: Metadata = {
  title: `Privacy Policy — ${Brand.name}`,
  description: `How ${Brand.name} handles account data, API keys, and payment notification payloads.`,
}

export default function PrivacyPolicyPage() {
  return (
    <div className='mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8'>
      <p className='label-mono'>Legal</p>
      <h1 className='mt-2 text-3xl font-semibold tracking-tight'>
        Privacy Policy
      </h1>
      <p className='mt-2 text-sm text-muted-foreground'>
        Effective date: December 30, 2026
      </p>

      <div className='mt-8 space-y-6 text-sm leading-relaxed text-muted-foreground'>
        <section>
          <h2 className='text-base font-semibold text-foreground'>
            1. Information We Collect
          </h2>
          <p className='mt-2'>
            When you create a {Brand.name} account (email/password or Google
            Sign-In), we store your name, email address, and verification
            status. When you link an Android device, we store only the
            payment notifications from the specific wallet or bank apps you
            choose to monitor.
          </p>
        </section>

        <section>
          <h2 className='text-base font-semibold text-foreground'>
            2. Least-Privilege Android Permissions
          </h2>
          <p className='mt-2'>
            The {Brand.name} Android app does not request SMS, Contacts, Camera,
            Microphone, Storage, or Accessibility permissions. Only Notification
            Listener access is used to forward selected payment alerts.
          </p>
        </section>

        <section>
          <h2 className='text-base font-semibold text-foreground'>
            3. Key Storage & Security
          </h2>
          <p className='mt-2'>
            Store API keys and device keys are stored hashed (SHA-256) on our
            servers and shown only once at creation. On Android, device tokens
            are encrypted using the Android KeyStore (AES-256-GCM).
          </p>
        </section>

        <section>
          <h2 className='text-base font-semibold text-foreground'>
            4. Contact & Deletion Requests
          </h2>
          <p className='mt-2'>
            You can delete your account from the dashboard at any time or email{' '}
            <a
              href={`mailto:${Brand.supportEmail}`}
              className='text-foreground underline'
            >
              {Brand.supportEmail}
            </a>{' '}
            for privacy requests.
          </p>
        </section>
      </div>
    </div>
  )
}
