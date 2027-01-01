'use client'

import { Shield, ShieldAlert } from 'lucide-react'
import PageHeader from '@/components/shared/page-header'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useCurrentUser } from '@/lib/api'
import { useAdminTelemetry } from '@/lib/api/duckpay'
import AdminOrdersPanel from './orders-panel'
import AdminUsersPanel from './users-panel'
import AdminPlansPanel from './plans-panel'
import AdminPaymentMethodsPanel from './payment-methods-panel'
import AdminAppUpdatesPanel from './app-updates-panel'
import AdminParserRulesPanel from './parser-rules-panel'
import AdminSettingsPanel from './settings-panel'

export default function AdminHubPage() {
  const { data: user, isLoading: userLoading } = useCurrentUser()
  const isAdmin = user?.role === 'ADMIN'

  const telemetry = useAdminTelemetry(isAdmin)

  if (userLoading) {
    return (
      <div className='mx-auto max-w-7xl px-4 py-12 text-sm text-muted-foreground sm:px-6 lg:px-8'>
        Loading Admin Hub…
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className='mx-auto max-w-xl px-4 py-16 text-center'>
        <ShieldAlert className='mx-auto h-10 w-10 text-destructive' />
        <h1 className='mt-3 text-xl font-semibold'>Admin access required</h1>
        <p className='mt-1 text-sm text-muted-foreground'>
          Your account does not have permission to view this page.
        </p>
      </div>
    )
  }

  return (
    <div className='mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8'>
      <PageHeader
        title='Admin Hub'
        description='Manage orders, users, plans, payment methods, Android updates, and parser rules.'
        icon={Shield}
      />

      <Tabs defaultValue='overview' className='space-y-6'>
        <TabsList className='flex-wrap h-auto'>
          <TabsTrigger value='overview'>Overview</TabsTrigger>
          <TabsTrigger value='orders'>Orders</TabsTrigger>
          <TabsTrigger value='users'>Users</TabsTrigger>
          <TabsTrigger value='plans'>Plans</TabsTrigger>
          <TabsTrigger value='payments'>Payment Methods</TabsTrigger>
          <TabsTrigger value='updates'>App Updates</TabsTrigger>
          <TabsTrigger value='rules'>Parser Rules</TabsTrigger>
          <TabsTrigger value='settings'>Settings</TabsTrigger>
        </TabsList>

        <TabsContent value='overview' className='space-y-4'>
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
        </TabsContent>

        <TabsContent value='orders' className='space-y-4'>
          <AdminOrdersPanel enabled={isAdmin} />
        </TabsContent>

        <TabsContent value='users' className='space-y-4'>
          <AdminUsersPanel enabled={isAdmin} />
        </TabsContent>

        <TabsContent value='plans' className='space-y-4'>
          <AdminPlansPanel enabled={isAdmin} />
        </TabsContent>

        <TabsContent value='payments' className='space-y-4'>
          <AdminPaymentMethodsPanel enabled={isAdmin} />
        </TabsContent>

        <TabsContent value='updates' className='space-y-4'>
          <AdminAppUpdatesPanel enabled={isAdmin} />
        </TabsContent>

        <TabsContent value='rules' className='space-y-4'>
          <AdminParserRulesPanel enabled={isAdmin} />
        </TabsContent>

        <TabsContent value='settings' className='space-y-4'>
          <AdminSettingsPanel enabled={isAdmin} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
