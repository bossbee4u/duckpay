'use client'

import { use, useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import {
  AlertCircle,
  Ban,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  Phone,
  RefreshCw,
  WifiOff,
} from 'lucide-react'
import {
  type CheckoutViewVerifyPayload,
  DuckPayCheckoutView,
} from '@/components/checkout/duckpay-checkout-view'
import { Skeleton } from '@/components/ui/skeleton'
import { Brand } from '@/config/brand'
import { Routes } from '@/config/routes'
import type {
  StoreCheckoutBranding,
  StoredMerchantWalletItem,
  WalletTemplateItem,
} from '@/lib/api/duckpay'
import { downloadReceiptPng } from '@/lib/receipt-png'
import { cn } from '@/lib/utils'

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL || `${Brand.apiUrl}/api/v1`

interface PublicReceipt {
  storeName: string
  amount: number
  currency: string
  provider: string
  walletLabel: string
  transactionId: string
  senderName: string | null
  orderId: string | null
  description: string | null
  paidAt: string | null
}

interface PublicCheckoutSession {
  sessionId: string
  source: 'API' | 'PAYMENT_LINK'
  status: 'PENDING' | 'PAID' | 'EXPIRED' | 'CANCELLED'
  amount: number
  currency: string
  orderId: string | null
  description: string | null
  expiresAt: string
  branding: StoreCheckoutBranding
  wallets: StoredMerchantWalletItem[]
  walletTemplates: WalletTemplateItem[]
  confirmation: {
    mode: 'DUCKPAY' | 'REDIRECT'
  }
  footer: {
    show: boolean
    text: string
    url: string
  }
  receipt: PublicReceipt | null
  redirectUrl: string | null
}

function formatAmount(amount: number, currency: string): string {
  const code = (currency || 'PKR').toUpperCase()
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 2,
  }).format(amount)
  return code === 'PKR' ? `Rs. ${formatted}` : `${code} ${formatted}`
}

function formatRemaining(expiresAt: string): string {
  const diffMs = new Date(expiresAt).getTime() - Date.now()
  if (diffMs <= 0) return 'Expired'
  const mins = Math.ceil(diffMs / 60_000)
  if (mins < 60) return `Expires in ${mins}m`
  const hrs = Math.floor(mins / 60)
  if (hrs < 48) return `Expires in ${hrs}h`
  return `Expires in ${Math.floor(hrs / 24)}d`
}

function normalizeWhatsappHref(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '')
  return digits ? `https://wa.me/${digits}` : ''
}

