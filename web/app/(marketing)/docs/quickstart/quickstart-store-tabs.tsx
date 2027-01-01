'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  Check,
  Clock,
  Code2,
  Copy,
  Link2,
  MessageCircle,
  Send,
  ShoppingBag,
  Store,
  Terminal,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Brand } from '@/config/brand'
import {
  AGENT_PRESETS,
  buildAgentSetupPrompt,
  type AgentPresetId,
} from '@/lib/duckpay-agent-prompt'
import { cn } from '@/lib/utils'

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL || `${Brand.apiUrl}/api/v1`

type PersonaId = 'whatsapp' | 'telegram' | 'custom' | 'wordpress' | 'shopify'

const PERSONAS: ReadonlyArray<{
  id: PersonaId
  label: string
  subtitle: string
  icon: typeof MessageCircle
  badge?: string
  comingSoon?: boolean
}> = [
  {
    id: 'whatsapp',
    label: 'WhatsApp & Social',
    subtitle: 'No-code Fast Pay links',
    icon: MessageCircle,
    badge: 'No code',
  },
  {
    id: 'telegram',
    label: 'Telegram Bots',
    subtitle: 'Auto-deliver via bot',
    icon: Send,
  },
  {
    id: 'custom',
    label: 'Custom Stores',
    subtitle: 'Hosted checkout & API',
    icon: Code2,
  },
  {
    id: 'wordpress',
    label: 'WordPress',
    subtitle: 'WooCommerce plugin',
    icon: Store,
    comingSoon: true,
  },
  {
    id: 'shopify',
    label: 'Shopify',
    subtitle: 'Shopify app',
    icon: ShoppingBag,
    comingSoon: true,
  },
]

const TELEGRAM_BOT_SNIPPET = `// Send a DuckPay Fast Pay button in your Telegram bot
const res = await fetch('${API_BASE}/checkout/sessions', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': \`Bearer \${process.env.DUCKPAY_API_KEY}\`,
    'Idempotency-Key': \`tg-\${chatId}-\${orderId}\`,
  },
  body: JSON.stringify({
    amount: 1500,
    currency: 'PKR',
    orderId: String(orderId),
    metadata: { telegramChatId: String(chatId), productId },
  }),
})
const { checkoutUrl } = await res.json()

await bot.sendMessage(chatId, 'Tap below to pay and get instant delivery:', {
  reply_markup: {
    inline_keyboard: [[{ text: 'Pay Rs. 1,500', url: checkoutUrl }]],
  },
})

// Then listen for the \`checkout.session.completed\` webhook to auto-deliver!`

const HOSTED_CHECKOUT_SNIPPET = `// 1. Create a Hosted Checkout Session on your server
const res = await fetch('${API_BASE}/checkout/sessions', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': \`Bearer \${process.env.DUCKPAY_API_KEY}\`,
    'Idempotency-Key': \`order-\${orderId}\`,
  },
  body: JSON.stringify({
    amount: orderTotal,
    currency: 'PKR',
    orderId: String(orderId),
    successUrl: \`https://yourstore.com/orders/\${orderId}/confirmed\`,
  }),
})
const { sessionId, checkoutUrl } = await res.json()
// Redirect buyer to checkoutUrl

// 2. Confirm paid status server-side
const statusRes = await fetch(\`${API_BASE}/checkout/sessions/\${sessionId}\`, {
  headers: { 'Authorization': \`Bearer \${process.env.DUCKPAY_API_KEY}\` },
})
const session = await statusRes.json()
if (session.status === 'PAID' && session.amount === orderTotal) {
  await markOrderAsPaid(orderId, session.matchedTransactionId)
}`

const NODE_VERIFY_SNIPPET = `// Verify payment by Transaction ID + Amount on your server
const res = await fetch('${API_BASE}/payments/verify', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-api-key': process.env.DUCKPAY_API_KEY,
  },
  body: JSON.stringify({
    transactionId: customerTxId,
    amount: orderTotal,
    provider: 'easypaisa',
  }),
})

const data = await res.json()
if (data.verified) {
  await markOrderAsPaid(orderId, data.transaction.txDocId)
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
    mark_order_as_paid(order_id, data["transaction"]["txDocId"])`

const PHP_VERIFY_SNIPPET = `<?php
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
  mark_order_paid($orderId, $data['transaction']['txDocId']);
}`

