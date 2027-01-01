'use client'

import { useRef } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  KeyRound,
  Landmark,
  Link2,
  Smartphone,
  Wallet,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Routes } from '@/config/routes'
import { useDevices, useWebhooks } from '@/lib/api'
import {
  useCheckoutConfig,
  useCheckoutSessions,
  useLicensingMe,
  usePaymentTransactions,
} from '@/lib/api/duckpay'
import AddDeviceDialog, {
  type AddDeviceHandle,
} from '../devices/add-device-dialog'
import { AgentSetupPromptCard } from './agent-setup-prompt'

interface SetupStep {
  id: string
  title: string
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
  const { data: checkoutConfig } = useCheckoutConfig()
  const { data: sessions } = useCheckoutSessions(1)

  const hasStoreKey = Boolean(
    licensing?.apiKey ||
    licensing?.keys?.some((k) => k.scope === 'STORE_READ')
  )
  const hasDevice =
    (devices?.length ?? 0) > 0 ||
    Boolean(licensing?.keys?.some((k) => k.scope === 'DEVICE_INGEST'))
  const hasWallet =
    (checkoutConfig?.config.wallets.filter((w) => w.enabled !== false).length ??
      0) > 0
  const hasFastPay = (sessions?.items.length ?? 0) > 0
  const hasTransaction = (txs?.total ?? 0) > 0
  const hasWebhook = (webhooks?.filter((w) => w.isActive).length ?? 0) > 0

  const steps: SetupStep[] = [
    {
      id: 'device',
      title: 'Pair Android phone',
      done: hasDevice,
      href: hasDevice ? '/dashboard/settings/devices' : undefined,
      onAction: hasDevice ? undefined : () => addDeviceRef.current?.open(),
      cta: hasDevice ? 'Manage' : 'Pair',
      icon: Smartphone,
    },
    {
      id: 'wallet',
      title: 'Add receiving wallet',
      done: hasWallet,
      href: '/dashboard/settings/wallets',
      cta: hasWallet ? 'Manage' : 'Add',
      icon: Landmark,
    },
    {
      id: 'fast-pay',
      title: 'Create Fast Pay link',
      done: hasFastPay,
      href: '/dashboard/settings/links',
      cta: hasFastPay ? 'Manage' : 'Create',
      icon: Link2,
    },
    {
      id: 'first-tx',
      title: 'Send Rs. 1 test payment',
      done: hasTransaction,
      href: '/dashboard/payments',
      cta: 'Payments',
      icon: Wallet,
    },
    {
      id: 'api-webhooks',
      title: 'API & Webhooks',
      done: hasStoreKey || hasWebhook,
      optional: true,
      href: '/dashboard/settings/api-keys',
      cta: hasStoreKey || hasWebhook ? 'Manage' : 'Set up',
      icon: KeyRound,
    },
  ]

  const requiredDone = steps.filter((s) => !s.optional && s.done).length
  const requiredTotal = steps.filter((s) => !s.optional).length

  return (
    <div className='space-y-4'>
      <AddDeviceDialog ref={addDeviceRef} />
      <Card>
        <CardHeader className='flex flex-row items-center justify-between gap-3 pb-3'>
          <div className='flex items-center gap-2.5'>
            <CardTitle className='text-base'>Quick Setup</CardTitle>
            <Badge
              variant={requiredDone === requiredTotal ? 'default' : 'secondary'}
              className='text-[11px]'
            >
              {requiredDone}/{requiredTotal}
            </Badge>
          </div>
          <Button asChild variant='ghost' size='sm' className='h-8 px-2.5 text-xs'>
            <Link href={Routes.quickstart}>
              <BookOpen className='mr-1.5 h-3.5 w-3.5' />
              Guide
            </Link>
          </Button>
        </CardHeader>
        <CardContent className='divide-y divide-border'>
          {steps.map((step) => {
            const Icon = step.icon
            return (
              <div
                key={step.id}
                className='flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0'
              >
                <div className='flex min-w-0 items-center gap-2.5'>
                  {step.done ? (
                    <CheckCircle2 className='h-4 w-4 shrink-0 text-primary' />
                  ) : (
                    <Circle className='h-4 w-4 shrink-0 text-muted-foreground/60' />
                  )}
                  <Icon className='hidden h-3.5 w-3.5 shrink-0 text-muted-foreground sm:block' />
                  <span className='truncate text-sm font-medium text-foreground'>
                    {step.title}
                  </span>
                  {step.optional && (
                    <Badge variant='outline' className='text-[10px]'>
                      Optional
                    </Badge>
                  )}
                </div>

                <div className='flex shrink-0 items-center gap-1.5'>
                  {step.onAction ? (
                    <Button
                      type='button'
                      size='sm'
                      variant={step.done ? 'outline' : 'default'}
                      className='h-8 px-3 text-xs'
                      onClick={step.onAction}
                    >
                      {step.cta}
                      <ArrowRight className='ml-1 h-3.5 w-3.5' />
                    </Button>
                  ) : (
                    <Button
                      asChild
                      size='sm'
                      variant={step.done ? 'outline' : 'default'}
                      className='h-8 px-3 text-xs'
                    >
                      <Link href={step.href ?? '/dashboard'}>
                        {step.cta}
                        <ArrowRight className='ml-1 h-3.5 w-3.5' />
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