function initialsFor(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (!parts.length) return 'DP'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

export default function PublicCheckoutPage({
  params,
}: {
  params: Promise<{ sessionId: string }>
}) {
  const { sessionId } = use(params)
  const searchParams = useSearchParams()
  const devPreview =
    process.env.NODE_ENV !== 'production' ? searchParams.get('preview') : null

  const [session, setSession] = useState<PublicCheckoutSession | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadState, setLoadState] = useState<'ok' | 'not_found' | 'error'>('ok')
  const [verifying, setVerifying] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [copiedTx, setCopiedTx] = useState(false)
  const [logoFailed, setLogoFailed] = useState(false)
  const cancelPollRef = useRef(false)

  const loadSession = useCallback(async () => {
    setLoading(true)
    setLoadState('ok')

    if (devPreview === 'loading') {
      return
    }
    if (devPreview === 'not-found') {
      setLoadState('not_found')
      setLoading(false)
      return
    }
    if (devPreview === 'error') {
      setLoadState('error')
      setLoading(false)
      return
    }

    if (
      sessionId === 'demo' &&
      (devPreview === 'paid' ||
        devPreview === 'expired' ||
        devPreview === 'cancelled')
    ) {
      setSession({
        sessionId: 'demo',
        source: 'PAYMENT_LINK',
        status:
          devPreview === 'expired'
            ? 'EXPIRED'
            : devPreview === 'cancelled'
              ? 'CANCELLED'
              : 'PAID',
        amount: 35345,
        currency: 'PKR',
        orderId: 'ORD-1042',
        description: 'Premium Bundle',
        expiresAt: new Date(Date.now() + 3600_000).toISOString(),
        branding: {
          storeName: 'Numa Store',
          logoUrl: '',
          email: 'support@duckvg.pro',
          whatsapp: '+923001234567',
          phone: '',
        },
        wallets: [],
        walletTemplates: [],
        confirmation: { mode: 'DUCKPAY' },
        footer: {
          show: true,
          text: 'Powered by DuckVG · © DuckVG',
          url: 'https://duckvg.pro',
        },
        receipt:
          devPreview === 'paid'
            ? {
                storeName: 'Numa Store',
                amount: 35345,
                currency: 'PKR',
                provider: 'easypaisa',
                walletLabel: 'Easypaisa',
                transactionId: '28471920456',
                senderName: 'Bilal Ahmed',
                orderId: 'ORD-1042',
                description: 'Premium Bundle',
                paidAt: new Date().toISOString(),
              }
            : null,
        redirectUrl: null,
      })
      setLoading(false)
      return
    }

    try {
      const res = await fetch(
        `${API_BASE}/checkout/public/${encodeURIComponent(sessionId)}`,
        { cache: 'no-store' },
      )
      if (res.status === 404) {
        setLoadState('not_found')
        return
      }
      if (!res.ok) {
        setLoadState('error')
        return
      }
      const data: PublicCheckoutSession = await res.json()
      if (devPreview === 'paid') {
        setSession({
          ...data,
          status: 'PAID',
          receipt: data.receipt ?? {
            storeName: data.branding.storeName || 'Merchant',
            amount: data.amount,
            currency: data.currency,
            provider: data.wallets[0]?.provider || 'easypaisa',
            walletLabel: data.wallets[0]?.label || 'Easypaisa',
            transactionId: '28471920456',
            senderName: 'Test Buyer',
            orderId: data.orderId,
            description: data.description,
            paidAt: new Date().toISOString(),
          },
        })
      } else if (devPreview === 'expired') {
        setSession({ ...data, status: 'EXPIRED' })
      } else if (devPreview === 'cancelled') {
        setSession({ ...data, status: 'CANCELLED' })
      } else {
        setSession(data)
      }
    } catch {
      setLoadState('error')
    } finally {
      setLoading(false)
    }
  }, [sessionId, devPreview])

  useEffect(() => {
    loadSession()
  }, [loadSession])

  useEffect(() => {
    setLogoFailed(false)
  }, [session?.branding.logoUrl])

  // Auto-redirect when PAID in REDIRECT mode
  useEffect(() => {
    if (session?.status === 'PAID' && session.redirectUrl) {
      const t = setTimeout(() => {
        window.location.href = session.redirectUrl!
      }, 1800)
      return () => clearTimeout(t)
    }
  }, [session?.status, session?.redirectUrl])

  const handleCancelWait = () => {
    cancelPollRef.current = true
    setVerifying(false)
    setStatusMessage(null)
  }

  const handleCopyTx = async (value: string) => {
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
      setCopiedTx(true)
      setTimeout(() => setCopiedTx(false), 1500)
    } catch {
      // Ignore clipboard failures
    }
  }

  const handleVerify = async (payload: CheckoutViewVerifyPayload) => {
    cancelPollRef.current = false
    setVerifying(true)
    setErrorMessage(null)
    setStatusMessage('Checking your payment…')

    const maxAttempts = 10 // ~30s total (10 × 3s)
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      if (cancelPollRef.current) return

      try {
        const res = await fetch(
          `${API_BASE}/checkout/public/${encodeURIComponent(sessionId)}/verify`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          },
        )
        const body = await res.json().catch(() => ({}))

        if (!res.ok) {
          const code = body?.code
          setVerifying(false)
          setStatusMessage(null)
          setErrorMessage(
            body?.message ||
              body?.error ||
              'Could not verify payment. Please try again.',
          )
          if (code === 'SESSION_EXPIRED') {
            setSession((prev) => (prev ? { ...prev, status: 'EXPIRED' } : prev))
          }
          return
        }

        if (body.verified && body.status === 'PAID') {
          setVerifying(false)
          setStatusMessage(null)
          setSession((prev) =>
            prev
              ? {
                  ...prev,
                  status: 'PAID',
                  receipt: body.receipt ?? prev.receipt,
                  redirectUrl: body.redirectUrl ?? prev.redirectUrl,
                }
              : prev,
          )
          return
        }
      } catch {
        setVerifying(false)
        setStatusMessage(null)
        setErrorMessage('Network error while checking payment. Please try again.')
        return
      }

      if (attempt < maxAttempts) {
        const secondsLeft = (maxAttempts - attempt) * 3
        setStatusMessage(
          `Waiting for wallet notification… retrying (${secondsLeft}s)`,
        )
        await new Promise((r) => setTimeout(r, 3000))
      }
    }

    if (!cancelPollRef.current) {
      setVerifying(false)
      setStatusMessage(null)
      setErrorMessage(
        'Payment not received yet. Double-check your Transaction ID or wait a moment and try again.',
      )
    }
  }

  if (loading) {
    return <CheckoutSkeleton />
  }

  if (loadState === 'error') {
    return (
      <CheckoutStateCard
        icon={<WifiOff className='h-6 w-6' />}
        iconTone='warning'
        badge='Connection Issue'
        title="Couldn't load checkout"
        description='We could not reach the payment server. Check your internet connection and try again.'
        action={
          <button
            type='button'
            onClick={loadSession}
            className='inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white shadow-xs transition-all hover:bg-zinc-800 active:scale-[0.99] dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200'
          >
            <RefreshCw className='h-4 w-4' />
            Try again
          </button>
        }
      />
    )
  }

  if (loadState === 'not_found' || !session) {
    return (
      <CheckoutStateCard
        icon={<AlertCircle className='h-6 w-6' />}
        iconTone='danger'
        badge='Invalid Link'
        title='Checkout link not found'
        description='This payment link is invalid, mistyped, or no longer exists. Please request a fresh link from the store.'
      />
    )
  }

  if (session.status === 'EXPIRED' || session.status === 'CANCELLED') {
    const isCancelled = session.status === 'CANCELLED'
    const storeName = session.branding.storeName || 'the store'
    const formattedAmt = formatAmount(session.amount, session.currency)

    return (
      <CheckoutStateCard
        icon={
          isCancelled ? (
            <Ban className='h-6 w-6' />
          ) : (
            <Clock className='h-6 w-6' />
          )
        }
        iconTone={isCancelled ? 'neutral' : 'warning'}
        badge={isCancelled ? 'Cancelled' : 'Link Expired'}
        title={
          isCancelled ? 'Payment link cancelled' : 'Payment link has expired'
        }
        description={
          isCancelled
            ? `This checkout for ${formattedAmt} was cancelled by ${storeName}. Contact the store if you still need to pay.`
            : `The payment window for ${formattedAmt} has closed. Please ask ${storeName} for a new payment link.`
        }
        meta={
          <div className='divide-y divide-zinc-100 rounded-xl border border-zinc-200/90 bg-zinc-50/50 text-xs dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/40'>
            <ReceiptRow label='Store' value={storeName} />
            <ReceiptRow label='Amount' value={formattedAmt} mono />
            {session.orderId ? (
              <ReceiptRow label='Reference' value={session.orderId} mono />
            ) : null}
          </div>
        }
        branding={session.branding}
        footer={session.footer}
      />
    )
  }

  if (session.status === 'PAID') {
    const receipt = session.receipt
    const storeName =
      receipt?.storeName || session.branding.storeName || 'Merchant'
    const whatsappHref = normalizeWhatsappHref(session.branding.whatsapp)
    const hasSupport =
      Boolean(session.branding.email.trim()) ||
      Boolean(whatsappHref) ||
      Boolean(session.branding.phone.trim())
    const txIdDisplay = receipt?.transactionId || 'Verified'

    return (
      <div className='mx-auto flex min-h-dvh w-full items-start justify-center bg-zinc-50/70 px-4 py-6 dark:bg-background md:items-center md:py-14'>
        <div className='w-full overflow-hidden rounded-2xl border border-zinc-200/90 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-950 md:max-w-lg'>
          {/* Success Hero */}
          <div className='border-b border-zinc-100 bg-zinc-50/70 px-5 py-8 text-center dark:border-zinc-800 dark:bg-zinc-900/50 md:px-8'>
            <div className='mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400'>
              <Check className='h-6 w-6 stroke-[2.25]' />
            </div>
            <p className='mt-3 text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400'>
              Payment Confirmed
            </p>
            <p className='mt-1.5 text-3xl font-semibold tracking-tight tabular-nums text-zinc-950 dark:text-zinc-50'>
              {formatAmount(session.amount, session.currency)}
            </p>
            <div className='mt-2.5 inline-flex items-center gap-2 rounded-full border border-zinc-200/80 bg-white px-3 py-1 dark:border-zinc-800 dark:bg-zinc-900'>
              {session.branding.logoUrl.trim() && !logoFailed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={session.branding.logoUrl.trim()}
                  alt={`${storeName} logo`}
                  onError={() => setLogoFailed(true)}
                  className='h-4 w-4 rounded-full object-cover'
                />
              ) : (
                <span className='flex h-4 w-4 items-center justify-center rounded-full bg-zinc-900 text-[9px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900'>
                  {initialsFor(storeName)}
                </span>
              )}
              <span className='text-xs font-medium text-zinc-700 dark:text-zinc-300'>
                {storeName}
              </span>
            </div>
          </div>

          {/* Body */}
          <div className='space-y-5 p-5 md:p-7'>
            {session.redirectUrl ? (
              <div className='space-y-4 text-center'>
                <p className='inline-flex items-center gap-2 text-xs text-zinc-500'>
                  <Loader2 className='h-3.5 w-3.5 animate-spin text-zinc-900 dark:text-zinc-100' />
                  Redirecting you back to {storeName}…
                </p>
                <a
                  href={session.redirectUrl}
                  className='inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white shadow-xs transition-all hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200'
                >
                  Continue to {storeName}
                  <ExternalLink className='h-3.5 w-3.5' />
                </a>
              </div>
            ) : (
              <>
                {/* Receipt Details */}
                <div className='divide-y divide-zinc-100 rounded-2xl border border-zinc-200/90 bg-zinc-50/40 text-xs dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/40'>
                  <ReceiptRow
                    label='Wallet'
                    value={receipt?.walletLabel || 'Wallet'}
                  />
                  <div className='flex items-center justify-between gap-3 px-4 py-3'>
                    <span className='shrink-0 text-zinc-500 dark:text-zinc-400'>
                      Transaction ID
                    </span>
                    <div className='flex min-w-0 items-center gap-2'>
                      <span className='truncate font-mono font-semibold text-zinc-950 dark:text-zinc-50'>
                        {txIdDisplay}
                      </span>
                      {receipt?.transactionId ? (
                        <button
                          type='button'
                          onClick={() => handleCopyTx(receipt.transactionId)}
                          aria-label={
                            copiedTx
                              ? 'Transaction ID copied'
                              : 'Copy Transaction ID'
                          }
                          className={cn(
                            'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors',
                            copiedTx
                              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                              : 'border-zinc-200 bg-white text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800',
                          )}
                        >
                          {copiedTx ? (
                            <Check className='h-3.5 w-3.5' />
                          ) : (
                            <Copy className='h-3.5 w-3.5' />
                          )}
                        </button>
                      ) : null}
                    </div>
                  </div>
                  {receipt?.senderName ? (
                    <ReceiptRow label='Sender' value={receipt.senderName} />
                  ) : null}
                  {session.orderId ? (
                    <ReceiptRow
                      label='Order Reference'
                      value={session.orderId}
                      mono
                    />
                  ) : null}
                  {session.description ? (
                    <ReceiptRow label='Item' value={session.description} />
                  ) : null}
                  {receipt?.paidAt ? (
                    <ReceiptRow
                      label='Paid At'
                      value={new Date(receipt.paidAt).toLocaleString()}
                    />
                  ) : null}
                </div>

                <button
                  type='button'
                  onClick={() =>
                    downloadReceiptPng({
                      storeName,
                      amount: session.amount,
                      currency: session.currency,
                      walletLabel: receipt?.walletLabel || 'Wallet',
                      transactionId: txIdDisplay,
                      senderName: receipt?.senderName,
                      orderId: session.orderId,
                      description: session.description,
                      paidAt: receipt?.paidAt,
                      footerText: session.footer.show
                        ? session.footer.text
                        : null,
                    })
                  }
                  className='inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white shadow-xs transition-all hover:bg-zinc-800 active:scale-[0.99] dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200'
                >
                  <Download className='h-4 w-4' />
                  Download Receipt (PNG)
                </button>
              </>
            )}

            {hasSupport ? (
              <div className='border-t border-zinc-100 pt-4 dark:border-zinc-800'>
                <p className='mb-2 text-center text-[11px] font-medium text-zinc-500'>
                  Need help?
                </p>
                <SupportPills branding={session.branding} />
              </div>
            ) : null}
          </div>

          <CardFooter footer={session.footer} fallbackLabel='Verified receipt' />
        </div>
      </div>
    )
  }

  return (
    <DuckPayCheckoutView
      branding={session.branding}
      wallets={session.wallets}
      walletTemplates={session.walletTemplates}
      amount={session.amount}
      currency={session.currency}
      orderId={session.orderId}
      description={session.description}
      expiresAt={session.expiresAt}
      expiresLabel={formatRemaining(session.expiresAt)}
      footer={session.footer}
      verifying={verifying}
      statusMessage={statusMessage}
      errorMessage={errorMessage}
      onCancelWait={handleCancelWait}
      onExpired={() => {
        if (!verifying) {
          setSession((prev) =>
            prev && prev.status === 'PENDING'
              ? { ...prev, status: 'EXPIRED' }
              : prev,
          )
        }
      }}
      onVerify={handleVerify}
    />
  )
}

