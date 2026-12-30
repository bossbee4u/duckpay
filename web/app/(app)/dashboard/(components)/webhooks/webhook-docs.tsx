'use client'

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Code } from '@/components/ui/code'
import { AlertCircle, ShieldCheck } from 'lucide-react'
import { Brand } from '@/config/brand'

const payment_captured_payload = {
  event: 'payment.captured',
  idempotencyKey: 'easypaisa_TID202612301234',
  transaction: {
    provider: 'easypaisa',
    transactionId: 'TID202612301234',
    amount: 1500,
    currency: 'PKR',
    senderName: 'Ali Khan',
    status: 'PARSED',
    capturedAt: '2026-12-30T17:00:35.208Z',
  },
  deviceId: 'deviceId',
  webhookSubscriptionId: 'webhookSubscriptionId',
}

const payment_test_payload = {
  event: 'payment.test',
  idempotencyKey: 'test_evt_01JXYZ',
  transaction: {
    provider: 'easypaisa',
    transactionId: 'TEST-123456',
    amount: 100,
    currency: 'PKR',
    senderName: 'Test Sender',
    status: 'PARSED',
    capturedAt: '2026-12-30T17:00:35.208Z',
  },
  deviceId: 'deviceId',
  webhookSubscriptionId: 'webhookSubscriptionId',
}

const NODE_VERIFICATION_CODE = `// Node.js (Express). Verify against the raw request body, not re-serialized JSON.
const crypto = require('crypto');
const express = require('express');

const app = express();
const WEBHOOK_SECRET = process.env.DUCKPAY_WEBHOOK_SECRET;
const TOLERANCE_SECONDS = 300;

function verifyDuckPaySignature(rawBody, header, secret) {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(',').map((p) => p.trim().split('=')));
  const t = Number(parts.t);
  if (!Number.isFinite(t) || Math.abs(Date.now() / 1000 - t) > TOLERANCE_SECONDS) return false;
  const expected = crypto.createHmac('sha256', secret).update(\`\${t}.\${rawBody}\`).digest('hex');
  const given = String(parts.v1 || '');
  return given.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

app.post('/api/webhooks/duckpay', express.raw({ type: 'application/json' }), (req, res) => {
  const rawBody = req.body.toString('utf8');
  if (!verifyDuckPaySignature(rawBody, req.headers['${Brand.webhookHeaders.signature.toLowerCase()}'], WEBHOOK_SECRET)) {
    return res.status(401).json({ error: 'Invalid signature' });
  }
  const event = JSON.parse(rawBody);
  // Check event.idempotencyKey in your DB to skip duplicate retries.
  res.status(200).send('OK');
});`

const PYTHON_VERIFICATION_CODE = `# Python (Flask). Verify against the raw request body.
import hashlib
import hmac
import os
import time
from flask import Flask, request

app = Flask(__name__)
WEBHOOK_SECRET = os.environ["DUCKPAY_WEBHOOK_SECRET"]
TOLERANCE_SECONDS = 300

def verify_duckpay_signature(raw_body: bytes, header: str, secret: str) -> bool:
    if not header:
        return False
    parts = dict(p.strip().split("=", 1) for p in header.split(",") if "=" in p)
    try:
        t = int(parts["t"])
    except (KeyError, ValueError):
        return False
    if abs(time.time() - t) > TOLERANCE_SECONDS:
        return False
    signed = f"{t}.".encode() + raw_body
    expected = hmac.new(secret.encode(), signed, hashlib.sha256).hexdigest()
    return hmac.compare_digest(parts.get("v1", "").encode(), expected.encode())

@app.route("/api/webhooks/duckpay", methods=["POST"])
def webhook():
    if not verify_duckpay_signature(request.get_data(), request.headers.get("${Brand.webhookHeaders.signature}"), WEBHOOK_SECRET):
        return "Invalid signature", 401
    event = request.get_json()
    # Check event["idempotencyKey"] in your DB to skip duplicate retries.
    return "OK", 200`

