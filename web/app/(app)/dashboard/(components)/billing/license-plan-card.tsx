'use client'

import Link from 'next/link'
import { ArrowRight, BarChart3, Lock } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useDevices } from '@/lib/api'
import { useLicensingMe, usePaymentTransactions } from '@/lib/api/duckpay'

function UsageMeter({
  label,
  used,
  limit,
}: {
  label: string
  used: number
  limit: number | null
}) {
  const pct =
    limit && limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0

  return (
    <div className='space-y-2 rounded-lg border bg-muted/30 p-3.5'>
      <div className='flex items-baseline justify-between gap-2'>
        <span className='text-xs text-muted-foreground'>{label}</span>
        <span className='text-sm font-semibold tabular-nums'>
          {used.toLocaleString()}
          <span className='font-normal text-muted-foreground'>
            {' '}
            / {limit !== null ? limit.toLocaleString() : '∞'}
          </span>
        </span>
      </div>
      {limit !== null && (
        <div className='h-1.5 w-full overflow-hidden rounded-full bg-border'>
          <div
            className='h-full rounded-full bg-primary transition-all'
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
    </div>
  )
}

export default function LicensePlanCard() {
  const { data, isLoading } = useLicensingMe()
  const { data: devices } = useDevices()
  const { data: payments } = usePaymentTransactions({ limit: 1 })

  const plan = data?.plan
  const devicesUsed = devices?.length ?? 0
  const devicesLimit = plan?.limits.maxTerminals ?? 1
  const txUsed = payments?.monthlyCapturedCount ?? 0
  const txLimit = plan?.limits.monthlyCapturedPayments ?? 40
  const quotaLocked = payments?.quotaLockedCount ?? 0
  const apiLimit = plan?.limits.readApiRequestsPerMinute ?? 5

  return (
    <Card>
      <CardHeader className='pb-4'>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <div className='flex items-center gap-2'>
            <BarChart3 className='h-5 w-5 text-primary' />
            <CardTitle>Usage</CardTitle>
            <Badge variant={plan?.isPaid ? 'default' : 'secondary'}>
              {isLoading ? 'Loading…' : plan?.tier ?? 'FREE'}
            </Badge>
          </div>
          <Button asChild size='sm'>
            <Link href='/dashboard/checkout'>
              {plan?.isPaid ? 'Change plan' : 'Upgrade plan'}
              <ArrowRight className='ml-1.5 h-3.5 w-3.5' />
            </Link>
          </Button>
        </div>
      </CardHeader>
      <CardContent className='grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
        <UsageMeter
          label='Transactions / mo'
          used={txUsed}
          limit={txLimit}
        />
        <UsageMeter
          label='Linked Devices'
          used={devicesUsed}
          limit={devicesLimit}
        />
        <div className='space-y-1 rounded-lg border bg-muted/30 p-3.5'>
          <p className='text-xs text-muted-foreground'>API Rate Limit</p>
          <p className='text-sm font-semibold tabular-nums'>
            {apiLimit}
            <span className='font-normal text-muted-foreground'> req/min</span>
          </p>
        </div>
        <div className='space-y-1 rounded-lg border bg-muted/30 p-3.5'>
          <p className='text-xs text-muted-foreground'>Quota Locked</p>
          <p className='flex items-center gap-1.5 text-sm font-semibold tabular-nums'>
            {quotaLocked > 0 && <Lock className='h-3.5 w-3.5 text-primary' />}
            {quotaLocked}
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