function CheckoutSkeleton() {
  return (
    <div className='w-full' aria-busy='true' aria-label='Loading checkout'>
      {/* Mobile skeleton */}
      <div className='min-h-dvh space-y-4 bg-zinc-50/70 px-4 pb-10 pt-5 dark:bg-background md:hidden'>
        <div className='flex items-center justify-between'>
          <Skeleton className='h-4 w-28 rounded-md' />
          <div className='flex gap-1.5'>
            <Skeleton className='h-1.5 w-6 rounded-full' />
            <Skeleton className='h-1.5 w-6 rounded-full' />
          </div>
        </div>
        <div className='rounded-2xl border border-zinc-200/90 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900/60'>
          <div className='flex flex-col items-center gap-2.5'>
            <Skeleton className='h-11 w-11 rounded-full' />
            <Skeleton className='h-4 w-28 rounded-md' />
            <Skeleton className='h-9 w-40 rounded-md' />
          </div>
        </div>
        <div className='space-y-2'>
          <Skeleton className='h-3.5 w-24 rounded-md' />
          <div className='grid grid-cols-2 gap-2'>
            <Skeleton className='h-10 rounded-xl' />
            <Skeleton className='h-10 rounded-xl' />
          </div>
        </div>
        <div className='space-y-3 rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/60'>
          <Skeleton className='h-4 w-36 rounded-md' />
          <Skeleton className='h-11 w-full rounded-lg' />
          <Skeleton className='h-11 w-full rounded-lg' />
          <Skeleton className='h-11 w-full rounded-lg' />
        </div>
        <Skeleton className='h-11 w-full rounded-xl' />
      </div>

      {/* Desktop 2-column skeleton matching DuckPayCheckoutView */}
      <div className='hidden md:grid md:h-dvh md:grid-cols-2 md:overflow-hidden'>
        <aside className='flex h-full flex-col border-r border-zinc-200/80 bg-zinc-50/80 px-10 py-8 lg:px-16 dark:border-zinc-800 dark:bg-zinc-900/40'>
          <div className='ml-auto flex h-full w-full max-w-md flex-col justify-between'>
            <div className='space-y-6'>
              <div className='flex items-center gap-3'>
                <Skeleton className='h-11 w-11 rounded-full' />
                <div className='space-y-2'>
                  <Skeleton className='h-4 w-32 rounded-md' />
                  <Skeleton className='h-3 w-24 rounded-md' />
                </div>
              </div>

              <div className='space-y-2 border-y border-zinc-200/80 py-6 dark:border-zinc-800'>
                <Skeleton className='h-3.5 w-20 rounded-md' />
                <Skeleton className='h-10 w-48 rounded-md' />
              </div>

              <div className='rounded-2xl border border-zinc-200/80 bg-white/80 p-4 dark:border-zinc-800 dark:bg-zinc-900/60'>
                <div className='flex items-center justify-between'>
                  <Skeleton className='h-3.5 w-28 rounded-md' />
                  <Skeleton className='h-3 w-24 rounded-md' />
                </div>
                <div className='mt-3 grid grid-cols-3 gap-2'>
                  <Skeleton className='h-14 rounded-xl' />
                  <Skeleton className='h-14 rounded-xl' />
                  <Skeleton className='h-14 rounded-xl' />
                </div>
              </div>
            </div>

            <div className='space-y-2.5 pt-4'>
              <Skeleton className='h-3 w-20 rounded-md' />
              <Skeleton className='h-7 w-44 rounded-full' />
              <Skeleton className='h-3 w-52 rounded-md' />
            </div>
          </div>
        </aside>

        <div className='flex h-full flex-col justify-start bg-white px-10 py-8 lg:px-16 dark:bg-zinc-950'>
          <div className='mr-auto w-full max-w-md space-y-5'>
            <div className='flex items-center justify-between'>
              <Skeleton className='h-4 w-36 rounded-md' />
              <div className='flex gap-1.5'>
                <Skeleton className='h-1.5 w-6 rounded-full' />
                <Skeleton className='h-1.5 w-6 rounded-full' />
              </div>
            </div>

            <div className='space-y-2'>
              <Skeleton className='h-3.5 w-28 rounded-md' />
              <div className='grid grid-cols-2 gap-2'>
                <Skeleton className='h-10 rounded-xl' />
                <Skeleton className='h-10 rounded-xl' />
              </div>
            </div>

            <div className='overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900/60'>
              <div className='border-b border-zinc-100 bg-zinc-50/80 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900'>
                <Skeleton className='h-3.5 w-36 rounded-md' />
              </div>
              <div className='divide-y divide-zinc-100 dark:divide-zinc-800'>
                {[0, 1, 2].map((row) => (
                  <div
                    key={row}
                    className='flex items-center justify-between gap-3 px-4 py-3.5'
                  >
                    <div className='space-y-1.5'>
                      <Skeleton className='h-3 w-24 rounded-md' />
                      <Skeleton className='h-4 w-40 rounded-md' />
                    </div>
                    <Skeleton className='h-8 w-8 rounded-lg' />
                  </div>
                ))}
              </div>
            </div>

            <Skeleton className='h-11 w-full rounded-xl' />
          </div>
        </div>
      </div>
    </div>
  )
}

