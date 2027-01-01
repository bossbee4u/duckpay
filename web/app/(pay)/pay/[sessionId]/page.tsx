'use client'

import { use, useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Check,
  Clock,
  Download,
  ExternalLink,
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
      }, 1500)
      return () => clearTimeout(t)
    }
  }, [session?.status, session?.redirectUrl])

  const handleCancelWait = () => {
    cancelPollRef.current = true
    setVerifying(false)
    setStatusMessage(null)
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
      <div className='mx-auto max-w-md rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground shadow-sm'>
        Loading checkout…
      </div>
    )
  }

  if (notFound || !session) {
    return (
      <div className='mx-auto max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-sm'>
        <AlertCircle className='mx-auto h-9 w-9 text-destructive' />
        <h1 className='mt-3 text-lg font-semibold'>Checkout not found</h1>
        <p className='mt-1 text-xs text-muted-foreground'>
          This payment link is invalid or no longer exists.
        </p>
      </div>
    )
  }

  if (session.status === 'EXPIRED' || session.status === 'CANCELLED') {
    return (
      <div className='mx-auto max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-sm'>
        <Clock className='mx-auto h-9 w-9 text-muted-foreground' />
        <h1 className='mt-3 text-lg font-semibold'>Payment link expired</h1>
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

    return (
      <div className='mx-auto max-w-md overflow-hidden rounded-2xl border border-border bg-card shadow-sm'>
        <div className='border-b border-border bg-shell/40 px-6 py-7 text-center'>
          <div className='mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground'>
            <Check className='h-6 w-6' />
          </div>
          <h1 className='mt-3 text-lg font-semibold text-foreground'>
            Payment Confirmed
          </h1>
          <p className='mt-1 text-2xl font-bold tracking-tight tabular-nums text-foreground'>
            {formatAmount(session.amount, session.currency)}
          </p>
          <p className='mt-0.5 text-xs text-muted-foreground'>{storeName}</p>
        </div>

        <div className='space-y-5 p-6'>
          {session.redirectUrl ? (
            <div className='space-y-3 text-center'>
              <p className='text-xs text-muted-foreground'>
                Redirecting you back to {storeName}…
              </p>
              <Button asChild className='w-full'>
                <a href={session.redirectUrl}>
                  Continue to {storeName}
                  <ExternalLink className='ml-2 h-3.5 w-3.5' />
                </a>
              </Button>
            </div>
          ) : (
            <>
              <div className='divide-y divide-border rounded-xl border border-border bg-shell/30 text-xs'>
                <ReceiptRow
                  label='Wallet'
                  value={receipt?.walletLabel || 'Wallet'}
                />
                <ReceiptRow
                  label='Transaction ID'
                  value={receipt?.transactionId || 'Verified'}
                  mono
                />
                {session.orderId ? (
                  <ReceiptRow
                    label='Order Reference'
                    value={session.orderId}
                    mono
                  />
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
                className='w-full'
                onClick={() =>
                  downloadReceiptPng({
                    storeName,
                    amount: session.amount,
                    currency: session.currency,
                    walletLabel: receipt?.walletLabel || 'Wallet',
                    transactionId: receipt?.transactionId || 'Verified',
                    orderId: session.orderId,
                    description: session.description,
                    paidAt: receipt?.paidAt,
                    footerText: session.footer.show ? session.footer.text : null,
                  })
                }
              >
                <Download className='mr-2 h-4 w-4' />
                Download Receipt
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
                    className='inline-flex items-center gap-1.5 rounded-full border border-border bg-shell/50 px-3 py-1 text-xs text-foreground hover:bg-shell'
                  >
                    <MessageCircle className='h-3.5 w-3.5 text-primary' />
                    WhatsApp
                  </a>
                ) : null}
                {session.branding.phone.trim() ? (
                  <a
                    href={`tel:${session.branding.phone.trim()}`}
                    className='inline-flex items-center gap-1.5 rounded-full border border-border bg-shell/50 px-3 py-1 text-xs text-foreground hover:bg-shell'
                  >
                    <Phone className='h-3.5 w-3.5 text-primary' />
                    {session.branding.phone.trim()}
                  </a>
                ) : null}
                {session.branding.email.trim() ? (
                  <a
                    href={`mailto:${session.branding.email.trim()}`}
                    className='inline-flex items-center gap-1.5 rounded-full border border-border bg-shell/50 px-3 py-1 text-xs text-foreground hover:bg-shell'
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
          <div className='border-t border-border bg-shell/40 px-5 py-3 text-center text-[11px] text-muted-foreground'>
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
    <div className='flex items-center justify-between gap-3 px-3.5 py-2.5'>
      <span className='text-muted-foreground'>{label}</span>
      <span className={mono ? 'font-mono font-medium text-foreground' : 'font-medium text-foreground'}>
        {value}
      </span>
    </div>
  )
}
