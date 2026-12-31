import type { Metadata } from 'next'
import Link from 'next/link'
import {
  ArrowRight,
  Check,
  Download,
  KeyRound,
  ShieldCheck,
  Smartphone,
  Webhook,
  Zap,
} from 'lucide-react'
import { Brand } from '@/config/brand'
import { Routes } from '@/config/routes'
import { Button } from '@/components/ui/button'

export const metadata: Metadata = {
  title: `${Brand.name} — Instant Payment Notification Forwarder`,
  description:
    'Turn any Android phone into a secure payment verification bridge for Easypaisa, JazzCash, SadaPay, NayaPay, and Pakistani banks.',
}

const wallets = [
  { name: 'Easypaisa', code: 'EP', note: 'Wallet & QR' },
  { name: 'JazzCash', code: 'JC', note: 'Wallet & QR' },
  { name: 'SadaPay', code: 'SP', note: 'Instant transfers' },
  { name: 'NayaPay', code: 'NP', note: 'Wallet & IBFT' },
  { name: 'HBL', code: 'HB', note: 'Bank alerts' },
  { name: 'MCB', code: 'MC', note: 'Bank alerts' },
  { name: 'Alfalah', code: 'BA', note: 'Bank alerts' },
  { name: 'Meezan', code: 'MZ', note: 'Bank alerts' },
]

const steps = [
  {
    step: '01',
    title: 'Create your Store API Key',
    description:
      'Generate a strictly read-only key (sk_live_*) for your checkout backend. It can only verify payments — never ingest or manage devices.',
  },
  {
    step: '02',
    title: 'Pair your Android device',
    description:
      'Install the DuckPay app, link it with a short code, and enable notification access for your selected wallets only.',
  },
  {
    step: '03',
    title: 'Verify payments in real time',
    description:
      'Query GET /v1/payments/verify from your store or enable optional HMAC-signed payment.captured webhooks for dual-side confirmation.',
  },
]

const features = [
  {
    icon: KeyRound,
    title: 'Dual least-privilege keys',
    description:
      'Separate STORE_READ keys for your website and DEVICE_INGEST keys for your Android phone. Compromising one never exposes the other.',
  },
  {
    icon: ShieldCheck,
    title: 'Anti-Hijacking Guard',
    description:
      'Blocks 17 spoof/cloner/mirroring packages and 6 suspicious substrings before notification text is ever read on the device.',
  },
  {
    icon: Zap,
    title: 'Multi-signal read-only verify',
    description:
      'Matches exact TxID + amount, or falls back to amount + sender name + time window when sender and receiver apps format IDs differently.',
  },
  {
    icon: Webhook,
    title: 'Optional HMAC webhooks',
    description:
      'Use API-only, webhook-only, or both. Every webhook is signed with X-DuckPay-Signature and backed by Bull/Redis retries.',
  },
  {
    icon: Smartphone,
    title: '24/7 foreground service',
    description:
      'Lightweight foreground service with boot auto-restart and OEM autostart guidance for itel, Infinix, Tecno, Xiaomi, Oppo, and Vivo.',
  },
  {
    icon: Download,
    title: 'Zero SMS or invasive permissions',
    description:
      'No SMS, Contacts, Camera, Microphone, Storage, or Accessibility permissions. Only Notification Listener access is used.',
  },
]

const plans = [
  {
    name: 'Free',
    price: '$0',
    period: 'No support',
    description: 'For testing and trying out DuckPay.',
    highlight: false,
    items: [
      '1 linked Android device',
      '40 transactions / month',
      '5 req/min store verify API',
      '6-digit code & QR device pairing',
      'No support',
    ],
    cta: 'Start free',
    href: Routes.register,
  },
  {
    name: 'Starter',
    price: 'Starter',
    period: 'Basic support',
    description: 'For small stores getting started.',
    highlight: false,
    items: [
      '1 linked Android device',
      '160 transactions / month',
      '15 req/min store verify API',
      'HMAC-signed webhooks',
      'Basic support',
    ],
    cta: 'Get Starter',
    href: '/dashboard/checkout?plan=STARTER',
  },
  {
    name: 'Pro',
    price: 'Pro',
    period: 'Most Popular',
    description: 'For growing merchants needing more volume.',
    highlight: true,
    items: [
      '3 linked Android devices',
      '400 transactions / month',
      '50 req/min store verify API',
      'HMAC-signed webhooks',
      'Priority support',
    ],
    cta: 'Get Pro',
    href: '/dashboard/checkout?plan=PRO',
  },
  {
    name: 'Enterprise',
    price: 'Enterprise',
    period: 'Priority support',
    description: 'For high-volume multi-device operations.',
    highlight: false,
    items: [
      '5 linked Android devices',
      '1,000 transactions / month',
      '100 req/min store verify API',
      'HMAC-signed webhooks',
      'Priority support',
    ],
    cta: 'Get Enterprise',
    href: '/dashboard/checkout?plan=ENTERPRISE',
  },
]

