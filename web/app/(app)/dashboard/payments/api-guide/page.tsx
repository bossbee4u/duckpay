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

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL || `${Brand.apiUrl}/api/v1`

const VERIFY_CURL = `curl -X POST "${API_BASE}/payments/verify" \\
  -H "x-api-key: dp_live_sec_YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "transactionId": "9876543210",
    "provider": "easypaisa",
    "amount": 1500,
    "orderId": "ORDER-1042"
  }'`

const CHECK_CURL = `curl "${API_BASE}/payments/check?transactionId=9876543210&provider=easypaisa" \\
  -H "x-api-key: dp_live_sec_YOUR_KEY"`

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
        description='Verify and claim captured payments atomically, or validate signed outbound webhooks.'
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

      <SnippetCard
        title='Atomic Verify & Claim (POST /payments/verify)'
        description='Returns 200 on first claim, 409 if already claimed (double-spend protected), 404 if not found, or 422 on amount mismatch / quota limit.'
        code={VERIFY_CURL}
      />

      <SnippetCard
        title='Read-Only Status Check (GET /payments/check)'
        description='Inspect payment status without marking it claimed.'
        code={CHECK_CURL}
      />

      <SnippetCard
        title='Verify HMAC-SHA256 Webhook Signature'
        description={`Validate ${Brand.webhookHeaders.signature} and ${Brand.webhookHeaders.timestamp} on payment.captured webhooks.`}
        code={HMAC_NODE}
      />
    </div>
  )
}
