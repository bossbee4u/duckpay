'use client'

import Link from 'next/link'
import { ArrowRight, Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <div className='flex items-center gap-2'>
            <Sparkles className='h-5 w-5 text-primary' />
            <CardTitle>Current Plan</CardTitle>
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
        <CardDescription>
          Plans are activated directly on your account. Free includes 1 device,
          40 transactions/month, and 5 req/min store API calls.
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
            {plan?.limits.monthlyCapturedPayments ?? 40}
          </p>
        </div>
        <div className='rounded-lg border bg-muted/40 p-3'>
          <p className='text-xs text-muted-foreground'>Store API Limit</p>
          <p className='mt-1 text-lg font-semibold tabular-nums'>
            {plan?.limits.readApiRequestsPerMinute ?? 5}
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
