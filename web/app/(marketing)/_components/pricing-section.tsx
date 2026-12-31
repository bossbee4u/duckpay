'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Check } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Routes } from '@/config/routes'
import { cn } from '@/lib/utils'

const PLANS = [
  {
    tier: 'FREE',
    name: 'Free',
    tagline: 'For testing and trying DuckPay.',
    monthly: 0,
    yearly: 0,
    popular: false,
    features: [
      '1 linked Android device',
      '40 transactions / month',
      '5 req/min verify API',
      '6-char code & QR pairing',
      'No support',
    ],
    cta: 'Start for free',
    href: Routes.register,
  },
  {
    tier: 'STARTER',
    name: 'Starter',
    tagline: 'For small stores getting started.',
    monthly: 990,
    yearly: 9900,
    popular: false,
    features: [
      '1 linked Android device',
      '160 transactions / month',
      '15 req/min verify API',
      'HMAC-signed webhooks',
      'Basic support',
    ],
    cta: 'Get Starter',
    href: '/dashboard/checkout?plan=STARTER',
  },
  {
    tier: 'PRO',
    name: 'Pro',
    tagline: 'For growing merchants needing more scale.',
    monthly: 2490,
    yearly: 24900,
    popular: true,
    features: [
      '3 linked Android devices',
      '400 transactions / month',
      '50 req/min verify API',
      'HMAC-signed webhooks',
      'Priority support',
    ],
    cta: 'Get Pro',
    href: '/dashboard/checkout?plan=PRO',
  },
  {
    tier: 'ENTERPRISE',
    name: 'Enterprise',
    tagline: 'For high-volume multi-device teams.',
    monthly: 4990,
    yearly: 49900,
    popular: false,
    features: [
      '5 linked Android devices',
      '1,000 transactions / month',
      '100 req/min verify API',
      'HMAC-signed webhooks',
      'Priority support',
    ],
    cta: 'Get Enterprise',
    href: '/dashboard/checkout?plan=ENTERPRISE',
  },
] as const

export function PricingSection() {
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('monthly')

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
        {PLANS.map((plan) => {
          const price = cycle === 'yearly' ? plan.yearly : plan.monthly
          return (
            <div
              key={plan.tier}
              className={cn(
                'relative flex flex-col rounded-2xl border bg-card p-6',
                plan.popular ? 'border-primary shadow-sm ring-1 ring-primary/20' : 'border-border'
              )}
            >
              {plan.popular && (
                <Badge className='absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 text-[10px] uppercase tracking-wider'>
                  Most Popular
                </Badge>
              )}

              <h3 className='text-lg font-semibold'>{plan.name}</h3>
              <p className='mt-1 text-xs text-muted-foreground'>{plan.tagline}</p>

              <div className='mt-5 flex items-baseline gap-1'>
                <span className='text-3xl font-semibold tracking-tight num'>
                  {price === 0 ? 'Rs. 0' : `Rs. ${price.toLocaleString()}`}
                </span>
                <span className='text-xs text-muted-foreground'>
                  {price === 0 ? 'forever' : cycle === 'yearly' ? '/year' : '/month'}
                </span>
              </div>

              <ul className='mt-6 flex-1 space-y-2.5 text-sm'>
                {plan.features.map((f) => (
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
                <Link href={plan.href}>{plan.cta}</Link>
              </Button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