const WEBHOOK_SNIPPET = `import crypto from 'node:crypto'

export function isFromDuckPay(rawBody, signatureHeader, secret) {
  if (!signatureHeader) return false
  const parts = Object.fromEntries(
    signatureHeader.split(',').map((p) => p.trim().split('='))
  )
  const timestamp = Number(parts.t)
  const given = String(parts.v1 || '')
  if (!Number.isFinite(timestamp) || !given) return false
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

function AgentToolIcon({ id, className }: { id: AgentPresetId; className?: string }) {
  switch (id) {
    case 'antigravity':
      return (
        <svg viewBox='0 0 24 24' fill='none' className={className} aria-hidden>
          <path
            d='M12 3.5L4.5 19.5h3.2l1.6-3.6h5.4l1.6 3.6h3.2L12 3.5zm-1.5 9.6L12 9.4l1.5 3.7h-3z'
            fill='currentColor'
          />
          <circle cx='18.5' cy='6' r='2' fill='currentColor' />
        </svg>
      )
    case 'cursor':
      return (
        <svg viewBox='0 0 24 24' fill='none' className={className} aria-hidden>
          <path
            d='M12 2.5L20.5 7.4v9.2L12 21.5l-8.5-4.9V7.4L12 2.5z'
            stroke='currentColor'
            strokeWidth='1.75'
            strokeLinejoin='round'
          />
          <path
            d='M12 2.5v19M20.5 7.4L12 12.2 3.5 7.4'
            stroke='currentColor'
            strokeWidth='1.5'
            strokeLinejoin='round'
          />
        </svg>
      )
    case 'claude-code':
      return (
        <svg viewBox='0 0 24 24' fill='none' className={className} aria-hidden>
          <path
            d='M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4'
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
          />
        </svg>
      )
    case 'codex':
      return (
        <svg viewBox='0 0 24 24' fill='none' className={className} aria-hidden>
          <path
            d='M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5.5l-3 13'
            stroke='currentColor'
            strokeWidth='1.85'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
        </svg>
      )
    default:
      return <Terminal className={className} aria-hidden />
  }
}

function CodeBlock({ code, label }: { code: string; label: string }) {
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
  const [persona, setPersona] = useState<PersonaId>('whatsapp')
  const [agent, setAgent] = useState<AgentPresetId>('antigravity')
  const [copiedPrompt, setCopiedPrompt] = useState(false)

  const prompt = buildAgentSetupPrompt({ agent, includeWebhook: true })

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
    <div className='space-y-6'>
      {/* Persona Picker */}
      <div
        className='grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5'
        role='tablist'
        aria-label='Choose your store type'
      >
        {PERSONAS.map((item) => {
          const Icon = item.icon
          const selected = persona === item.id
          return (
            <button
              key={item.id}
              type='button'
              role='tab'
              aria-selected={selected}
              onClick={() => setPersona(item.id)}
              className={cn(
                'flex flex-col items-start gap-2 rounded-xl border p-3.5 text-left transition-colors',
                selected
                  ? 'border-primary bg-card shadow-xs ring-1 ring-primary/20'
                  : 'border-border bg-card/60 hover:bg-card'
              )}
            >
              <div className='flex w-full items-center justify-between gap-2'>
                <div
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-lg',
                    selected
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground'
                  )}
                >
                  <Icon className='h-4 w-4' />
                </div>
                {item.comingSoon ? (
                  <Badge variant='outline' className='text-[10px]'>
                    Coming Soon
                  </Badge>
                ) : item.badge ? (
                  <Badge variant='secondary' className='text-[10px]'>
                    {item.badge}
                  </Badge>
                ) : null}
              </div>
              <div>
                <p className='text-sm font-semibold text-foreground'>
                  {item.label}
                </p>
                <p className='text-xs text-muted-foreground'>{item.subtitle}</p>
              </div>
            </button>
          )
        })}
      </div>

      {/* 1. WhatsApp & Social Sellers */}
      {persona === 'whatsapp' && (
        <div className='rounded-xl border border-border bg-card p-5 sm:p-6'>
          <div className='flex flex-wrap items-center justify-between gap-3'>
            <div>
              <h3 className='text-base font-semibold'>
                WhatsApp, Instagram &amp; Social Sellers
              </h3>
              <p className='mt-0.5 text-sm text-muted-foreground'>
                No website or coding needed. Create a single-use Fast Pay link
                and send it in chat.
              </p>
            </div>
            <Button asChild size='sm'>
              <Link href='/dashboard/settings/links'>
                <Link2 className='mr-1.5 h-3.5 w-3.5' />
                Open Fast Pay
              </Link>
            </Button>
          </div>

          <ol className='mt-5 divide-y divide-border rounded-lg border border-border text-sm'>
            <li className='flex items-start gap-3 p-3.5'>
              <span className='flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary'>
                1
              </span>
              <div>
                <p className='font-medium text-foreground'>
                  Create a Fast Pay link
                </p>
                <p className='text-xs text-muted-foreground'>
                  Go to <strong>Settings → Fast Pay</strong>, click{' '}
                  <strong>New Link</strong>, enter the amount and optional order
                  note.
                </p>
              </div>
            </li>
            <li className='flex items-start gap-3 p-3.5'>
              <span className='flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary'>
                2
              </span>
              <div>
                <p className='font-medium text-foreground'>
                  Share the link with your buyer
                </p>
                <p className='text-xs text-muted-foreground'>
                  Your buyer sees your store name, exact amount, and copyable
                  wallet/bank details.
                </p>
              </div>
            </li>
            <li className='flex items-start gap-3 p-3.5'>
              <span className='flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary'>
                3
              </span>
              <div>
                <p className='font-medium text-foreground'>
                  Automatic confirmation &amp; PNG receipt
                </p>
                <p className='text-xs text-muted-foreground'>
                  The buyer enters their Transaction ID, DuckPay verifies it
                  against your phone, and generates a downloadable receipt.
                </p>
              </div>
            </li>
          </ol>
        </div>
      )}

      {/* 2. Telegram Shop Bots */}
      {persona === 'telegram' && (
        <div className='space-y-4 rounded-xl border border-border bg-card p-5 sm:p-6'>
          <div className='flex flex-wrap items-center justify-between gap-3'>
            <div>
              <h3 className='text-base font-semibold'>Telegram Shop Bots</h3>
              <p className='mt-0.5 text-sm text-muted-foreground'>
                Generate a checkout link per order and auto-deliver digital
                items when the webhook fires.
              </p>
            </div>
            <div className='flex items-center gap-2'>
              <Button asChild size='sm' variant='outline'>
                <Link href='/dashboard/settings/webhooks'>Webhooks</Link>
              </Button>
              <Button asChild size='sm'>
                <Link href='/dashboard/settings/api-keys'>API Keys</Link>
              </Button>
            </div>
          </div>

          <ol className='list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground'>
            <li>
              Create a Store API key in{' '}
              <strong className='font-medium text-foreground'>
                Settings → API Keys
              </strong>
              .
            </li>
            <li>
              Add your bot server URL in{' '}
              <strong className='font-medium text-foreground'>
                Settings → Webhooks
              </strong>{' '}
              and subscribe to{' '}
              <code className='rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground'>
                checkout.session.completed
              </code>
              .
            </li>
            <li>
              Pass <code className='font-mono text-xs text-foreground'>telegramChatId</code> in{' '}
              <code className='font-mono text-xs text-foreground'>metadata</code>{' '}
              so your webhook handler knows who to message on payment.
            </li>
          </ol>

          <CodeBlock code={TELEGRAM_BOT_SNIPPET} label='Telegram bot example' />
        </div>
      )}

      {/* 3. Custom Stores */}
      {persona === 'custom' && (
        <div className='space-y-5'>
          {/* Compact AI Prompt Bar */}
          <div className='flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between'>
            <div className='flex flex-wrap items-center gap-3'>
              <span className='text-sm font-semibold'>AI Prompt</span>
              <div
                className='flex items-center gap-1.5'
                role='radiogroup'
                aria-label='AI coding tool'
              >
                {AGENT_PRESETS.map((preset) => {
                  const selected = agent === preset.id
                  return (
                    <button
                      key={preset.id}
                      type='button'
                      role='radio'
                      aria-checked={selected}
                      aria-label={preset.label}
                      title={preset.label}
                      onClick={() => setAgent(preset.id)}
                      className={cn(
                        'flex h-9 w-9 items-center justify-center rounded-lg border transition-colors',
                        selected
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground'
                      )}
                    >
                      <AgentToolIcon id={preset.id} className='h-4 w-4' />
                    </button>
                  )
                })}
              </div>
              <span className='text-xs text-muted-foreground'>
                {AGENT_PRESETS.find((p) => p.id === agent)?.label}
              </span>
            </div>
            <Button type='button' size='sm' onClick={handleCopyPrompt}>
              {copiedPrompt ? (
                <>
                  <Check className='mr-1.5 h-3.5 w-3.5' />
                  Copied
                </>
              ) : (
                <>
                  <Copy className='mr-1.5 h-3.5 w-3.5' />
                  Copy Setup Prompt
                </>
              )}
            </Button>
          </div>

          {/* Code Tabs */}
          <div className='rounded-xl border border-border bg-card p-5 sm:p-6'>
            <div className='flex flex-wrap items-center justify-between gap-2'>
              <div>
                <h3 className='text-base font-semibold'>
                  API &amp; Hosted Checkout Integration
                </h3>
                <p className='mt-0.5 text-xs text-muted-foreground'>
                  Keep your Store API key ({Brand.apiKeyPrefix}*) on your server
                  only.
                </p>
              </div>
              <Button asChild size='sm' variant='outline'>
                <Link href='/dashboard/settings/api-keys'>
                  Get API Key
                  <ArrowRight className='ml-1.5 h-3.5 w-3.5' />
                </Link>
              </Button>
            </div>

            <Tabs defaultValue='hosted' className='mt-4'>
              <TabsList className='h-auto flex-wrap'>
                <TabsTrigger value='hosted'>Hosted Checkout</TabsTrigger>
                <TabsTrigger value='node'>Node.js</TabsTrigger>
                <TabsTrigger value='python'>Python</TabsTrigger>
                <TabsTrigger value='php'>PHP</TabsTrigger>
                <TabsTrigger value='webhook'>Webhook HMAC</TabsTrigger>
              </TabsList>

              <TabsContent value='hosted' className='mt-3'>
                <CodeBlock
                  code={HOSTED_CHECKOUT_SNIPPET}
                  label='Hosted Checkout example'
                />
              </TabsContent>
              <TabsContent value='node' className='mt-3'>
                <CodeBlock code={NODE_VERIFY_SNIPPET} label='Node.js example' />
              </TabsContent>
              <TabsContent value='python' className='mt-3'>
                <CodeBlock
                  code={PYTHON_VERIFY_SNIPPET}
                  label='Python example'
                />
              </TabsContent>
              <TabsContent value='php' className='mt-3'>
                <CodeBlock code={PHP_VERIFY_SNIPPET} label='PHP example' />
              </TabsContent>
              <TabsContent value='webhook' className='mt-3'>
                <CodeBlock code={WEBHOOK_SNIPPET} label='Webhook HMAC example' />
              </TabsContent>
            </Tabs>
          </div>
        </div>
      )}

      {/* 4. WordPress / WooCommerce (Coming Soon) */}
      {persona === 'wordpress' && (
        <div className='rounded-xl border border-dashed border-border bg-card p-6 text-center sm:p-8'>
          <div className='mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground'>
            <Clock className='h-5 w-5' />
          </div>
          <div className='mt-3 flex items-center justify-center gap-2'>
            <h3 className='text-base font-semibold'>
              WordPress / WooCommerce Plugin
            </h3>
            <Badge variant='outline' className='text-[10px]'>
              Coming Soon
            </Badge>
          </div>
          <p className='mx-auto mt-1.5 max-w-md text-sm text-muted-foreground'>
            Our official WooCommerce gateway plugin with automatic order
            verification is currently in development.
          </p>
          <div className='mt-5 flex flex-wrap justify-center gap-2'>
            <Button
              type='button'
              size='sm'
              variant='outline'
              onClick={() => setPersona('whatsapp')}
            >
              Use Fast Pay Today
            </Button>
            <Button
              type='button'
              size='sm'
              variant='ghost'
              onClick={() => setPersona('custom')}
            >
              View PHP API
            </Button>
          </div>
        </div>
      )}

      {/* 5. Shopify (Coming Soon) */}
      {persona === 'shopify' && (
        <div className='rounded-xl border border-dashed border-border bg-card p-6 text-center sm:p-8'>
          <div className='mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground'>
            <Clock className='h-5 w-5' />
          </div>
          <div className='mt-3 flex items-center justify-center gap-2'>
            <h3 className='text-base font-semibold'>Shopify App</h3>
            <Badge variant='outline' className='text-[10px]'>
              Coming Soon
            </Badge>
          </div>
          <p className='mx-auto mt-1.5 max-w-md text-sm text-muted-foreground'>
            Our native Shopify app for automated Easypaisa, JazzCash, and bank
            transfer verification is coming soon.
          </p>
          <div className='mt-5 flex flex-wrap justify-center gap-2'>
            <Button
              type='button'
              size='sm'
              variant='outline'
              onClick={() => setPersona('whatsapp')}
            >
              Use Fast Pay Today
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
