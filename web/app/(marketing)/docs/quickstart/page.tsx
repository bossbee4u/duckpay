import type { Metadata } from 'next'
import Link from 'next/link'
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  Download,
  QrCode,
  Send,
  ShieldCheck,
  Smartphone,
  Store,
  Wallet,
} from 'lucide-react'
import { Brand } from '@/config/brand'
import { Routes } from '@/config/routes'
import { Button } from '@/components/ui/button'
import { QuickstartStoreTabs } from './quickstart-store-tabs'

export const metadata: Metadata = {
  title: `Setup Guide — ${Brand.name}`,
  description: `Step-by-step guide to set up ${Brand.name} on your Android phone and verify Easypaisa, JazzCash, SadaPay, NayaPay, and bank payments in your store.`,
}

const HOW_IT_WORKS = [
  {
    step: '1',
    title: 'Customer sends money to you',
    description:
      'Your store checkout shows your own Easypaisa, JazzCash, SadaPay, NayaPay, or bank account details. Money goes straight to your account with 0% fees.',
    icon: Wallet,
  },
  {
    step: '2',
    title: 'Customer enters their Transaction ID',
    description:
      'After paying, your customer types the Transaction ID (or their name) on your checkout page and clicks Confirm.',
    icon: Store,
  },
  {
    step: '3',
    title: 'Your Android phone reads the alert',
    description:
      `When the payment notification arrives on your phone, the ${Brand.name} app automatically reads it and saves it to your account.`,
    icon: Smartphone,
  },
  {
    step: '4',
    title: 'Your store confirms the order',
    description:
      `Your website asks ${Brand.name} if that payment arrived. ${Brand.name} replies Yes or No, and your store marks the order paid automatically.`,
    icon: CheckCircle2,
  },
] as const

const PHONE_STEPS = [
  {
    step: '01',
    title: 'Download & install the Android app',
    description:
      `Install ${Brand.name} on the Android phone (Android 8.0+) where you receive your Easypaisa, JazzCash, SadaPay, NayaPay, or bank notifications.`,
    icon: Download,
  },
  {
    step: '02',
    title: 'Allow Notification Access & background running',
    description:
      `Open the app and allow Notification Access when asked — this lets ${Brand.name} read incoming payment alerts (no SMS, contacts, or camera access needed). Also turn off battery restriction so Android keeps it running.`,
    icon: Bell,
  },
  {
    step: '03',
    title: 'Pair your phone with your account',
    description:
      'Tap "Get code" or "Scan QR" in the app, then approve the 6-character code in your web dashboard. Your phone connects automatically — no manual key pasting needed.',
    icon: QrCode,
  },
  {
    step: '04',
    title: 'Choose which wallet & bank apps to watch',
    description:
      'In the Android app, open the Apps tab and turn on only the wallet and bank apps you receive payments in. Promo messages, OTPs, and outgoing transfers are ignored automatically.',
    icon: ShieldCheck,
  },
  {
    step: '05',
    title: 'Send a Rs. 1 test payment to yourself',
    description:
      'Transfer Rs. 1 to your own wallet and open Dashboard → Payments. Seeing that test payment appear confirms your phone is ready.',
    icon: Send,
  },
] as const