export function WebhookDocs() {
  return (
    <Accordion type='multiple' className='w-full space-y-3 sm:space-y-4'>
      <AccordionItem value='delivery' className='frame border rounded-lg bg-card'>
        <AccordionTrigger className='px-3 sm:px-4 hover:no-underline [&[data-state=open]>div]:bg-muted'>
          <div className='flex items-center gap-2 py-2 -my-2 px-2 rounded-md'>
            <AlertCircle className='h-4 w-4' />
            <span className='text-sm sm:text-base'>Webhook Delivery Information</span>
          </div>
        </AccordionTrigger>
        <AccordionContent className='px-3 sm:px-4 pb-4'>
          <div className='space-y-2 mt-2 text-sm text-muted-foreground'>
            <p>
              When a wallet or bank payment is parsed on your Android device,{' '}
              {Brand.name} POSTs a{' '}
              <code className='font-mono text-xs text-foreground'>
                payment.captured
              </code>{' '}
              event to your endpoint. Unparsed notifications and{' '}
              <code className='font-mono text-xs text-foreground'>
                QUOTA_LOCKED
              </code>{' '}
              overflow records are never sent. Your endpoint should:
            </p>
            <ul className='list-disc pl-6 space-y-1'>
              <li>Accept POST requests over HTTPS</li>
              <li>Return a 2XX status code to acknowledge receipt</li>
              <li>Process the request within 10 seconds</li>
            </ul>
            <p className='mt-2'>
              Failed deliveries retry automatically up to 10 times with a fresh
              timestamp and signature on each attempt.
            </p>
          </div>
        </AccordionContent>
      </AccordionItem>

      <AccordionItem value='implementation' className='frame border rounded-lg bg-card'>
        <AccordionTrigger className='px-4 hover:no-underline [&[data-state=open]>div]:bg-muted'>
          <div className='flex items-center gap-2 py-2 -my-2 px-2 rounded-md'>
            <ShieldCheck className='h-4 w-4' />
            <span>Security &amp; Verification Guide</span>
          </div>
        </AccordionTrigger>
        <AccordionContent className='px-4 pb-4'>
          <Tabs defaultValue='overview' className='w-full mt-4'>
            <TabsList>
              <TabsTrigger value='overview'>Headers</TabsTrigger>
              <TabsTrigger value='payload'>Payload</TabsTrigger>
              <TabsTrigger value='verification'>Verify</TabsTrigger>
            </TabsList>

            <TabsContent value='overview'>
              <div className='space-y-2 mt-4 text-sm text-muted-foreground'>
                <p>Every {Brand.name} webhook request includes:</p>
                <ul className='list-disc pl-6 space-y-1.5'>
                  <li>
                    <code className='font-mono text-xs text-foreground'>
                      {Brand.webhookHeaders.event}
                    </code>
                    : event name (
                    <code className='font-mono text-xs'>payment.captured</code>{' '}
                    or <code className='font-mono text-xs'>payment.test</code>)
                  </li>
                  <li>
                    <code className='font-mono text-xs text-foreground'>
                      {Brand.webhookHeaders.timestamp}
                    </code>
                    : unix timestamp in seconds
                  </li>
                  <li>
                    <code className='font-mono text-xs text-foreground'>
                      {Brand.webhookHeaders.signature}
                    </code>
                    :{' '}
                    <code className='font-mono text-xs'>
                      {'t=<unix>,v1=<hex HMAC-SHA256 of t.rawBody>'}
                    </code>
                  </li>
                </ul>
                <p className='mt-2'>
                  Reject any request where <code className='font-mono text-xs'>t</code>{' '}
                  is more than 5 minutes away from your server clock to prevent
                  replay attacks.
                </p>
              </div>
            </TabsContent>

            <TabsContent value='payload'>
              <div className='space-y-4 mt-4'>
                <Tabs defaultValue='payment_captured'>
                  <TabsList>
                    <TabsTrigger value='payment_captured'>payment.captured</TabsTrigger>
                    <TabsTrigger value='payment_test'>payment.test</TabsTrigger>
                  </TabsList>
                  <TabsContent value='payment_captured'>
                    <Code>{JSON.stringify(payment_captured_payload, null, 2)}</Code>
                  </TabsContent>
                  <TabsContent value='payment_test'>
                    <Code>{JSON.stringify(payment_test_payload, null, 2)}</Code>
                  </TabsContent>
                </Tabs>
              </div>
            </TabsContent>

            <TabsContent value='verification'>
              <div className='space-y-4 mt-4'>
                <Tabs defaultValue='node'>
                  <TabsList>
                    <TabsTrigger value='node'>Node.js</TabsTrigger>
                    <TabsTrigger value='python'>Python</TabsTrigger>
                  </TabsList>
                  <TabsContent value='node'>
                    <Code>{NODE_VERIFICATION_CODE}</Code>
                  </TabsContent>
                  <TabsContent value='python'>
                    <Code>{PYTHON_VERIFICATION_CODE}</Code>
                  </TabsContent>
                </Tabs>
              </div>
            </TabsContent>
          </Tabs>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  )
}
