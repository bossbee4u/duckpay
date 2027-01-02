'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Copy,
  Info,
  Landmark,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  Phone,
  ShieldCheck,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Routes } from '@/config/routes'
import type {
  StoreCheckoutBranding,
  StoredMerchantWalletItem,
  WalletTemplateItem,
} from '@/lib/api/duckpay'
import { cn } from '@/lib/utils'

export interface CheckoutViewVerifyPayload {
  provider: string
  transactionId: string
  senderName?: string
}

export interface DuckPayCheckoutViewProps {
  branding: StoreCheckoutBranding
  wallets: StoredMerchantWalletItem[]
  walletTemplates: WalletTemplateItem[]
  amount: number
  currency?: string
  orderId?: string | null
  description?: string | null
  expiresAt?: string | null
  expiresLabel?: string | null
  footer: {
    show: boolean
    text: string
    url: string
  }
  previewMode?: boolean
  verifying?: boolean
  statusMessage?: string | null
  errorMessage?: string | null
  onCancelWait?: () => void
  onExpired?: () => void
  onVerify?: (payload: CheckoutViewVerifyPayload) => void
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

function normalizeWhatsappHref(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '')
  if (!digits) return ''
  return `https://wa.me/${digits}`
}

function formatAmount(amount: number, currency: string): string {
  const code = (currency || 'PKR').toUpperCase()
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 2,
  }).format(amount)
  if (code === 'PKR') return `Rs. ${formatted}`
  return `${code} ${formatted}`
}

