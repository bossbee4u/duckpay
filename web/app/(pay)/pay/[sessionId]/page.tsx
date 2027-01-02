'use client'

import { use, useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import {
  AlertCircle,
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
} from 'lucide-react'
import {
  type CheckoutViewVerifyPayload,
  DuckPayCheckoutView,
} from '@/components/checkout/duckpay-checkout-view'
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

export default function PublicCheckoutPage({
  params,
}: {
  params: Promise<{ sessionId: string }>
}) {
  const { sessionId } = use(params)
  const searchParams = useSearchParams()
  const isDevPaidPreview =
    process.env.NODE_ENV !== 'production' &&
    searchParams.get('preview') === 'paid'

  const [session, setSession] = useState<PublicCheckoutSession | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [copiedTx, setCopiedTx] = useState(false)
  const cancelPollRef = useRef(false)

  const loadSession = useCallback(async () => {
    if (isDevPaidPreview && sessionId === 'demo') {
      setSession({
        sessionId: 'demo',
        source: 'PAYMENT_LINK',
        status: 'PAID',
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
        receipt: {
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
        },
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
        setNotFound(true)
        return
      }
      if (!res.ok) throw new Error('Could not load checkout')
      const data: PublicCheckoutSession = await res.json()
      if (isDevPaidPreview) {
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
      } else {
        setSession(data)
      }
    } catch {
      setNotFound(true)
    } finally {
      setLoading(false)
    }
  }, [sessionId, isDevPaidPreview])

  useEffect(() => {
    loadSession()
  }, [loadSession])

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
    return (
      <div className='mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-2.5 px-6 text-center text-sm text-muted-foreground md:min-h-0 md:rounded-2xl md:border md:border-border md:bg-card md:p-10 md:shadow-sm'>
        <Loader2 className='h-5 w-5 animate-spin text-primary' />
        <span>Loading checkout…</span>
      </div>
    )
  }

  if (notFound || !session) {
    return (
      <div className='mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 text-center md:min-h-0 md:rounded-2xl md:border md:border-border md:bg-card md:p-10 md:shadow-sm'>
        <div className='flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive'>
          <AlertCircle className='h-6 w-6' />
        </div>
        <h1 className='mt-4 text-lg font-semibold'>Checkout not found</h1>
        <p className='mt-1 text-xs text-muted-foreground'>
          This payment link is invalid, expired, or no longer exists.
        </p>
      </div>
    )
  }

  if (session.status === 'EXPIRED' || session.status === 'CANCELLED') {
    return (
      <div className='mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 text-center md:min-h-0 md:rounded-2xl md:border md:border-border md:bg-card md:p-10 md:shadow-sm'>
        <div className='flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground'>
          <Clock className='h-6 w-6' />
        </div>
        <h1 className='mt-4 text-lg font-semibold'>Payment link expired</h1>
        <p className='mt-1 text-xs text-muted-foreground'>
          This link for {formatAmount(session.amount, session.currency)} has
          expired. Please ask {session.branding.storeName || 'the store'} for a
          new payment link.
        </p>
      </div>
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
      <div className='mx-auto flex min-h-screen w-full items-start justify-center bg-zinc-50/70 px-4 py-6 dark:bg-background md:items-center md:py-14'>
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
            <p className='mt-1 text-xs font-medium text-zinc-500'>{storeName}</p>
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
                    <span className='shrink-0 text-zinc-500'>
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
                  {session.branding.phone.trim() ? (
                    <a
                      href={`tel:${session.branding.phone.trim()}`}
                      className='inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'
                    >
                      <Phone className='h-3.5 w-3.5 text-zinc-500' />
                      {session.branding.phone.trim()}
                    </a>
                  ) : null}
                  {session.branding.email.trim() ? (
                    <a
                      href={`mailto:${session.branding.email.trim()}`}
                      className='inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'
                    >
                      <Mail className='h-3.5 w-3.5 text-zinc-500' />
                      {session.branding.email.trim()}
                    </a>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>

          <div className='flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-zinc-100 bg-zinc-50/70 px-5 py-3 text-[11px] text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-500'>
            {session.footer.show ? (
              session.footer.url ? (
                <a
                  href={session.footer.url}
                  target='_blank'
                  rel='noopener noreferrer'
                  className='inline-flex items-center gap-1 transition-colors hover:text-zinc-600'
                >
                  <Lock className='h-3 w-3' />
                  {session.footer.text}
                </a>
              ) : (
                <span className='inline-flex items-center gap-1'>
                  <Lock className='h-3 w-3' />
                  {session.footer.text}
                </span>
              )
            ) : (
              <span className='inline-flex items-center gap-1'>
                <Lock className='h-3 w-3' />
                Verified receipt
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
      onVerify={handleVerify}
    />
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
      <span className='shrink-0 text-muted-foreground'>{label}</span>
      <span
        className={cn(
          'truncate text-right font-medium text-foreground',
          mono && 'font-mono',
        )}
      >
        {value}
      </span>
    </div>
  )
}
