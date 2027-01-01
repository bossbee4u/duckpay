import type { Metadata } from 'next'
import Link from 'next/link'
import {
  ArrowRight,
  Download,
  Landmark,
  Send,
  Smartphone,
} from 'lucide-react'
import { Brand } from '@/config/brand'
import { Routes } from '@/config/routes'
import { Button } from '@/components/ui/button'
import { QuickstartStoreTabs } from './quickstart-store-tabs'

export const metadata: Metadata = {
  title: `Quickstart — ${Brand.name}`,
  description: `Set up ${Brand.name} for WhatsApp shops, Telegram bots, or custom stores in minutes.`,
}

const CORE_STEPS = [
  {
    step: '01',
    title: 'Pair Android phone',
    description:
      'Install the APK, allow Notification Access, and pair with a 6-character code or QR.',
    icon: Smartphone,
  },
  {
    step: '02',
    title: 'Add receiving wallets',
    description:
      'Add your Easypaisa, JazzCash, SadaPay, NayaPay, or bank accounts in Settings → Wallets.',
    icon: Landmark,
  },
  {
    step: '03',
    title: 'Send Rs. 1 test',
    description:
      'Transfer Rs. 1 to yourself and verify it appears automatically in Dashboard → Payments.',
    icon: Send,
  },
] as const

export default function QuickstartPage() {
  return (
    <div className='mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8'>
      {/* Hero */}
      <div className='flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between'>
        <div>
          <p className='label-mono'>Quickstart</p>
          <h1 className='mt-1.5 text-3xl font-semibold tracking-tight sm:text-4xl'>
            Start verifying payments in minutes
          </h1>
          <p className='mt-2 max-w-xl text-sm text-muted-foreground sm:text-base'>
            Customers pay your wallet or bank directly with 0% fees.{' '}
            {Brand.name} confirms every transfer automatically.
          </p>
        </div>
        <Button asChild variant='outline' size='sm' className='self-start sm:self-auto'>
          <Link href={Routes.downloadAndroidApp}>
            <Download className='mr-1.5 h-3.5 w-3.5' />
            Download APK
          </Link>
        </Button>
      </div>

      {/* Part 1: Universal 3-step setup */}
      <section className='mt-10'>
        <p className='label-mono text-primary'>Step 1 · Required for everyone</p>
        <div className='mt-3 grid gap-3 sm:grid-cols-3'>
          {CORE_STEPS.map((item) => {
            const Icon = item.icon
            return (
              <div
                key={item.step}
                className='rounded-xl border border-border bg-card p-4'
              >
                <div className='flex items-center gap-2'>
                  <span className='label-mono text-primary'>{item.step}</span>
                  <Icon className='h-4 w-4 text-muted-foreground' />
                  <h2 className='text-sm font-semibold'>{item.title}</h2>
                </div>
                <p className='mt-2 text-xs leading-relaxed text-muted-foreground'>
                  {item.description}
                </p>
              </div>
            )
          })}
        </div>
      </section>

      {/* Part 2: Choose how you sell */}
      <section className='mt-12'>
        <p className='label-mono text-primary'>Step 2 · Choose how you sell</p>
        <h2 className='mt-1 text-xl font-semibold tracking-tight'>
          Pick your setup path
        </h2>
        <div className='mt-4'>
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
      </div>
    </div>
  )
}