export function DuckPayCheckoutView({
  branding,
  wallets,
  walletTemplates,
  amount,
  currency = 'PKR',
  orderId,
  description,
  expiresAt,
  expiresLabel,
  footer,
  previewMode = false,
  verifying = false,
  statusMessage,
  errorMessage,
  onCancelWait,
  onExpired,
  onVerify,
}: DuckPayCheckoutViewProps) {
  const enabledWallets = useMemo(
    () => wallets.filter((w) => w.enabled !== false),
    [wallets],
  )
  const templateByProvider = useMemo(
    () => new Map(walletTemplates.map((t) => [t.provider, t])),
    [walletTemplates],
  )

  const [selectedProvider, setSelectedProvider] = useState<string>(
    enabledWallets[0]?.provider ?? '',
  )
  const [walletPickerOpen, setWalletPickerOpen] = useState(false)
  const [step, setStep] = useState<1 | 2>(1)
  const [txId, setTxId] = useState('')
  const [senderName, setSenderName] = useState('')
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [logoFailed, setLogoFailed] = useState(false)

  useEffect(() => {
    setLogoFailed(false)
  }, [branding.logoUrl])

  useEffect(() => {
    if (
      !enabledWallets.some((w) => w.provider === selectedProvider) &&
      enabledWallets[0]
    ) {
      setSelectedProvider(enabledWallets[0].provider)
    }
  }, [enabledWallets, selectedProvider])

  const activeWallet =
    enabledWallets.find((w) => w.provider === selectedProvider) ??
    enabledWallets[0] ??
    null
  const activeTemplate = activeWallet
    ? templateByProvider.get(activeWallet.provider) ?? null
    : null

  const storeName = branding.storeName.trim() || 'Merchant'
  const activeCurrency = activeWallet?.currency || currency
  const whatsappHref = normalizeWhatsappHref(branding.whatsapp)
  const formattedAmount = formatAmount(amount, activeCurrency)

  const copyValue = async (key: string, value: string) => {
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
      setCopiedKey(key)
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev))
      }, 1500)
    } catch {
      // Ignore clipboard failures in restricted preview contexts
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (previewMode || !activeWallet || !onVerify || verifying) return
    const trimmedTxId = txId.trim()
    if (!trimmedTxId) return
    const trimmedSender = senderName.trim()
    onVerify({
      provider: activeWallet.provider,
      transactionId: trimmedTxId,
      ...(trimmedSender ? { senderName: trimmedSender } : {}),
    })
  }

  const hasSupport =
    Boolean(branding.email.trim()) ||
    Boolean(whatsappHref) ||
    Boolean(branding.phone.trim())

  const submitDisabled = previewMode || verifying || !txId.trim()

  const brandAvatar = (size: 'sm' | 'md' = 'md') => {
    const dim = size === 'sm' ? 'h-8 w-8 text-[11px]' : 'h-11 w-11 text-sm'
    return branding.logoUrl.trim() && !logoFailed ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={branding.logoUrl.trim()}
        alt={`${storeName} logo`}
        onError={() => setLogoFailed(true)}
        className={cn(
          dim,
          'shrink-0 rounded-full border border-zinc-200 bg-white object-cover shadow-2xs dark:border-zinc-800',
        )}
      />
    ) : (
      <div
        className={cn(
          dim,
          'flex shrink-0 items-center justify-center rounded-full bg-zinc-900 font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900',
        )}
      >
        {initialsFor(storeName)}
      </div>
    )
  }

  const supportLinks = hasSupport ? (
    <div className='flex flex-wrap items-center justify-center gap-2 md:justify-start'>
      {whatsappHref ? (
        <a
          href={whatsappHref}
          target='_blank'
          rel='noopener noreferrer'
          className='inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
        >
          <MessageCircle className='h-3.5 w-3.5 text-zinc-500' />
          WhatsApp
        </a>
      ) : null}
      {branding.phone.trim() ? (
        <a
          href={`tel:${branding.phone.trim()}`}
          className='inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
        >
          <Phone className='h-3.5 w-3.5 text-zinc-500' />
          {branding.phone.trim()}
        </a>
      ) : null}
      {branding.email.trim() ? (
        <a
          href={`mailto:${branding.email.trim()}`}
          className='inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
        >
          <Mail className='h-3.5 w-3.5 text-zinc-500' />
          {branding.email.trim()}
        </a>
      ) : null}
    </div>
  ) : null

  const trustFooter = (
    <div className='flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-zinc-400 dark:text-zinc-500 md:justify-start'>
      {footer.show ? (
        footer.url ? (
          <a
            href={footer.url}
            target='_blank'
            rel='noopener noreferrer'
            className='inline-flex items-center gap-1 transition-colors hover:text-zinc-600 dark:hover:text-zinc-300'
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
          Instant verified checkout
        </span>
      )}
      <span>·</span>
      <Link
        href={Routes.termsOfService}
        target='_blank'
        className='transition-colors hover:text-zinc-600 dark:hover:text-zinc-300'
      >
        Terms
      </Link>
      <Link
        href={Routes.privacyPolicy}
        target='_blank'
        className='transition-colors hover:text-zinc-600 dark:hover:text-zinc-300'
      >
        Privacy
      </Link>
    </div>
  )

  const hasMoreWallets = enabledWallets.length > 3
  const visibleWallets = useMemo(() => {
    if (!hasMoreWallets) return enabledWallets
    const firstThree = enabledWallets.slice(0, 3)
    if (
      activeWallet &&
      !firstThree.some((w) => w.provider === activeWallet.provider)
    ) {
      return [...firstThree.slice(0, 2), activeWallet]
    }
    return firstThree
  }, [enabledWallets, hasMoreWallets, activeWallet])

  const walletSelector =
    enabledWallets.length > 0 ? (
      <div className='space-y-2'>
        <p className='text-xs font-medium text-zinc-500 dark:text-zinc-400'>
          Payment method
        </p>
        <div
          className={cn(
            'grid gap-2',
            enabledWallets.length === 1 ? 'grid-cols-1' : 'grid-cols-2',
          )}
        >
          {visibleWallets.map((w) => {
            const selected = activeWallet?.provider === w.provider
            return (
              <button
                key={w.id || w.provider}
                type='button'
                aria-pressed={selected}
                onClick={() => setSelectedProvider(w.provider)}
                className={cn(
                  'flex h-10 w-full items-center justify-between gap-2 rounded-xl border px-3.5 text-left text-sm font-medium transition-all',
                  selected
                    ? 'border-zinc-900 bg-zinc-900 text-white shadow-xs dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                    : 'border-zinc-200 bg-white text-zinc-800 hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800',
                )}
              >
                <span className='inline-flex min-w-0 items-center gap-2'>
                  <Landmark
                    className={cn(
                      'h-4 w-4 shrink-0',
                      selected
                        ? 'text-zinc-300 dark:text-zinc-600'
                        : 'text-zinc-400',
                    )}
                  />
                  <span className='truncate'>{w.label}</span>
                </span>
                {selected ? <Check className='h-4 w-4 shrink-0' /> : null}
              </button>
            )
          })}

          {hasMoreWallets ? (
            <button
              type='button'
              onClick={() => setWalletPickerOpen(true)}
              className='flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-zinc-300 bg-zinc-50/70 px-3 text-xs font-medium text-zinc-600 transition-colors hover:border-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900/60 dark:text-zinc-400 dark:hover:text-zinc-100'
            >
              +{enabledWallets.length - 3} more
            </button>
          ) : null}
        </div>
      </div>
    ) : null

  const recipientCard = activeWallet ? (
    <div className='overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900/60'>
      <div className='flex items-center justify-between gap-2 border-b border-zinc-100 bg-zinc-50/80 px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-900'>
        <span className='inline-flex items-center gap-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100'>
          <Landmark className='h-3.5 w-3.5 text-zinc-500' />
          Transfer via {activeWallet.label}
        </span>
        <span className='font-mono text-[11px] font-medium text-zinc-500'>
          {activeCurrency}
        </span>
      </div>

      <div className='divide-y divide-zinc-100 dark:divide-zinc-800'>
        <CopyRow
          label='Account Number'
          value={activeWallet.accountNumber}
          mono
          prominent
          copied={copiedKey === 'number'}
          onCopy={() => copyValue('number', activeWallet.accountNumber)}
        />
        <CopyRow
          label='Account Title'
          value={activeWallet.accountTitle}
          copied={copiedKey === 'title'}
          onCopy={() => copyValue('title', activeWallet.accountTitle)}
        />
        {activeWallet.iban ? (
          <CopyRow
            label='IBAN'
            value={activeWallet.iban}
            mono
            copied={copiedKey === 'iban'}
            onCopy={() => copyValue('iban', activeWallet.iban || '')}
          />
        ) : null}
        <CopyRow
          label='Exact Amount'
          value={formattedAmount}
          mono
          copied={copiedKey === 'amount'}
          onCopy={() => copyValue('amount', String(amount))}
        />
      </div>
    </div>
  ) : null

  const walletNoteCard = activeWallet?.instructions?.trim() ? (
    <div className='rounded-xl border border-zinc-200/80 bg-white/80 px-4 py-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/60'>
      <div className='flex items-center gap-1.5 font-medium text-zinc-700 dark:text-zinc-300'>
        <Info className='h-3.5 w-3.5 shrink-0 text-zinc-500' />
        <span>{activeWallet.label} note</span>
      </div>
      <p className='mt-1.5 whitespace-pre-line leading-relaxed text-zinc-500 dark:text-zinc-400'>
        {activeWallet.instructions.trim()}
      </p>
    </div>
  ) : null

  const verifyFormFields = (
    <form onSubmit={handleSubmit} className='space-y-4'>
      <div className='grid gap-3.5 md:grid-cols-2'>
        <div className='space-y-1.5'>
          <Label
            htmlFor='duckpay-tx-id'
            className='text-xs font-medium text-zinc-700 dark:text-zinc-300'
          >
            {activeTemplate?.buyerInputs.primary.label || 'Transaction ID'}
          </Label>
          <Input
            id='duckpay-tx-id'
            required
            value={txId}
            onChange={(e) => setTxId(e.target.value)}
            placeholder={
              activeTemplate?.buyerInputs.primary.placeholder ||
              'Enter Transaction ID'
            }
            disabled={verifying}
            className='h-10 rounded-xl border-zinc-200 bg-white font-mono text-sm placeholder:text-xs placeholder:text-zinc-400 focus-visible:border-zinc-900 focus-visible:ring-zinc-900/10 dark:border-zinc-800 dark:bg-zinc-950'
          />
        </div>

        <div className='space-y-1.5'>
          <Label
            htmlFor='duckpay-sender-name'
            className='text-xs font-medium text-zinc-700 dark:text-zinc-300'
          >
            {activeTemplate?.buyerInputs.fallback.label || 'Sender Name'}{' '}
            <span className='font-normal text-zinc-400'>(optional)</span>
          </Label>
          <Input
            id='duckpay-sender-name'
            value={senderName}
            onChange={(e) => setSenderName(e.target.value)}
            placeholder='Name on your account'
            disabled={verifying}
            className='h-10 rounded-xl border-zinc-200 bg-white text-sm placeholder:text-xs placeholder:text-zinc-400 focus-visible:border-zinc-900 focus-visible:ring-zinc-900/10 dark:border-zinc-800 dark:bg-zinc-950'
          />
        </div>
      </div>

      {statusMessage ? (
        <div className='flex items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'>
          <span className='inline-flex items-center gap-2'>
            <Loader2 className='h-3.5 w-3.5 shrink-0 animate-spin text-zinc-900 dark:text-zinc-100' />
            {statusMessage}
          </span>
          {onCancelWait ? (
            <button
              type='button'
              onClick={onCancelWait}
              className='shrink-0 font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100'
            >
              Cancel
            </button>
          ) : null}
        </div>
      ) : null}

      {errorMessage ? (
        <p className='rounded-xl border border-destructive/30 bg-destructive/5 px-3.5 py-2.5 text-xs text-destructive'>
          {errorMessage}
        </p>
      ) : null}

      <button
        type='submit'
        disabled={submitDisabled}
        className={cn(
          'inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-all',
          submitDisabled
            ? 'cursor-not-allowed bg-zinc-200 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500'
            : 'bg-zinc-900 text-white shadow-xs hover:bg-zinc-800 active:scale-[0.99] dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200',
        )}
      >
        {verifying ? (
          <Loader2 className='h-4 w-4 animate-spin' />
        ) : (
          <ShieldCheck className='h-4 w-4' />
        )}
        {verifying
          ? 'Verifying payment…'
          : previewMode
            ? 'Verify Payment (Preview)'
            : `Verify ${formattedAmount}`}
      </button>
    </form>
  )

  return (
    <div className='w-full'>
      {/* ==================== MOBILE MULTI-STEP VIEW (<768px) ==================== */}
      <div className='min-h-screen bg-zinc-50/70 px-4 pb-10 pt-5 dark:bg-background md:hidden'>
        {/* Step Indicator Header */}
        <div className='mb-5 flex items-center justify-between'>
          {step === 2 ? (
            <button
              type='button'
              onClick={() => setStep(1)}
              disabled={verifying}
              className='inline-flex items-center gap-1.5 rounded-lg py-1 pr-2 text-xs font-medium text-zinc-600 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            >
              <ArrowLeft className='h-4 w-4' />
              Back
            </button>
          ) : (
            <span className='inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500'>
              <Lock className='h-3.5 w-3.5' />
              Secure checkout
            </span>
          )}

          <div className='flex items-center gap-1.5'>
            <span
              className={cn(
                'h-1.5 w-6 rounded-full transition-colors',
                step === 1
                  ? 'bg-zinc-900 dark:bg-zinc-100'
                  : 'bg-zinc-300 dark:bg-zinc-700',
              )}
            />
            <span
              className={cn(
                'h-1.5 w-6 rounded-full transition-colors',
                step === 2
                  ? 'bg-zinc-900 dark:bg-zinc-100'
                  : 'bg-zinc-300 dark:bg-zinc-700',
              )}
            />
          </div>
        </div>

        {enabledWallets.length === 0 ? (
          <div className='rounded-2xl border border-dashed border-zinc-300 bg-white px-5 py-10 text-center dark:border-zinc-800 dark:bg-zinc-900'>
            <p className='text-sm font-medium text-foreground'>
              No receiving wallets enabled
            </p>
            <p className='mt-1 text-xs text-muted-foreground'>
              Ask the store to enable a wallet in Settings → Wallets.
            </p>
          </div>
        ) : step === 1 ? (
          /* MOBILE STEP 1: Review Amount & Transfer Details */
          <div className='space-y-4'>
            {/* Mercury-style Centered Merchant & Amount Hero */}
            <div className='overflow-hidden rounded-2xl border border-zinc-200/90 bg-white text-center dark:border-zinc-800 dark:bg-zinc-900/60'>
              <div className='flex flex-col items-center px-5 pb-5 pt-6'>
                {brandAvatar('md')}
                <p className='mt-2.5 text-sm font-medium text-zinc-600 dark:text-zinc-300'>
                  {storeName}
                </p>
                <p className='mt-1 text-3xl font-semibold tracking-tight tabular-nums text-zinc-950 dark:text-zinc-50'>
                  {formattedAmount}
                </p>
                {orderId || description ? (
                  <p className='mt-1.5 max-w-xs truncate text-xs text-zinc-500'>
                    {description || `Ref ${orderId}`}
                  </p>
                ) : null}
              </div>
              <div className='border-t border-zinc-100 bg-zinc-50/70 px-4 py-2.5 text-[11px] text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900'>
                <span className='inline-flex items-center gap-1.5'>
                  <Clock className='h-3 w-3' />
                  {expiresLabel || 'Active link'} · Instant automatic verification
                </span>
              </div>
            </div>

            {walletSelector}
            {recipientCard}
            {walletNoteCard}

            <button
              type='button'
              onClick={() => setStep(2)}
              className='inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white shadow-xs transition-all hover:bg-zinc-800 active:scale-[0.99] dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200'
            >
              I&apos;ve sent the payment
              <ArrowRight className='h-4 w-4' />
            </button>

            <div className='space-y-3 pt-2'>
              {supportLinks}
              {trustFooter}
            </div>
          </div>
        ) : (
          /* MOBILE STEP 2: Enter Transaction ID & Verify */
          <div className='space-y-5'>
            <div className='flex items-center justify-between gap-3 rounded-2xl border border-zinc-200/90 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900/60'>
              <div className='flex min-w-0 items-center gap-2.5'>
                {brandAvatar('sm')}
                <div className='min-w-0'>
                  <p className='truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100'>
                    {storeName}
                  </p>
                  <p className='truncate text-[11px] text-zinc-500'>
                    {activeWallet?.label}
                  </p>
                </div>
              </div>
              <p className='shrink-0 font-mono text-sm font-semibold tabular-nums text-zinc-950 dark:text-zinc-50'>
                {formattedAmount}
              </p>
            </div>

            <div className='space-y-4 rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/60'>
              <div>
                <h1 className='text-base font-semibold text-zinc-950 dark:text-zinc-50'>
                  Confirm your transfer
                </h1>
                <p className='mt-0.5 text-xs text-zinc-500'>
                  Enter the Transaction ID from your {activeWallet?.label} receipt.
                </p>
              </div>
              {verifyFormFields}
            </div>

            <div className='space-y-3 pt-1'>
              {supportLinks}
              {trustFooter}
            </div>
          </div>
        )}
      </div>

      {/* ==================== DESKTOP FULL-BLEED 2-COLUMN VIEW (>=768px) ==================== */}
      <div className='hidden md:grid md:h-dvh md:grid-cols-2 md:overflow-hidden'>
        {/* Left Half: Merchant Brand, Amount & Live Expiry Counter + Pinned Footer */}
        <aside className='flex h-full flex-col border-r border-zinc-200/80 bg-zinc-50/80 px-10 py-8 lg:px-16 dark:border-zinc-800 dark:bg-zinc-900/40'>
          <div className='ml-auto flex h-full w-full max-w-md flex-col justify-between'>
            <div className='space-y-6'>
              <div className='flex items-center gap-3'>
                {brandAvatar('md')}
                <div className='min-w-0'>
                  <p className='truncate text-sm font-semibold text-zinc-950 dark:text-zinc-50'>
                    {storeName}
                  </p>
                  <p className='inline-flex items-center gap-1 text-[11px] text-zinc-500'>
                    <Lock className='h-3 w-3' />
                    Verified checkout
                  </p>
                </div>
              </div>

              <div className='space-y-1 border-y border-zinc-200/80 py-6 dark:border-zinc-800'>
                <p className='text-xs font-medium text-zinc-500'>Amount due</p>
                <p className='text-4xl font-semibold tracking-tight tabular-nums text-zinc-950 dark:text-zinc-50'>
                  {formattedAmount}
                </p>
              </div>

              {expiresAt ? (
                <ExpiryCountdown
                  expiresAt={expiresAt}
                  onExpired={previewMode ? undefined : onExpired}
                />
              ) : expiresLabel ? (
                <p className='inline-flex items-center gap-1.5 font-mono text-xs text-zinc-500'>
                  <Clock className='h-3.5 w-3.5' />
                  {expiresLabel}
                </p>
              ) : null}

              {walletNoteCard}

              {orderId || description ? (
                <div className='space-y-2 rounded-xl border border-zinc-200/80 bg-white/70 px-4 py-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/60'>
                  {orderId ? (
                    <div className='flex items-center justify-between gap-3'>
                      <span className='text-zinc-500'>Reference</span>
                      <span className='truncate font-mono font-medium text-zinc-900 dark:text-zinc-100'>
                        {orderId}
                      </span>
                    </div>
                  ) : null}
                  {description ? (
                    <div className='flex items-center justify-between gap-3'>
                      <span className='shrink-0 text-zinc-500'>Item</span>
                      <span className='truncate text-right font-medium text-zinc-900 dark:text-zinc-100'>
                        {description}
                      </span>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className='space-y-3 pt-4'>
              {hasSupport ? (
                <div className='space-y-1.5'>
                  <p className='text-[11px] font-medium text-zinc-500'>
                    Need help?
                  </p>
                  {supportLinks}
                </div>
              ) : null}
              {trustFooter}
            </div>
          </div>
        </aside>

        {/* Right Half: Same 2-step flow as mobile, top-aligned with left column */}
        <div className='no-scrollbar flex h-full flex-col justify-start overflow-y-auto bg-white px-10 py-8 lg:px-16 dark:bg-zinc-950'>
          <div className='mr-auto w-full max-w-md space-y-5'>
            {enabledWallets.length === 0 ? (
              <div className='rounded-2xl border border-dashed border-zinc-300 bg-zinc-50/50 px-6 py-12 text-center dark:border-zinc-800 dark:bg-zinc-900/40'>
                <p className='text-sm font-medium text-foreground'>
                  No receiving wallets enabled
                </p>
                <p className='mt-1 text-xs text-muted-foreground'>
                  Ask the store to enable a wallet in Settings → Wallets.
                </p>
              </div>
            ) : (
              <>
                {/* Desktop Step Header */}
                <div className='flex items-center justify-between'>
                  {step === 2 ? (
                    <button
                      type='button'
                      onClick={() => setStep(1)}
                      disabled={verifying}
                      className='inline-flex items-center gap-1.5 rounded-lg py-1 pr-2 text-xs font-medium text-zinc-600 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                    >
                      <ArrowLeft className='h-4 w-4' />
                      Back to payment details
                    </button>
                  ) : (
                    <span className='text-xs font-medium text-zinc-500'>
                      Step 1 of 2 · Send transfer
                    </span>
                  )}

                  <div className='flex items-center gap-1.5'>
                    <span
                      className={cn(
                        'h-1.5 w-6 rounded-full transition-colors',
                        step === 1
                          ? 'bg-zinc-900 dark:bg-zinc-100'
                          : 'bg-zinc-300 dark:bg-zinc-700',
                      )}
                    />
                    <span
                      className={cn(
                        'h-1.5 w-6 rounded-full transition-colors',
                        step === 2
                          ? 'bg-zinc-900 dark:bg-zinc-100'
                          : 'bg-zinc-300 dark:bg-zinc-700',
                      )}
                    />
                  </div>
                </div>

                {step === 1 ? (
                  <div className='space-y-5'>
                    {walletSelector}
                    {recipientCard}
                    <button
                      type='button'
                      onClick={() => setStep(2)}
                      className='inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white shadow-xs transition-all hover:bg-zinc-800 active:scale-[0.99] dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200'
                    >
                      I&apos;ve sent the payment
                      <ArrowRight className='h-4 w-4' />
                    </button>
                  </div>
                ) : (
                  <div className='space-y-5'>
                    <div>
                      <h2 className='text-base font-semibold text-zinc-950 dark:text-zinc-50'>
                        Confirm your transfer
                      </h2>
                      <p className='mt-0.5 text-xs text-zinc-500'>
                        Enter the Transaction ID from your {activeWallet?.label}{' '}
                        receipt.
                      </p>
                    </div>
                    {verifyFormFields}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* All Payment Methods Picker (Dialog on desktop, bottom Sheet on mobile) */}
      {hasMoreWallets ? (
        <Dialog open={walletPickerOpen} onOpenChange={setWalletPickerOpen}>
          <DialogContent className='sm:max-w-md'>
            <DialogHeader>
              <DialogTitle>Choose payment method</DialogTitle>
              <DialogDescription>
                Select any available wallet to view transfer details.
              </DialogDescription>
            </DialogHeader>
            <div className='grid grid-cols-1 gap-2 sm:grid-cols-2'>
              {enabledWallets.map((w) => {
                const selected = activeWallet?.provider === w.provider
                return (
                  <button
                    key={w.id || w.provider}
                    type='button'
                    aria-pressed={selected}
                    onClick={() => {
                      setSelectedProvider(w.provider)
                      setWalletPickerOpen(false)
                    }}
                    className={cn(
                      'flex h-11 w-full items-center justify-between gap-2 rounded-xl border px-3.5 text-left text-sm font-medium transition-all',
                      selected
                        ? 'border-zinc-900 bg-zinc-900 text-white shadow-xs dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                        : 'border-zinc-200 bg-white text-zinc-800 hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800',
                    )}
                  >
                    <span className='inline-flex min-w-0 items-center gap-2'>
                      <Landmark
                        className={cn(
                          'h-4 w-4 shrink-0',
                          selected
                            ? 'text-zinc-300 dark:text-zinc-600'
                            : 'text-zinc-400',
                        )}
                      />
                      <span className='truncate'>{w.label}</span>
                    </span>
                    {selected ? <Check className='h-4 w-4 shrink-0' /> : null}
                  </button>
                )
              })}
            </div>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  )
}

function ExpiryCountdown({
  expiresAt,
  onExpired,
}: {
  expiresAt: string
  onExpired?: () => void
}) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const targetMs = new Date(expiresAt).getTime()
  const remainingSec = Math.max(0, Math.floor((targetMs - now) / 1000))

  useEffect(() => {
    if (remainingSec === 0 && onExpired) {
      onExpired()
    }
  }, [remainingSec, onExpired])
  const days = Math.floor(remainingSec / 86400)
  const hours = Math.floor((remainingSec % 86400) / 3600)
  const minutes = Math.floor((remainingSec % 3600) / 60)
  const seconds = remainingSec % 60
  const isUrgent = remainingSec > 0 && remainingSec < 300

  const units =
    days > 0
      ? [
          { label: 'Days', value: String(days).padStart(2, '0') },
          { label: 'Hrs', value: String(hours).padStart(2, '0') },
          { label: 'Min', value: String(minutes).padStart(2, '0') },
          { label: 'Sec', value: String(seconds).padStart(2, '0') },
        ]
      : [
          { label: 'Hrs', value: String(hours).padStart(2, '0') },
          { label: 'Min', value: String(minutes).padStart(2, '0') },
          { label: 'Sec', value: String(seconds).padStart(2, '0') },
        ]

  const expiryDateText = (() => {
    try {
      return new Date(expiresAt).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    } catch {
      return ''
    }
  })()

  return (
    <div className='rounded-2xl border border-zinc-200/80 bg-white/80 p-4 dark:border-zinc-800 dark:bg-zinc-900/60'>
      <div className='flex items-center justify-between gap-2 text-xs'>
        <span
          className={cn(
            'inline-flex items-center gap-1.5 font-medium',
            isUrgent
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-zinc-600 dark:text-zinc-400',
          )}
        >
          <Clock className='h-3.5 w-3.5' />
          {remainingSec === 0 ? 'Link expired' : 'Payment window'}
        </span>
        {expiryDateText ? (
          <span className='font-mono text-[11px] text-zinc-400'>
            Until {expiryDateText}
          </span>
        ) : null}
      </div>

      <div
        className={cn(
          'mt-3 grid gap-2',
          units.length === 4 ? 'grid-cols-4' : 'grid-cols-3',
        )}
      >
        {units.map((u) => (
          <div
            key={u.label}
            className='rounded-xl border border-zinc-200/80 bg-zinc-50/80 px-2 py-2 text-center dark:border-zinc-800 dark:bg-zinc-950/70'
          >
            <p
              className={cn(
                'font-mono text-lg font-semibold leading-none tabular-nums',
                isUrgent
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-zinc-950 dark:text-zinc-50',
              )}
            >
              {u.value}
            </p>
            <p className='mt-1 text-[10px] font-medium uppercase tracking-wider text-zinc-400'>
              {u.label}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}

function CopyRow({
  label,
  value,
  mono = false,
  prominent = false,
  copied,
  onCopy,
}: {
  label: string
  value: string
  mono?: boolean
  prominent?: boolean
  copied: boolean
  onCopy: () => void
}) {
  return (
    <div className='flex items-center justify-between gap-3 px-4 py-3'>
      <div className='min-w-0'>
        <p className='text-[11px] font-medium text-zinc-400 dark:text-zinc-500'>
          {label}
        </p>
        <p
          className={cn(
            'truncate text-zinc-950 dark:text-zinc-50',
            prominent
              ? 'text-base font-semibold tracking-tight'
              : 'text-sm font-medium',
            mono && 'font-mono',
          )}
        >
          {value}
        </p>
      </div>
      <button
        type='button'
        onClick={onCopy}
        aria-label={copied ? `${label} copied` : `Copy ${label}`}
        title={copied ? 'Copied' : `Copy ${label}`}
        className={cn(
          'inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border px-2 text-xs font-medium transition-colors',
          copied
            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
            : 'border-zinc-200 bg-zinc-50/70 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100',
        )}
      >
        {copied ? (
          <>
            <Check className='h-3.5 w-3.5' />
            <span className='text-[11px]'>Copied</span>
          </>
        ) : (
          <Copy className='h-3.5 w-3.5' />
        )}
      </button>
    </div>
  )
}
