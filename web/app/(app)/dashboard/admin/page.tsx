'use client'

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useAdminTelemetry } from '@/lib/api/duckpay'

export default function AdminOverviewPage() {
  const telemetry = useAdminTelemetry(true)

  return (
    <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
      <Card>
        <CardHeader className='pb-2'>
          <CardDescription>Total Users</CardDescription>
          <CardTitle className='text-2xl tabular-nums'>
            {telemetry.data?.users.total ?? '—'}
          </CardTitle>
        </CardHeader>
        <CardContent className='text-xs text-muted-foreground'>
          {telemetry.data?.users.admins ?? 0} admins
        </CardContent>
      </Card>
      <Card>
        <CardHeader className='pb-2'>
          <CardDescription>Active Paid Plans</CardDescription>
          <CardTitle className='text-2xl tabular-nums'>
            {telemetry.data?.licenses.active ?? '—'}
          </CardTitle>
        </CardHeader>
        <CardContent className='text-xs text-muted-foreground'>
          Direct account activations
        </CardContent>
      </Card>
      <Card>
        <CardHeader className='pb-2'>
          <CardDescription>Captured Payments</CardDescription>
          <CardTitle className='text-2xl tabular-nums'>
            {telemetry.data?.payments.totalCaptured ?? '—'}
          </CardTitle>
        </CardHeader>
        <CardContent className='text-xs text-muted-foreground'>
          {telemetry.data?.payments.quotaLocked ?? 0} quota locked
        </CardContent>
      </Card>
      <Card>
        <CardHeader className='pb-2'>
          <CardDescription>Parser Rules</CardDescription>
          <CardTitle className='text-2xl tabular-nums'>
            {telemetry.data?.payments.parserRules ?? '—'}
          </CardTitle>
        </CardHeader>
        <CardContent className='text-xs text-muted-foreground'>
          {telemetry.data?.payments.needsCloudParse ?? 0} unparsed waiting
        </CardContent>
      </Card>
    </div>
  )
}
