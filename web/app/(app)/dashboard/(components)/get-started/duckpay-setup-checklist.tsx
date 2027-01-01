'use client'

import { useRef } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  BellRing,
  BookOpen,
  CheckCircle2,
  Circle,
  Download,
  KeyRound,
  Smartphone,
  Wallet,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Routes } from '@/config/routes'
import { useDevices, useWebhooks } from '@/lib/api'
import { useLicensingMe, usePaymentTransactions } from '@/lib/api/duckpay'
import AddDeviceDialog, {
  type AddDeviceHandle,
} from '../devices/add-device-dialog'
import { AgentSetupPromptCard } from './agent-setup-prompt'

interface SetupStep {
  id: string
  stepNumber: number
  title: string
  description: string
  hint?: string
  done: boolean
  optional?: boolean
  href?: string
  secondaryHref?: string
  secondaryLabel?: string
  onAction?: () => void
  cta: string
  icon: typeof KeyRound
}

export default function DuckPaySetupChecklist() {
  const addDeviceRef = useRef<AddDeviceHandle>(null)
  const { data: licensing } = useLicensingMe()
  const { data: devices } = useDevices()
  const { data: txs } = usePaymentTransactions({ limit: 1 })
  const { data: webhooks } = useWebhooks()

  const hasStoreKey = Boolean(
    licensing?.apiKey ||
    licensing?.keys?.some((k) => k.scope === 'STORE_READ')
  )
  const hasDevice =
    (devices?.length ?? 0) > 0 ||
    Boolean(licensing?.keys?.some((k) => k.scope === 'DEVICE_INGEST'))
  const hasTransaction = (txs?.total ?? 0) > 0
  const hasWebhook = (webhooks?.filter((w) => w.isActive).length ?? 0) > 0

  const steps: SetupStep[] = [
    {
      id: 'device',
      stepNumber: 1,
      title: 'Install & pair your Android phone',
      description:
        'Install the DuckPay app on your phone, allow Notification Access, and pair it using a 6-character code or QR scan.',
      hint: 'After pairing, open the Apps tab in the Android app and turn on your wallet/bank apps (Easypaisa, JazzCash, SadaPay, NayaPay, etc.).',
      done: hasDevice,
      href: hasDevice ? '/dashboard/usage' : undefined,
      secondaryHref: hasDevice ? undefined : Routes.downloadAndroidApp,
      secondaryLabel: hasDevice ? undefined : 'Download app',
      onAction: hasDevice ? undefined : () => addDeviceRef.current?.open(),
      cta: hasDevice ? 'Manage phones' : 'Pair phone',
      icon: Smartphone,
    },
    {
      id: 'first-tx',
      stepNumber: 2,
      title: 'Send a Rs. 1 test payment',
      description:
        'Send Rs. 1 to your own wallet or bank account to make sure payments appear here automatically.',
      done: hasTransaction,
      href: '/dashboard/payments',
      cta: hasTransaction ? 'View payments' : 'Check payments',
      icon: Wallet,
    },
    {
      id: 'api-key',
      stepNumber: 3,
      title: 'Create your Store API key',
      description:
        'Create a read-only key so your store website can check if a customer has paid. It can only check payments — never change your account.',
      done: hasStoreKey,
      href: '/dashboard/api-key#store-keys',
      cta: hasStoreKey ? 'Manage keys' : 'Create key',
      icon: KeyRound,
    },
    {
      id: 'webhook',
      stepNumber: 4,
      title: 'Turn on instant store alerts',
      description:
        'Let DuckPay ping your store URL the moment money arrives on your phone, instead of waiting for customers to enter a Transaction ID.',
      done: hasWebhook,
      optional: true,
      href: '/dashboard/api-key',
      cta: hasWebhook ? 'Manage alerts' : 'Set up alerts',
      icon: BellRing,
    },
  ]

  const requiredDone = steps.filter((s) => !s.optional && s.done).length
  const requiredTotal = steps.filter((s) => !s.optional).length

  return (
    <div className='space-y-4'>
      <AddDeviceDialog ref={addDeviceRef} />
      <Card>
        <CardHeader className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
          <div>
            <CardTitle className='text-base'>Get started with DuckPay</CardTitle>
            <CardDescription>
              Follow these 3 simple steps to start confirming wallet and bank
              payments in your store.
            </CardDescription>
          </div>
          <div className='flex flex-wrap items-center gap-2'>
            <Button asChild variant='outline' size='sm'>
              <Link href={Routes.quickstart}>
                <BookOpen className='mr-1.5 h-3.5 w-3.5' />
                Setup guide
              </Link>
            </Button>
            <Badge variant={requiredDone === requiredTotal ? 'default' : 'secondary'}>
              {requiredDone} / {requiredTotal} completed
            </Badge>
          </div>
        </CardHeader>
        <CardContent className='divide-y rounded-lg border p-0'>
          {steps.map((step) => {
            const Icon = step.icon
            return (
              <div
                key={step.id}
                className='flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between'
              >
                <div className='flex items-start gap-3'>
                  {step.done ? (
                    <CheckCircle2 className='mt-0.5 h-5 w-5 shrink-0 text-primary' />
                  ) : (
                    <Circle className='mt-0.5 h-5 w-5 shrink-0 text-muted-foreground' />
                  )}
                  <div className='space-y-1'>
                    <div className='flex flex-wrap items-center gap-2'>
                      <Icon className='h-3.5 w-3.5 text-muted-foreground' />
                      <p className='text-sm font-medium'>
                        {step.stepNumber}. {step.title}
                      </p>
                      {step.optional && (
                        <Badge variant='outline' className='text-[10px]'>
                          Optional
                        </Badge>
                      )}
                    </div>
                    <p className='text-xs text-muted-foreground'>
                      {step.description}
                    </p>
                    {step.hint && !step.done && (
                      <p className='text-xs text-muted-foreground/90'>
                        Tip: {step.hint}
                      </p>
                    )}
                  </div>
                </div>
                <div className='flex shrink-0 flex-wrap items-center gap-2'>
                  {step.secondaryHref && step.secondaryLabel && (
                    <Button asChild size='sm' variant='outline'>
                      <Link href={step.secondaryHref}>
                        <Download className='mr-1.5 h-3.5 w-3.5' />
                        {step.secondaryLabel}
                      </Link>
                    </Button>
                  )}
                  {step.onAction ? (
                    <Button
                      type='button'
                      size='sm'
                      variant={step.done ? 'outline' : 'default'}
                      className='shrink-0'
                      onClick={step.onAction}
                    >
                      {step.cta}
                      <ArrowRight className='ml-1.5 h-3.5 w-3.5' />
                    </Button>
                  ) : (
                    <Button
                      asChild
                      size='sm'
                      variant={step.done ? 'outline' : 'default'}
                      className='shrink-0'
                    >
                      <Link href={step.href ?? '/dashboard'}>
                        {step.cta}
                        <ArrowRight className='ml-1.5 h-3.5 w-3.5' />
                      </Link>
                    </Button>
                  )}
                </div>
              </div>
            )
          })}
        </CardContent>
      </Card>

      <AgentSetupPromptCard />
    </div>
  )
}
