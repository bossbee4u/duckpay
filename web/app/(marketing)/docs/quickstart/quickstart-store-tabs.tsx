'use client'

import { useState } from 'react'
import { Bot, Check, Code2, Copy, ShoppingBag, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Brand } from '@/config/brand'
import {
  AGENT_PRESETS,
  buildAgentSetupPrompt,
  type AgentPresetId,
} from '@/lib/duckpay-agent-prompt'

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL || `${Brand.apiUrl}/api/v1`

const HOSTED_CHECKOUT_SNIPPET = `// 1. Create a Hosted Checkout Session on your server (easiest — no checkout UI needed)
const res = await fetch('${API_BASE}/checkout/sessions', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': \`Bearer \${process.env.DUCKPAY_API_KEY}\`, // starts with ${Brand.apiKeyPrefix}
    'Idempotency-Key': \`order-\${orderId}\`,
  },
  body: JSON.stringify({
    amount: orderTotal,          // e.g. 1500
    currency: 'PKR',
    orderId: String(orderId),
    description: \`Order #\${orderId}\`,
    metadata: { orderId: String(orderId) },
    successUrl: \`https://yourstore.com/orders/\${orderId}/confirmed\`,
  }),
})

const { sessionId, checkoutUrl } = await res.json()
// Redirect buyer to checkoutUrl (e.g. https://.../pay/cs_...)

// 2. Confirm paid status server-side on your thank-you page (never trust redirect alone)
const statusRes = await fetch(\`${API_BASE}/checkout/sessions/\${sessionId}\`, {
  headers: { 'Authorization': \`Bearer \${process.env.DUCKPAY_API_KEY}\` },
})
const session = await statusRes.json()
if (session.status === 'PAID' && session.amount === orderTotal) {
  await markOrderAsPaid(orderId, session.matchedTransactionId)
}`

const NODE_VERIFY_SNIPPET = `// 1. Check payment by Transaction ID + Amount (run this on your server)
const res = await fetch('${API_BASE}/payments/verify', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-api-key': process.env.DUCKPAY_API_KEY, // starts with ${Brand.apiKeyPrefix}
  },
  body: JSON.stringify({
    transactionId: customerTxId, // e.g. "9876543210"
    amount: orderTotal,          // e.g. 1500
    provider: 'easypaisa',       // optional: easypaisa, jazzcash, sadapay, nayapay...
  }),
})

const data = await res.json()

if (data.verified) {
  // Save data.transaction.txDocId on the order so this payment cannot be used twice
  await markOrderAsPaid(orderId, data.transaction.txDocId)
}`

const FALLBACK_VERIFY_SNIPPET = `// Backup check: when the buyer's app shows a different Transaction ID
const res = await fetch('${API_BASE}/payments/verify', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-api-key': process.env.DUCKPAY_API_KEY,
  },
  body: JSON.stringify({
    amount: 1500,
    senderName: 'Ali Khan',
    date: new Date().toISOString(), // time of the order
    windowMinutes: 60,              // look within 60 minutes
  }),
})`

const PHP_VERIFY_SNIPPET = `<?php
// Check payment from your PHP / Laravel backend
$ch = curl_init('${API_BASE}/payments/verify');
curl_setopt_array($ch, [
  CURLOPT_POST => true,
  CURLOPT_RETURNTRANSFER => true,
  CURLOPT_HTTPHEADER => [
    'Content-Type: application/json',
    'x-api-key: ' . getenv('DUCKPAY_API_KEY'),
  ],
  CURLOPT_POSTFIELDS => json_encode([
    'transactionId' => $customerTxId,
    'amount' => $orderTotal,
    'provider' => 'easypaisa',
  ]),
]);

$data = json_decode(curl_exec($ch), true);
if (!empty($data['verified'])) {
  // Save $data['transaction']['txDocId'] on the order so it cannot be reused
}`

