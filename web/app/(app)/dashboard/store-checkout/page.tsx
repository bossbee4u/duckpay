'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { DuckPayCheckoutView } from '@/components/checkout/duckpay-checkout-view'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useToast } from '@/hooks/use-toast'
import PaymentLinksPanel from './payment-links-panel'
import {
  type StoreCheckoutBranding,
  type StoreCheckoutConfirmation,
  type StoredMerchantWalletItem,
  type WalletTemplateItem,
  useCheckoutConfig,
  useUpdateCheckoutConfig,
} from '@/lib/api/duckpay'
import { compressLogoFile } from '@/lib/compress-logo'
import { cn } from '@/lib/utils'
import { apiErrorMessage } from '@/lib/utils/errorHandler'

const EMPTY_BRANDING: StoreCheckoutBranding = {
  storeName: '',
  logoUrl: '',
  email: '',
  whatsapp: '',
  phone: '',
}

const EMPTY_CONFIRMATION: StoreCheckoutConfirmation = {
  mode: 'DUCKPAY',
  customUrl: '',
}

export default function StoreCheckoutPage() {
  const { toast } = useToast()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const { data, isLoading } = useCheckoutConfig()
  const updateConfig = useUpdateCheckoutConfig()

  const [branding, setBranding] = useState<StoreCheckoutBranding>(EMPTY_BRANDING)
  const [confirmation, setConfirmation] =
    useState<StoreCheckoutConfirmation>(EMPTY_CONFIRMATION)
  const [wallets, setWallets] = useState<StoredMerchantWalletItem[]>([])
  const [dirty, setDirty] = useState(false)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [activeTab, setActiveTab] = useState<'setup' | 'links'>('setup')

  // Wallet picker / editor dialog state
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerSearch, setPickerSearch] = useState('')
  const [pickerRegion, setPickerRegion] = useState<'ALL' | 'PK' | 'INTL'>('ALL')
  const [editingWallet, setEditingWallet] =
    useState<StoredMerchantWalletItem | null>(null)

  useEffect(() => {
    if (!data) return
    setBranding(data.config.branding)
    setConfirmation(data.config.confirmation)
    setWallets(data.config.wallets)
    setDirty(false)
  }, [data])

  const templates = useMemo(() => data?.walletTemplates ?? [], [data])
  const templateMap = useMemo(
    () => new Map(templates.map((t) => [t.provider, t])),
    [templates],
  )
  const configuredProviders = useMemo(
    () => new Set(wallets.map((w) => w.provider)),
    [wallets],
  )

  const filteredTemplates = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase()
    return templates.filter((t) => {
      if (pickerRegion !== 'ALL' && t.region !== pickerRegion) return false
      if (!q) return true
      return (
        t.displayName.toLowerCase().includes(q) ||
        t.provider.toLowerCase().includes(q) ||
        t.defaultCurrency.toLowerCase().includes(q)
      )
    })
  }, [templates, pickerRegion, pickerSearch])

  const handleLogoUpload = async (file?: File | null) => {
    if (!file) return
    setUploadingLogo(true)
    try {
      const dataUrl = await compressLogoFile(file)
      setBranding((prev) => ({ ...prev, logoUrl: dataUrl }))
      setDirty(true)
      toast({
        title: 'Logo ready',
        description: 'Compressed to WebP under 100 KB. Click Save Changes to apply.',
      })
    } catch (err: any) {
      toast({
        title: 'Logo upload failed',
        description: err?.message || 'Could not process image.',
        variant: 'destructive',
      })
    } finally {
      setUploadingLogo(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const openNewWallet = (template: WalletTemplateItem) => {
    if (configuredProviders.has(template.provider)) return
    setPickerOpen(false)
    setEditingWallet({
      id: `w_${template.provider}`,
      provider: template.provider,
      label: template.displayName,
      currency: template.defaultCurrency,
      accountTitle: '',
      accountNumber: '',
      iban: '',
      instructions: '',
      enabled: true,
      sortOrder: wallets.length,
    })
  }

  const saveWalletDraft = () => {
    if (!editingWallet) return
    if (!editingWallet.accountTitle.trim() || !editingWallet.accountNumber.trim()) {
      toast({
        title: 'Missing details',
        description: 'Account Title and Account Number are required.',
        variant: 'destructive',
      })
      return
    }
    setWallets((prev) => {
      const exists = prev.some((w) => w.provider === editingWallet.provider)
      if (exists) {
        return prev.map((w) =>
          w.provider === editingWallet.provider ? editingWallet : w,
        )
      }
      return [...prev, { ...editingWallet, sortOrder: prev.length }]
    })
    setEditingWallet(null)
    setDirty(true)
  }

  const toggleWallet = (provider: string, enabled: boolean) => {
    setWallets((prev) =>
      prev.map((w) => (w.provider === provider ? { ...w, enabled } : w)),
    )
    setDirty(true)
  }

  const removeWallet = (provider: string) => {
    setWallets((prev) =>
      prev
        .filter((w) => w.provider !== provider)
        .map((w, idx) => ({ ...w, sortOrder: idx })),
    )
    setDirty(true)
  }

  const handleSaveAll = () => {
    if (confirmation.mode === 'REDIRECT' && !confirmation.customUrl.trim()) {
      toast({
        title: 'Redirect URL required',
        description:
          'Enter an https:// URL for your custom confirmation page, or switch back to DuckPay Receipt.',
        variant: 'destructive',
      })
      return
    }

    updateConfig.mutate(
      { branding, confirmation, wallets },
      {
        onSuccess: () => {
          setDirty(false)
          toast({
            title: 'Store Checkout saved',
            description: 'Your checkout branding and receiving wallets are updated.',
          })
        },
        onError: (err) => {
          toast({
            title: 'Save failed',
            description: apiErrorMessage(err),
            variant: 'destructive',
          })
        },
      },
    )
  }

  if (isLoading) {
    return (
      <div className='mx-auto max-w-7xl px-4 py-12 text-sm text-muted-foreground sm:px-6 lg:px-8'>
        Loading Store Checkout…
      </div>
    )
  }

  const editingTemplate = editingWallet
    ? templateMap.get(editingWallet.provider) ?? null
    : null

  return (
    <div className='mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8'>
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as 'setup' | 'links')}
        className='space-y-6'
      >
        <TabsList>
          <TabsTrigger value='setup'>Setup</TabsTrigger>
          <TabsTrigger value='links'>Payment Links</TabsTrigger>
        </TabsList>

        <TabsContent value='setup' className='mt-0'>
          <div className='grid items-start gap-6 lg:grid-cols-12'>
        {/* Left column: Branding + Confirmation + Receiving Wallets */}
        <div className='space-y-6 lg:col-span-7'>
          {/* Store Branding & Confirmation */}
          <Card>
            <CardHeader>
              <CardTitle className='text-base'>Store Branding</CardTitle>
              <CardDescription>
                Shown on your hosted checkout pages and payment links.
              </CardDescription>
            </CardHeader>
            <CardContent className='space-y-4'>
              <div className='space-y-1.5'>
                <Label htmlFor='store-name'>Store Name</Label>
                <Input
                  id='store-name'
                  maxLength={80}
                  placeholder='e.g. Bilal Electronics'
                  value={branding.storeName}
                  onChange={(e) => {
                    setBranding({ ...branding, storeName: e.target.value })
                    setDirty(true)
                  }}
                />
              </div>

              <div className='space-y-1.5'>
                <Label htmlFor='store-logo-url'>Store Logo (optional)</Label>
                <div className='flex flex-wrap items-center gap-2'>
                  <Input
                    id='store-logo-url'
                    placeholder='https://... or upload an image'
                    className='min-w-[200px] flex-1 font-mono text-xs'
                    value={
                      branding.logoUrl.startsWith('data:')
                        ? 'Uploaded logo (WebP)'
                        : branding.logoUrl
                    }
                    readOnly={branding.logoUrl.startsWith('data:')}
                    onChange={(e) => {
                      setBranding({ ...branding, logoUrl: e.target.value })
                      setDirty(true)
                    }}
                  />
                  <input
                    ref={fileInputRef}
                    type='file'
                    accept='image/png,image/jpeg,image/webp'
                    className='hidden'
                    onChange={(e) => handleLogoUpload(e.target.files?.[0])}
                  />
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    disabled={uploadingLogo}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className='mr-1.5 h-3.5 w-3.5' />
                    {uploadingLogo ? 'Processing…' : 'Upload'}
                  </Button>
                  {branding.logoUrl ? (
                    <Button
                      type='button'
                      variant='ghost'
                      size='icon'
                      aria-label='Remove logo'
                      onClick={() => {
                        setBranding({ ...branding, logoUrl: '' })
                        setDirty(true)
                      }}
                    >
                      <X className='h-4 w-4' />
                    </Button>
                  ) : null}
                </div>
                <p className='text-[11px] text-muted-foreground'>
                  Uploaded images are automatically resized to 256×256 WebP (max 100 KB).
                </p>
              </div>

              <div className='grid gap-3 sm:grid-cols-3'>
                <div className='space-y-1.5'>
                  <Label htmlFor='support-email'>Support Email</Label>
                  <Input
                    id='support-email'
                    type='email'
                    placeholder='help@store.com'
                    value={branding.email}
                    onChange={(e) => {
                      setBranding({ ...branding, email: e.target.value })
                      setDirty(true)
                    }}
                  />
                </div>
                <div className='space-y-1.5'>
                  <Label htmlFor='support-whatsapp'>WhatsApp</Label>
                  <Input
                    id='support-whatsapp'
                    placeholder='+923001234567'
                    value={branding.whatsapp}
                    onChange={(e) => {
                      setBranding({ ...branding, whatsapp: e.target.value })
                      setDirty(true)
                    }}
                  />
                </div>
                <div className='space-y-1.5'>
                  <Label htmlFor='support-phone'>Phone</Label>
                  <Input
                    id='support-phone'
                    placeholder='03001234567'
                    value={branding.phone}
                    onChange={(e) => {
                      setBranding({ ...branding, phone: e.target.value })
                      setDirty(true)
                    }}
                  />
                </div>
              </div>

              <div className='space-y-2 border-t border-border pt-4'>
                <Label>After Payment Confirmation</Label>
                <div className='grid gap-2 sm:grid-cols-2'>
                  <button
                    type='button'
                    onClick={() => {
                      setConfirmation({ ...confirmation, mode: 'DUCKPAY' })
                      setDirty(true)
                    }}
                    className={cn(
                      'rounded-lg border p-3 text-left transition-colors',
                      confirmation.mode === 'DUCKPAY'
                        ? 'border-primary bg-brand-100/50 dark:bg-brand-950/30'
                        : 'border-border hover:bg-shell/50',
                    )}
                  >
                    <p className='text-xs font-semibold text-foreground'>
                      DuckPay Receipt Page
                    </p>
                    <p className='mt-0.5 text-[11px] text-muted-foreground'>
                      Built-in confirmation with PNG receipt download.
                    </p>
                  </button>
                  <button
                    type='button'
                    onClick={() => {
                      setConfirmation({ ...confirmation, mode: 'REDIRECT' })
                      setDirty(true)
                    }}
                    className={cn(
                      'rounded-lg border p-3 text-left transition-colors',
                      confirmation.mode === 'REDIRECT'
                        ? 'border-primary bg-brand-100/50 dark:bg-brand-950/30'
                        : 'border-border hover:bg-shell/50',
                    )}
                  >
                    <p className='text-xs font-semibold text-foreground'>
                      Custom Redirect URL
                    </p>
                    <p className='mt-0.5 text-[11px] text-muted-foreground'>
                      Send online store buyers back to your thank-you page.
                    </p>
                  </button>
                </div>

                {confirmation.mode === 'REDIRECT' ? (
                  <div className='space-y-1.5 pt-1'>
                    <Label htmlFor='custom-redirect-url'>
                      Confirmation Redirect URL
                    </Label>
                    <Input
                      id='custom-redirect-url'
                      placeholder='https://mystore.com/thank-you'
                      className='font-mono text-xs'
                      value={confirmation.customUrl}
                      onChange={(e) => {
                        setConfirmation({
                          ...confirmation,
                          customUrl: e.target.value,
                        })
                        setDirty(true)
                      }}
                    />
                    <p className='text-[11px] text-muted-foreground'>
                      Dashboard Payment Links always use the built-in DuckPay Receipt Page.
                    </p>
                  </div>
                ) : null}
              </div>
            </CardContent>
          </Card>

          {/* Receiving Wallets */}
          <Card>
            <CardHeader className='flex flex-row items-center justify-between gap-4'>
              <div>
                <CardTitle className='text-base'>Receiving Wallets</CardTitle>
                <CardDescription>
                  Add one receiving account per wallet or bank. Buyer verification
                  inputs are pre-configured automatically.
                </CardDescription>
              </div>
              <Button
                type='button'
                size='sm'
                onClick={() => {
                  setPickerSearch('')
                  setPickerRegion('ALL')
                  setPickerOpen(true)
                }}
              >
                <Plus className='mr-1.5 h-3.5 w-3.5' />
                Add Wallet
              </Button>
            </CardHeader>
            <CardContent className='space-y-3'>
              {wallets.length === 0 ? (
                <div className='rounded-xl border border-dashed border-border bg-shell/30 px-4 py-8 text-center'>
                  <p className='text-sm font-medium text-foreground'>
                    No wallets added yet
                  </p>
                  <p className='mt-1 text-xs text-muted-foreground'>
                    Add Easypaisa, JazzCash, SadaPay, NayaPay, Pakistani banks, or
                    international wallets to accept payments.
                  </p>
                </div>
              ) : (
                wallets.map((wallet) => {
                  const tpl = templateMap.get(wallet.provider)
                  return (
                    <div
                      key={wallet.provider}
                      className='flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-4 py-3'
                    >
                      <div className='min-w-0'>
                        <div className='flex flex-wrap items-center gap-2'>
                          <p className='text-sm font-medium text-foreground'>
                            {wallet.label}
                          </p>
                          <Badge
                            variant='secondary'
                            className='font-mono text-[10px] font-normal'
                          >
                            {wallet.currency}
                          </Badge>
                          {!wallet.enabled ? (
                            <Badge variant='outline' className='text-[10px]'>
                              Hidden
                            </Badge>
                          ) : null}
                        </div>
                        <p className='mt-0.5 truncate text-xs text-muted-foreground'>
                          {wallet.accountTitle} ·{' '}
                          <span className='font-mono'>{wallet.accountNumber}</span>
                        </p>
                        {tpl ? (
                          <p className='mt-1 text-[11px] text-muted-foreground/80'>
                            Buyer verifies with: {tpl.buyerInputs.primary.label} (or
                            Sender Name)
                          </p>
                        ) : null}
                      </div>

                      <div className='flex shrink-0 items-center gap-2'>
                        <Switch
                          checked={wallet.enabled}
                          onCheckedChange={(v) =>
                            toggleWallet(wallet.provider, v)
                          }
                          aria-label={`Toggle ${wallet.label}`}
                        />
                        <Button
                          type='button'
                          variant='ghost'
                          size='icon'
                          aria-label={`Edit ${wallet.label}`}
                          onClick={() => setEditingWallet({ ...wallet })}
                        >
                          <Pencil className='h-3.5 w-3.5' />
                        </Button>
                        <Button
                          type='button'
                          variant='ghost'
                          size='icon'
                          aria-label={`Remove ${wallet.label}`}
                          onClick={() => removeWallet(wallet.provider)}
                        >
                          <Trash2 className='h-3.5 w-3.5 text-destructive' />
                        </Button>
                      </div>
                    </div>
                  )
                })
              )}
            </CardContent>
          </Card>

          {/* Save Bar */}
          <div className='flex items-center justify-between gap-4 rounded-xl border border-border bg-card px-4 py-3'>
            <p className='text-xs text-muted-foreground'>
              {dirty
                ? 'You have unsaved changes.'
                : 'All checkout settings are saved.'}
            </p>
            <Button
              type='button'
              disabled={!dirty || updateConfig.isPending}
              onClick={handleSaveAll}
            >
              <Save className='mr-1.5 h-3.5 w-3.5' />
              {updateConfig.isPending ? 'Saving…' : 'Save Changes'}
            </Button>
          </div>
        </div>

        {/* Right column: Sticky Live Checkout Preview */}
        <div className='space-y-3 lg:sticky lg:top-6 lg:col-span-5'>
          <div className='flex items-center justify-between gap-2'>
            <p className='text-xs font-medium uppercase tracking-wider text-muted-foreground'>
              Live Checkout Preview
            </p>
            <Badge variant='secondary' className='text-[11px] font-normal'>
              {data?.plan.isPaid
                ? `${data.plan.tier} · White-label`
                : 'Free plan · Footer shown'}
            </Badge>
          </div>

          <DuckPayCheckoutView
            branding={branding}
            wallets={wallets}
            walletTemplates={templates}
            amount={1500}
            currency={wallets.find((w) => w.enabled)?.currency || 'PKR'}
            orderId='#1042'
            expiresLabel='Expires in 30m'
            footer={
              data?.footer ?? {
                show: true,
                text: 'Powered by DuckPay · © DuckPay',
                url: '',
              }
            }
            previewMode
          />
        </div>
      </div>
        </TabsContent>

        <TabsContent value='links' className='mt-0'>
          <PaymentLinksPanel
            wallets={wallets}
            onGoToSetup={() => setActiveTab('setup')}
          />
        </TabsContent>
      </Tabs>

      {/* Add Wallet Picker Dialog */}
      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className='max-w-lg'>
          <DialogHeader>
            <DialogTitle>Add Receiving Wallet</DialogTitle>
            <DialogDescription>
              Select a wallet or bank. One receiving account is supported per
              provider.
            </DialogDescription>
          </DialogHeader>

          <div className='space-y-3'>
            <div className='flex items-center gap-2'>
              <div className='relative flex-1'>
                <Search className='pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground' />
                <Input
                  placeholder='Search wallets or banks…'
                  className='pl-8'
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                />
              </div>
              <div className='flex rounded-lg border border-border p-0.5 text-xs'>
                {(['ALL', 'PK', 'INTL'] as const).map((region) => (
                  <button
                    key={region}
                    type='button'
                    onClick={() => setPickerRegion(region)}
                    className={cn(
                      'rounded-md px-2.5 py-1 font-medium transition-colors',
                      pickerRegion === region
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {region === 'ALL'
                      ? 'All'
                      : region === 'PK'
                        ? 'Pakistan'
                        : 'Intl'}
                  </button>
                ))}
              </div>
            </div>

            <div className='grid max-h-72 gap-2 overflow-y-auto pr-1 sm:grid-cols-2'>
              {filteredTemplates.map((tpl) => {
                const alreadyAdded = configuredProviders.has(tpl.provider)
                return (
                  <button
                    key={tpl.provider}
                    type='button'
                    disabled={alreadyAdded}
                    onClick={() => openNewWallet(tpl)}
                    className={cn(
                      'flex items-center justify-between rounded-lg border px-3 py-2.5 text-left transition-colors',
                      alreadyAdded
                        ? 'cursor-not-allowed border-border bg-shell/40 opacity-55'
                        : 'border-border hover:border-primary/60 hover:bg-shell/50',
                    )}
                  >
                    <div className='min-w-0'>
                      <p className='truncate text-xs font-medium text-foreground'>
                        {tpl.displayName}
                      </p>
                      <p className='font-mono text-[10px] text-muted-foreground'>
                        {tpl.defaultCurrency}
                      </p>
                    </div>
                    {alreadyAdded ? (
                      <Badge variant='outline' className='text-[10px]'>
                        Added
                      </Badge>
                    ) : null}
                  </button>
                )
              })}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Wallet Details Dialog */}
      <Dialog
        open={Boolean(editingWallet)}
        onOpenChange={(open) => {
          if (!open) setEditingWallet(null)
        }}
      >
        <DialogContent className='max-w-md'>
          <DialogHeader>
            <DialogTitle>
              {editingTemplate?.displayName || editingWallet?.label} Details
            </DialogTitle>
            <DialogDescription>
              Enter the account details buyers will transfer money to.
            </DialogDescription>
          </DialogHeader>

          {editingWallet ? (
            <div className='space-y-3'>
              <div className='grid gap-3 sm:grid-cols-2'>
                <div className='space-y-1.5'>
                  <Label>Display Label</Label>
                  <Input
                    maxLength={60}
                    value={editingWallet.label}
                    onChange={(e) =>
                      setEditingWallet({
                        ...editingWallet,
                        label: e.target.value,
                      })
                    }
                  />
                </div>
                <div className='space-y-1.5'>
                  <Label>Currency</Label>
                  <Input
                    maxLength={10}
                    className='font-mono uppercase'
                    value={editingWallet.currency}
                    onChange={(e) =>
                      setEditingWallet({
                        ...editingWallet,
                        currency: e.target.value.toUpperCase(),
                      })
                    }
                  />
                </div>
              </div>

              {(editingTemplate?.merchantFields ?? []).map((field) => {
                const value =
                  field.key === 'accountTitle'
                    ? editingWallet.accountTitle
                    : field.key === 'accountNumber'
                      ? editingWallet.accountNumber
                      : editingWallet.iban || ''
                return (
                  <div key={field.key} className='space-y-1.5'>
                    <Label>{field.label}</Label>
                    <Input
                      placeholder={field.placeholder}
                      className={field.key !== 'accountTitle' ? 'font-mono text-xs' : ''}
                      value={value}
                      onChange={(e) =>
                        setEditingWallet({
                          ...editingWallet,
                          [field.key]: e.target.value,
                        })
                      }
                    />
                  </div>
                )
              })}

              <div className='space-y-1.5'>
                <Label>Short Note for Buyers (optional)</Label>
                <Input
                  maxLength={200}
                  placeholder='e.g. Please send exact amount without fee deduction'
                  value={editingWallet.instructions || ''}
                  onChange={(e) =>
                    setEditingWallet({
                      ...editingWallet,
                      instructions: e.target.value,
                    })
                  }
                />
              </div>

              {editingTemplate ? (
                <div className='rounded-lg border border-border bg-shell/40 px-3 py-2 text-[11px] text-muted-foreground'>
                  <span className='font-medium text-foreground'>
                    Predefined buyer inputs:
                  </span>{' '}
                  {editingTemplate.buyerInputs.primary.label} (primary) or{' '}
                  {editingTemplate.buyerInputs.fallback.label} (fallback).
                </div>
              ) : null}
            </div>
          ) : null}

          <DialogFooter>
            <Button
              type='button'
              variant='outline'
              onClick={() => setEditingWallet(null)}
            >
              Cancel
            </Button>
            <Button type='button' onClick={saveWalletDraft}>
              Save Wallet
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
