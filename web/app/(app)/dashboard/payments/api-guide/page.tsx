'use client'

import Link from 'next/link'
import { ArrowLeft, Code2 } from 'lucide-react'
import PageHeader from '@/components/shared/page-header'
import { CopyButton } from '@/components/shared/copy-button'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Brand } from '@/config/brand'
import { AgentSetupPromptCard } from '../../(components)/get-started/agent-setup-prompt'

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL || `${Brand.apiUrl}/api/v1`

const VERIFY_TXID_CURL = `curl -X POST "${API_BASE}/payments/verify" \\
  -H "x-api-key: dp_live_sec_YOUR_READ_ONLY_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "transactionId": "9876543210",
    "amount": 1500,
    "provider": "easypaisa"
  }'`

const VERIFY_FALLBACK_CURL = `# Also works when sender and receiver wallet apps show different TxIDs
curl -X POST "${API_BASE}/payments/verify" \\
  -H "x-api-key: dp_live_sec_YOUR_READ_ONLY_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "amount": 1500,
    "senderName": "Ali Khan",
    "date": "2026-12-26T10:15:00Z",
    "windowMinutes": 60
  }'`

const LIST_CURL = `curl "${API_BASE}/payments/store/transactions?provider=easypaisa&page=1&limit=20" \\
  -H "x-api-key: dp_live_sec_YOUR_READ_ONLY_KEY"`

const HMAC_NODE = `import crypto from 'node:crypto'

export function verifyDuckPayWebhook(rawBody, headers, signingSecret) {
  const timestamp = headers['x-duckpay-timestamp']
  const signatureHeader = headers['x-duckpay-signature'] // "t=...,v1=..."
  if (!timestamp || !signatureHeader) return false

  const v1 = signatureHeader
    .split(',')
    .find((part) => part.startsWith('v1='))
    ?.slice(3)
  if (!v1) return false

  const expected = crypto
    .createHmac('sha256', signingSecret)
    .update(\`\${timestamp}.\${rawBody}\`)
    .digest('hex')

  return crypto.timingSafeEqual(
    Buffer.from(v1, 'hex'),
    Buffer.from(expected, 'hex')
  )
}`

function SnippetCard({
  title,
  description,
  code,
}: {
  title: string
  description: string
  code: string
}) {
  return (
    <Card>
      <CardHeader className='flex flex-row items-start justify-between gap-2'>
        <div>
          <CardTitle className='text-base'>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <CopyButton value={code} label={title} />
      </CardHeader>
      <CardContent>
        <pre className='overflow-x-auto rounded-lg border bg-muted/40 p-4 font-mono text-xs leading-relaxed'>
          {code}
        </pre>
      </CardContent>
    </Card>
  )
}

export default function PaymentsApiGuidePage() {
  return (
    <div className='mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 lg:px-8'>
      <PageHeader
        title='Payments API Guide'
        description='Strictly read-only multi-signal verification for your store + optional HMAC-SHA256 webhook verification.'
        icon={Code2}
        actions={
          <Button asChild variant='outline' size='sm'>
            <Link href='/dashboard/payments'>
              <ArrowLeft className='mr-2 h-4 w-4' />
              Back to Payments
            </Link>
          </Button>
        }
      />

      <AgentSetupPromptCard />

      <SnippetCard
        title='Key Separation (Least Privilege)'
        description='Store API keys (dp_live_sec_*) are strictly read-only for verification. Device keys (dp_dev_*) are created separately for Android phones and can only ingest notifications — never read your transactions.'
        code={`# Read-only Store Verification (backend only — never expose in browser)
x-api-key: dp_live_sec_...   -> GET/POST /payments/verify, GET /payments/check, GET /payments/store/transactions

# Android Collector Device (linked phone only)
x-api-key: dp_dev_...        -> POST /payments/ingest, POST /payments/heartbeat, GET /payments/parser-rules`}
      />

      <SnippetCard
        title='Verify by Transaction ID + Amount (Read-Only)'
        description='Returns { verified: true, readOnly: true, matchType: "exact_trx_id_amount", transaction }. Never mutates status — track used txDocId inside your own store DB.'
        code={VERIFY_TXID_CURL}
      />

      <SnippetCard
        title='Fallback: Verify by Amount + Sender Name + Date/Time'
        description='Handles cases where sender and receiver wallet apps generate different TxIDs. Returns matchType: "amount_name_time".'
        code={VERIFY_FALLBACK_CURL}
      />

      <SnippetCard
        title='List Verified Transactions (Read-Only)'
        description='Paginated read-only lookup for reconciliation. QUOTA_LOCKED items are excluded.'
        code={LIST_CURL}
      />

      <SnippetCard
        title='Optional: Verify HMAC-SHA256 Webhook Signature'
        description={`If you enable webhooks, validate ${Brand.webhookHeaders.signature} and ${Brand.webhookHeaders.timestamp} on payment.captured events.`}
        code={HMAC_NODE}
      />
    </div>
  )
}
