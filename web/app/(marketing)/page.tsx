import type { Metadata } from 'next'
import Link from 'next/link'
import {
  ArrowRight,
  Bell,
  Briefcase,
  Check,
  Code2,
  Download,
  Filter,
  KeyRound,
  Layers,
  QrCode,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Store,
  Webhook,
  Zap,
} from 'lucide-react'
import { Brand } from '@/config/brand'
import { Routes } from '@/config/routes'
import { Button } from '@/components/ui/button'
import { CodeShowcase } from './_components/code-showcase'
import { DownloadSection } from './_components/download-section'
import { PricingSection } from './_components/pricing-section'
import { FaqSection } from './_components/faq-section'

export const metadata: Metadata = {
  title: `${Brand.name} — Turn your Android phone into a payment gateway`,
  description:
    'Instant payment verification for 24+ global and local wallets and banks — Wise, Revolut, Payoneer, PayPal, GCash, Easypaisa, JazzCash, and more. 0% per-transaction fees, Fast Pay links, and read-only API.',
}

const stats = [
  { label: 'Wallets & Banks', value: '24+', sub: 'Global & local parser rules' },
  { label: 'Setup Time', value: '2 min', sub: '6-char code or QR pairing' },
  { label: 'Per-Transaction Fee', value: '0%', sub: 'Payments go straight to you' },
  { label: 'Key Encryption', value: 'AES-256', sub: 'Android KeyStore + SHA-256' },
]

const smallFeatures = [
  {
    icon: QrCode,
    title: '6-char & QR pairing',
    description:
      'Link any Android device in seconds with a short XXX-XXX code or scannable QR code — no manual key pasting.',
  },
  {
    icon: Layers,
    title: 'Offline bulk queue',
    description:
      'Incoming alerts save locally first and flush sequentially when online so bulk bursts or drops never lose a payment.',
  },
  {
    icon: ShieldCheck,
    title: 'Anti-Hijacking Guard',
    description:
      'Blocks 17 spoof/cloner packages and 6 suspicious substrings before notification text is ever read.',
  },
  {
    icon: Filter,
    title: 'Incoming-only filter',
    description:
      'Automatically skips OTPs, promos, cashback alerts, and outgoing debits so only real payments count toward quota.',
  },
  {
    icon: Webhook,
    title: 'HMAC webhooks',
    description:
      'Optional payment.captured webhooks signed with X-DuckPay-Signature and backed by Bull/Redis retries.',
  },
  {
    icon: RefreshCw,
    title: 'Remote parser rules',
    description:
      'Add or tweak bank regex rules directly from the Admin Hub — Android devices sync them automatically.',
  },
]

const steps = [
  {
    step: '01',
    time: '30 sec',
    title: 'Install the Android app',
    description:
      'Install DuckVG on any Android 8.0+ phone and grant Notification Access for your selected apps.',
    href: Routes.downloadAndroidApp,
    cta: 'Download APK →',
  },
  {
    step: '02',
    time: '30 sec',
    title: 'Link your device',
    description:
      'Tap Get code or Scan QR in the app and approve it once from your DuckVG dashboard.',
    href: Routes.register,
    cta: 'Create account →',
  },
  {
    step: '03',
    time: '30 sec',
    title: 'Add wallets or API key',
    description:
      'Add your receiving wallets for zero-code Fast Pay links, or create a read-only sk_live_* API key for your store.',
    href: Routes.quickstart,
    cta: 'Read quick start →',
  },
  {
    step: '04',
    time: '30 sec',
    title: 'Accept verified payments',
    description:
      'Share Fast Pay links, redirect to Hosted Checkout, or verify via API and signed webhooks automatically.',
    href: '/#pricing',
    cta: 'View plans →',
  },
]

const useCases = [
  {
    icon: ShoppingBag,
    title: 'E-commerce Checkout',
    description:
      'Confirm wallet and bank transfer orders automatically across local and international apps without manual screenshots.',
  },
  {
    icon: Zap,
    title: 'Telegram Bots & Digital Goods',
    description:
      'Generate checkout links on the fly and unlock downloads, licenses, or credits the instant a transfer arrives.',
  },
  {
    icon: Store,
    title: 'WhatsApp & Social Shops',
    description:
      'Share single-use Fast Pay links in chat — buyers verify their payment and get an instant PNG receipt.',
  },
  {
    icon: Smartphone,
    title: 'POS & Retail Counters',
    description:
      'Verify wallet and bank transfers right at the counter without handing over your personal banking app.',
  },
  {
    icon: KeyRound,
    title: 'Subscriptions & Renewals',
    description:
      'Pair read-only verification with HMAC webhooks to renew customer plans automatically.',
  },
  {
    icon: Briefcase,
    title: 'Freelancers & Global Invoices',
    description:
      'Track and verify incoming transfers across Wise, Revolut, Payoneer, PayPal, and local banks in one place.',
  },
]

