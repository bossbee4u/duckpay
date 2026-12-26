'use client'

import { useState } from 'react'
import {
  KeyRound,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
} from 'lucide-react'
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
  useCreateDeviceKey,
  useLicensingMe,
  useRevokeScopedKey,
  useRotateMerchantApiKey,
} from '@/lib/api/duckpay'
import { apiErrorMessage } from '@/lib/utils/errorHandler'

export default function LicensePlanCard() {
  const { toast } = useToast()
  const { data, isLoading } = useLicensingMe()
  const activate = useActivateLicense()
  const rotateKey = useRotateMerchantApiKey()
  const createDeviceKey = useCreateDeviceKey()
  const revokeKey = useRevokeScopedKey()

  const [licenseKey, setLicenseKey] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [revealedStoreKey, setRevealedStoreKey] = useState<string | null>(null)
  const [deviceLabel, setDeviceLabel] = useState('')
  const [revealedDeviceKey, setRevealedDeviceKey] = useState<string | null>(null)

  const plan = data?.plan
  const keys = data?.keys ?? []
  const storeKeys = keys.filter((k) => k.scope === 'STORE_READ')
  const deviceKeys = keys.filter((k) => k.scope === 'DEVICE_INGEST')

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
            description: `Your account is now on ${res.tier} (${res.maxTerminals} devices). Any locked payments are now unlocked.`,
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

  const handleRotateStoreKey = () => {
    rotateKey.mutate(
      { label: 'Store Read-Only Key' },
      {
        onSuccess: (res) => {
          setRevealedStoreKey(res.apiKey)
          toast({
            title: 'Store API key generated',
            description: 'Copy this read-only key now — it will not be shown again.',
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

  const handleCreateDeviceKey = (e: React.FormEvent) => {
    e.preventDefault()
    createDeviceKey.mutate(
      { label: deviceLabel.trim() || 'Android Collector' },
      {
        onSuccess: (res) => {
          setRevealedDeviceKey(res.deviceKey)
          setDeviceLabel('')
          toast({
            title: 'Device key created',
            description: 'Copy this dp_dev_* key into your Android collector app.',
          })
        },
        onError: (err) => {
          toast({
            title: 'Creation failed',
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
            Free includes 1 device, 50 captured payments/month (extra payments are stored safely as QUOTA_LOCKED), and 30 req/min read-only API calls.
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
            <p className='text-xs text-muted-foreground'>Captured / mo</p>
            <p className='mt-1 text-lg font-semibold tabular-nums'>
              {plan?.limits.monthlyCapturedPayments ?? 'Unlimited'}
            </p>
          </div>
          <div className='rounded-lg border bg-muted/40 p-3'>
            <p className='text-xs text-muted-foreground'>Store API Limit</p>
            <p className='mt-1 text-lg font-semibold tabular-nums'>
              {plan?.limits.readApiRequestsPerMinute ?? 30}
              <span className='text-xs font-normal text-muted-foreground'> /min</span>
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
            Enter a <code className='font-mono text-xs'>DP-LIVE-XXXX-XXXX-XXXX</code> key to upgrade quotas and unlock any locked payments automatically.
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

      {/* Read-Only Store API Keys */}
      <Card id='store-keys'>
        <CardHeader>
          <div className='flex items-center justify-between gap-2'>
            <div className='flex items-center gap-2'>
              <KeyRound className='h-5 w-5 text-primary' />
              <CardTitle>Read-Only Store API Key</CardTitle>
            </div>
            <Badge variant='outline'>STORE_READ</Badge>
          </div>
          <CardDescription>
            For your store backend only (<code className='font-mono text-xs'>dp_live_sec_*</code>). Can verify & read transactions — cannot ingest payments or manage devices.
          </CardDescription>
        </CardHeader>
        <CardContent className='space-y-4'>
          {storeKeys.map((k) => (
            <div
              key={k.id}
              className='flex items-center justify-between rounded-lg border bg-muted/40 px-3 py-2 text-sm'
            >
              <div>
                <p className='font-mono text-xs font-medium'>{k.keyPrefix}</p>
                <p className='text-xs text-muted-foreground'>
                  {k.label} ·{' '}
                  {k.lastUsedAt
                    ? `Last used ${new Date(k.lastUsedAt).toLocaleString()}`
                    : 'Not used yet'}
                </p>
              </div>
              <Button
                variant='ghost'
                size='icon'
                aria-label='Revoke store key'
                onClick={() => handleRevoke(k.id)}
              >
                <Trash2 className='h-4 w-4 text-destructive' />
              </Button>
            </div>
          ))}

          {revealedStoreKey && (
            <div className='space-y-2 rounded-lg border border-primary/40 bg-primary/5 p-3'>
              <p className='text-xs font-medium text-primary'>
                Copy your read-only Store API key now — it cannot be retrieved later:
              </p>
              <div className='flex items-center justify-between gap-2 rounded bg-background px-3 py-2 font-mono text-xs'>
                <span className='break-all'>{revealedStoreKey}</span>
                <CopyButton value={revealedStoreKey} label='Store API key' />
              </div>
            </div>
          )}

          <Button
            variant='outline'
            onClick={handleRotateStoreKey}
            disabled={rotateKey.isPending}
          >
            {rotateKey.isPending
              ? 'Generating…'
              : storeKeys.length > 0
                ? 'Rotate Store API Key'
                : 'Create Store API Key'}
          </Button>
        </CardContent>
      </Card>

      {/* Scoped Device Ingest Keys */}
      <Card id='device-keys'>
        <CardHeader>
          <div className='flex items-center justify-between gap-2'>
            <div className='flex items-center gap-2'>
              <Smartphone className='h-5 w-5 text-primary' />
              <CardTitle>Android Device Keys</CardTitle>
            </div>
            <Badge variant='outline'>DEVICE_INGEST</Badge>
          </div>
          <CardDescription>
            For linked collector phones only (<code className='font-mono text-xs'>dp_dev_*</code>). Can ingest wallet notifications & send heartbeats — cannot read transaction history.
          </CardDescription>
        </CardHeader>
        <CardContent className='space-y-4'>
          {deviceKeys.map((k) => (
            <div
              key={k.id}
              className='flex items-center justify-between rounded-lg border bg-muted/40 px-3 py-2 text-sm'
            >
              <div>
                <p className='font-mono text-xs font-medium'>{k.keyPrefix}</p>
                <p className='text-xs text-muted-foreground'>
                  {k.label} ·{' '}
                  {k.lastUsedAt
                    ? `Last used ${new Date(k.lastUsedAt).toLocaleString()}`
                    : 'Not used yet'}
                </p>
              </div>
              <Button
                variant='ghost'
                size='icon'
                aria-label='Revoke device key'
                onClick={() => handleRevoke(k.id)}
              >
                <Trash2 className='h-4 w-4 text-destructive' />
              </Button>
            </div>
          ))}

          {revealedDeviceKey && (
            <div className='space-y-2 rounded-lg border border-primary/40 bg-primary/5 p-3'>
              <p className='text-xs font-medium text-primary'>
                Copy this Device Key into your Android collector app now:
              </p>
              <div className='flex items-center justify-between gap-2 rounded bg-background px-3 py-2 font-mono text-xs'>
                <span className='break-all'>{revealedDeviceKey}</span>
                <CopyButton value={revealedDeviceKey} label='Device key' />
              </div>
            </div>
          )}

          <form onSubmit={handleCreateDeviceKey} className='flex gap-2'>
            <Input
              placeholder='Device label (e.g. Shop Phone 1)'
              value={deviceLabel}
              onChange={(e) => setDeviceLabel(e.target.value)}
            />
            <Button
              type='submit'
              variant='outline'
              disabled={createDeviceKey.isPending}
              className='shrink-0'
            >
              {createDeviceKey.isPending ? 'Creating…' : 'Create Device Key'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