const PYTHON_VERIFY_SNIPPET = `import os, requests

res = requests.post(
    "${API_BASE}/payments/verify",
    headers={"x-api-key": os.environ["DUCKPAY_API_KEY"]},
    json={
        "transactionId": customer_tx_id,
        "amount": order_total,
        "provider": "easypaisa",
    },
    timeout=10,
)
data = res.json()

if data.get("verified"):
    # Save data["transaction"]["txDocId"] on the order so it cannot be reused
    mark_order_as_paid(order_id, data["transaction"]["txDocId"])`

const VERIFY_RESPONSE_SNIPPET = `{
  "verified": true,
  "readOnly": true,
  "matchType": "exact_trx_id_amount",
  "transaction": {
    "txDocId": "easypaisa_9876543210",
    "provider": "easypaisa",
    "transactionId": "9876543210",
    "amount": 1500,
    "currency": "PKR",
    "senderName": "Ali Khan",
    "status": "PARSED",
    "postedAt": "2026-12-30T17:00:35.208Z"
  }
}`

const INSTANT_ALERT_SNIPPET = `// Optional: receive instant payment alerts at your store URL
import crypto from 'node:crypto'

export function isFromDuckPay(rawBody, signatureHeader, secret) {
  if (!signatureHeader) return false
  const parts = Object.fromEntries(
    signatureHeader.split(',').map((p) => p.trim().split('='))
  )
  const timestamp = Number(parts.t)
  const given = String(parts.v1 || '')
  if (!Number.isFinite(timestamp) || !given) return false

  // Reject old requests (older than 5 minutes)
  if (Math.abs(Date.now() / 1000 - timestamp) > 300) return false

  const expected = crypto
    .createHmac('sha256', secret)
    .update(\`\${timestamp}.\${rawBody}\`)
    .digest('hex')

  return (
    given.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected))
  )
}`

function CodeBlock({
  code,
  label,
}: {
  code: string
  label: string
}) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <div className='relative'>
      <Button
        type='button'
        variant='outline'
        size='sm'
        onClick={handleCopy}
        aria-label={`Copy ${label}`}
        className='absolute right-3 top-3 h-7 px-2.5 text-xs'
      >
        {copied ? (
          <>
            <Check className='mr-1 h-3.5 w-3.5' />
            Copied
          </>
        ) : (
          <>
            <Copy className='mr-1 h-3.5 w-3.5' />
            Copy
          </>
        )}
      </Button>
      <pre className='overflow-x-auto rounded-lg border border-border bg-shell p-4 pr-24 font-mono text-xs leading-relaxed'>
        <code>{code}</code>
      </pre>
    </div>
  )
}

