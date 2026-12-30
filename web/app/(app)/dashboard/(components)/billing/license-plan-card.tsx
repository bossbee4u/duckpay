'use client'

import { Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useLicensingMe } from '@/lib/api/duckpay'

export default function LicensePlanCard() {
  const { data, isLoading } = useLicensingMe()
  const plan = data?.plan

  return (
    <Card>
      <CardHeader>
        <div className='flex items-center justify-between'>
          <div className='flex items-center gap-2'>
            <Sparkles className='h-5 w-5 text-primary' />
            <CardTitle>Current Plan</CardTitle>
          </div>
          <Badge variant={plan?.isPaid ? 'default' : 'secondary'}>
            {isLoading ? 'Loading…' : plan?.tier ?? 'FREE'}
          </Badge>
        </div>
        <CardDescription>
          Free includes 1 device, 50 captured payments/month (extra payments are
          stored safely as QUOTA_LOCKED), and 30 req/min read-only API calls.
        </CardDescription>
      </CardHeader>
      <CardContent className='grid gap-3 text-sm sm:grid-cols-3'>
        <div className='rounded-lg border bg-muted/40 p-3'>
          <p className='text-xs text-muted-foreground'>Linked Devices</p>
          <p className='mt-1 text-lg font-semibold tabular-nums'>
            {plan?.limits.maxTerminals ?? 1}
          </p>
        </div>
        <div className='rounded-lg border bg-muted/40 p-3'>
          <p className='text-xs text-muted-foreground'>Captured / mo</p>
          <p className='mt-1 text-lg font-semibold tabular-nums'>
            {plan?.limits.monthlyCapturedPayments ?? 'Unlimited'}
          </p>
        </div>
        <div className='rounded-lg border bg-muted/40 p-3'>
          <p className='text-xs text-muted-foreground'>Store API Limit</p>
          <p className='mt-1 text-lg font-semibold tabular-nums'>
            {plan?.limits.readApiRequestsPerMinute ?? 30}
            <span className='text-xs font-normal text-muted-foreground'>
              {' '}
              /min
            </span>
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
