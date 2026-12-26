'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  CheckCircle2,
  Code2,
  Lock,
  RefreshCw,
  Search,
  Send,
  Wallet,
} from 'lucide-react'
import PageHeader from '@/components/shared/page-header'
import { CopyButton } from '@/components/shared/copy-button'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useToast } from '@/hooks/use-toast'
import {
  usePaymentTransactions,
  useSendTestPaymentWebhook,
  type PaymentStatus,
  type PaymentTransaction,
} from '@/lib/api/duckpay'
import { apiErrorMessage } from '@/lib/utils/errorHandler'

const STATUS_BADGE: Record<
  PaymentStatus,
  { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }
> = {
  PARSED: { label: 'Parsed', variant: 'secondary' },
  CLOUD_PARSED: { label: 'Cloud Parsed', variant: 'secondary' },
  NEEDS_CLOUD_PARSE: { label: 'Needs Review', variant: 'outline' },
  QUOTA_LOCKED: { label: 'Quota Locked', variant: 'destructive' },
  CLAIMED: { label: 'Verified (Legacy)', variant: 'default' },
}

const PROVIDERS = [
  'easypaisa',
  'jazzcash',
  'sadapay',
  'nayapay',
  'hbl',
  'mcb',
  'alfalah',
  'meezan',
]

