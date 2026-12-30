import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { Brand } from '@/config/brand'
import { Routes } from '@/config/routes'
import { Button } from '@/components/ui/button'

export const metadata: Metadata = {
  title: `Quick Start — ${Brand.name} API & Webhooks`,
  description: `Verify wallet and bank payments using ${Brand.name}'s read-only API and optional HMAC-SHA256 webhooks.`,
}

const verifySnippet = `curl -X GET "${Brand.apiUrl}/api/v1/payments/verify?transactionId=TX123456&amount=1500" \\
  -H "x-api-key: dp_live_sec_YOUR_READ_ONLY_KEY"`

const fallbackSnippet = `curl -X POST "${Brand.apiUrl}/api/v1/payments/verify" \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: dp_live_sec_YOUR_READ_ONLY_KEY" \\
  -d '{
    "amount": 1500,
    "senderName": "Ali Khan",
    "windowMinutes": 30
  }'`

const webhookSnippet = `import crypto from 'crypto'

export function verifyDuckPaySignature(rawBody: string, headers: Headers, secret: string) {
  const timestamp = headers.get('${Brand.webhookHeaders.timestamp}') ?? ''
  const signature = headers.get('${Brand.webhookHeaders.signature}') ?? ''
  const expected = crypto
    .createHmac('sha256', secret)
    .update(\`\${timestamp}.\${rawBody}\`)
    .digest('hex')

  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
}`

export default function QuickstartPage() {
  return (
    <div className='mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8'>
      <p className='label-mono'>Quick start</p>
      <h1 className='mt-2 text-3xl font-semibold tracking-tight sm:text-4xl'>
        Integrate {Brand.name} in minutes
      </h1>
      <p className='mt-3 text-base text-muted-foreground'>
        {Brand.name} separates credentials by purpose: use a{' '}
        <code className='rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground'>
          dp_live_sec_*
        </code>{' '}
        read-only key on your server, and a{' '}
        <code className='rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground'>
          dp_dev_*
        </code>{' '}
        ingest key on your Android phone.
      </p>

      <section className='mt-10 space-y-8'>
        <div className='rounded-xl border border-border bg-card p-6'>
          <span className='label-mono num text-primary'>01</span>
          <h2 className='mt-1.5 text-lg font-semibold'>
            Verify by exact TxID & amount (read-only)
          </h2>
          <p className='mt-1 text-sm text-muted-foreground'>
            Returns <code className='font-mono text-xs'>verified: true</code>{' '}
            with match method{' '}
            <code className='font-mono text-xs'>exact_trx_id_amount</code>. Your
            store handles order deduplication in its own database.
          </p>
          <pre className='mt-4 overflow-x-auto rounded-lg border border-border bg-shell p-4 font-mono text-xs leading-relaxed'>
            <code>{verifySnippet}</code>
          </pre>
        </div>

        <div className='rounded-xl border border-border bg-card p-6'>
          <span className='label-mono num text-primary'>02</span>
          <h2 className='mt-1.5 text-lg font-semibold'>
            Fallback match by amount, sender & time window
          </h2>
          <p className='mt-1 text-sm text-muted-foreground'>
            Useful when sender and receiver banking apps format transaction IDs
            differently. Returns match method{' '}
            <code className='font-mono text-xs'>amount_name_time</code>.
          </p>
          <pre className='mt-4 overflow-x-auto rounded-lg border border-border bg-shell p-4 font-mono text-xs leading-relaxed'>
            <code>{fallbackSnippet}</code>
          </pre>
        </div>

        <div className='rounded-xl border border-border bg-card p-6'>
          <span className='label-mono num text-primary'>03</span>
          <h2 className='mt-1.5 text-lg font-semibold'>
            Optional dual-side HMAC webhooks
          </h2>
          <p className='mt-1 text-sm text-muted-foreground'>
            Subscribe to{' '}
            <code className='font-mono text-xs'>payment.captured</code> in your
            dashboard and verify every request using{' '}
            <code className='font-mono text-xs'>
              {Brand.webhookHeaders.signature}
            </code>{' '}
            and{' '}
            <code className='font-mono text-xs'>
              {Brand.webhookHeaders.timestamp}
            </code>
            .
          </p>
          <pre className='mt-4 overflow-x-auto rounded-lg border border-border bg-shell p-4 font-mono text-xs leading-relaxed'>
            <code>{webhookSnippet}</code>
          </pre>
        </div>
      </section>

      <div className='mt-10 flex flex-wrap gap-3'>
        <Button asChild>
          <Link href={Routes.register}>
            Create free account
            <ArrowRight className='ml-2 h-4 w-4' />
          </Link>
        </Button>
        <Button asChild variant='outline'>
          <Link href={Routes.downloadAndroidApp}>Download Android app</Link>
        </Button>
      </div>
    </div>
  )
}
