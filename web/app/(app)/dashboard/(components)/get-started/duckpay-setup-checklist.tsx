'use client'

import { useRef } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  KeyRound,
  Smartphone,
  Wallet,
  Webhook,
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
import { useDevices, useWebhooks } from '@/lib/api'
import { useLicensingMe, usePaymentTransactions } from '@/lib/api/duckpay'
import AddDeviceDialog, {
  type AddDeviceHandle,
} from '../devices/add-device-dialog'
import { AgentSetupPromptCard } from './agent-setup-prompt'

interface SetupStep {
  id: string
  title: string
  description: string
  done: boolean
  optional?: boolean
  href?: string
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
      id: 'api-key',
      title: 'Create API Key',
      description:
        'Generate a key so your store can verify payments instanly.',
      done: hasStoreKey,
      href: '/dashboard/api-key#store-keys',
      cta: hasStoreKey ? 'Manage keys' : 'Create key',
      icon: KeyRound,
    },
    {
      id: 'device',
      title: 'Link Your Android Device',
      description:
        'Pair your phone using a 6-character code or QR code to capture payment notifications.',
      done: hasDevice,
      href: hasDevice ? '/dashboard/usage' : undefined,
      onAction: hasDevice ? undefined : () => addDeviceRef.current?.open(),
      cta: hasDevice ? 'Manage devices' : 'Link device',
      icon: Smartphone,
    },
    {
      id: 'first-tx',
      title: 'Receive first transaction',
      description:
        'Send a small payment to confirm capture & parsing.',
      done: hasTransaction,
      href: '/dashboard/payments',
      cta: hasTransaction ? 'View payments' : 'Open payments',
      icon: Wallet,
    },
    {
      id: 'webhook',
      title: 'Set up webhook',
      description:
        'Receive payment notifications with signed events to sync payment status across your systems.',
      done: hasWebhook,
      optional: true,
      href: '/dashboard/api-key',
      cta: hasWebhook ? 'Manage webhooks' : 'Add webhook',
      icon: Webhook,
    },
  ]

  const requiredDone = steps.filter((s) => !s.optional && s.done).length
  const requiredTotal = steps.filter((s) => !s.optional).length

  return (
    <div className='space-y-4'>
      <AddDeviceDialog ref={addDeviceRef} />
      <Card>
        <CardHeader className='flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between'>
          <div>
            <CardTitle className='text-base'>Get started with DuckPay</CardTitle>
            <CardDescription>
              Complete these steps to start verifying Pakistani wallet payments in your store.
            </CardDescription>
          </div>
          <Badge variant={requiredDone === requiredTotal ? 'default' : 'secondary'}>
            {requiredDone} / {requiredTotal} completed
          </Badge>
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
                  <div className='space-y-0.5'>
                    <div className='flex flex-wrap items-center gap-2'>
                      <Icon className='h-3.5 w-3.5 text-muted-foreground' />
                      <p className='text-sm font-medium'>{step.title}</p>
                      {step.optional && (
                        <Badge variant='outline' className='text-[10px]'>
                          Optional
                        </Badge>
                      )}
                    </div>
                    <p className='text-xs text-muted-foreground'>
                      {step.description}
                    </p>
                  </div>
                </div>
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
            )
          })}
        </CardContent>
      </Card>

      <AgentSetupPromptCard />
    </div>
  )
}
