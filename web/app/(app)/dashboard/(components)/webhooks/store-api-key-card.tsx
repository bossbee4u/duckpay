'use client'

import { useState } from 'react'
import { AlertCircle, KeyRound, PlusCircle, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Code } from '@/components/ui/code'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { CopyButton } from '@/components/shared/copy-button'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'
import { Brand } from '@/config/brand'
import {
  useLicensingMe,
  useRevokeScopedKey,
  useRotateMerchantApiKey,
} from '@/lib/api/duckpay'
import { apiErrorMessage } from '@/lib/utils/errorHandler'

const apiBaseUrl =
  process.env.NEXT_PUBLIC_API_BASE_URL || `${Brand.apiUrl}/api/v1`

const VERIFY_EXACT_CURL = `curl -X GET "${apiBaseUrl}/payments/verify?transactionId=TX123456&amount=1500" \\
  -H "x-api-key: ${Brand.apiKeyPrefix}YOUR_KEY"`

const VERIFY_FALLBACK_CURL = `curl -X POST "${apiBaseUrl}/payments/verify" \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: ${Brand.apiKeyPrefix}YOUR_KEY" \\
  -d '{
    "amount": 1500,
    "senderName": "Ali Khan",
    "date": "2026-12-30T17:00:00Z",
    "windowMinutes": 60
  }'`

const VERIFY_RESPONSE = `{
  "verified": true,
  "readOnly": true,
  "matchType": "exact_trx_id_amount",
  "transaction": {
    "txDocId": "easypaisa_TX123456",
    "provider": "easypaisa",
    "transactionId": "TX123456",
    "amount": 1500,
    "currency": "PKR",
    "senderName": "Ali Khan",
    "status": "PARSED",
    "postedAt": "2026-12-30T17:00:35.208Z"
  }
}`

function StoreApiDocs() {
  return (
    <Accordion type='multiple' className='w-full space-y-3 sm:space-y-4'>
      <AccordionItem value='api-info' className='frame border rounded-lg bg-card'>
        <AccordionTrigger className='px-3 sm:px-4 hover:no-underline [&[data-state=open]>div]:bg-muted'>
          <div className='flex items-center gap-2 py-2 -my-2 px-2 rounded-md'>
            <AlertCircle className='h-4 w-4' />
            <span className='text-sm sm:text-base'>How Store API Keys Work</span>
          </div>
        </AccordionTrigger>
        <AccordionContent className='px-3 sm:px-4 pb-4'>
          <div className='space-y-2 mt-2 text-sm text-muted-foreground'>
            <p>
              Store API keys (
              <code className='font-mono text-xs text-foreground'>
                {Brand.apiKeyPrefix}*
              </code>
              ) are <strong>read-only</strong> and safe for your store server:
            </p>
            <ul className='list-disc pl-6 space-y-1'>
              <li>Check payments by Transaction ID + amount, or by sender name + time</li>
              <li>Cannot add fake payments, change settings, or touch your linked phones</li>
              <li>Keep this key on your server only — never paste it into public browser code</li>
            </ul>
          </div>
        </AccordionContent>
      </AccordionItem>

      <AccordionItem value='api-guide' className='frame border rounded-lg bg-card'>
        <AccordionTrigger className='px-4 hover:no-underline [&[data-state=open]>div]:bg-muted'>
          <div className='flex items-center gap-2 py-2 -my-2 px-2 rounded-md'>
            <ShieldCheck className='h-4 w-4' />
            <span>Quick Code Examples</span>
          </div>
        </AccordionTrigger>
        <AccordionContent className='px-4 pb-4'>
          <Tabs defaultValue='exact' className='w-full mt-4'>
            <TabsList>
              <TabsTrigger value='exact'>By Transaction ID</TabsTrigger>
              <TabsTrigger value='fallback'>By Name &amp; Time</TabsTrigger>
              <TabsTrigger value='response'>Reply Format</TabsTrigger>
            </TabsList>

            <TabsContent value='exact' className='mt-4'>
              <Code>{VERIFY_EXACT_CURL}</Code>
            </TabsContent>

            <TabsContent value='fallback' className='mt-4'>
              <Code>{VERIFY_FALLBACK_CURL}</Code>
            </TabsContent>

            <TabsContent value='response' className='mt-4'>
              <Code>{VERIFY_RESPONSE}</Code>
            </TabsContent>
          </Tabs>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  )
}