function CheckoutStateCard({
  icon,
  iconTone,
  badge,
  title,
  description,
  meta,
  action,
  branding,
  footer,
}: {
  icon: React.ReactNode
  iconTone: 'warning' | 'danger' | 'neutral'
  badge: string
  title: string
  description: string
  meta?: React.ReactNode
  action?: React.ReactNode
  branding?: StoreCheckoutBranding
  footer?: { show: boolean; text: string; url: string }
}) {
  const toneClasses = {
    warning:
      'bg-amber-500/15 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400',
    danger:
      'bg-destructive/10 text-destructive dark:bg-destructive/20',
    neutral:
      'bg-zinc-200/80 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400',
  }[iconTone]

  const badgeClasses = {
    warning: 'text-amber-700 dark:text-amber-400',
    danger: 'text-destructive',
    neutral: 'text-zinc-500 dark:text-zinc-400',
  }[iconTone]

  const hasSupport = Boolean(
    branding &&
      (branding.email.trim() ||
        normalizeWhatsappHref(branding.whatsapp) ||
        branding.phone.trim()),
  )

  return (
    <div className='mx-auto flex min-h-dvh w-full items-center justify-center bg-zinc-50/70 px-4 py-10 dark:bg-background'>
      <div className='w-full max-w-md overflow-hidden rounded-2xl border border-zinc-200/90 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-950'>
        <div className='border-b border-zinc-100 bg-zinc-50/70 px-6 py-8 text-center dark:border-zinc-800 dark:bg-zinc-900/50'>
          <div
            className={cn(
              'mx-auto flex h-12 w-12 items-center justify-center rounded-full',
              toneClasses,
            )}
          >
            {icon}
          </div>
          <p
            className={cn(
              'mt-3 text-[11px] font-semibold uppercase tracking-wider',
              badgeClasses,
            )}
          >
            {badge}
          </p>
          <h1 className='mt-1.5 text-lg font-semibold text-zinc-950 dark:text-zinc-50'>
            {title}
          </h1>
          <p className='mt-1.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400'>
            {description}
          </p>
        </div>

        {(meta || action || hasSupport) && (
          <div className='space-y-4 p-6'>
            {meta}
            {action}
            {hasSupport && branding ? (
              <div className='border-t border-zinc-100 pt-4 dark:border-zinc-800'>
                <p className='mb-2 text-center text-[11px] font-medium text-zinc-500'>
                  Contact {branding.storeName || 'store'}
                </p>
                <SupportPills branding={branding} />
              </div>
            ) : null}
          </div>
        )}

        <CardFooter footer={footer} fallbackLabel='Verified checkout' />
      </div>
    </div>
  )
}