const comparison = [
  {
    label: 'Per-transaction fee',
    duckpay: '0% — money goes straight to your wallet/bank',
    other: '2.5% – 3.5% + fixed fee per order',
  },
  {
    label: 'Monthly pricing',
    duckpay: 'Flat transparent plans starting Free (40 tx/mo)',
    other: 'High merchant setup + rolling reserves',
  },
  {
    label: 'Setup time',
    duckpay: 'Install APK, pair in 2 minutes, start verifying',
    other: 'Weeks of paperwork & compliance review',
  },
  {
    label: 'Settlement speed',
    duckpay: 'Instant — funds land directly in your account',
    other: 'T+2 to T+7 business day delays',
  },
  {
    label: 'Wallets supported',
    duckpay: '24+ global & local apps (Wise, Revolut, Payoneer, GCash, Easypaisa, JazzCash & banks)',
    other: 'Limited regions or separate integrations required',
  },
]

const sampleFeed = [
  { app: 'Wise', tx: 'WS8842103', amount: '$120.00', status: 'Sent' },
  { app: 'Revolut', tx: 'RV9920144', amount: '€45.00', status: 'Sent' },
  { app: 'Easypaisa', tx: 'TID449120', amount: 'Rs. 1,500', status: 'Waiting' },
]

export default function HomePage() {
  return (
    <div className='bg-background'>
      {/* HERO + STATS STRIP */}
      <section className='border-b border-border'>
        <div className='mx-auto grid max-w-7xl items-center gap-12 px-4 pb-10 pt-14 sm:px-6 sm:pb-12 sm:pt-20 lg:grid-cols-12 lg:px-8'>
          <div className='lg:col-span-7'>
            <div className='inline-flex items-center gap-2 rounded-full border border-border bg-shell px-3 py-1 text-xs text-muted-foreground'>
              <span className='h-1.5 w-1.5 rounded-full bg-primary' />
              Instant payment verification — worldwide
            </div>

            <h1 className='mt-5 text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-[54px]'>
              Turn your Android phone into a payment gateway.
            </h1>

            <p className='mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg'>
              No per-transaction fees, no merchant delays. Capture wallet and
              bank alerts from your own phone — across 24+ global and local apps
              — and verify orders with Fast Pay links or a simple read-only API.
            </p>

            <div className='mt-8 flex flex-wrap items-center gap-3'>
              <Button asChild size='lg'>
                <Link href={Routes.register}>
                  Start free
                  <ArrowRight className='ml-2 h-4 w-4' />
                </Link>
              </Button>
              <Button asChild variant='outline' size='lg'>
                <Link href='/#how-it-works'>See how it works</Link>
              </Button>
            </div>

            <div className='mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground'>
              <span className='inline-flex items-center gap-1.5'>
                <Check className='h-3.5 w-3.5 text-primary' />
                Free plan included
              </span>
              <span className='inline-flex items-center gap-1.5'>
                <Check className='h-3.5 w-3.5 text-primary' />
                Setup in 2 minutes
              </span>
              <span className='inline-flex items-center gap-1.5'>
                <Check className='h-3.5 w-3.5 text-primary' />
                No credit card required
              </span>
            </div>
          </div>

          {/* Phone Preview Mockup */}
          <div className='flex justify-center lg:col-span-5 lg:justify-end'>
            <div className='w-full max-w-[300px] rotate-1 rounded-[2.2rem] border-4 border-foreground/15 bg-card p-3 shadow-xl'>
              <div className='mx-auto mb-3 h-1.5 w-14 rounded-full bg-border' />
              <div className='space-y-2.5 rounded-[1.5rem] bg-shell p-3.5'>
                <div className='flex items-center justify-between'>
                  <span className='text-sm font-bold text-primary'>DuckVG</span>
                  <span className='rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-semibold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'>
                    Live
                  </span>
                </div>
                {sampleFeed.map((item) => (
                  <div
                    key={item.tx}
                    className='flex items-center justify-between rounded-xl border border-border bg-card p-3'
                  >
                    <div>
                      <p className='text-xs font-semibold'>
                        {item.app} · {item.amount}
                      </p>
                      <p className='font-mono text-[10px] text-muted-foreground'>
                        {item.tx}
                      </p>
                    </div>
                    <span
                      className={
                        item.status === 'Sent'
                          ? 'rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-semibold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                          : 'rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground'
                      }
                    >
                      {item.status}
                    </span>
                  </div>
                ))}
                <p className='pt-1 text-center font-mono text-[10px] text-muted-foreground'>
                  Zero SMS · Notification Listener only
                </p>
              </div>
            </div>
          </div>
        </div>
        {/* Framed Stats Strip anchored at bottom of hero */}
        <div className='mx-auto max-w-7xl px-4 pb-12 sm:px-6 sm:pb-16 lg:px-8'>
          <div className='frame overflow-hidden rounded-2xl bg-card'>
            <div className='grid grid-cols-2 gap-px bg-border md:grid-cols-4'>
              {stats.map((s) => (
                <div
                  key={s.label}
                  className='flex flex-col justify-between bg-card px-5 py-6 sm:px-7 sm:py-7'
                >
                  <p className='label-mono'>{s.label}</p>
                  <p className='mt-2.5 text-2xl font-semibold tracking-tight text-foreground num sm:text-3xl'>
                    {s.value}
                  </p>
                  <p className='mt-1.5 text-xs leading-relaxed text-muted-foreground'>
                    {s.sub}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id='features' className='border-b border-border bg-shell/35'>
        <div className='mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8'>
          <div className='mx-auto max-w-2xl text-center'>
            <p className='label-mono text-primary'>Features</p>
            <h2 className='mt-2.5 text-3xl font-semibold tracking-tight sm:text-4xl'>
              Everything you need to verify payments
            </h2>
            <p className='mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base'>
              Forward incoming wallet and bank alerts from your Android phone,
              verify orders with a read-only API, and trigger signed webhooks
              instantly.
            </p>
          </div>

          {/* Top Row: 2 Flagship Bento Cards */}
          <div className='mt-12 grid gap-6 md:grid-cols-2'>
            <div className='frame flex flex-col justify-between rounded-2xl bg-card p-6 sm:p-8'>
              <div>
                <div className='flex items-center justify-between gap-3'>
                  <div className='flex h-10 w-10 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'>
                    <Code2 className='h-5 w-5' />
                  </div>
                  <span className='rounded-full border border-border bg-shell px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground'>
                    sk_live_*
                  </span>
                </div>

                <h3 className='mt-5 text-lg font-semibold tracking-tight'>
                  Read-only Verify API
                </h3>
                <p className='mt-2 text-sm leading-relaxed text-muted-foreground'>
                  Verify incoming payments from your backend without ever
                  exposing wallet credentials. Matches exact TxID + amount or
                  falls back to amount, sender, and time window.
                </p>

                <div className='mt-5 flex items-center justify-between gap-2 rounded-xl border border-border bg-shell/70 px-3.5 py-2.5 font-mono text-xs'>
                  <span className='truncate text-foreground'>
                    <span className='font-semibold text-primary'>POST</span>{' '}
                    /api/v1/payments/verify
                  </span>
                  <span className='shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400'>
                    200 OK
                  </span>
                </div>
              </div>

              <Link
                href={Routes.quickstart}
                className='mt-5 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline'
              >
                Read the verify docs
                <ArrowRight className='h-3.5 w-3.5' />
              </Link>
            </div>

            <div className='frame flex flex-col justify-between rounded-2xl bg-card p-6 sm:p-8'>
              <div>
                <div className='flex items-center justify-between gap-3'>
                  <div className='flex h-10 w-10 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'>
                    <Bell className='h-5 w-5' />
                  </div>
                  <span className='rounded-full border border-border bg-shell px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground'>
                    Zero SMS
                  </span>
                </div>

                <h3 className='mt-5 text-lg font-semibold tracking-tight'>
                  Real-time notification forwarding
                </h3>
                <p className='mt-2 text-sm leading-relaxed text-muted-foreground'>
                  Captures incoming transfers from global and local wallets via
                  Android&apos;s Notification Listener. No SMS permissions, no
                  scraping, and instant local queueing.
                </p>

                <div className='mt-5 flex flex-wrap items-center gap-1.5'>
                  {['Wise', 'Revolut', 'Payoneer', 'Easypaisa', 'JazzCash', '+19 more'].map(
                    (wallet) => (
                      <span
                        key={wallet}
                        className='rounded-lg border border-border bg-shell/70 px-2.5 py-1 text-[11px] font-medium text-foreground'
                      >
                        {wallet}
                      </span>
                    ),
                  )}
                </div>
              </div>

              <Link
                href={Routes.downloadAndroidApp}
                className='mt-5 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline'
              >
                Get the Android app
                <ArrowRight className='h-3.5 w-3.5' />
              </Link>
            </div>
          </div>

          {/* Bottom Block: Unified 3×2 Hairline-Divided Framed Grid */}
          <div className='frame mt-6 overflow-hidden rounded-2xl bg-card'>
            <div className='grid gap-px bg-border sm:grid-cols-2 lg:grid-cols-3'>
              {smallFeatures.map((f) => {
                const Icon = f.icon
                return (
                  <div
                    key={f.title}
                    className='bg-card p-6 transition-colors hover:bg-shell/30 sm:p-7'
                  >
                    <div className='flex h-9 w-9 items-center justify-center rounded-lg bg-brand-100 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'>
                      <Icon className='h-4 w-4' />
                    </div>
                    <h3 className='mt-4 text-sm font-semibold tracking-tight text-foreground'>
                      {f.title}
                    </h3>
                    <p className='mt-1.5 text-sm leading-relaxed text-muted-foreground'>
                      {f.description}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>

          <div className='mt-8 text-center'>
            <Link
              href={Routes.quickstart}
              className='inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline'
            >
              Explore API endpoints &amp; parser rules
              <ArrowRight className='h-3.5 w-3.5' />
            </Link>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id='how-it-works' className='border-b border-border bg-shell/40'>
        <div className='mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8'>
          <div className='mx-auto max-w-2xl text-center'>
            <p className='label-mono'>How it works</p>
            <h2 className='mt-2 text-3xl font-semibold tracking-tight sm:text-4xl'>
              Live in under 5 minutes
            </h2>
            <p className='mt-3 text-sm text-muted-foreground sm:text-base'>
              Install the app, pair your phone, and verify your first payment —
              no merchant contracts, no waiting.
            </p>
          </div>

          <div className='mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4'>
            {steps.map((s) => (
              <div
                key={s.step}
                className='flex flex-col rounded-2xl border border-border bg-card p-6'
              >
                <div className='flex items-center justify-between'>
                  <span className='label-mono num text-primary'>{s.step}</span>
                  <span className='font-mono text-[11px] text-muted-foreground'>
                    {s.time}
                  </span>
                </div>
                <h3 className='mt-4 text-base font-semibold'>{s.title}</h3>
                <p className='mt-2 flex-1 text-sm leading-relaxed text-muted-foreground'>
                  {s.description}
                </p>
                <Link
                  href={s.href}
                  className='mt-4 text-xs font-medium text-primary hover:underline'
                >
                  {s.cta}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* DOWNLOAD */}
      <section id='download' className='border-b border-border'>
        <div className='mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8'>
          <DownloadSection />
        </div>
      </section>

      {/* USE CASES */}
      <section className='border-b border-border'>
        <div className='mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8'>
          <div className='mx-auto max-w-2xl text-center'>
            <p className='label-mono'>Use cases</p>
            <h2 className='mt-2 text-3xl font-semibold tracking-tight sm:text-4xl'>
              From online stores to instant digital goods
            </h2>
            <p className='mt-3 text-sm text-muted-foreground sm:text-base'>
              One simple API works everywhere your customers pay you.
            </p>
          </div>

          <div className='mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3'>
            {useCases.map((u) => {
              const Icon = u.icon
              return (
                <div
                  key={u.title}
                  className='rounded-2xl border border-border bg-card p-6'
                >
                  <div className='flex h-9 w-9 items-center justify-center rounded-lg bg-brand-100 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'>
                    <Icon className='h-4 w-4' />
                  </div>
                  <h3 className='mt-4 text-sm font-semibold'>{u.title}</h3>
                  <p className='mt-1.5 text-sm leading-relaxed text-muted-foreground'>
                    {u.description}
                  </p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* DEVELOPER CODE BLOCK */}
      <section className='border-b border-border bg-shell/40'>
        <div className='mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8'>
          <div className='mx-auto mb-10 max-w-2xl text-center'>
            <p className='label-mono'>Developer friendly</p>
            <h2 className='mt-2 text-3xl font-semibold tracking-tight sm:text-4xl'>
              A payment API you integrate in minutes
            </h2>
            <p className='mt-3 text-sm text-muted-foreground sm:text-base'>
              Just a few lines of code to verify incoming transfers from any
              stack.
            </p>
          </div>

          <CodeShowcase />

          <p className='mt-6 text-center text-xs text-muted-foreground'>
            Full API documentation available in{' '}
            <Link
              href={Routes.quickstart}
              className='font-medium text-primary underline underline-offset-4'
            >
              Quick start docs
            </Link>
            .
          </p>
        </div>
      </section>

      {/* COMPARISON TABLE */}
      <section className='border-b border-border'>
        <div className='mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8'>
          <div className='mx-auto mb-10 max-w-2xl text-center'>
            <p className='label-mono'>Why DuckVG</p>
            <h2 className='mt-2 text-3xl font-semibold tracking-tight sm:text-4xl'>
              Same payments, different bill
            </h2>
            <p className='mt-3 text-sm text-muted-foreground sm:text-base'>
              Keep 100% of every customer payment using the wallets and bank
              accounts you already own.
            </p>
          </div>

          <div className='overflow-x-auto rounded-2xl border border-border bg-card'>
            <table className='w-full text-left text-sm'>
              <thead>
                <tr className='border-b border-border bg-shell/60'>
                  <th className='px-5 py-3.5 text-xs font-medium uppercase tracking-wider text-muted-foreground'>
                    Feature
                  </th>
                  <th className='px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-primary'>
                    DuckVG
                  </th>
                  <th className='px-5 py-3.5 text-xs font-medium uppercase tracking-wider text-muted-foreground'>
                    Traditional Gateways
                  </th>
                </tr>
              </thead>
              <tbody className='divide-y divide-border'>
                {comparison.map((row) => (
                  <tr key={row.label}>
                    <td className='px-5 py-4 font-medium'>{row.label}</td>
                    <td className='px-5 py-4 text-foreground'>{row.duckpay}</td>
                    <td className='px-5 py-4 text-muted-foreground'>
                      {row.other}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* PRICING */}
      <section id='pricing' className='border-b border-border bg-shell/40'>
        <div className='mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8'>
          <div className='mx-auto max-w-2xl text-center'>
            <p className='label-mono'>Pricing</p>
            <h2 className='mt-2 text-3xl font-semibold tracking-tight sm:text-4xl'>
              Simple, transparent pricing
            </h2>
            <p className='mt-3 text-sm text-muted-foreground sm:text-base'>
              Flat plans activated directly on your account. Zero license keys,
              zero per-transaction fees.
            </p>
          </div>

          <PricingSection />
        </div>
      </section>

      {/* FAQ */}
      <section id='faq' className='border-b border-border'>
        <div className='mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8'>
          <div className='mx-auto mb-10 max-w-2xl text-center'>
            <p className='label-mono'>FAQ</p>
            <h2 className='mt-2 text-3xl font-semibold tracking-tight sm:text-4xl'>
              Frequently asked questions
            </h2>
          </div>

          <FaqSection />
        </div>
      </section>

      {/* FULL-WIDTH ORANGE CTA BANNER */}
      <section className='px-4 py-14 sm:px-6 sm:py-16 lg:px-8'>
        <div className='mx-auto max-w-6xl rounded-3xl bg-primary px-6 py-14 text-center text-primary-foreground sm:px-12'>
          <h2 className='mx-auto max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl'>
            Your phone is already a payment gateway. Switch it on.
          </h2>
          <p className='mx-auto mt-3 max-w-xl text-sm opacity-90 sm:text-base'>
            Set up in minutes and verify your first payment for free. No credit
            card, no per-transaction fees, no merchant contracts.
          </p>
          <div className='mt-7 flex flex-wrap items-center justify-center gap-3'>
            <Button
              asChild
              size='lg'
              variant='secondary'
              className='bg-white text-black hover:bg-white/90'
            >
              <Link href={Routes.register}>
                Start free
                <ArrowRight className='ml-2 h-4 w-4' />
              </Link>
            </Button>
            <Button
              asChild
              size='lg'
              variant='outline'
              className='border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white'
            >
              <Link href={Routes.downloadAndroidApp}>
                <Download className='mr-2 h-4 w-4' />
                Download app
              </Link>
            </Button>
          </div>
          <div className='mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs opacity-85'>
            <span>✓ Free plan forever</span>
            <span>✓ No SMS permissions</span>
            <span>✓ Instant setup</span>
          </div>
        </div>
      </section>
    </div>
  )
}