export default function StoreApiKeyCard() {
  const { toast } = useToast()
  const { data, isLoading } = useLicensingMe()
  const rotateKey = useRotateMerchantApiKey()
  const revokeKey = useRevokeScopedKey()

  const [revealedStoreKey, setRevealedStoreKey] = useState<string | null>(null)

  const storeKeys = (data?.keys ?? []).filter((k) => k.scope === 'STORE_READ')
  const rateLimit = data?.plan?.limits.readApiRequestsPerMinute ?? 30
  const usageLabel =
    storeKeys.length === 1
      ? `1 active key · ${rateLimit} req/min`
      : `${storeKeys.length} active keys · ${rateLimit} req/min`

  const handleRotateStoreKey = () => {
    rotateKey.mutate(
      { label: 'Store Read-Only Key' },
      {
        onSuccess: (res) => {
          setRevealedStoreKey(res.apiKey)
          toast({
            title: 'Store API key generated',
            description:
              'Copy this read-only key now — it will not be shown again.',
          })
        },
        onError: (err) => {
          toast({
            title: 'Generation failed',
            description: apiErrorMessage(err),
            variant: 'destructive',
          })
        },
      }
    )
  }

  const handleRevoke = (id: string) => {
    revokeKey.mutate(id, {
      onSuccess: () => toast({ title: 'Key revoked' }),
      onError: (err) =>
        toast({
          title: 'Failed to revoke key',
          description: apiErrorMessage(err),
          variant: 'destructive',
        }),
    })
  }

  return (
    <section id='store-keys'>
      {/* Section heading + action */}
      <div className='flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4 sm:mb-6'>
        <div className='flex items-baseline gap-2.5'>
          <h2 className='text-lg font-semibold tracking-tight'>API Keys</h2>
          {!isLoading && (
            <span className='text-xs text-muted-foreground'>{usageLabel}</span>
          )}
        </div>
        <Button
          onClick={handleRotateStoreKey}
          disabled={rotateKey.isPending || isLoading}
          variant='default'
          className='w-full sm:w-auto'
        >
          {storeKeys.length > 0 ? (
            <RefreshCw className='mr-2 h-4 w-4' />
          ) : (
            <PlusCircle className='mr-2 h-4 w-4' />
          )}
          {rotateKey.isPending
            ? 'Generating…'
            : storeKeys.length > 0
              ? 'Rotate API Key'
              : 'Create API Key'}
        </Button>
      </div>

      {/* Same 2-column layout as WebhooksSection: list left, docs right */}
      <div className='grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-8'>
        <div className='space-y-4'>
          {revealedStoreKey && (
            <div className='space-y-2 rounded-lg border border-primary/40 bg-primary/5 p-3'>
              <p className='text-xs font-medium text-primary'>
                Copy your read-only Store API key now — it will not be shown
                again:
              </p>
              <div className='flex items-center justify-between gap-2 rounded bg-background px-3 py-2 font-mono text-xs'>
                <span className='break-all'>{revealedStoreKey}</span>
                <CopyButton value={revealedStoreKey} label='Store API key' />
              </div>
            </div>
          )}

          {storeKeys.length > 0 ? (
            <div className='rounded-md border divide-y bg-card overflow-hidden'>
              {storeKeys.map((k) => (
                <div
                  key={k.id}
                  className='flex items-center justify-between gap-3 px-4 py-3 text-sm'
                >
                  <div className='flex items-center gap-3 min-w-0'>
                    <KeyRound className='h-4 w-4 shrink-0 text-primary' />
                    <div className='min-w-0'>
                      <p className='font-mono text-xs font-medium truncate'>
                        {k.keyPrefix}
                      </p>
                      <p className='text-xs text-muted-foreground truncate'>
                        {k.label} ·{' '}
                        {k.lastUsedAt
                          ? `Last used ${new Date(k.lastUsedAt).toLocaleString()}`
                          : 'Not used yet'}
                      </p>
                    </div>
                  </div>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant='ghost'
                        size='icon'
                        aria-label='Revoke store key'
                      >
                        <Trash2 className='h-4 w-4 text-destructive' />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete API key?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Requests using{' '}
                          <code className='font-mono text-xs text-foreground'>
                            {k.keyPrefix}
                          </code>{' '}
                          will stop working immediately. This cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => handleRevoke(k.id)}
                          className='bg-destructive text-destructive-foreground hover:bg-destructive/90'
                        >
                          Delete Key
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              ))}
            </div>
          ) : (
            <div className='bg-muted/50 rounded-lg p-8 text-center'>
              <h3 className='text-lg font-medium mb-2'>No API key created</h3>
              <p className='text-muted-foreground mb-4'>
                Generate a read-only store API key to verify Pakistani wallet
                and bank payments directly from your checkout server.
              </p>
              <Button
                onClick={handleRotateStoreKey}
                disabled={rotateKey.isPending}
                variant='default'
              >
                <PlusCircle className='mr-2 h-4 w-4' />
                {rotateKey.isPending ? 'Generating…' : 'Create API Key'}
              </Button>
            </div>
          )}
        </div>

        <div className='hidden lg:block sticky top-8 self-start'>
          <StoreApiDocs />
        </div>
      </div>

      <div className='block lg:hidden mt-4 sm:mt-8'>
        <StoreApiDocs />
      </div>
    </section>
  )
}
