'use client'

import { useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { useCheckoutConfig } from '@/lib/api/duckpay'
import PaymentLinksPanel from '../payment-links-panel'

export default function PaymentLinksSettingsPage() {
  const router = useRouter()
  const { data, isLoading } = useCheckoutConfig()
  const wallets = useMemo(() => data?.config.wallets ?? [], [data])

  if (isLoading) {
    return (
      <div className='text-sm text-muted-foreground'>
        Loading Fast Pay…
      </div>
    )
  }

  return (
    <PaymentLinksPanel
      wallets={wallets}
      onGoToWallets={() => router.push('/dashboard/settings/wallets')}
    />
  )
}
