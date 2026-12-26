'use client'

import { useState } from 'react'
import { KeyRound, ShieldCheck, Sparkles } from 'lucide-react'
import { CopyButton } from '@/components/shared/copy-button'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import {
  useActivateLicense,
  useLicensingMe,
  useRotateMerchantApiKey,
} from '@/lib/api/duckpay'
import { apiErrorMessage } from '@/lib/utils/errorHandler'

export default function LicensePlanCard() {
  const { toast } = useToast()
  const { data, isLoading } = useLicensingMe()
  const activate = useActivateLicense()
  const rotateKey = useRotateMerchantApiKey()

  const [licenseKey, setLicenseKey] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [revealedKey, setRevealedKey] = useState<string | null>(null)

  const plan = data?.plan
  const apiKey = data?.apiKey

  const handleActivate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!licenseKey.trim()) return
    activate.mutate(
      {
        licenseKey: licenseKey.trim(),
        businessName: businessName.trim() || undefined,
      },
      {
        onSuccess: (res) => {
          toast({
            title: 'License activated',
            description: `Your account is now on ${res.tier} (${res.maxTerminals} devices).`,
          })
          setLicenseKey('')
        },
        onError: (err) => {
          toast({
            title: 'Activation failed',
            description: apiErrorMessage(err),
            variant: 'destructive',
          })
        },
      }
    )
  }

  const handleRotateKey = () => {
    rotateKey.mutate(
      { label: 'Primary Merchant Key' },
      {
        onSuccess: (res) => {
          setRevealedKey(res.apiKey)
          toast({
            title: 'Merchant API key rotated',
            description: 'Copy this key now — it will not be shown again.',
          })
        },
        onError: (err) => {
          toast({
            title: 'Rotation failed',
            description: apiErrorMessage(err),
            variant: 'destructive',
          })
        },
      }
    )
  }

  return (
    <div className='space-y-6'>
      <Card>
        <CardHeader>
          <div className='flex items-center justify-between'>
            <div className='flex items-center gap-2'>
              <Sparkles className='h-5 w-5 text-primary' />
              <CardTitle>Current Plan</CardTitle>
            </div>
            <Badge variant={plan?.isPaid ? 'default' : 'secondary'}>
              {isLoading ? 'Loading…' : plan?.tier ?? 'FREE'}
            </Badge>
          </div>
          <CardDescription>
            Every account starts on Free and can upgrade anytime with a DuckPay license key.
          </CardDescription>
        </CardHeader>
        <CardContent className='grid gap-3 text-sm sm:grid-cols-3'>
          <div className='rounded-lg border bg-muted/40 p-3'>
            <p className='text-xs text-muted-foreground'>Collector Devices</p>
            <p className='mt-1 text-lg font-semibold tabular-nums'>
              {plan?.limits.maxTerminals ?? 1}
            </p>
          </div>
          <div className='rounded-lg border bg-muted/40 p-3'>
            <p className='text-xs text-muted-foreground'>Verified Payments / mo</p>
            <p className='mt-1 text-lg font-semibold tabular-nums'>
              {plan?.limits.monthlyVerifiedPayments ?? 'Unlimited'}
            </p>
          </div>
          <div className='rounded-lg border bg-muted/40 p-3'>
            <p className='text-xs text-muted-foreground'>Expires</p>
            <p className='mt-1 text-sm font-medium'>
              {plan?.expiresAt
                ? new Date(plan.expiresAt).toLocaleDateString()
                : plan?.isPaid
                  ? 'Never'
                  : 'Free Forever'}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className='flex items-center gap-2'>
            <ShieldCheck className='h-5 w-5 text-primary' />
            <CardTitle>Activate License Key</CardTitle>
          </div>
          <CardDescription>
            Enter a <code className='font-mono text-xs'>DP-LIVE-XXXX-XXXX-XXXX</code> key to unlock Pro or Enterprise quotas.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleActivate} className='space-y-4'>
            <div className='space-y-2'>
              <Label htmlFor='dp-license-key'>License Key</Label>
              <Input
                id='dp-license-key'
                placeholder='DP-LIVE-XXXX-XXXX-XXXX'
                value={licenseKey}
                onChange={(e) => setLicenseKey(e.target.value)}
                className='font-mono uppercase'
              />
            </div>
            <div className='space-y-2'>
              <Label htmlFor='dp-business-name'>Business Name (optional)</Label>
              <Input
                id='dp-business-name'
                placeholder='e.g. Acme Store'
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
              />
            </div>
            <Button type='submit' disabled={activate.isPending || !licenseKey.trim()}>
              {activate.isPending ? 'Activating…' : 'Activate License'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className='flex items-center gap-2'>
            <KeyRound className='h-5 w-5 text-primary' />
            <CardTitle>Merchant API Key</CardTitle>
          </div>
          <CardDescription>
            Used by your backend to call <code className='font-mono text-xs'>POST /payments/verify</code> and <code className='font-mono text-xs'>GET /payments/check</code>. Stored SHA-256 hashed only.
          </CardDescription>
        </CardHeader>
        <CardContent className='space-y-4'>
          {apiKey && (
            <div className='flex items-center justify-between rounded-lg border bg-muted/40 px-3 py-2 text-sm'>
              <div>
                <p className='font-mono text-xs font-medium'>{apiKey.keyPrefix}</p>
                <p className='text-xs text-muted-foreground'>
                  {apiKey.lastUsedAt
                    ? `Last used ${new Date(apiKey.lastUsedAt).toLocaleString()}`
                    : 'Not used yet'}
                </p>
              </div>
              <Badge variant='outline'>Active</Badge>
            </div>
          )}

          {revealedKey && (
            <div className='space-y-2 rounded-lg border border-primary/40 bg-primary/5 p-3'>
              <p className='text-xs font-medium text-primary'>
                Copy your new API key now — it cannot be retrieved later:
              </p>
              <div className='flex items-center justify-between gap-2 rounded bg-background px-3 py-2 font-mono text-xs'>
                <span className='break-all'>{revealedKey}</span>
                <CopyButton value={revealedKey} label='API key' />
              </div>
            </div>
          )}

          <Button
            variant='outline'
            onClick={handleRotateKey}
            disabled={rotateKey.isPending}
          >
            {rotateKey.isPending
              ? 'Generating…'
              : apiKey
                ? 'Rotate API Key'
                : 'Generate API Key'}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
