'use client'

import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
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
  -H "x-api-key: ${Brand.apiKeyPrefix}YOUR_READ_ONLY_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "transactionId": "9876543210",
    "amount": 1500,
    "provider": "easypaisa"
  }'`

const VERIFY_FALLBACK_CURL = `# Also works when sender and receiver wallet apps show different Transaction IDs
curl -X POST "${API_BASE}/payments/verify" \\
  -H "x-api-key: ${Brand.apiKeyPrefix}YOUR_READ_ONLY_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "amount": 1500,
    "senderName": "Ali Khan",
    "date": "2026-12-26T10:15:00Z",
    "windowMinutes": 60
  }'`

const LIST_CURL = `curl "${API_BASE}/payments/store/transactions?provider=easypaisa&page=1&limit=20" \\
  -H "x-api-key: ${Brand.apiKeyPrefix}YOUR_READ_ONLY_KEY"`

const VERIFY_ALERT_NODE = `import crypto from 'node:crypto'

export function isFromDuckPay(rawBody, headers, signingSecret) {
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

  return (
    v1.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(v1, 'hex'), Buffer.from(expected, 'hex'))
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
    <div className='flex-1 p-4 sm:p-6 md:p-8'>
      <div className='max-w-4xl space-y-6'>
        <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
          <div className='space-y-0.5'>
            <h2 className='text-xl font-medium tracking-tight md:text-2xl'>
              Store Connection Guide
            </h2>
            <p className='text-sm text-muted-foreground'>
              Verify payments from your server or use Hosted Checkout.
            </p>
          </div>
          <Button
            asChild
            variant='outline'
            size='sm'
            className='self-start sm:self-auto'
          >
            <Link href='/dashboard/payments'>
              <ArrowLeft className='mr-2 h-4 w-4' />
              Back to Payments
            </Link>
          </Button>
        </div>

      <AgentSetupPromptCard />

      <SnippetCard
        title='How your Store API key stays safe'
        description={`Store API keys (${Brand.apiKeyPrefix}*) are read-only — they can only check if a payment arrived. Your Android phone pairs automatically with a 6-character code, so you never have to manage phone keys manually.`}
        code={`# Read-only Store Key (use on your server only — never in browser code)
x-api-key: ${Brand.apiKeyPrefix}... -> GET/POST /payments/verify, GET /payments/check, GET /payments/store/transactions`}
      />

      <SnippetCard
        title='Check by Transaction ID + Amount'
        description='Returns { verified: true, transaction } when a matching payment is found. Save transaction.txDocId on the order in your store so the same payment cannot be used twice.'
        code={VERIFY_TXID_CURL}
      />

      <SnippetCard
        title='Backup Check: Amount + Sender Name + Time'
        description='Helpful when the sender and receiver banking apps show different Transaction IDs.'
        code={VERIFY_FALLBACK_CURL}
      />

      <SnippetCard
        title='List Recent Payments (Read-Only)'
        description='Fetch your recent captured payments from your server.'
        code={LIST_CURL}
      />

      <SnippetCard
        title='Optional: Check Automatic Store Alerts'
        description={`If you turn on automatic store alerts, check ${Brand.webhookHeaders.signature} to make sure the alert genuinely came from ${Brand.name}.`}
        code={VERIFY_ALERT_NODE}
      />
      </div>
    </div>
  )
}
