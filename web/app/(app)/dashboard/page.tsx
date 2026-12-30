'use client'

import { useRef } from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import {
  KeyRound,
  Lock,
  Plus,
  Wallet,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import DeviceList from './(components)/devices/device-list'
import AddDeviceDialog, {
  type AddDeviceHandle,
} from './(components)/devices/add-device-dialog'
import DuckPaySetupChecklist from './(components)/get-started/duckpay-setup-checklist'
import { useDevices } from '@/lib/api'
import { useLicensingMe, usePaymentTransactions } from '@/lib/api/duckpay'

export default function DashboardPage() {
  const { data: session } = useSession()
  const addDeviceRef = useRef<AddDeviceHandle>(null)
  const { data: licensing } = useLicensingMe()
  const { data: devices } = useDevices()
  const { data: payments } = usePaymentTransactions({ limit: 5 })

  const plan = licensing?.plan
  const quotaLocked = payments?.quotaLockedCount ?? 0
  const monthlyCaptured = payments?.monthlyCapturedCount ?? 0
  const monthlyLimit = plan?.limits.monthlyCapturedPayments

  return (
    <div className='flex-1 space-y-6 p-4 sm:p-6 md:p-8'>
      <AddDeviceDialog ref={addDeviceRef} />

      <div className='flex flex-col gap-3 md:flex-row md:items-end md:justify-between md:gap-4'>
        <div className='space-y-1'>
          <h2 className='text-xl font-medium tracking-tight md:text-2xl'>
            Welcome back, {session?.user?.name?.split(' ')[0] || 'there'}
          </h2>
          <p className='hidden text-sm text-muted-foreground md:block'>
            Manage your Android devices, read-only store API keys, and webhooks
          </p>
        </div>

        <div className='grid grid-cols-2 gap-2 md:flex md:flex-wrap md:items-center'>
          <Button
            asChild
            size='sm'
            className='max-md:h-12 max-md:rounded-xl max-md:text-sm'
          >
            <Link href='/dashboard/payments'>
              <Wallet className='h-4 w-4' />
              Payments
            </Link>
          </Button>
          <Button
            variant='outline'
            size='sm'
            className='hidden md:inline-flex'
            onClick={() => addDeviceRef.current?.open()}
          >
            <Plus className='h-4 w-4' />
            Link device
          </Button>
          <Button
            asChild
            variant='outline'
            size='sm'
            className='max-md:h-12 max-md:rounded-xl max-md:text-sm'
          >
            <Link href='/dashboard/account/billing'>
              <KeyRound className='h-4 w-4' />
              API Keys
            </Link>
          </Button>
        </div>
      </div>

      {/* Compact DuckPay Overview */}
      <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
        <Card>
          <CardHeader className='pb-2'>
            <CardTitle className='text-xs font-medium text-muted-foreground'>
              Current Plan
            </CardTitle>
          </CardHeader>
          <CardContent className='text-2xl font-semibold'>
            {plan?.tier ?? 'FREE'}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className='pb-2'>
            <CardTitle className='text-xs font-medium text-muted-foreground'>
              Captured This Month
            </CardTitle>
          </CardHeader>
          <CardContent className='text-2xl font-semibold tabular-nums'>
            {monthlyCaptured}
            {monthlyLimit !== null && monthlyLimit !== undefined ? (
              <span className='text-sm font-normal text-muted-foreground'>
                {' '}
                / {monthlyLimit}
              </span>
            ) : (
              <span className='text-sm font-normal text-muted-foreground'>
                {' '}
                / ∞
              </span>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className='pb-2'>
            <CardTitle className='text-xs font-medium text-muted-foreground'>
              Linked Devices
            </CardTitle>
          </CardHeader>
          <CardContent className='text-2xl font-semibold tabular-nums'>
            {devices?.length ?? 0}
            <span className='text-sm font-normal text-muted-foreground'>
              {' '}
              / {plan?.limits.maxTerminals ?? 1}
            </span>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className='pb-2'>
            <CardTitle className='text-xs font-medium text-muted-foreground'>
              Quota Locked
            </CardTitle>
          </CardHeader>
          <CardContent className='flex items-center gap-2 text-2xl font-semibold tabular-nums'>
            {quotaLocked > 0 && <Lock className='h-4 w-4 text-primary' />}
            {quotaLocked}
          </CardContent>
        </Card>
      </div>

      {/* Customized Setup Checklist + 1-click AI Agent Prompt */}
      <DuckPaySetupChecklist />

      <DeviceList />
    </div>
  )
}