export function QuickstartStoreTabs() {
  const [agent, setAgent] = useState<AgentPresetId>('antigravity')
  const [copiedPrompt, setCopiedPrompt] = useState(false)

  const prompt = buildAgentSetupPrompt({ agent, includeWebhook: false })

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(prompt)
      setCopiedPrompt(true)
      setTimeout(() => setCopiedPrompt(false), 2000)
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <Tabs defaultValue='ai' className='w-full'>
      <TabsList className='grid h-auto w-full grid-cols-2 gap-1 p-1 sm:grid-cols-4'>
        <TabsTrigger value='ai' className='gap-1.5 py-2 text-xs sm:text-sm'>
          <Bot className='h-3.5 w-3.5' />
          AI Helper (Easiest)
        </TabsTrigger>
        <TabsTrigger value='code' className='gap-1.5 py-2 text-xs sm:text-sm'>
          <Code2 className='h-3.5 w-3.5' />
          Custom Website
        </TabsTrigger>
        <TabsTrigger value='alerts' className='gap-1.5 py-2 text-xs sm:text-sm'>
          <Zap className='h-3.5 w-3.5' />
          Auto Alerts
        </TabsTrigger>
        <TabsTrigger value='platforms' className='gap-1.5 py-2 text-xs sm:text-sm'>
          <ShoppingBag className='h-3.5 w-3.5' />
          Shopify / WP
        </TabsTrigger>
      </TabsList>

      <TabsContent value='ai' className='mt-5 space-y-4'>
        <div className='rounded-xl border border-border bg-card p-5 sm:p-6'>
          <h3 className='text-base font-semibold'>
            Let your AI coding tool set up your store for you
          </h3>
          <p className='mt-1.5 text-sm text-muted-foreground'>
            If you build your store with Cursor, Antigravity, Claude Code, or
            Codex, copy the prompt below and paste it into your project. It
            will add the checkout instructions, the Transaction ID box, and the
            automatic payment check for you.
          </p>

          <div className='mt-4 flex flex-wrap items-center justify-between gap-3'>
            <div className='flex flex-wrap gap-1.5'>
              {AGENT_PRESETS.map((preset) => (
                <Button
                  key={preset.id}
                  type='button'
                  size='sm'
                  variant={agent === preset.id ? 'default' : 'outline'}
                  onClick={() => setAgent(preset.id)}
                  className='h-8 text-xs'
                >
                  {preset.label}
                </Button>
              ))}
            </div>
            <Button type='button' size='sm' onClick={handleCopyPrompt}>
              {copiedPrompt ? (
                <>
                  <Check className='mr-1.5 h-4 w-4' />
                  Prompt copied
                </>
              ) : (
                <>
                  <Copy className='mr-1.5 h-4 w-4' />
                  Copy setup prompt
                </>
              )}
            </Button>
          </div>

          <ol className='mt-4 list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground'>
            <li>
              Copy your Store API key from{' '}
              <strong className='font-medium text-foreground'>
                Dashboard → API Keys
              </strong>{' '}
              (it starts with{' '}
              <code className='rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground'>
                {Brand.apiKeyPrefix}
              </code>
              ).
            </li>
            <li>Paste the setup prompt into your AI tool.</li>
            <li>
              Add your key as{' '}
              <code className='rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground'>
                DUCKPAY_API_KEY
              </code>{' '}
              in your store&apos;s settings and test with a Rs. 1 order.
            </li>
          </ol>
        </div>
      </TabsContent>

      <TabsContent value='code' className='mt-5 space-y-4'>
        <div className='rounded-xl border border-border bg-card p-5 sm:p-6'>
          <h3 className='text-base font-semibold'>
            Check a payment from your store&apos;s server
          </h3>
          <p className='mt-1.5 text-sm text-muted-foreground'>
            After your customer sends money and types their Transaction ID on
            your checkout page, your server sends that ID and order amount to{' '}
            {Brand.name}. Always keep your API key on your server (never in
            browser code).
          </p>

          <Tabs defaultValue='hosted' className='mt-4'>
            <TabsList className='flex-wrap h-auto'>
              <TabsTrigger value='hosted'>Hosted Checkout (Easiest)</TabsTrigger>
              <TabsTrigger value='node'>Node.js / Next.js</TabsTrigger>
              <TabsTrigger value='php'>PHP / Laravel</TabsTrigger>
              <TabsTrigger value='python'>Python</TabsTrigger>
              <TabsTrigger value='fallback'>Backup Match</TabsTrigger>
              <TabsTrigger value='response'>Reply Format</TabsTrigger>
            </TabsList>

            <TabsContent value='hosted' className='mt-3 space-y-2'>
              <p className='text-xs text-muted-foreground'>
                Configure your receiving wallets once in{' '}
                <strong className='font-medium text-foreground'>
                  Dashboard → Store Checkout
                </strong>
                , then create a session from your server and redirect the buyer.
                DuckPay handles wallet instructions, 30s auto-retry, and
                double-spend protection automatically.
              </p>
              <CodeBlock
                code={HOSTED_CHECKOUT_SNIPPET}
                label='Hosted Checkout example'
              />
            </TabsContent>

            <TabsContent value='node' className='mt-3'>
              <CodeBlock code={NODE_VERIFY_SNIPPET} label='Node.js example' />
            </TabsContent>

            <TabsContent value='php' className='mt-3'>
              <CodeBlock code={PHP_VERIFY_SNIPPET} label='PHP example' />
            </TabsContent>

            <TabsContent value='python' className='mt-3'>
              <CodeBlock code={PYTHON_VERIFY_SNIPPET} label='Python example' />
            </TabsContent>

            <TabsContent value='fallback' className='mt-3 space-y-2'>
              <p className='text-xs text-muted-foreground'>
                Some banking apps show a different Transaction ID to the sender
                than to you. In that case, you can check using the amount,
                sender&apos;s name, and order time instead:
              </p>
              <CodeBlock
                code={FALLBACK_VERIFY_SNIPPET}
                label='backup match example'
              />
            </TabsContent>

            <TabsContent value='response' className='mt-3 space-y-2'>
              <p className='text-xs text-muted-foreground'>
                When the payment matches, {Brand.name} replies with{' '}
                <code className='font-mono text-foreground'>
                  &quot;verified&quot;: true
                </code>
                . Save{' '}
                <code className='font-mono text-foreground'>
                  transaction.txDocId
                </code>{' '}
                on the order in your database so the same payment can never be
                used for two orders.
              </p>
              <CodeBlock
                code={VERIFY_RESPONSE_SNIPPET}
                label='reply format'
              />
            </TabsContent>
          </Tabs>
        </div>
      </TabsContent>

      <TabsContent value='alerts' className='mt-5 space-y-4'>
        <div className='rounded-xl border border-border bg-card p-5 sm:p-6'>
          <h3 className='text-base font-semibold'>
            Optional: get instant alerts sent to your store
          </h3>
          <p className='mt-1.5 text-sm text-muted-foreground'>
            Subscribe to{' '}
            <code className='rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground'>
              checkout.session.completed
            </code>{' '}
            (for Hosted Checkout) or{' '}
            <code className='rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground'>
              payment.captured
            </code>{' '}
            (for custom checkout) under{' '}
            <strong className='font-medium text-foreground'>
              Dashboard → API Keys
            </strong>
            .
          </p>
          <p className='mt-2 text-sm text-muted-foreground'>
            Each alert includes a secret check header (
            <code className='rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground'>
              {Brand.webhookHeaders.signature}
            </code>
            ) so your server can confirm the alert genuinely came from{' '}
            {Brand.name}:
          </p>
          <div className='mt-4'>
            <CodeBlock
              code={INSTANT_ALERT_SNIPPET}
              label='instant alert verification example'
            />
          </div>
        </div>
      </TabsContent>

      <TabsContent value='platforms' className='mt-5 space-y-4'>
        <div className='rounded-xl border border-border bg-card p-5 sm:p-6 space-y-3'>
          <h3 className='text-base font-semibold'>
            Using WooCommerce, Shopify, or a store developer?
          </h3>
          <p className='text-sm text-muted-foreground'>
            {Brand.name} works with any store that can send a simple web request
            when a customer submits their payment details:
          </p>
          <ul className='list-disc space-y-2 pl-5 text-sm text-muted-foreground'>
            <li>
              <strong className='font-medium text-foreground'>
                Custom websites (Next.js, Laravel, Django, Node, PHP):
              </strong>{' '}
              Ready today — use the <strong>AI Helper</strong> or{' '}
              <strong>Custom Website</strong> tab above.
            </li>
            <li>
              <strong className='font-medium text-foreground'>
                WooCommerce / WordPress:
              </strong>{' '}
              A developer can connect {Brand.name} in ~20 lines of PHP (see the{' '}
              <strong>PHP / Laravel</strong> tab) by adding a Transaction ID
              field to your bank/wallet transfer checkout method.
            </li>
            <li>
              <strong className='font-medium text-foreground'>
                Working with a developer?
              </strong>{' '}
              Just send them this page and your Store API key from{' '}
              <strong className='font-medium text-foreground'>
                Dashboard → API Keys
              </strong>
              . Your Store API key is read-only — it can only check payments and
              cannot change anything in your account.
            </li>
          </ul>
        </div>
      </TabsContent>
    </Tabs>
  )
}
