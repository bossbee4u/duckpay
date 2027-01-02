'use client'

import { useRef, useState } from 'react'
import { Pencil, Upload, X } from 'lucide-react'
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
import { useToast } from '@/hooks/use-toast'
import {
  type StoreCheckoutBranding,
  type StoreCheckoutConfirmation,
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

function initialsFor(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (!parts.length) return 'DP'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

export default function BrandSettingsPage() {
  const { toast } = useToast()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const { data, isLoading } = useCheckoutConfig()
  const updateConfig = useUpdateCheckoutConfig()

  const branding = data?.config.branding ?? EMPTY_BRANDING
  const confirmation = data?.config.confirmation ?? EMPTY_CONFIRMATION

  const [generalOpen, setGeneralOpen] = useState(false)
  const [draftBranding, setDraftBranding] =
    useState<StoreCheckoutBranding>(EMPTY_BRANDING)
  const [draftConfirmation, setDraftConfirmation] =
    useState<StoreCheckoutConfirmation>(EMPTY_CONFIRMATION)
  const [uploadingLogo, setUploadingLogo] = useState(false)

  const openGeneralDialog = () => {
    setDraftBranding({ ...branding })
    setDraftConfirmation({ ...confirmation })
    setGeneralOpen(true)
  }

  const handleLogoUpload = async (file?: File | null) => {
    if (!file) return
    setUploadingLogo(true)
    try {
      const dataUrl = await compressLogoFile(file)
      setDraftBranding((prev) => ({ ...prev, logoUrl: dataUrl }))
      toast({
        title: 'Logo ready',
        description: 'Compressed to WebP under 100 KB.',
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

  const handleSaveGeneral = (e: React.FormEvent) => {
    e.preventDefault()
    if (
      draftConfirmation.mode === 'REDIRECT' &&
      !draftConfirmation.customUrl.trim()
    ) {
      toast({
        title: 'Redirect URL required',
        description: 'Enter an https:// URL or switch to DuckPay Receipt Page.',
        variant: 'destructive',
      })
      return
    }
    updateConfig.mutate(
      { branding: draftBranding, confirmation: draftConfirmation },
      {
        onSuccess: () => {
          setGeneralOpen(false)
          toast({
            title: 'Brand settings saved',
            description: 'Store branding and confirmation mode updated.',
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
      <div className='text-sm text-muted-foreground'>Loading settings…</div>
    )
  }

  return (
    <>
      <Card>
        <CardHeader className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
          <div>
            <CardTitle className='text-base'>Brand Settings</CardTitle>
            <CardDescription>
              Shown on your checkout and payment links.
            </CardDescription>
          </div>
          <Button
            type='button'
            size='sm'
            variant='outline'
            className='self-start sm:self-auto'
            onClick={openGeneralDialog}
          >
            <Pencil className='mr-1.5 h-3.5 w-3.5' />
            Edit
          </Button>
        </CardHeader>
        <CardContent className='divide-y divide-border text-sm'>
          <div className='flex items-center justify-between gap-4 py-3 first:pt-0'>
            <span className='text-muted-foreground'>Store</span>
            <div className='flex items-center gap-2.5'>
              {branding.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={branding.logoUrl}
                  alt='Store logo'
                  className='h-7 w-7 rounded-full border border-border bg-white object-cover'
                />
              ) : (
                <div className='flex h-7 w-7 items-center justify-center rounded-full bg-brand-100 text-[10px] font-semibold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'>
                  {initialsFor(branding.storeName || 'DuckPay')}
                </div>
              )}
              <span className='font-medium text-foreground'>
                {branding.storeName || 'Not set'}
              </span>
            </div>
          </div>

          <SummaryRow
            label='Support Email'
            value={branding.email || 'Not set'}
          />
          <SummaryRow
            label='WhatsApp'
            value={branding.whatsapp || 'Not set'}
            mono={Boolean(branding.whatsapp)}
          />
          <SummaryRow
            label='Phone'
            value={branding.phone || 'Not set'}
            mono={Boolean(branding.phone)}
          />
          <SummaryRow
            label='Confirmation Page'
            value={
              confirmation.mode === 'REDIRECT'
                ? confirmation.customUrl || 'Custom Redirect'
                : 'DuckPay Receipt Page'
            }
            mono={confirmation.mode === 'REDIRECT'}
          />
        </CardContent>
      </Card>

      <Dialog open={generalOpen} onOpenChange={setGeneralOpen}>
        <DialogContent className='gap-4 p-5 sm:max-w-[500px]'>
          <DialogHeader className='space-y-1'>
            <DialogTitle className='text-base font-semibold'>
              Edit Brand Settings
            </DialogTitle>
            <DialogDescription className='text-xs'>
              Shown on your checkout and payment links.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveGeneral} className='space-y-4'>
            <div className='space-y-3'>
              <div className='space-y-1.5'>
                <Label htmlFor='store-name' className='text-xs'>
                  Store Name
                </Label>
                <Input
                  id='store-name'
                  maxLength={80}
                  placeholder='e.g. Bilal Electronics'
                  className='h-9 text-sm'
                  value={draftBranding.storeName}
                  onChange={(e) =>
                    setDraftBranding({
                      ...draftBranding,
                      storeName: e.target.value,
                    })
                  }
                />
              </div>

              <div className='space-y-1.5'>
                <Label htmlFor='store-logo-url' className='text-xs'>
                  Store Logo <span className='font-normal text-muted-foreground'>(optional)</span>
                </Label>
                <div className='flex items-center gap-2'>
                  <Input
                    id='store-logo-url'
                    placeholder='https://... or upload'
                    className='h-9 min-w-0 flex-1 font-mono text-xs'
                    value={
                      draftBranding.logoUrl.startsWith('data:')
                        ? 'Uploaded logo (WebP)'
                        : draftBranding.logoUrl
                    }
                    readOnly={draftBranding.logoUrl.startsWith('data:')}
                    onChange={(e) =>
                      setDraftBranding({
                        ...draftBranding,
                        logoUrl: e.target.value,
                      })
                    }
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
                    className='h-9 shrink-0 px-3 max-sm:h-11 max-sm:rounded-xl'
                    disabled={uploadingLogo}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className='mr-1.5 h-3.5 w-3.5' />
                    {uploadingLogo ? 'Processing…' : 'Upload'}
                  </Button>
                  {draftBranding.logoUrl ? (
                    <Button
                      type='button'
                      variant='ghost'
                      size='icon'
                      className='h-9 w-9 shrink-0 max-sm:h-11 max-sm:w-11 max-sm:rounded-xl'
                      aria-label='Remove logo'
                      onClick={() =>
                        setDraftBranding({ ...draftBranding, logoUrl: '' })
                      }
                    >
                      <X className='h-4 w-4' />
                    </Button>
                  ) : null}
                </div>
                <p className='text-[11px] text-muted-foreground'>
                  Auto-resized to 256×256 WebP (max 100 KB).
                </p>
              </div>
            </div>

            <div className='space-y-3 border-t border-border pt-4'>
              <div className='space-y-1.5'>
                <Label htmlFor='support-email' className='text-xs'>
                  Support Email
                </Label>
                <Input
                  id='support-email'
                  type='email'
                  placeholder='help@store.com'
                  className='h-9 text-sm'
                  value={draftBranding.email}
                  onChange={(e) =>
                    setDraftBranding({
                      ...draftBranding,
                      email: e.target.value,
                    })
                  }
                />
              </div>
              <div className='grid gap-3 sm:grid-cols-2'>
                <div className='space-y-1.5'>
                  <Label htmlFor='support-whatsapp' className='text-xs'>
                    WhatsApp
                  </Label>
                  <Input
                    id='support-whatsapp'
                    placeholder='+923001234567'
                    className='h-9 font-mono text-xs'
                    value={draftBranding.whatsapp}
                    onChange={(e) =>
                      setDraftBranding({
                        ...draftBranding,
                        whatsapp: e.target.value,
                      })
                    }
                  />
                </div>
                <div className='space-y-1.5'>
                  <Label htmlFor='support-phone' className='text-xs'>
                    Phone
                  </Label>
                  <Input
                    id='support-phone'
                    placeholder='03001234567'
                    className='h-9 font-mono text-xs'
                    value={draftBranding.phone}
                    onChange={(e) =>
                      setDraftBranding({
                        ...draftBranding,
                        phone: e.target.value,
                      })
                    }
                  />
                </div>
              </div>
            </div>

            <div className='space-y-2 border-t border-border pt-4'>
              <Label className='text-xs'>After Payment Confirmation</Label>
              <div className='grid gap-2.5 sm:grid-cols-2'>
                <button
                  type='button'
                  onClick={() =>
                    setDraftConfirmation({
                      ...draftConfirmation,
                      mode: 'DUCKPAY',
                    })
                  }
                  className={cn(
                    'rounded-lg border p-3 text-left transition-colors',
                    draftConfirmation.mode === 'DUCKPAY'
                      ? 'border-primary bg-brand-100/50 dark:bg-brand-950/30'
                      : 'border-border hover:bg-shell/50',
                  )}
                >
                  <p className='text-xs font-semibold text-foreground'>
                    DuckPay Receipt Page
                  </p>
                  <p className='mt-0.5 text-[11px] text-muted-foreground'>
                    Built-in PNG receipt confirmation.
                  </p>
                </button>
                <button
                  type='button'
                  onClick={() =>
                    setDraftConfirmation({
                      ...draftConfirmation,
                      mode: 'REDIRECT',
                    })
                  }
                  className={cn(
                    'rounded-lg border p-3 text-left transition-colors',
                    draftConfirmation.mode === 'REDIRECT'
                      ? 'border-primary bg-brand-100/50 dark:bg-brand-950/30'
                      : 'border-border hover:bg-shell/50',
                  )}
                >
                  <p className='text-xs font-semibold text-foreground'>
                    Custom Redirect URL
                  </p>
                  <p className='mt-0.5 text-[11px] text-muted-foreground'>
                    Redirect store buyers after payment.
                  </p>
                </button>
              </div>

              {draftConfirmation.mode === 'REDIRECT' ? (
                <div className='space-y-1.5 pt-1'>
                  <Label htmlFor='custom-redirect-url' className='text-xs'>
                    Redirect URL
                  </Label>
                  <Input
                    id='custom-redirect-url'
                    placeholder='https://mystore.com/thank-you'
                    className='h-9 font-mono text-xs'
                    value={draftConfirmation.customUrl}
                    onChange={(e) =>
                      setDraftConfirmation({
                        ...draftConfirmation,
                        customUrl: e.target.value,
                      })
                    }
                  />
                </div>
              ) : null}
            </div>

            <DialogFooter className='border-t border-border pt-4'>
              <Button
                type='button'
                variant='outline'
                size='sm'
                onClick={() => setGeneralOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type='submit'
                size='sm'
                disabled={updateConfig.isPending}
              >
                {updateConfig.isPending ? 'Saving…' : 'Save'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}

function SummaryRow({
  label,
  value,
  mono = false,
}: {
  label: string
  value: string
  mono?: boolean
}) {
  return (
    <div className='flex items-center justify-between gap-4 py-3 last:pb-0'>
      <span className='shrink-0 text-muted-foreground'>{label}</span>
      <span
        className={cn(
          'truncate text-right font-medium text-foreground',
          mono && 'font-mono text-xs',
        )}
      >
        {value}
      </span>
    </div>
  )
}
