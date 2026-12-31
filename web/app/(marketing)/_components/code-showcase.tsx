'use client'

import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { Brand } from '@/config/brand'
import { cn } from '@/lib/utils'

const apiBase =
  process.env.NEXT_PUBLIC_API_BASE_URL || `${Brand.apiUrl}/api/v1`

const SNIPPETS = {
  node: `const res = await fetch(
  "${apiBase}/payments/verify?transactionId=TID123456&amount=1500",
  {
    headers: { "x-api-key": process.env.DUCKPAY_API_KEY },
  }
);

const data = await res.json();
if (data.verified) {
  console.log("Payment confirmed:", data.matchType, data.transaction);
}`,
  curl: `curl -X GET "${apiBase}/payments/verify?transactionId=TID123456&amount=1500" \\
  -H "x-api-key: sk_live_YOUR_STORE_KEY"`,
  python: `import os, requests

res = requests.get(
    "${apiBase}/payments/verify",
    params={"transactionId": "TID123456", "amount": 1500},
    headers={"x-api-key": os.environ["DUCKPAY_API_KEY"]},
)
data = res.json()
if data.get("verified"):
    print("Payment confirmed:", data["matchType"])`,
  php: `<?php
$ch = curl_init("${apiBase}/payments/verify?transactionId=TID123456&amount=1500");
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_HTTPHEADER, [
  "x-api-key: " . getenv("DUCKPAY_API_KEY"),
]);
$data = json_decode(curl_exec($ch), true);
if (!empty($data["verified"])) {
  echo "Payment confirmed: " . $data["matchType"];
}`,
} as const

type Lang = keyof typeof SNIPPETS

const TABS: { id: Lang; label: string }[] = [
  { id: 'node', label: 'Node.js' },
  { id: 'curl', label: 'cURL' },
  { id: 'python', label: 'Python' },
  { id: 'php', label: 'PHP' },
]

export function CodeShowcase() {
  const [lang, setLang] = useState<Lang>('node')
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(SNIPPETS[lang])
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // ignore
    }
  }

  return (
    <div className='mx-auto max-w-4xl overflow-hidden rounded-2xl border border-border bg-card shadow-sm'>
      <div className='flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5'>
        <div>
          <p className='text-sm font-semibold'>Verify a payment (read-only)</p>
          <p className='text-xs text-muted-foreground'>
            Exact TxID + amount match or amount + sender + time fallback.
          </p>
        </div>
        <span className='rounded-full border border-border bg-muted px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground'>
          GET /payments/verify
        </span>
      </div>

      <div className='flex items-center justify-between border-b border-border bg-shell/60 px-3 py-2'>
        <div className='flex flex-wrap gap-1'>
          {TABS.map((t) => (
            <button
              key={t.id}
              type='button'
              onClick={() => setLang(t.id)}
              className={cn(
                'rounded-md px-3 py-1 text-xs font-medium transition-colors',
                lang === t.id
                  ? 'bg-card text-foreground shadow-sm border border-border'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button
          type='button'
          onClick={handleCopy}
          className='inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground'
        >
          {copied ? <Check className='h-3.5 w-3.5 text-primary' /> : <Copy className='h-3.5 w-3.5' />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      <pre className='overflow-x-auto bg-[#171614] p-5 font-mono text-xs leading-relaxed text-[#f5f3ef] sm:text-[13px]'>
        <code>{SNIPPETS[lang]}</code>
      </pre>
    </div>
  )
}
