'use client'

import { Suspense, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Clock, CheckCircle2, XCircle, ArrowRight } from 'lucide-react'
import { CopyButton } from '@/components/shared/copy-button'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import httpBrowserClient from '@/lib/httpBrowserClient'
import { useLicensingMe } from '@/lib/api/duckpay'
import { apiErrorMessage } from '@/lib/utils/errorHandler'
import { cn } from '@/lib/utils'

interface PlanCatalogItem {
  tier: 'FREE' | 'STARTER' | 'PRO' | 'ENTERPRISE'
  name: string
  tagline: string
  popular: boolean
  monthlyPricePkr: number
  yearlyPricePkr: number
  maxDevices: number
  monthlyTransactions: number
  apiRequestsPerMinute: number
  supportLabel: string
}

interface CatalogResponse {
  plans: PlanCatalogItem[]
  payment: {
    accountTitle: string
    methods: { id: string; label: string; number: string }[]
  }
}

interface PlanOrderItem {
  _id: string
  targetTier: string
  billingCycle: 'monthly' | 'yearly'
  amountPkr: number
  paymentMethod: string
  transactionId: string
  senderName: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  rejectionReason?: string | null
  createdAt: string
}

function CheckoutContent() {
  const params = useSearchParams()
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const { data: licensing } = useLicensingMe()
  const currentTier = licensing?.plan?.tier ?? 'FREE'

  const initialPlan = (params.get('plan') || 'PRO').toUpperCase()
  const [selectedTier, setSelectedTier] = useState<'STARTER' | 'PRO' | 'ENTERPRISE'>(
    initialPlan === 'STARTER' || initialPlan === 'ENTERPRISE' ? initialPlan : 'PRO'
  )
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly')
  const [paymentMethod, setPaymentMethod] = useState('easypaisa')
  const [transactionId, setTransactionId] = useState('')
  const [senderName, setSenderName] = useState('')
  const [note, setNote] = useState('')

  const catalogQuery = useQuery({
    queryKey: ['billing-catalog'],
    queryFn: () =>
      httpBrowserClient.get<CatalogResponse>('/billing/catalog').then((r) => r.data),
  })

  const ordersQuery = useQuery({
    queryKey: ['billing-orders-me'],
    queryFn: () =>
      httpBrowserClient.get<PlanOrderItem[]>('/billing/orders/me').then((r) => r.data),
  })

  const submitOrder = useMutation({
    mutationFn: () =>
      httpBrowserClient
        .post('/billing/orders', {
          targetTier: selectedTier,
          billingCycle,
          paymentMethod,
          transactionId: transactionId.trim(),
          senderName: senderName.trim(),
          note: note.trim() || undefined,
        })
        .then((r) => r.data),
    onSuccess: () => {
      toast({
        title: 'Payment submitted',
        description:
          'We will verify your payment and activate the plan directly on your account.',
      })
      setTransactionId('')
      setSenderName('')
      setNote('')
      queryClient.invalidateQueries({ queryKey: ['billing-orders-me'] })
    },
    onError: (err) => {
      toast({
        title: 'Could not submit order',
        description: apiErrorMessage(err),
        variant: 'destructive',
      })
    },
  })

  const plans = catalogQuery.data?.plans ?? []
  const methods = catalogQuery.data?.payment.methods ?? []
  const accountTitle = catalogQuery.data?.payment.accountTitle ?? 'DuckPay'
  const selectedPlan = useMemo(
    () => plans.find((p) => p.tier === selectedTier),
    [plans, selectedTier]
  )
  const activeMethod = methods.find((m) => m.id === paymentMethod) ?? methods[0]
  const amountPkr = selectedPlan
    ? billingCycle === 'yearly'
      ? selectedPlan.yearlyPricePkr
      : selectedPlan.monthlyPricePkr
    : 0

  return (
    <div className='flex-1 space-y-8 p-4 sm:p-6 md:p-8'>
      <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
        <div>
          <h1 className='text-2xl font-semibold tracking-tight'>Plans &amp; Checkout</h1>
          <p className='text-sm text-muted-foreground'>
            Direct account activation — no license key required.
          </p>
        </div>

        <div className='inline-flex items-center rounded-full border bg-shell p-0.5 self-start'>
          {(['monthly', 'yearly'] as const).map((cycle) => (
            <button
              key={cycle}
              type='button'
              onClick={() => setBillingCycle(cycle)}
              className={cn(
                'rounded-full px-3.5 py-1.5 text-xs font-medium capitalize transition-colors',
                billingCycle === cycle
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {cycle === 'yearly' ? 'Yearly (2 mo free)' : 'Monthly'}
            </button>
          ))}
        </div>
      </div>

      {/* 4 Plan Cards */}
      <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
        {plans.map((plan) => {
          const isCurrent = plan.tier === currentTier
          const isSelected = plan.tier !== 'FREE' && plan.tier === selectedTier
          const price =
            billingCycle === 'yearly' ? plan.yearlyPricePkr : plan.monthlyPricePkr

          return (
            <Card
              key={plan.tier}
              className={cn(
                'flex flex-col transition-colors',
                plan.popular && 'border-primary',
                isSelected && 'ring-2 ring-primary/30'
              )}
            >
              <CardHeader className='pb-3'>
                <div className='flex items-center justify-between gap-2'>
                  <CardTitle className='text-base'>{plan.name}</CardTitle>
                  {plan.popular && <Badge>Most Popular</Badge>}
                  {isCurrent && !plan.popular && (
                    <Badge variant='secondary'>Current</Badge>
                  )}
                </div>
                <CardDescription className='text-xs'>{plan.tagline}</CardDescription>
              </CardHeader>
              <CardContent className='flex flex-1 flex-col gap-4'>
                <div>
                  <p className='text-2xl font-semibold tracking-tight tabular-nums'>
                    {price === 0 ? 'Free' : `Rs. ${price.toLocaleString()}`}
                  </p>
                  <p className='text-xs text-muted-foreground'>
                    {price === 0 ? 'Forever' : `per ${billingCycle === 'yearly' ? 'year' : 'month'}`}
                  </p>
                </div>

                <ul className='flex-1 space-y-2 text-xs text-muted-foreground'>
                  <li className='flex items-center gap-2'>
                    <Check className='h-3.5 w-3.5 shrink-0 text-primary' />
                    {plan.maxDevices} Android {plan.maxDevices === 1 ? 'device' : 'devices'}
                  </li>
                  <li className='flex items-center gap-2'>
                    <Check className='h-3.5 w-3.5 shrink-0 text-primary' />
                    {plan.monthlyTransactions.toLocaleString()} transactions / mo
                  </li>
                  <li className='flex items-center gap-2'>
                    <Check className='h-3.5 w-3.5 shrink-0 text-primary' />
                    {plan.apiRequestsPerMinute} req/min verify API
                  </li>
                  <li className='flex items-center gap-2'>
                    <Check className='h-3.5 w-3.5 shrink-0 text-primary' />
                    {plan.supportLabel}
                  </li>
                </ul>

                {plan.tier === 'FREE' ? (
                  <Button variant='outline' size='sm' disabled className='w-full'>
                    {isCurrent ? 'Active' : 'Default plan'}
                  </Button>
                ) : (
                  <Button
                    size='sm'
                    variant={isSelected || plan.popular ? 'default' : 'outline'}
                    className='w-full'
                    onClick={() => setSelectedTier(plan.tier as 'STARTER' | 'PRO' | 'ENTERPRISE')}
                  >
                    {isSelected ? 'Selected' : `Choose ${plan.name}`}
                    {!isSelected && <ArrowRight className='ml-1.5 h-3.5 w-3.5' />}
                  </Button>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Payment Step */}
      {selectedPlan && (
        <Card className='max-w-2xl'>
          <CardHeader>
            <CardTitle className='text-base'>
              Complete payment for {selectedPlan.name} ({billingCycle})
            </CardTitle>
            <CardDescription>
              Send exactly{' '}
              <strong className='text-foreground'>
                Rs. {amountPkr.toLocaleString()}
              </strong>{' '}
              to the selected account below, then submit your Transaction ID.
            </CardDescription>
          </CardHeader>
          <CardContent className='space-y-5'>
            <div className='flex flex-wrap gap-2'>
              {methods.map((m) => (
                <button
                  key={m.id}
                  type='button'
                  onClick={() => setPaymentMethod(m.id)}
                  className={cn(
                    'rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors',
                    paymentMethod === m.id
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border text-muted-foreground hover:text-foreground'
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className='rounded-lg border bg-shell/60 p-4 text-sm'>
              <div className='flex items-center justify-between gap-2'>
                <div>
                  <p className='text-xs text-muted-foreground'>
                    {activeMethod?.label ?? paymentMethod} · {accountTitle}
                  </p>
                  <p className='mt-0.5 font-mono text-base font-semibold'>
                    {activeMethod?.number || 'Contact support@duckpay.store for payment details'}
                  </p>
                </div>
                {activeMethod?.number && (
                  <CopyButton value={activeMethod.number} label='Account number' />
                )}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                submitOrder.mutate()
              }}
              className='space-y-4'
            >
              <div className='grid gap-4 sm:grid-cols-2'>
                <div className='space-y-1.5'>
                  <Label htmlFor='tx-id'>Transaction ID</Label>
                  <Input
                    id='tx-id'
                    placeholder='e.g. TID20261231001'
                    value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value)}
                    required
                    className='font-mono uppercase'
                  />
                </div>
                <div className='space-y-1.5'>
                  <Label htmlFor='sender-name'>Sender Name</Label>
                  <Input
                    id='sender-name'
                    placeholder='Name on your wallet/bank'
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className='space-y-1.5'>
                <Label htmlFor='order-note'>Note (optional)</Label>
                <Input
                  id='order-note'
                  placeholder='Any extra reference'
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
              <Button
                type='submit'
                disabled={
                  submitOrder.isPending ||
                  !transactionId.trim() ||
                  !senderName.trim()
                }
              >
                {submitOrder.isPending ? 'Submitting…' : 'Submit Payment Proof'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* User Orders History */}
      {(ordersQuery.data?.length ?? 0) > 0 && (
        <Card className='max-w-3xl'>
          <CardHeader className='pb-3'>
            <CardTitle className='text-base'>Your Upgrade Orders</CardTitle>
          </CardHeader>
          <CardContent className='divide-y p-0'>
            {ordersQuery.data?.map((o) => (
              <div
                key={o._id}
                className='flex flex-wrap items-center justify-between gap-3 px-6 py-3 text-sm'
              >
                <div>
                  <p className='font-medium'>
                    {o.targetTier} · {o.billingCycle} · Rs. {o.amountPkr.toLocaleString()}
                  </p>
                  <p className='font-mono text-xs text-muted-foreground'>
                    {o.paymentMethod.toUpperCase()} · {o.transactionId} · {o.senderName}
                  </p>
                </div>
                <Badge
                  variant={
                    o.status === 'APPROVED'
                      ? 'default'
                      : o.status === 'REJECTED'
                        ? 'destructive'
                        : 'secondary'
                  }
                  className='gap-1'
                >
                  {o.status === 'APPROVED' ? (
                    <CheckCircle2 className='h-3 w-3' />
                  ) : o.status === 'REJECTED' ? (
                    <XCircle className='h-3 w-3' />
                  ) : (
                    <Clock className='h-3 w-3' />
                  )}
                  {o.status}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className='p-8 text-sm text-muted-foreground'>Loading checkout…</div>}>
      <CheckoutContent />
    </Suspense>
  )
}
