'use client'

import { useEffect, useMemo, useState } from 'react'
import { Check, Copy, ExternalLink, Link2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import {
  type CheckoutSessionItem,
  type StoredMerchantWalletItem,
  useCheckoutSessions,
  useCreateCheckoutSession,
} from '@/lib/api/duckpay'
import { cn } from '@/lib/utils'
import { apiErrorMessage } from '@/lib/utils/errorHandler'

const EXPIRY_OPTIONS = [
  { label: '1 hour', minutes: 60 },
  { label: '24 hours', minutes: 1440 },
  { label: '72 hours', minutes: 4320 },
  { label: '7 days', minutes: 10080 },
] as const

function formatAmount(amount: number, currency: string): string {
  const code = (currency || 'PKR').toUpperCase()
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 2,
  }).format(amount)
  return code === 'PKR' ? `Rs. ${formatted}` : `${code} ${formatted}`
}

export default function PaymentLinksPanel({
  wallets,
  onGoToSetup,
}: {
  wallets: StoredMerchantWalletItem[]
  onGoToSetup: () => void
}) {
  const { toast } = useToast()
  const sessionsQuery = useCheckoutSessions(30)
  const createSession = useCreateCheckoutSession()

  const enabledWallets = useMemo(
    () => wallets.filter((w) => w.enabled !== false),
    [wallets],
  )
  const currencies = useMemo(() => {
    const set = new Set(enabledWallets.map((w) => (w.currency || 'PKR').toUpperCase()))
    return set.size ? Array.from(set) : ['PKR']
  }, [enabledWallets])

  const [amount, setAmount] = useState('')
  const [currency, setCurrency] = useState(currencies[0] || 'PKR')
  const [orderId, setOrderId] = useState('')
  const [description, setDescription] = useState('')
  const [expiresInMinutes, setExpiresInMinutes] = useState<number>(1440)
  const [selectedProviders, setSelectedProviders] = useState<string[]>([])
  const [latestLink, setLatestLink] = useState<CheckoutSessionItem | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const walletsForCurrency = useMemo(
    () =>
      enabledWallets.filter(
        (w) => (w.currency || 'PKR').toUpperCase() === currency.toUpperCase(),
      ),
    [enabledWallets, currency],
  )

  useEffect(() => {
    if (!currencies.includes(currency) && currencies[0]) {
      setCurrency(currencies[0])
    }
  }, [currencies, currency])

  useEffect(() => {
    setSelectedProviders(walletsForCurrency.map((w) => w.provider))
  }, [walletsForCurrency])

  const toggleProvider = (provider: string) => {
    setSelectedProviders((prev) =>
      prev.includes(provider)
        ? prev.filter((p) => p !== provider)
        : [...prev, provider],
    )
  }

  const copyUrl = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      setCopiedId(id)
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev))
      }, 1500)
    } catch {
      toast({
        title: 'Copy failed',
        description: 'Please copy the link manually.',
        variant: 'destructive',
      })
    }
  }

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    const parsedAmount = Number(amount)
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      toast({
        title: 'Invalid amount',
        description: 'Enter a positive payment amount.',
        variant: 'destructive',
      })
      return
    }
    if (selectedProviders.length === 0) {
      toast({
        title: 'Select a wallet',
        description: 'Choose at least one wallet for this payment link.',
        variant: 'destructive',
      })
      return
    }

    createSession.mutate(
      {
        amount: parsedAmount,
        currency,
        orderId: orderId.trim() || undefined,
        description: description.trim() || undefined,
        allowedWalletProviders: selectedProviders,
        expiresInMinutes,
      },
      {
        onSuccess: (created) => {
          setLatestLink(created)
          setAmount('')
          setOrderId('')
          setDescription('')
          toast({
            title: 'Payment link created',
            description: 'Share this single-use link with your buyer.',
          })
        },
        onError: (err) => {
          toast({
            title: 'Could not create link',
            description: apiErrorMessage(err),
            variant: 'destructive',
          })
        },
      },
    )
  }

  const sessions = sessionsQuery.data?.items ?? []

  return (
    <div className='space-y-6'>
      {/* Create Single-Use Payment Link */}
      <Card>
        <CardHeader>
          <CardTitle className='text-base'>Create Payment Link</CardTitle>
          <CardDescription>
            Generate a single-use hosted checkout link for WhatsApp, Instagram,
            or direct invoices. Buyers land on the DuckPay confirmation receipt
            with PNG download.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {enabledWallets.length === 0 ? (
            <div className='flex flex-col items-start justify-between gap-3 rounded-xl border border-dashed border-border bg-shell/30 p-5 sm:flex-row sm:items-center'>
              <div>
                <p className='text-sm font-medium'>
                  Add a receiving wallet first
                </p>
                <p className='mt-0.5 text-xs text-muted-foreground'>
                  Enable at least one wallet in Setup before creating payment
                  links.
                </p>
              </div>
              <Button type='button' size='sm' onClick={onGoToSetup}>
                Go to Setup
              </Button>
            </div>
          ) : (
            <form onSubmit={handleCreate} className='space-y-4'>
              <div className='grid gap-3 sm:grid-cols-3'>
                <div className='space-y-1.5'>
                  <Label htmlFor='link-amount'>Amount</Label>
                  <Input
                    id='link-amount'
                    type='number'
                    min='1'
                    step='any'
                    placeholder='1500'
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                  />
                </div>
                <div className='space-y-1.5'>
                  <Label>Currency</Label>
                  <div className='flex flex-wrap gap-1.5 pt-0.5'>
                    {currencies.map((c) => (
                      <button
                        key={c}
                        type='button'
                        onClick={() => setCurrency(c)}
                        className={cn(
                          'rounded-md border px-2.5 py-1.5 font-mono text-xs font-medium transition-colors',
                          currency === c
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-background text-foreground hover:bg-shell',
                        )}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
                <div className='space-y-1.5'>
                  <Label htmlFor='link-order-id'>Order Ref (optional)</Label>
                  <Input
                    id='link-order-id'
                    maxLength={80}
                    placeholder='e.g. ORD-1042'
                    value={orderId}
                    onChange={(e) => setOrderId(e.target.value)}
                  />
                </div>
              </div>

              <div className='space-y-1.5'>
                <Label htmlFor='link-description'>
                  Description (optional)
                </Label>
                <Input
                  id='link-description'
                  maxLength={200}
                  placeholder='e.g. Running Shoes — Size 42'
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className='grid gap-4 sm:grid-cols-2'>
                <div className='space-y-1.5'>
                  <Label>Link Expiry (single-use)</Label>
                  <div className='flex flex-wrap gap-1.5'>
                    {EXPIRY_OPTIONS.map((opt) => (
                      <button
                        key={opt.minutes}
                        type='button'
                        onClick={() => setExpiresInMinutes(opt.minutes)}
                        className={cn(
                          'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                          expiresInMinutes === opt.minutes
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-background text-foreground hover:bg-shell',
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className='space-y-1.5'>
                  <Label>Wallets Shown ({currency})</Label>
                  <div className='flex flex-wrap gap-1.5'>
                    {walletsForCurrency.map((w) => {
                      const active = selectedProviders.includes(w.provider)
                      return (
                        <button
                          key={w.provider}
                          type='button'
                          onClick={() => toggleProvider(w.provider)}
                          className={cn(
                            'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                            active
                              ? 'border-primary bg-brand-100/60 text-foreground dark:bg-brand-950/50'
                              : 'border-border bg-background text-muted-foreground hover:text-foreground',
                          )}
                        >
                          {w.label}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>

              <Button type='submit' disabled={createSession.isPending}>
                <Link2 className='mr-1.5 h-4 w-4' />
                {createSession.isPending ? 'Creating…' : 'Create Payment Link'}
              </Button>
            </form>
          )}

          {latestLink ? (
            <div className='mt-4 flex flex-col items-start justify-between gap-3 rounded-xl border border-primary/30 bg-brand-100/30 p-3.5 sm:flex-row sm:items-center dark:bg-brand-950/20'>
              <div className='min-w-0'>
                <p className='text-xs font-semibold text-foreground'>
                  Link ready · {formatAmount(latestLink.amount, latestLink.currency)}
                </p>
                <p className='mt-0.5 truncate font-mono text-xs text-muted-foreground'>
                  {latestLink.checkoutUrl}
                </p>
              </div>
              <div className='flex shrink-0 items-center gap-2'>
                <Button
                  type='button'
                  size='sm'
                  variant='outline'
                  onClick={() =>
                    copyUrl(latestLink.sessionId, latestLink.checkoutUrl)
                  }
                >
                  {copiedId === latestLink.sessionId ? (
                    <>
                      <Check className='mr-1.5 h-3.5 w-3.5 text-primary' />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className='mr-1.5 h-3.5 w-3.5' />
                      Copy Link
                    </>
                  )}
                </Button>
                <Button asChild size='sm'>
                  <a
                    href={latestLink.checkoutUrl}
                    target='_blank'
                    rel='noopener noreferrer'
                  >
                    Open
                    <ExternalLink className='ml-1.5 h-3.5 w-3.5' />
                  </a>
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Recent Payment Links & Store Checkout Sessions */}
      <Card>
        <CardHeader>
          <CardTitle className='text-base'>
            Recent Payment Links & Sessions
          </CardTitle>
          <CardDescription>
            Tracks both Dashboard Payment Links and API-created Checkout
            Sessions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sessions.length === 0 ? (
            <p className='py-6 text-center text-xs text-muted-foreground'>
              No payment links or checkout sessions yet.
            </p>
          ) : (
            <div className='overflow-x-auto'>
              <table className='w-full text-left text-xs'>
                <thead>
                  <tr className='border-b border-border text-muted-foreground'>
                    <th className='pb-2.5 pr-4 font-medium'>Status</th>
                    <th className='pb-2.5 pr-4 font-medium'>Amount</th>
                    <th className='pb-2.5 pr-4 font-medium'>Reference</th>
                    <th className='pb-2.5 pr-4 font-medium'>Source</th>
                    <th className='pb-2.5 pr-4 font-medium'>Wallet / Trx ID</th>
                    <th className='pb-2.5 text-right font-medium'>Actions</th>
                  </tr>
                </thead>
                <tbody className='divide-y divide-border'>
                  {sessions.map((s) => (
                    <tr key={s.sessionId}>
                      <td className='py-3 pr-4'>
                        <Badge
                          variant={
                            s.status === 'PAID'
                              ? 'default'
                              : s.status === 'PENDING'
                                ? 'secondary'
                                : 'outline'
                          }
                          className='text-[10px]'
                        >
                          {s.status}
                        </Badge>
                      </td>
                      <td className='py-3 pr-4 font-medium tabular-nums'>
                        {formatAmount(s.amount, s.currency)}
                      </td>
                      <td className='py-3 pr-4 text-muted-foreground'>
                        {s.orderId || s.description || (
                          <span className='font-mono text-[11px]'>
                            {s.sessionId.slice(0, 12)}…
                          </span>
                        )}
                      </td>
                      <td className='py-3 pr-4 text-muted-foreground'>
                        {s.source === 'PAYMENT_LINK' ? 'Link' : 'Store API'}
                      </td>
                      <td className='py-3 pr-4 font-mono text-[11px] text-muted-foreground'>
                        {s.matchedTransactionId
                          ? `${s.matchedProvider || ''} · ${s.matchedTransactionId}`
                          : '—'}
                      </td>
                      <td className='py-3 text-right'>
                        <div className='inline-flex items-center gap-1'>
                          <Button
                            type='button'
                            variant='ghost'
                            size='sm'
                            onClick={() => copyUrl(s.sessionId, s.checkoutUrl)}
                          >
                            {copiedId === s.sessionId ? (
                              <Check className='h-3.5 w-3.5 text-primary' />
                            ) : (
                              <Copy className='h-3.5 w-3.5' />
                            )}
                          </Button>
                          <Button asChild variant='ghost' size='sm'>
                            <a
                              href={s.checkoutUrl}
                              target='_blank'
                              rel='noopener noreferrer'
                              aria-label='Open checkout link'
                            >
                              <ExternalLink className='h-3.5 w-3.5' />
                            </a>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
