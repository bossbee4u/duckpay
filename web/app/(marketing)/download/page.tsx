import type { Metadata } from 'next'
import Link from 'next/link'
import {
  ArrowRight,
  BatteryCharging,
  ShieldCheck,
  Smartphone,
} from 'lucide-react'
import { Brand } from '@/config/brand'
import { Routes } from '@/config/routes'
import { Button } from '@/components/ui/button'

export const metadata: Metadata = {
  title: `Download ${Brand.name} Android App`,
  description: `Install the lightweight ${Brand.name} Android device app (${Brand.androidPackage}) with Anti-Hijacking Guard.`,
}

const installSteps = [
  {
    step: '01',
    title: 'Install the APK on your Android phone',
    detail:
      'Use a dedicated or primary Android device running Android 8.0+. Enable "Install unknown apps" if sideloading the APK.',
  },
  {
    step: '02',
    title: 'Grant Notification Access',
    detail:
      'Allow Notification Listener access so DuckPay can read payment alerts from only the wallet and bank apps you select.',
  },
  {
    step: '03',
    title: 'Disable battery optimization',
    detail:
      'Enable the 24/7 Keep-Alive Service toggle in the app and whitelist DuckPay in your OEM autostart settings.',
  },
  {
    step: '04',
    title: 'Pair with your dashboard',
    detail:
      'Sign in on the web, create a Device Key (dp_dev_*) or open /link-device, and enter your server API URL in Settings.',
  },
]

const securityNotes = [
  'Zero SMS, Contacts, Camera, Microphone, Storage, or Accessibility permissions',
  'Anti-Hijacking Guard blocks 17 known spoof/cloner/mirroring packages and 6 substrings',
  'Keys stored encrypted with Android KeyStore (AES-256-GCM)',
  'Runs a lightweight foreground service that auto-restarts after device reboot',
]

export default function DownloadPage() {
  return (
    <div className='mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8'>
      <p className='label-mono'>Android device app</p>
      <h1 className='mt-2 text-3xl font-semibold tracking-tight sm:text-4xl'>
        Download {Brand.name} for Android
      </h1>
      <p className='mt-3 text-base text-muted-foreground'>
        Package ID:{' '}
        <code className='rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground'>
          {Brand.androidPackage}
        </code>{' '}
        — a lean notification forwarder built for Easypaisa, JazzCash, SadaPay,
        NayaPay, and Pakistani bank alerts.
      </p>

      <div className='mt-8 rounded-xl border border-border bg-card p-6'>
        <div className='flex flex-col justify-between gap-4 sm:flex-row sm:items-center'>
          <div className='flex items-start gap-3'>
            <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'>
              <Smartphone className='h-5 w-5' />
            </div>
            <div>
              <h2 className='text-base font-semibold'>
                {Brand.name} Android APK
              </h2>
              <p className='text-sm text-muted-foreground'>
                Android 8.0+ · Least-privilege permissions · 24/7 keep-alive
              </p>
            </div>
          </div>
          <div className='flex flex-wrap gap-2'>
            <Button asChild>
              <Link href={Routes.linkDevice}>
                Pair device
                <ArrowRight className='ml-2 h-4 w-4' />
              </Link>
            </Button>
            <Button asChild variant='outline'>
              <a
                href={`mailto:${Brand.supportEmail}?subject=${encodeURIComponent(
                  `${Brand.name} Android APK Request`
                )}`}
              >
                Request latest APK
              </a>
            </Button>
          </div>
        </div>
        <p className='mt-4 border-t border-border pt-4 text-xs text-muted-foreground'>
          During early release, request the signed APK via{' '}
          <a
            href={`mailto:${Brand.supportEmail}`}
            className='underline hover:text-foreground'
          >
            {Brand.supportEmail}
          </a>{' '}
          or build directly from the Android project inside the repository.
        </p>
      </div>

      <section className='mt-12'>
        <h2 className='text-xl font-semibold tracking-tight'>Setup steps</h2>
        <div className='mt-5 space-y-4'>
          {installSteps.map((item) => (
            <div
              key={item.step}
              className='rounded-xl border border-border bg-card p-5'
            >
              <span className='label-mono num text-primary'>{item.step}</span>
              <h3 className='mt-1.5 text-sm font-semibold'>{item.title}</h3>
              <p className='mt-1 text-sm text-muted-foreground'>
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className='mt-12 rounded-xl border border-border bg-shell/50 p-6'>
        <div className='flex items-center gap-2'>
          <ShieldCheck className='h-5 w-5 text-primary' />
          <h2 className='text-base font-semibold'>
            Privacy & Anti-Hijacking Guard
          </h2>
        </div>
        <ul className='mt-4 space-y-2.5 text-sm text-muted-foreground'>
          {securityNotes.map((note) => (
            <li key={note} className='flex items-start gap-2.5'>
              <BatteryCharging className='mt-0.5 h-4 w-4 shrink-0 text-primary' />
              <span>{note}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
