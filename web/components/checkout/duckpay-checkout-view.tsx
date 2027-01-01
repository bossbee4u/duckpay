'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  Check,
  Copy,
  Mail,
  MessageCircle,
  Phone,
  ShieldCheck,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type {
  StoreCheckoutBranding,
  StoredMerchantWalletItem,
  WalletTemplateItem,
} from '@/lib/api/duckpay'
import { cn } from '@/lib/utils'

export interface CheckoutViewVerifyPayload {
  provider: string
  mode: 'transaction_id' | 'sender_name'
  transactionId?: string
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
  expiresLabel,
  footer,
  previewMode = false,
  verifying = false,
  statusMessage,
  errorMessage,
  onCancelWait,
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
  const [mode, setMode] = useState<'transaction_id' | 'sender_name'>(
    'transaction_id',
  )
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

  const storeName = branding.storeName.trim() || 'Your Store'
  const activeCurrency = activeWallet?.currency || currency
  const whatsappHref = normalizeWhatsappHref(branding.whatsapp)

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
    if (mode === 'transaction_id') {
      if (!txId.trim()) return
      onVerify({
        provider: activeWallet.provider,
        mode: 'transaction_id',
        transactionId: txId.trim(),
      })
    } else {
      if (!senderName.trim()) return
      onVerify({
        provider: activeWallet.provider,
        mode: 'sender_name',
        senderName: senderName.trim(),
      })
    }
  }

  const hasSupport =
    Boolean(branding.email.trim()) ||
    Boolean(whatsappHref) ||
    Boolean(branding.phone.trim())

  return (
    <div className='mx-auto w-full max-w-md overflow-hidden rounded-2xl border border-border bg-card shadow-sm'>
      {/* Header */}
      <div className='border-b border-border bg-shell/40 px-5 py-4'>
        <div className='flex items-center justify-between gap-3'>
          <div className='flex min-w-0 items-center gap-3'>
            {branding.logoUrl.trim() && !logoFailed ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={branding.logoUrl.trim()}
                alt={`${storeName} logo`}
                onError={() => setLogoFailed(true)}
                className='h-10 w-10 shrink-0 rounded-full border border-border bg-white object-cover'
              />
            ) : (
              <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'>
                {initialsFor(storeName)}
              </div>
            )}
            <div className='min-w-0'>
              <p className='truncate text-sm font-semibold text-foreground'>
                {storeName}
              </p>
              {orderId ? (
                <p className='truncate font-mono text-[11px] text-muted-foreground'>
                  Order {orderId}
                </p>
              ) : description ? (
                <p className='truncate text-xs text-muted-foreground'>
                  {description}
                </p>
              ) : null}
            </div>
          </div>

          <div className='shrink-0 text-right'>
            <p className='text-lg font-semibold tracking-tight tabular-nums text-foreground'>
              {formatAmount(amount, activeCurrency)}
            </p>
            {expiresLabel ? (
              <p className='font-mono text-[10px] text-muted-foreground'>
                {expiresLabel}
              </p>
            ) : null}
          </div>
        </div>
      </div>

      {/* Body */}
      <div className='space-y-5 p-5'>
        {enabledWallets.length === 0 ? (
          <div className='rounded-xl border border-dashed border-border bg-shell/30 px-4 py-8 text-center'>
            <p className='text-sm font-medium text-foreground'>
              No receiving wallets enabled yet
            </p>
            <p className='mt-1 text-xs text-muted-foreground'>
              Add at least one wallet on the left to preview your checkout.
            </p>
          </div>
        ) : (
          <>
            {/* Step 1: Choose Wallet */}
            <div className='space-y-2'>
              <p className='text-xs font-medium text-muted-foreground'>
                1. Choose payment method
              </p>
              <div className='flex flex-wrap gap-2'>
                {enabledWallets.map((w) => {
                  const selected = activeWallet?.provider === w.provider
                  return (
                    <button
                      key={w.id || w.provider}
                      type='button'
                      onClick={() => setSelectedProvider(w.provider)}
                      className={cn(
                        'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                        selected
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-background text-foreground hover:bg-shell',
                      )}
                    >
                      {w.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Step 2: Copyable Receiving Details */}
            {activeWallet ? (
              <div className='space-y-2'>
                <p className='text-xs font-medium text-muted-foreground'>
                  2. Send exact amount to this account
                </p>
                <div className='divide-y divide-border rounded-xl border border-border bg-shell/30'>
                  <CopyRow
                    label='Account Title'
                    value={activeWallet.accountTitle}
                    copied={copiedKey === 'title'}
                    onCopy={() => copyValue('title', activeWallet.accountTitle)}
                  />
                  <CopyRow
                    label='Account / Number'
                    value={activeWallet.accountNumber}
                    mono
                    copied={copiedKey === 'number'}
                    onCopy={() =>
                      copyValue('number', activeWallet.accountNumber)
                    }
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
                    label='Amount'
                    value={formatAmount(amount, activeCurrency)}
                    mono
                    copied={copiedKey === 'amount'}
                    onCopy={() => copyValue('amount', String(amount))}
                  />
                </div>
                {activeWallet.instructions ? (
                  <p className='text-xs text-muted-foreground'>
                    {activeWallet.instructions}
                  </p>
                ) : null}
              </div>
            ) : null}

            {/* Step 3: Predefined Buyer Verification Inputs */}
            {activeWallet ? (
              <form onSubmit={handleSubmit} className='space-y-3'>
                <p className='text-xs font-medium text-muted-foreground'>
                  3. Confirm your payment
                </p>

                {mode === 'transaction_id' ? (
                  <div className='space-y-1.5'>
                    <Label
                      htmlFor='duckpay-tx-id'
                      className='text-xs font-medium'
                    >
                      {activeTemplate?.buyerInputs.primary.label ||
                        'Transaction ID'}
                    </Label>
                    <Input
                      id='duckpay-tx-id'
                      value={txId}
                      onChange={(e) => setTxId(e.target.value)}
                      placeholder={
                        activeTemplate?.buyerInputs.primary.placeholder ||
                        'Enter Transaction ID'
                      }
                      disabled={verifying}
                      className='font-mono text-sm'
                    />
                    <p className='text-[11px] text-muted-foreground'>
                      {activeTemplate?.buyerInputs.primary.helperText ||
                        'Found on your transfer receipt'}
                    </p>
                  </div>
                ) : (
                  <div className='space-y-1.5'>
                    <Label
                      htmlFor='duckpay-sender-name'
                      className='text-xs font-medium'
                    >
                      {activeTemplate?.buyerInputs.fallback.label ||
                        'Sender Name'}
                    </Label>
                    <Input
                      id='duckpay-sender-name'
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder={
                        activeTemplate?.buyerInputs.fallback.placeholder ||
                        'Name on your wallet/bank account'
                      }
                      disabled={verifying}
                    />
                    <p className='text-[11px] text-muted-foreground'>
                      {activeTemplate?.buyerInputs.fallback.helperText ||
                        'Use if Transaction ID is unavailable'}
                    </p>
                  </div>
                )}

                {statusMessage ? (
                  <div className='flex items-center justify-between gap-2 rounded-lg border border-border bg-shell px-3 py-2 text-xs text-foreground'>
                    <span>{statusMessage}</span>
                    {onCancelWait ? (
                      <button
                        type='button'
                        onClick={onCancelWait}
                        className='font-medium text-muted-foreground hover:text-foreground'
                      >
                        Cancel
                      </button>
                    ) : null}
                  </div>
                ) : null}

                {errorMessage ? (
                  <p className='rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive'>
                    {errorMessage}
                  </p>
                ) : null}

                <Button
                  type='submit'
                  className='w-full'
                  disabled={
                    previewMode ||
                    verifying ||
                    (mode === 'transaction_id'
                      ? !txId.trim()
                      : !senderName.trim())
                  }
                >
                  <ShieldCheck className='mr-2 h-4 w-4' />
                  {verifying
                    ? 'Verifying payment…'
                    : previewMode
                      ? 'Verify Payment (Preview)'
                      : 'Verify Payment'}
                </Button>

                <div className='text-center'>
                  <button
                    type='button'
                    disabled={verifying}
                    onClick={() =>
                      setMode((prev) =>
                        prev === 'transaction_id'
                          ? 'sender_name'
                          : 'transaction_id',
                      )
                    }
                    className='text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline'
                  >
                    {mode === 'transaction_id'
                      ? "Can't find Transaction ID? Verify with Sender Name"
                      : 'Use Transaction ID instead'}
                  </button>
                </div>
              </form>
            ) : null}
          </>
        )}

        {/* Support Strip */}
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
                  className='inline-flex items-center gap-1.5 rounded-full border border-border bg-shell/50 px-3 py-1 text-xs text-foreground transition-colors hover:bg-shell'
                >
                  <MessageCircle className='h-3.5 w-3.5 text-primary' />
                  WhatsApp
                </a>
              ) : null}
              {branding.phone.trim() ? (
                <a
                  href={`tel:${branding.phone.trim()}`}
                  className='inline-flex items-center gap-1.5 rounded-full border border-border bg-shell/50 px-3 py-1 text-xs text-foreground transition-colors hover:bg-shell'
                >
                  <Phone className='h-3.5 w-3.5 text-primary' />
                  {branding.phone.trim()}
                </a>
              ) : null}
              {branding.email.trim() ? (
                <a
                  href={`mailto:${branding.email.trim()}`}
                  className='inline-flex items-center gap-1.5 rounded-full border border-border bg-shell/50 px-3 py-1 text-xs text-foreground transition-colors hover:bg-shell'
                >
                  <Mail className='h-3.5 w-3.5 text-primary' />
                  {branding.email.trim()}
                </a>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      {/* Plan-based Copyright Footer */}
      {footer.show ? (
        <div className='border-t border-border bg-shell/40 px-5 py-3 text-center text-[11px] text-muted-foreground'>
          {footer.url ? (
            <a
              href={footer.url}
              target='_blank'
              rel='noopener noreferrer'
              className='underline-offset-4 hover:text-foreground hover:underline'
            >
              {footer.text}
            </a>
          ) : (
            <span>{footer.text}</span>
          )}
        </div>
      ) : null}
    </div>
  )
}

function CopyRow({
  label,
  value,
  mono = false,
  copied,
  onCopy,
}: {
  label: string
  value: string
  mono?: boolean
  copied: boolean
  onCopy: () => void
}) {
  return (
    <div className='flex items-center justify-between gap-3 px-3.5 py-2.5'>
      <div className='min-w-0'>
        <p className='text-[11px] text-muted-foreground'>{label}</p>
        <p
          className={cn(
            'truncate text-xs font-medium text-foreground',
            mono && 'font-mono',
          )}
        >
          {value}
        </p>
      </div>
      <button
        type='button'
        onClick={onCopy}
        className='inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-shell'
      >
        {copied ? (
          <>
            <Check className='h-3 w-3 text-primary' />
            Copied
          </>
        ) : (
          <>
            <Copy className='h-3 w-3 text-muted-foreground' />
            Copy
          </>
        )}
      </button>
    </div>
  )
}
