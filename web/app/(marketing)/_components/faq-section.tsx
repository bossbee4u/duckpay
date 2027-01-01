'use client'

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'

const FAQS = [
  {
    q: 'Which wallets and banks are supported?',
    a: 'DuckPay ships with 24+ built-in global and local rules including Wise, Revolut, Payoneer, PayPal, Cash App, Venmo, GCash, Maya, bKash, Easypaisa, JazzCash, SadaPay, NayaPay, and major local banks. You can also select any installed app on your Android device and add custom parser rules remotely.',
  },
  {
    q: 'Does DuckPay charge a percentage fee per transaction?',
    a: 'No. Payments go straight into your own wallet or bank account. You only pay the flat monthly plan for your device count, transaction volume, and API rate limit.',
  },
  {
    q: 'Does the Android app need SMS, Contacts, or Camera permissions?',
    a: 'No. DuckPay only uses Notification Listener access for the specific apps you enable. QR scanning uses Google Play Services system scanner with zero CAMERA permission.',
  },
  {
    q: 'What happens if my phone temporarily loses internet?',
    a: 'Every incoming payment notification is saved first to an on-device persistent queue marked Waiting. As soon as connectivity returns, DuckPay flushes items sequentially and flips them to Sent.',
  },
  {
    q: 'Do OTP, promo, or outgoing notifications count toward my quota?',
    a: 'No. DuckPay filters out OTP, login, promo, cashback, and outgoing debit notifications automatically. Only real parsed incoming payments stored in your account count toward your monthly quota.',
  },
  {
    q: 'How do I verify payments from my store?',
    a: 'Use zero-code Fast Pay links for WhatsApp/social sales, redirect buyers to Hosted Checkout, or call GET/POST /api/v1/payments/verify with your read-only sk_live_* API key. Optional HMAC-signed webhooks notify your server the instant a payment arrives.',
  },
  {
    q: 'Do plans require a license key?',
    a: 'No. Plans are purchased via Checkout and activated directly on your account — no license keys to copy or manage.',
  },
]

export function FaqSection() {
  return (
    <Accordion
      type='single'
      collapsible
      className='mx-auto max-w-3xl divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card'
    >
      {FAQS.map((item, idx) => (
        <AccordionItem key={item.q} value={`faq-${idx}`} className='border-0 px-6'>
          <AccordionTrigger className='py-4 text-left text-sm font-medium hover:no-underline'>
            {item.q}
          </AccordionTrigger>
          <AccordionContent className='pb-4 text-sm leading-relaxed text-muted-foreground'>
            {item.a}
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  )
}
