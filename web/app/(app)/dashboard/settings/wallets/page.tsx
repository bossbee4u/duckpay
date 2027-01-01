'use client'

import { useMemo, useState } from 'react'
import { Pencil, Plus, Search, Trash2 } from 'lucide-react'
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
import { useToast } from '@/hooks/use-toast'
import {
  type StoredMerchantWalletItem,
  type WalletTemplateItem,
  useCheckoutConfig,
  useUpdateCheckoutConfig,
} from '@/lib/api/duckpay'
import { cn } from '@/lib/utils'
import { apiErrorMessage } from '@/lib/utils/errorHandler'

export default function WalletsSettingsPage() {
  const { toast } = useToast()
  const { data, isLoading } = useCheckoutConfig()
  const updateConfig = useUpdateCheckoutConfig()

  const wallets = useMemo(() => data?.config.wallets ?? [], [data])
  const templates = useMemo(() => data?.walletTemplates ?? [], [data])
  const templateMap = useMemo(
    () => new Map(templates.map((t) => [t.provider, t])),
    [templates],
  )
  const configuredProviders = useMemo(
    () => new Set(wallets.map((w) => w.provider)),
    [wallets],
  )

  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerSearch, setPickerSearch] = useState('')
  const [pickerRegion, setPickerRegion] = useState<'ALL' | 'PK' | 'INTL'>('ALL')
  const [editingWallet, setEditingWallet] =
    useState<StoredMerchantWalletItem | null>(null)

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

  const persistWallets = (
    nextWallets: StoredMerchantWalletItem[],
    successMsg: string,
  ) => {
    updateConfig.mutate(
      { wallets: nextWallets },
      {
        onSuccess: () => {
          setEditingWallet(null)
          toast({ title: successMsg })
        },
        onError: (err) => {
          toast({
            title: 'Could not update wallets',
            description: apiErrorMessage(err),
            variant: 'destructive',
          })
        },
      },
    )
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

  const handleSaveWallet = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingWallet) return
    if (
      !editingWallet.accountTitle.trim() ||
      !editingWallet.accountNumber.trim()
    ) {
      toast({
        title: 'Missing details',
        description: 'Account Title and Account Number are required.',
        variant: 'destructive',
      })
      return
    }
    const exists = wallets.some((w) => w.provider === editingWallet.provider)
    const nextWallets = exists
      ? wallets.map((w) =>
          w.provider === editingWallet.provider ? editingWallet : w,
        )
      : [...wallets, { ...editingWallet, sortOrder: wallets.length }]
    persistWallets(nextWallets, exists ? 'Wallet updated' : 'Wallet added')
  }

  const handleToggleWallet = (provider: string, enabled: boolean) => {
    const nextWallets = wallets.map((w) =>
      w.provider === provider ? { ...w, enabled } : w,
    )
    persistWallets(nextWallets, enabled ? 'Wallet enabled' : 'Wallet hidden')
  }

  const handleRemoveWallet = (provider: string) => {
    const nextWallets = wallets
      .filter((w) => w.provider !== provider)
      .map((w, idx) => ({ ...w, sortOrder: idx }))
    persistWallets(nextWallets, 'Wallet removed')
  }

  if (isLoading) {
    return (
      <div className='text-sm text-muted-foreground'>Loading wallets…</div>
    )
  }

  const editingTemplate = editingWallet
    ? templateMap.get(editingWallet.provider) ?? null
    : null

  return (
    <>
      <Card>
        <CardHeader className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
          <div>
            <CardTitle className='text-base'>Receiving Wallets</CardTitle>
            <CardDescription>
              One account per wallet or bank.
            </CardDescription>
          </div>
          <Button
            type='button'
            size='sm'
            className='self-start sm:self-auto'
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
                Add a wallet or bank to start accepting checkout payments.
              </p>
            </div>
          ) : (
            wallets.map((wallet) => (
              <div
                key={wallet.provider}
                className='flex flex-col gap-3 rounded-xl border border-border bg-background px-4 py-3 sm:flex-row sm:items-center sm:justify-between'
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
                </div>

                <div className='flex shrink-0 items-center gap-2'>
                  <Switch
                    checked={wallet.enabled}
                    disabled={updateConfig.isPending}
                    onCheckedChange={(v) =>
                      handleToggleWallet(wallet.provider, v)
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
                    disabled={updateConfig.isPending}
                    aria-label={`Remove ${wallet.label}`}
                    onClick={() => handleRemoveWallet(wallet.provider)}
                  >
                    <Trash2 className='h-3.5 w-3.5 text-destructive' />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className='gap-4 p-5 sm:max-w-[500px]'>
          <DialogHeader className='space-y-1'>
            <DialogTitle className='text-base font-semibold'>
              Add Receiving Wallet
            </DialogTitle>
            <DialogDescription className='text-xs'>
              Select a wallet or bank. One account per provider.
            </DialogDescription>
          </DialogHeader>

          <div className='space-y-3'>
            <div className='flex flex-col gap-2 sm:flex-row sm:items-center'>
              <div className='relative flex-1'>
                <Search className='pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground' />
                <Input
                  placeholder='Search wallets or banks…'
                  className='h-9 pl-8 text-sm'
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                />
              </div>
              <div className='grid grid-cols-3 rounded-lg border border-border p-0.5 text-xs sm:flex'>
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
                        : 'International'}
                  </button>
                ))}
              </div>
            </div>

            <div className='no-scrollbar grid max-h-72 gap-2 overflow-y-auto sm:grid-cols-2'>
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

      <Dialog
        open={Boolean(editingWallet)}
        onOpenChange={(open) => {
          if (!open) setEditingWallet(null)
        }}
      >
        <DialogContent className='gap-4 p-5 sm:max-w-[460px]'>
          <DialogHeader className='space-y-1'>
            <DialogTitle className='text-base font-semibold'>
              {editingTemplate?.displayName || editingWallet?.label}
            </DialogTitle>
            <DialogDescription className='text-xs'>
              Account details buyers transfer money to.
            </DialogDescription>
          </DialogHeader>

          {editingWallet ? (
            <form onSubmit={handleSaveWallet} className='space-y-4'>
              <div className='grid gap-3 sm:grid-cols-2'>
                <div className='space-y-1.5'>
                  <Label className='text-xs'>Display Label</Label>
                  <Input
                    maxLength={60}
                    className='h-9 text-sm'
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
                  <Label className='text-xs'>Currency</Label>
                  <Input
                    maxLength={10}
                    className='h-9 font-mono text-xs uppercase'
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
                    <Label className='text-xs'>{field.label}</Label>
                    <Input
                      placeholder={field.placeholder}
                      className={cn(
                        'h-9',
                        field.key !== 'accountTitle'
                          ? 'font-mono text-xs'
                          : 'text-sm',
                      )}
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
                <Label className='text-xs'>
                  Note for Buyers{' '}
                  <span className='font-normal text-muted-foreground'>
                    (optional)
                  </span>
                </Label>
                <Input
                  maxLength={200}
                  placeholder='e.g. Send exact amount'
                  className='h-9 text-sm'
                  value={editingWallet.instructions || ''}
                  onChange={(e) =>
                    setEditingWallet({
                      ...editingWallet,
                      instructions: e.target.value,
                    })
                  }
                />
              </div>

              <DialogFooter className='border-t border-border pt-4'>
                <Button
                  type='button'
                  variant='outline'
                  size='sm'
                  onClick={() => setEditingWallet(null)}
                >
                  Cancel
                </Button>
                <Button
                  type='submit'
                  size='sm'
                  disabled={updateConfig.isPending}
                >
                  {updateConfig.isPending ? 'Saving…' : 'Save Wallet'}
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  )
}
