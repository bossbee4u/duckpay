'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Check } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Brand } from '@/config/brand'
import { Routes } from '@/config/routes'
import { cn } from '@/lib/utils'

interface LivePlan {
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
  hmacWebhooks?: boolean
  features?: string[]
}

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL || `${Brand.apiUrl}/api/v1`

const FALLBACK_PLANS: LivePlan[] = [
  {
    tier: 'FREE',
    name: 'Free',
    tagline: 'For testing and trying DuckPay.',
    monthlyPricePkr: 0,
    yearlyPricePkr: 0,
    maxDevices: 1,
    monthlyTransactions: 40,
    apiRequestsPerMinute: 5,
    supportLabel: 'No support',
    popular: false,
    features: [
      '1 linked Android device',
      '40 transactions / month',
      'Fast Pay links & hosted checkout',
      '5 req/min verify API',
      'No support',
    ],
  },
  {
    tier: 'STARTER',
    name: 'Starter',
    tagline: 'For small stores getting started.',
    monthlyPricePkr: 990,
    yearlyPricePkr: 9900,
    maxDevices: 1,
    monthlyTransactions: 160,
    apiRequestsPerMinute: 15,
    supportLabel: 'Basic support',
    popular: false,
    features: [
      '1 linked Android device',
      '160 transactions / month',
      'No DuckPay branding on checkout',
      '15 req/min verify API & webhooks',
      'Basic support',
    ],
  },
  {
    tier: 'PRO',
    name: 'Pro',
    tagline: 'For growing merchants needing more scale.',
    monthlyPricePkr: 2490,
    yearlyPricePkr: 24900,
    maxDevices: 3,
    monthlyTransactions: 400,
    apiRequestsPerMinute: 50,
    supportLabel: 'Priority support',
    popular: true,
    features: [
      '3 linked Android devices',
      '400 transactions / month',
      'No DuckPay branding on checkout',
      '50 req/min verify API & webhooks',
      'Priority support',
    ],
  },
  {
    tier: 'ENTERPRISE',
    name: 'Enterprise',
    tagline: 'For high-volume multi-device teams.',
    monthlyPricePkr: 4990,
    yearlyPricePkr: 49900,
    maxDevices: 5,
    monthlyTransactions: 1000,
    apiRequestsPerMinute: 100,
    supportLabel: 'Priority support',
    popular: false,
    features: [
      '5 linked Android devices',
      '1,000 transactions / month',
      'No DuckPay branding on checkout',
      '100 req/min verify API & webhooks',
      'Priority support',
    ],
  },
]

function buildFeatures(plan: LivePlan): string[] {
  if (plan.features?.length) return plan.features
  return [
    plan.maxDevices < 0
      ? 'Unlimited Android devices'
      : `${plan.maxDevices} linked Android ${plan.maxDevices === 1 ? 'device' : 'devices'}`,
    plan.monthlyTransactions < 0
      ? 'Unlimited transactions / month'
      : `${plan.monthlyTransactions.toLocaleString()} transactions / month`,
    `${plan.apiRequestsPerMinute} req/min verify API`,
    ...(plan.hmacWebhooks !== false ? ['HMAC-signed webhooks'] : []),
    ...(plan.supportLabel ? [plan.supportLabel] : []),
  ]
}

export function PricingSection() {
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('monthly')
  const [plans, setPlans] = useState<LivePlan[]>(FALLBACK_PLANS)

  useEffect(() => {
    const controller = new AbortController()
    fetch(`${API_BASE}/billing/catalog`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { plans?: LivePlan[] } | null) => {
        if (data?.plans?.length) setPlans(data.plans)
      })
      .catch(() => {
        // Keep fallback catalog if API is temporarily unreachable
      })
    return () => controller.abort()
  }, [])

  return (
    <div>
      <div className='mt-6 flex justify-center'>
        <div className='inline-flex items-center rounded-full border border-border bg-shell p-1'>
          {(['monthly', 'yearly'] as const).map((item) => (
            <button
              key={item}
              type='button'
              onClick={() => setCycle(item)}
              className={cn(
                'rounded-full px-4 py-1.5 text-xs font-medium capitalize transition-colors',
                cycle === item
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {item === 'yearly' ? 'Yearly · 2 months free' : 'Monthly'}
            </button>
          ))}
        </div>
      </div>

      <div className='mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4'>
        {plans.map((plan) => {
          const price =
            cycle === 'yearly' ? plan.yearlyPricePkr : plan.monthlyPricePkr
          const features = buildFeatures(plan)
          const href =
            plan.tier === 'FREE'
              ? Routes.register
              : `/dashboard/checkout?plan=${plan.tier}`
          const cta =
            plan.tier === 'FREE' ? 'Start for free' : `Get ${plan.name}`

          return (
            <div
              key={plan.tier}
              className={cn(
                'relative flex flex-col rounded-2xl border bg-card p-6',
                plan.popular
                  ? 'border-primary shadow-sm ring-1 ring-primary/20'
                  : 'border-border'
              )}
            >
              {plan.popular && (
                <Badge className='absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 text-[10px] uppercase tracking-wider'>
                  Most Popular
                </Badge>
              )}

              <h3 className='text-lg font-semibold'>{plan.name}</h3>
              <p className='mt-1 text-xs text-muted-foreground'>
                {plan.tagline}
              </p>

              <div className='mt-5 flex items-baseline gap-1'>
                <span className='num text-3xl font-semibold tracking-tight'>
                  {price === 0 ? 'Rs. 0' : `Rs. ${price.toLocaleString()}`}
                </span>
                <span className='text-xs text-muted-foreground'>
                  {price === 0
                    ? 'forever'
                    : cycle === 'yearly'
                      ? '/year'
                      : '/month'}
                </span>
              </div>

              <ul className='mt-6 flex-1 space-y-2.5 text-sm'>
                {features.map((f) => (
                  <li key={f} className='flex items-start gap-2.5'>
                    <Check className='mt-0.5 h-4 w-4 shrink-0 text-primary' />
                    <span className='text-muted-foreground'>{f}</span>
                  </li>
                ))}
              </ul>

              <Button
                asChild
                variant={plan.popular ? 'default' : 'outline'}
                className='mt-6 w-full'
              >
                <Link href={href}>{cta}</Link>
              </Button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