export default function QuickstartPage() {
  return (
    <div className='mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8'>
      {/* Intro */}
      <p className='label-mono'>Setup guide</p>
      <h1 className='mt-2 text-3xl font-semibold tracking-tight sm:text-4xl'>
        Set up {Brand.name} for your store in 5 minutes
      </h1>
      <p className='mt-3 max-w-2xl text-base text-muted-foreground'>
        {Brand.name} is not a middleman that holds your money. Customers pay
        your own wallet or bank account directly, and {Brand.name} automatically
        confirms the payment for your store.
      </p>

      {/* How it works */}
      <section className='mt-10'>
        <h2 className='text-xl font-semibold tracking-tight'>
          How it works (the big picture)
        </h2>
        <div className='mt-4 grid gap-4 sm:grid-cols-2'>
          {HOW_IT_WORKS.map((item) => {
            const Icon = item.icon
            return (
              <div
                key={item.step}
                className='rounded-xl border border-border bg-card p-5'
              >
                <div className='flex items-center gap-2.5'>
                  <span className='flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary'>
                    {item.step}
                  </span>
                  <Icon className='h-4 w-4 text-muted-foreground' />
                  <h3 className='text-sm font-semibold'>{item.title}</h3>
                </div>
                <p className='mt-2.5 text-sm leading-relaxed text-muted-foreground'>
                  {item.description}
                </p>
              </div>
            )
          })}
        </div>
      </section>

      {/* Part 1: Phone Setup */}
      <section className='mt-14'>
        <div className='flex flex-wrap items-end justify-between gap-3'>
          <div>
            <p className='label-mono text-primary'>Part 1 · ~2 minutes</p>
            <h2 className='mt-1 text-xl font-semibold tracking-tight'>
              Set up your Android phone
            </h2>
          </div>
          <Button asChild variant='outline' size='sm'>
            <Link href={Routes.downloadAndroidApp}>
              <Download className='mr-1.5 h-3.5 w-3.5' />
              Download Android app
            </Link>
          </Button>
        </div>

        <div className='mt-4 divide-y divide-border rounded-xl border border-border bg-card'>
          {PHONE_STEPS.map((item) => {
            const Icon = item.icon
            return (
              <div key={item.step} className='flex items-start gap-4 p-5'>
                <div className='flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground'>
                  <Icon className='h-4 w-4' />
                </div>
                <div className='space-y-1'>
                  <div className='flex items-center gap-2'>
                    <span className='label-mono text-primary'>{item.step}</span>
                    <h3 className='text-sm font-semibold sm:text-base'>
                      {item.title}
                    </h3>
                  </div>
                  <p className='text-sm leading-relaxed text-muted-foreground'>
                    {item.description}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Part 2: What your store checkout looks like */}
      <section className='mt-14'>
        <p className='label-mono text-primary'>Part 2 · Checkout flow</p>
        <h2 className='mt-1 text-xl font-semibold tracking-tight'>
          What your customer sees on your store checkout
        </h2>
        <p className='mt-2 text-sm text-muted-foreground'>
          You keep full control of your checkout page. Simply show your account
          number and ask the customer for their Transaction ID after they pay:
        </p>

        <div className='mt-4 rounded-xl border border-border bg-card p-5 sm:p-6'>
          <div className='mx-auto max-w-md space-y-4 rounded-lg border border-dashed border-border bg-shell/60 p-4'>
            <div className='flex items-center justify-between border-b border-border pb-3'>
              <span className='text-sm font-semibold'>
                Pay with Easypaisa / JazzCash
              </span>
              <span className='text-sm font-semibold text-primary'>
                Rs. 1,500
              </span>
            </div>
            <div className='space-y-1 text-xs text-muted-foreground'>
              <p>
                Send <strong className='text-foreground'>Rs. 1,500</strong> to:
              </p>
              <p className='font-mono text-sm text-foreground'>
                0300-1234567 · Your Store Name (Easypaisa)
              </p>
            </div>
            <div className='space-y-2'>
              <div className='rounded-md border border-border bg-background px-3 py-2 text-xs text-muted-foreground'>
                Enter Transaction ID (e.g. 9876543210)
              </div>
              <div className='rounded-md bg-primary px-3 py-2 text-center text-xs font-medium text-primary-foreground'>
                Verify &amp; Complete Order
              </div>
            </div>
            <p className='text-[11px] text-muted-foreground'>
              When the buyer clicks this button, your server asks {Brand.name}{' '}
              to confirm the payment — usually in under 1 second.
            </p>
          </div>
        </div>
      </section>

      {/* Part 3: Connect your store */}
      <section className='mt-14'>
        <p className='label-mono text-primary'>Part 3 · ~3 minutes</p>
        <h2 className='mt-1 text-xl font-semibold tracking-tight'>
          Connect your store
        </h2>
        <p className='mt-2 text-sm text-muted-foreground'>
          First, create your read-only Store API key in{' '}
          <Link
            href='/dashboard/api-key'
            className='font-medium text-foreground underline underline-offset-4'
          >
            Dashboard → API Keys
          </Link>{' '}
          (it starts with{' '}
          <code className='rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground'>
            {Brand.apiKeyPrefix}
          </code>
          ). Then choose the option that matches how your store is built:
        </p>

        <div className='mt-5'>
          <QuickstartStoreTabs />
        </div>
      </section>

      {/* Final CTA */}
      <div className='mt-12 flex flex-wrap gap-3 border-t border-border pt-8'>
        <Button asChild>
          <Link href={Routes.dashboard}>
            Open Dashboard
            <ArrowRight className='ml-2 h-4 w-4' />
          </Link>
        </Button>
        <Button asChild variant='outline'>
          <Link href={Routes.register}>Create free account</Link>
        </Button>
        <Button asChild variant='outline'>
          <Link href={Routes.downloadAndroidApp}>Download Android app</Link>
        </Button>
      </div>
    </div>
  )
}