export default function HomePage() {
  return (
    <div>
      {/* Hero */}
      <section className='border-b border-border'>
        <div className='mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8'>
          <div className='max-w-3xl'>
            <p className='label-mono mb-4'>
              Pakistan wallet & bank payment bridge
            </p>
            <h1 className='text-4xl font-semibold tracking-tight sm:text-5xl'>
              Instant payment verification from your own Android phone.
            </h1>
            <p className='mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg'>
              {Brand.name} forwards wallet and bank payment notifications to
              your dashboard and exposes a strictly read-only verification API
              plus optional HMAC webhooks — with zero SMS permissions.
            </p>
            <div className='mt-8 flex flex-wrap items-center gap-3'>
              <Button asChild size='lg'>
                <Link href={Routes.register}>
                  Create free account
                  <ArrowRight className='ml-2 h-4 w-4' />
                </Link>
              </Button>
              <Button asChild variant='outline' size='lg'>
                <Link href={Routes.downloadAndroidApp}>
                  <Download className='mr-2 h-4 w-4' />
                  Download Android app
                </Link>
              </Button>
              <Button asChild variant='ghost' size='lg'>
                <Link href={Routes.quickstart}>Read quick start</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Supported Wallets & Banks */}
      <section className='border-b border-border bg-shell/40'>
        <div className='mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8'>
          <div className='mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end'>
            <div>
              <p className='label-mono'>Supported parsers</p>
              <h2 className='mt-1 text-xl font-semibold tracking-tight'>
                8 bundled Pakistani wallet & bank rules
              </h2>
            </div>
            <p className='text-sm text-muted-foreground'>
              Plus custom package & regex rules from the admin hub.
            </p>
          </div>
          <div className='grid grid-cols-2 gap-3 sm:grid-cols-4'>
            {wallets.map((wallet) => (
              <div
                key={wallet.name}
                className='flex items-center gap-3 rounded-lg border border-border bg-card p-3.5'
              >
                <span className='flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 font-mono text-xs font-semibold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'>
                  {wallet.code}
                </span>
                <div className='min-w-0'>
                  <p className='truncate text-sm font-medium'>{wallet.name}</p>
                  <p className='truncate text-xs text-muted-foreground'>
                    {wallet.note}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className='border-b border-border'>
        <div className='mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8'>
          <p className='label-mono'>How it works</p>
          <h2 className='mt-1 text-2xl font-semibold tracking-tight sm:text-3xl'>
            Go live in three steps
          </h2>
          <div className='mt-8 grid gap-6 md:grid-cols-3'>
            {steps.map((item) => (
              <div
                key={item.step}
                className='rounded-xl border border-border bg-card p-6'
              >
                <span className='label-mono num text-primary'>{item.step}</span>
                <h3 className='mt-3 text-base font-semibold'>{item.title}</h3>
                <p className='mt-2 text-sm leading-relaxed text-muted-foreground'>
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className='border-b border-border bg-shell/40'>
        <div className='mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8'>
          <p className='label-mono'>Security & reliability</p>
          <h2 className='mt-1 text-2xl font-semibold tracking-tight sm:text-3xl'>
            Built for merchant checkout verification
          </h2>
          <div className='mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3'>
            {features.map((feature) => {
              const Icon = feature.icon
              return (
                <div
                  key={feature.title}
                  className='rounded-xl border border-border bg-card p-5'
                >
                  <div className='flex h-9 w-9 items-center justify-center rounded-lg bg-brand-100 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'>
                    <Icon className='h-4 w-4' />
                  </div>
                  <h3 className='mt-4 text-sm font-semibold'>{feature.title}</h3>
                  <p className='mt-1.5 text-sm leading-relaxed text-muted-foreground'>
                    {feature.description}
                  </p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id='pricing' className='border-b border-border'>
        <div className='mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8'>
          <div className='max-w-xl'>
            <p className='label-mono'>Pricing</p>
            <h2 className='mt-1 text-2xl font-semibold tracking-tight sm:text-3xl'>
              Simple plans activated directly on your account
            </h2>
            <p className='mt-2 text-sm text-muted-foreground'>
              No license keys required. Purchase a plan and it activates
              instantly on your account.
            </p>
          </div>
          <div className='mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4'>
            {plans.map((plan) => (
              <div
                key={plan.name}
                className={`flex flex-col rounded-xl border p-6 ${
                  plan.highlight
                    ? 'border-primary bg-card'
                    : 'border-border bg-card'
                }`}
              >
                <div className='flex items-baseline justify-between gap-2'>
                  <h3 className='text-lg font-semibold'>{plan.name}</h3>
                  <span className='label-mono'>{plan.period}</span>
                </div>
                <p className='mt-2 text-3xl font-semibold tracking-tight num'>
                  {plan.price}
                </p>
                <p className='mt-1 text-sm text-muted-foreground'>
                  {plan.description}
                </p>
                <ul className='mt-6 flex-1 space-y-2.5 text-sm'>
                  {plan.items.map((item) => (
                    <li key={item} className='flex items-start gap-2.5'>
                      <Check className='mt-0.5 h-4 w-4 shrink-0 text-primary' />
                      <span className='text-muted-foreground'>{item}</span>
                    </li>
                  ))}
                </ul>
                <Button
                  asChild
                  className='mt-6 w-full'
                  variant={plan.highlight ? 'default' : 'outline'}
                >
                  <Link href={plan.href}>{plan.cta}</Link>
                </Button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section>
        <div className='mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-14 sm:flex-row sm:items-center sm:px-6 lg:px-8'>
          <div>
            <h2 className='text-xl font-semibold tracking-tight sm:text-2xl'>
              Ready to automate payment verification?
            </h2>
            <p className='mt-1 text-sm text-muted-foreground'>
              Sign up, link your Android device, and verify your first
              transaction in minutes.
            </p>
          </div>
          <div className='flex flex-wrap gap-3'>
            <Button asChild>
              <Link href={Routes.register}>Get started free</Link>
            </Button>
            <Button asChild variant='outline'>
              <Link href={Routes.quickstart}>View API docs</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  )
}
