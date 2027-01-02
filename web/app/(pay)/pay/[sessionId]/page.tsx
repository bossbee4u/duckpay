'use client'

import { use, useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
} from 'lucide-react'
import {
  type CheckoutViewVerifyPayload,
  DuckPayCheckoutView,
} from '@/components/checkout/duckpay-checkout-view'
import { Button } from '@/components/ui/button'
import { Brand } from '@/config/brand'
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
  const [session, setSession] = useState<PublicCheckoutSession | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [copiedTx, setCopiedTx] = useState(false)
  const cancelPollRef = useRef(false)

  const loadSession = useCallback(async () => {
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
      setSession(data)
    } catch {
      setNotFound(true)
    } finally {
      setLoading(false)
    }
  }, [sessionId])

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
      <div className='mx-auto w-full bg-card md:max-w-lg md:overflow-hidden md:rounded-2xl md:border md:border-border md:shadow-sm'>
        {/* Success Hero */}
        <div className='border-b border-border bg-emerald-500/[0.04] px-5 py-8 text-center md:px-8'>
          <div className='mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400'>
            <Check className='h-6 w-6 stroke-[2.25]' />
          </div>
          <p className='mt-3 text-xs font-medium uppercase tracking-wider text-emerald-700 dark:text-emerald-400'>
            Payment Confirmed
          </p>
          <p className='mt-1.5 text-3xl font-bold tracking-tight tabular-nums text-foreground'>
            {formatAmount(session.amount, session.currency)}
          </p>
          <p className='mt-1 text-xs text-muted-foreground'>{storeName}</p>
        </div>

        {/* Body */}
        <div className='space-y-5 px-4 py-6 md:px-8 md:py-6'>
          {session.redirectUrl ? (
            <div className='space-y-4 text-center'>
              <p className='inline-flex items-center gap-2 text-xs text-muted-foreground'>
                <Loader2 className='h-3.5 w-3.5 animate-spin text-primary' />
                Redirecting you back to {storeName}…
              </p>
              <Button
                asChild
                className='h-11 w-full rounded-xl md:h-10 md:rounded-lg'
              >
                <a href={session.redirectUrl}>
                  Continue to {storeName}
                  <ExternalLink className='ml-2 h-3.5 w-3.5' />
                </a>
              </Button>
            </div>
          ) : (
            <>
              {/* Receipt Details */}
              <div className='divide-y divide-border rounded-xl border border-border bg-shell/25 text-xs'>
                <ReceiptRow
                  label='Wallet'
                  value={receipt?.walletLabel || 'Wallet'}
                />
                <div className='flex items-center justify-between gap-3 px-4 py-3'>
                  <span className='shrink-0 text-muted-foreground'>
                    Transaction ID
                  </span>
                  <div className='flex min-w-0 items-center gap-2'>
                    <span className='truncate font-mono font-medium text-foreground'>
                      {txIdDisplay}
                    </span>
                    {receipt?.transactionId ? (
                      <button
                        type='button'
                        onClick={() => handleCopyTx(receipt.transactionId)}
                        aria-label={
                          copiedTx ? 'Transaction ID copied' : 'Copy Transaction ID'
                        }
                        className={cn(
                          'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-colors',
                          copiedTx
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                            : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground',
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

              <Button
                type='button'
                className='h-11 w-full rounded-xl md:h-10 md:rounded-lg'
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
                    footerText: session.footer.show ? session.footer.text : null,
                  })
                }
              >
                <Download className='mr-2 h-4 w-4' />
                Download Receipt (PNG)
              </Button>
            </>
          )}

          {hasSupport ? (
            <div className='border-t border-border pt-4'>
              <p className='mb-2 text-[11px] font-medium text-muted-foreground'>
                Need help?
              </p>
              <div className='flex flex-wrap gap-2'>
                {whatsappHref ? (
                  <a
                    href={whatsappHref}
                    target='_blank'
                    rel='noopener noreferrer'
                    className='inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs text-foreground transition-colors hover:bg-muted'
                  >
                    <MessageCircle className='h-3.5 w-3.5 text-primary' />
                    WhatsApp
                  </a>
                ) : null}
                {session.branding.phone.trim() ? (
                  <a
                    href={`tel:${session.branding.phone.trim()}`}
                    className='inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs text-foreground transition-colors hover:bg-muted'
                  >
                    <Phone className='h-3.5 w-3.5 text-primary' />
                    {session.branding.phone.trim()}
                  </a>
                ) : null}
                {session.branding.email.trim() ? (
                  <a
                    href={`mailto:${session.branding.email.trim()}`}
                    className='inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs text-foreground transition-colors hover:bg-muted'
                  >
                    <Mail className='h-3.5 w-3.5 text-primary' />
                    {session.branding.email.trim()}
                  </a>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>

        {session.footer.show ? (
          <div className='border-t border-border bg-shell/35 px-5 py-3 text-center text-[11px] text-muted-foreground'>
            {session.footer.url ? (
              <a
                href={session.footer.url}
                target='_blank'
                rel='noopener noreferrer'
                className='underline-offset-4 hover:text-foreground hover:underline'
              >
                {session.footer.text}
              </a>
            ) : (
              <span>{session.footer.text}</span>
            )}
          </div>
        ) : null}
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
