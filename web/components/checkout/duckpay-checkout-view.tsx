'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  Check,
  Clock,
  Copy,
  Loader2,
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

const VERIFY_FORM_ID = 'duckpay-verify-form'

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

  const brandAvatar =
    branding.logoUrl.trim() && !logoFailed ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={branding.logoUrl.trim()}
        alt={`${storeName} logo`}
        onError={() => setLogoFailed(true)}
        className='h-9 w-9 shrink-0 rounded-full border border-border bg-white object-cover'
      />
    ) : (
      <div className='flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'>
        {initialsFor(storeName)}
      </div>
    )

  const supportLinks = hasSupport ? (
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
      {branding.phone.trim() ? (
        <a
          href={`tel:${branding.phone.trim()}`}
          className='inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs text-foreground transition-colors hover:bg-muted'
        >
          <Phone className='h-3.5 w-3.5 text-primary' />
          {branding.phone.trim()}
        </a>
      ) : null}
      {branding.email.trim() ? (
        <a
          href={`mailto:${branding.email.trim()}`}
          className='inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs text-foreground transition-colors hover:bg-muted'
        >
          <Mail className='h-3.5 w-3.5 text-primary' />
          {branding.email.trim()}
        </a>
      ) : null}
    </div>
  ) : null

  const footerLink = footer.show ? (
    <div className='text-[11px] text-muted-foreground'>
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
  ) : null

  return (
    <div className='mx-auto w-full md:max-w-4xl'>
      {/* Mobile Sticky App Bar */}
      <header className='sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-border bg-card/95 px-4 py-3 backdrop-blur md:hidden'>
        <div className='flex min-w-0 items-center gap-2.5'>
          {brandAvatar}
          <div className='min-w-0'>
            <p className='truncate text-sm font-semibold text-foreground'>
              {storeName}
            </p>
            {orderId ? (
              <p className='truncate font-mono text-[11px] text-muted-foreground'>
                {orderId}
              </p>
            ) : description ? (
              <p className='truncate text-xs text-muted-foreground'>
                {description}
              </p>
            ) : null}
          </div>
        </div>
        <div className='shrink-0 text-right'>
          <p className='text-base font-semibold tracking-tight tabular-nums text-foreground'>
            {formattedAmount}
          </p>
          {expiresLabel ? (
            <p className='inline-flex items-center gap-1 font-mono text-[10px] text-muted-foreground'>
              <Clock className='h-2.5 w-2.5' />
              {expiresLabel}
            </p>
          ) : null}
        </div>
      </header>

      {/* Main Split Container (Full-bleed on mobile, 2-column card on desktop) */}
      <div className='bg-card md:grid md:grid-cols-12 md:overflow-hidden md:rounded-2xl md:border md:border-border md:shadow-sm'>
        {/* Desktop Left Column: Order Summary & Brand */}
        <aside className='hidden md:col-span-5 md:flex md:flex-col md:justify-between md:border-r md:border-border md:bg-shell/35 md:p-7'>
          <div className='space-y-6'>
            <div className='flex items-center gap-3'>
              {brandAvatar}
              <p className='truncate text-sm font-semibold text-foreground'>
                {storeName}
              </p>
            </div>

            <div className='space-y-1.5'>
              <p className='text-xs font-medium text-muted-foreground'>
                Amount to pay
              </p>
              <p className='text-3xl font-semibold tracking-tight tabular-nums text-foreground'>
                {formattedAmount}
              </p>
              {expiresLabel ? (
                <p className='inline-flex items-center gap-1.5 pt-1 font-mono text-[11px] text-muted-foreground'>
                  <Clock className='h-3 w-3' />
                  {expiresLabel}
                </p>
              ) : null}
            </div>

            {(orderId || description) ? (
              <div className='divide-y divide-border rounded-xl border border-border bg-card/70 text-xs'>
                {orderId ? (
                  <div className='flex items-center justify-between gap-3 px-3.5 py-2.5'>
                    <span className='text-muted-foreground'>Reference</span>
                    <span className='truncate font-mono font-medium text-foreground'>
                      {orderId}
                    </span>
                  </div>
                ) : null}
                {description ? (
                  <div className='flex items-center justify-between gap-3 px-3.5 py-2.5'>
                    <span className='shrink-0 text-muted-foreground'>Item</span>
                    <span className='truncate text-right font-medium text-foreground'>
                      {description}
                    </span>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className='mt-8 space-y-4 border-t border-border pt-5'>
            {hasSupport ? (
              <div className='space-y-2'>
                <p className='text-[11px] font-medium text-muted-foreground'>
                  Need help?
                </p>
                {supportLinks}
              </div>
            ) : null}
            {footerLink}
          </div>
        </aside>

        {/* Right Column (Desktop) / Full-bleed Body (Mobile) */}
        <div className='space-y-5 px-4 pb-28 pt-5 md:col-span-7 md:space-y-6 md:p-7'>
          {enabledWallets.length === 0 ? (
            <div className='rounded-xl border border-dashed border-border bg-shell/30 px-4 py-10 text-center'>
              <p className='text-sm font-medium text-foreground'>
                No receiving wallets enabled
              </p>
              <p className='mt-1 text-xs text-muted-foreground'>
                Ask the store to enable a wallet in Settings → Wallets.
              </p>
            </div>
          ) : (
            <>
              {/* Payment Method */}
              <div className='space-y-2'>
                <p className='text-xs font-medium text-muted-foreground'>
                  Payment method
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
                          'rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors md:rounded-lg md:px-3 md:py-1.5',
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

              {/* Account Details */}
              {activeWallet ? (
                <div className='space-y-2'>
                  <p className='text-xs font-medium text-muted-foreground'>
                    Send exact amount to
                  </p>
                  <div className='divide-y divide-border rounded-xl border border-border bg-shell/25'>
                    <CopyRow
                      label='Account Title'
                      value={activeWallet.accountTitle}
                      copied={copiedKey === 'title'}
                      onCopy={() =>
                        copyValue('title', activeWallet.accountTitle)
                      }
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
                        onCopy={() =>
                          copyValue('iban', activeWallet.iban || '')
                        }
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
                  {activeWallet.instructions ? (
                    <p className='text-xs text-muted-foreground'>
                      {activeWallet.instructions}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {/* Verification Form */}
              {activeWallet ? (
                <form
                  id={VERIFY_FORM_ID}
                  onSubmit={handleSubmit}
                  className='space-y-3.5'
                >
                  <div className='grid gap-3 sm:grid-cols-2'>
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
                        required
                        value={txId}
                        onChange={(e) => setTxId(e.target.value)}
                        placeholder={
                          activeTemplate?.buyerInputs.primary.placeholder ||
                          'Enter Transaction ID'
                        }
                        disabled={verifying}
                        className='h-9 font-mono text-sm'
                      />
                    </div>

                    <div className='space-y-1.5'>
                      <Label
                        htmlFor='duckpay-sender-name'
                        className='text-xs font-medium'
                      >
                        {activeTemplate?.buyerInputs.fallback.label ||
                          'Sender Name'}{' '}
                        <span className='font-normal text-muted-foreground'>
                          (optional)
                        </span>
                      </Label>
                      <Input
                        id='duckpay-sender-name'
                        value={senderName}
                        onChange={(e) => setSenderName(e.target.value)}
                        placeholder={
                          activeTemplate?.buyerInputs.fallback.placeholder ||
                          'Account holder name'
                        }
                        disabled={verifying}
                        className='h-9 text-sm'
                      />
                    </div>
                  </div>

                  {statusMessage ? (
                    <div className='flex items-center justify-between gap-2 rounded-xl border border-border bg-shell px-3.5 py-2.5 text-xs text-foreground'>
                      <span className='inline-flex items-center gap-2'>
                        <Loader2 className='h-3.5 w-3.5 shrink-0 animate-spin text-primary' />
                        {statusMessage}
                      </span>
                      {onCancelWait ? (
                        <button
                          type='button'
                          onClick={onCancelWait}
                          className='shrink-0 font-medium text-muted-foreground hover:text-foreground'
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

                  {/* Desktop Submit Button */}
                  <Button
                    type='submit'
                    className='hidden w-full md:inline-flex'
                    disabled={submitDisabled}
                  >
                    {verifying ? (
                      <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                    ) : (
                      <ShieldCheck className='mr-2 h-4 w-4' />
                    )}
                    {verifying
                      ? 'Verifying payment…'
                      : previewMode
                        ? 'Verify Payment (Preview)'
                        : 'Verify Payment'}
                  </Button>
                </form>
              ) : null}

              {/* Mobile Support & Footer */}
              <div className='space-y-4 border-t border-border pt-4 md:hidden'>
                {hasSupport ? (
                  <div className='space-y-2'>
                    <p className='text-[11px] font-medium text-muted-foreground'>
                      Need help?
                    </p>
                    {supportLinks}
                  </div>
                ) : null}
                {footerLink}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Mobile Sticky Bottom CTA Bar */}
      {enabledWallets.length > 0 && activeWallet ? (
        <div className='fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 px-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] pt-3 backdrop-blur md:hidden'>
          <Button
            type='submit'
            form={VERIFY_FORM_ID}
            className='h-11 w-full rounded-xl text-sm font-medium'
            disabled={submitDisabled}
          >
            {verifying ? (
              <Loader2 className='mr-2 h-4 w-4 animate-spin' />
            ) : (
              <ShieldCheck className='mr-2 h-4 w-4' />
            )}
            {verifying
              ? 'Verifying payment…'
              : `Verify ${formattedAmount}`}
          </Button>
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
            'truncate text-sm font-medium text-foreground md:text-xs',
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
            : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground',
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