export default function PaymentsPage() {
  const { toast } = useToast()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<PaymentStatus | ''>('')
  const [provider, setProvider] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<PaymentTransaction | null>(null)

  const { data, isLoading, isFetching, refetch, error } = usePaymentTransactions({
    search,
    status,
    provider,
    page,
    limit: 20,
  })
  const testWebhook = useSendTestPaymentWebhook()

  const items = data?.items ?? []
  const total = data?.total ?? 0
  const quotaLockedCount = data?.quotaLockedCount ?? 0
  const totalPages = Math.max(1, Math.ceil(total / 20))

  const handleTestWebhook = () => {
    testWebhook.mutate(undefined, {
      onSuccess: (res) => {
        toast({
          title: 'Test webhook queued',
          description:
            res.enqueued > 0
              ? `Dispatched payment.test to ${res.enqueued} endpoint(s).`
              : 'No active webhook subscribed to payment.test yet.',
        })
      },
      onError: (err) => {
        toast({
          title: 'Failed to send test webhook',
          description: apiErrorMessage(err),
          variant: 'destructive',
        })
      },
    })
  }

  return (
    <div className='mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8'>
      <PageHeader
        title='Payments'
        description='Captured wallet and bank payment notifications exposed via read-only Store API & optional signed webhooks.'
        icon={Wallet}
        actions={
          <div className='flex flex-wrap items-center gap-2'>
            <Button
              variant='outline'
              size='sm'
              onClick={handleTestWebhook}
              disabled={testWebhook.isPending}
            >
              <Send className='mr-2 h-4 w-4' />
              Test Webhook
            </Button>
            <Button asChild size='sm'>
              <Link href='/dashboard/payments/api-guide'>
                <Code2 className='mr-2 h-4 w-4' />
                API Guide
              </Link>
            </Button>
          </div>
        }
      />

      {quotaLockedCount > 0 && (
        <Card className='mb-4 border-primary/40 bg-primary/5'>
          <CardContent className='flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between'>
            <div className='flex items-start gap-2.5'>
              <Lock className='mt-0.5 h-4 w-4 shrink-0 text-primary' />
              <div className='text-sm'>
                <p className='font-medium'>
                  {quotaLockedCount} locked payment
                  {quotaLockedCount === 1 ? '' : 's'} waiting
                </p>
                <p className='text-xs text-muted-foreground'>
                  Free accounts capture up to 50 unlocked payments/month. Activate a Pro license to unlock these records instantly.
                </p>
              </div>
            </div>
            <Button asChild size='sm'>
              <Link href='/dashboard/account/billing'>Activate Pro License</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      <Card className='mb-4'>
        <CardContent className='flex flex-col gap-3 p-4 sm:flex-row sm:items-center'>
          <div className='relative flex-1'>
            <Search className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
            <Input
              placeholder='Search transaction ID, sender, or message…'
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              className='pl-9'
            />
          </div>
          <Select
            value={status || 'ALL'}
            onValueChange={(v) => {
              setStatus(v === 'ALL' ? '' : (v as PaymentStatus))
              setPage(1)
            }}
          >
            <SelectTrigger className='w-full sm:w-44'>
              <SelectValue placeholder='All statuses' />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='ALL'>All statuses</SelectItem>
              <SelectItem value='PARSED'>Parsed</SelectItem>
              <SelectItem value='CLOUD_PARSED'>Cloud Parsed</SelectItem>
              <SelectItem value='NEEDS_CLOUD_PARSE'>Needs Review</SelectItem>
              <SelectItem value='QUOTA_LOCKED'>Quota Locked</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={provider || 'ALL'}
            onValueChange={(v) => {
              setProvider(v === 'ALL' ? '' : v)
              setPage(1)
            }}
          >
            <SelectTrigger className='w-full sm:w-40'>
              <SelectValue placeholder='All wallets' />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='ALL'>All wallets</SelectItem>
              {PROVIDERS.map((p) => (
                <SelectItem key={p} value={p} className='capitalize'>
                  {p}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant='outline'
            size='icon'
            onClick={() => void refetch()}
            disabled={isFetching}
            aria-label='Refresh transactions'
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className='p-0'>
          {error ? (
            <div className='p-8 text-center text-sm text-destructive'>
              {apiErrorMessage(error) || 'Failed to load payment transactions.'}
            </div>
          ) : isLoading ? (
            <div className='p-8 text-center text-sm text-muted-foreground'>
              Loading transactions…
            </div>
          ) : items.length === 0 ? (
            <div className='p-10 text-center'>
              <CheckCircle2 className='mx-auto mb-2 h-8 w-8 text-muted-foreground' />
              <p className='text-sm font-medium'>No captured payments yet</p>
              <p className='mt-1 text-xs text-muted-foreground'>
                Pair an Android collector device and enable wallet notifications to start capturing payments.
              </p>
            </div>
          ) : (
            <div className='overflow-x-auto'>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Provider</TableHead>
                    <TableHead>Transaction ID</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Sender</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Captured</TableHead>
                    <TableHead className='text-right'>Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((tx) => {
                    const badge = STATUS_BADGE[tx.status] ?? {
                      label: tx.status,
                      variant: 'outline' as const,
                    }
                    const locked = tx.status === 'QUOTA_LOCKED'
                    return (
                      <TableRow key={tx._id} className={locked ? 'opacity-75' : ''}>
                        <TableCell className='font-medium capitalize'>
                          {tx.provider}
                        </TableCell>
                        <TableCell>
                          <div className='flex items-center gap-1 font-mono text-xs'>
                            <span>{locked ? '••••••••' : tx.transactionId}</span>
                            {!locked && (
                              <CopyButton
                                value={tx.transactionId}
                                label='Transaction ID'
                                className='h-6 w-6'
                              />
                            )}
                          </div>
                        </TableCell>
                        <TableCell className='tabular-nums'>
                          {locked
                            ? 'Locked'
                            : tx.amount !== null && tx.amount !== undefined
                              ? `${tx.currency} ${tx.amount.toLocaleString()}`
                              : '—'}
                        </TableCell>
                        <TableCell>{tx.senderName || '—'}</TableCell>
                        <TableCell>
                          <Badge variant={badge.variant}>{badge.label}</Badge>
                        </TableCell>
                        <TableCell className='text-xs text-muted-foreground'>
                          {new Date(tx.postedAt).toLocaleString()}
                        </TableCell>
                        <TableCell className='text-right'>
                          <Button
                            variant='ghost'
                            size='sm'
                            onClick={() => setSelected(tx)}
                          >
                            {locked ? 'Unlock' : 'Inspect'}
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          {totalPages > 1 && (
            <div className='flex items-center justify-between border-t px-4 py-3 text-xs text-muted-foreground'>
              <span>
                Page {page} of {totalPages} ({total} total)
              </span>
              <div className='flex gap-2'>
                <Button
                  variant='outline'
                  size='sm'
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant='outline'
                  size='sm'
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle className='capitalize'>
              {selected?.provider} Payment Details
            </DialogTitle>
            <DialogDescription className='font-mono text-xs'>
              {selected?.status === 'QUOTA_LOCKED'
                ? 'Locked until Pro license is activated'
                : selected?.txDocId}
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className='space-y-3 text-sm'>
              <div className='grid grid-cols-2 gap-2 rounded-lg border bg-muted/40 p-3'>
                <div>
                  <p className='text-xs text-muted-foreground'>Amount</p>
                  <p className='font-medium'>
                    {selected.status === 'QUOTA_LOCKED'
                      ? 'Locked'
                      : selected.amount !== null
                        ? `${selected.currency} ${selected.amount.toLocaleString()}`
                        : 'Unparsed'}
                  </p>
                </div>
                <div>
                  <p className='text-xs text-muted-foreground'>Status</p>
                  <p className='font-medium'>{selected.status}</p>
                </div>
                <div>
                  <p className='text-xs text-muted-foreground'>Sender</p>
                  <p>{selected.senderName || '—'}</p>
                </div>
                <div>
                  <p className='text-xs text-muted-foreground'>Webhook</p>
                  <p>
                    {selected.webhookDispatchedAt ? 'Dispatched' : 'Not sent'}
                  </p>
                </div>
              </div>
              <div>
                <p className='mb-1 text-xs font-medium text-muted-foreground'>
                  Raw Notification
                </p>
                <pre className='max-h-48 overflow-auto whitespace-pre-wrap rounded-lg border bg-muted/40 p-3 font-mono text-xs'>
                  {selected.rawTitle ? `${selected.rawTitle}\n` : ''}
                  {selected.rawText}
                </pre>
              </div>
              {selected.status === 'QUOTA_LOCKED' && (
                <Button asChild className='w-full'>
                  <Link href='/dashboard/account/billing'>
                    Activate Pro License to Unlock
                  </Link>
                </Button>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