function SupportPills({ branding }: { branding: StoreCheckoutBranding }) {
  const whatsappHref = normalizeWhatsappHref(branding.whatsapp)
  return (
    <div className='flex flex-wrap justify-center gap-2'>
      {whatsappHref ? (
        <a
          href={whatsappHref}
          target='_blank'
          rel='noopener noreferrer'
          className='inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'
        >
          <MessageCircle className='h-3.5 w-3.5 text-zinc-500' />
          WhatsApp
        </a>
      ) : null}
      {branding.phone.trim() ? (
        <a
          href={`tel:${branding.phone.trim()}`}
          className='inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'
        >
          <Phone className='h-3.5 w-3.5 text-zinc-500' />
          {branding.phone.trim()}
        </a>
      ) : null}
      {branding.email.trim() ? (
        <a
          href={`mailto:${branding.email.trim()}`}
          className='inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'
        >
          <Mail className='h-3.5 w-3.5 text-zinc-500' />
          {branding.email.trim()}
        </a>
      ) : null}
    </div>
  )
}

function CardFooter({
  footer,
  fallbackLabel,
}: {
  footer?: { show: boolean; text: string; url: string }
  fallbackLabel: string
}) {
  return (
    <div className='flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-zinc-100 bg-zinc-50/70 px-5 py-3 text-[11px] text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-500'>
      {footer?.show ? (
        footer.url ? (
          <a
            href={footer.url}
            target='_blank'
            rel='noopener noreferrer'
            className='inline-flex items-center gap-1 transition-colors hover:text-zinc-600'
          >
            <Lock className='h-3 w-3' />
            {footer.text}
          </a>
        ) : (
          <span className='inline-flex items-center gap-1'>
            <Lock className='h-3 w-3' />
            {footer.text}
          </span>
        )
      ) : (
        <span className='inline-flex items-center gap-1'>
          <Lock className='h-3 w-3' />
          {fallbackLabel}
        </span>
      )}
      <span>·</span>
      <Link
        href={Routes.termsOfService}
        target='_blank'
        className='transition-colors hover:text-zinc-600'
      >
        Terms
      </Link>
      <Link
        href={Routes.privacyPolicy}
        target='_blank'
        className='transition-colors hover:text-zinc-600'
      >
        Privacy
      </Link>
    </div>
  )
}

function ReceiptRow({
  label,
  value,
  mono = false,
}: {
  label: string
  value: string
  mono?: boolean
}) {
  return (
    <div className='flex items-center justify-between gap-3 px-4 py-3'>
      <span className='shrink-0 text-zinc-500 dark:text-zinc-400'>{label}</span>
      <span
        className={cn(
          'truncate text-right font-medium text-zinc-950 dark:text-zinc-50',
          mono && 'font-mono',
        )}
      >
        {value}
      </span>
    </div>
  )
}
