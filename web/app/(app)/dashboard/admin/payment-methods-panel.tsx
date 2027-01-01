'use client'

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Trash2 } from 'lucide-react'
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
import httpBrowserClient from '@/lib/httpBrowserClient'
import { apiErrorMessage } from '@/lib/utils/errorHandler'

export interface EditablePaymentMethod {
  id: string
  label: string
  accountTitle: string
  number: string
  note?: string
  enabled: boolean
}

export default function AdminPaymentMethodsPanel({
  enabled,
}: {
  enabled: boolean
}) {
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<EditablePaymentMethod | null>(null)
  const [isNew, setIsNew] = useState(false)

  const settings = useQuery({
    queryKey: ['admin-system-settings'],
    enabled,
    queryFn: () =>
      httpBrowserClient
        .get<{ paymentMethods: EditablePaymentMethod[] }>('/admin/settings')
        .then((r) => r.data),
  })

  const methods = settings.data?.paymentMethods ?? []

  const save = useMutation({
    mutationFn: (nextMethods: EditablePaymentMethod[]) =>
      httpBrowserClient
        .post('/admin/settings/payment-methods', {
          paymentMethods: nextMethods,
        })
        .then((r) => r.data),
    onSuccess: () => {
      setEditing(null)
      toast({ title: 'Payment methods updated' })
      queryClient.invalidateQueries({ queryKey: ['admin-system-settings'] })
      queryClient.invalidateQueries({ queryKey: ['billing-catalog'] })
    },
    onError: (err) =>
      toast({
        title: 'Save failed',
        description: apiErrorMessage(err),
        variant: 'destructive',
      }),
  })

  const openNew = () => {
    setIsNew(true)
    setEditing({
      id: `method_${Date.now()}`,
      label: '',
      accountTitle: 'DuckPay',
      number: '',
      note: '',
      enabled: true,
    })
  }

  const openEdit = (m: EditablePaymentMethod) => {
    setIsNew(false)
    setEditing({ ...m })
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing) return
    if (!editing.label.trim() || !editing.number.trim()) {
      toast({
        title: 'Missing details',
        description: 'Label and Number / IBAN are required.',
        variant: 'destructive',
      })
      return
    }
    const nextMethods = isNew
      ? [...methods, editing]
      : methods.map((m) => (m.id === editing.id ? editing : m))
    save.mutate(nextMethods)
  }

  const handleToggle = (id: string, nextEnabled: boolean) => {
    const nextMethods = methods.map((m) =>
      m.id === id ? { ...m, enabled: nextEnabled } : m,
    )
    save.mutate(nextMethods)
  }

  const handleDelete = (id: string) => {
    save.mutate(methods.filter((m) => m.id !== id))
  }

  return (
    <>
      <Card>
        <CardHeader className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
          <div>
            <CardTitle className='text-base'>Payment Methods</CardTitle>
            <CardDescription>
              Accounts shown on the DuckPay billing checkout page.
            </CardDescription>
          </div>
          <Button
            type='button'
            size='sm'
            className='self-start sm:self-auto'
            onClick={openNew}
          >
            <Plus className='mr-1.5 h-3.5 w-3.5' />
            Add Method
          </Button>
        </CardHeader>
        <CardContent className='space-y-3'>
          {methods.length === 0 ? (
            <div className='rounded-xl border border-dashed border-border bg-shell/30 px-4 py-8 text-center'>
              <p className='text-sm font-medium text-foreground'>
                No payment methods configured
              </p>
            </div>
          ) : (
            methods.map((m) => (
              <div
                key={m.id}
                className='flex flex-col gap-3 rounded-xl border border-border bg-background px-4 py-3 sm:flex-row sm:items-center sm:justify-between'
              >
                <div className='min-w-0'>
                  <div className='flex flex-wrap items-center gap-2'>
                    <p className='text-sm font-medium text-foreground'>
                      {m.label || 'Method'}
                    </p>
                    {!m.enabled ? (
                      <Badge variant='outline' className='text-[10px]'>
                        Hidden
                      </Badge>
                    ) : null}
                  </div>
                  <p className='mt-0.5 truncate text-xs text-muted-foreground'>
                    {m.accountTitle} ·{' '}
                    <span className='font-mono'>{m.number}</span>
                  </p>
                </div>

                <div className='flex shrink-0 items-center gap-2'>
                  <Switch
                    checked={m.enabled}
                    disabled={save.isPending}
                    onCheckedChange={(v) => handleToggle(m.id, v)}
                    aria-label={`Toggle ${m.label}`}
                  />
                  <Button
                    type='button'
                    variant='ghost'
                    size='icon'
                    aria-label={`Edit ${m.label}`}
                    onClick={() => openEdit(m)}
                  >
                    <Pencil className='h-3.5 w-3.5' />
                  </Button>
                  <Button
                    type='button'
                    variant='ghost'
                    size='icon'
                    disabled={save.isPending}
                    aria-label={`Delete ${m.label}`}
                    onClick={() => handleDelete(m.id)}
                  >
                    <Trash2 className='h-3.5 w-3.5 text-destructive' />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null)
        }}
      >
        <DialogContent className='gap-4 p-5 sm:max-w-[460px]'>
          <DialogHeader className='space-y-1'>
            <DialogTitle className='text-base font-semibold'>
              {isNew ? 'Add Payment Method' : 'Edit Payment Method'}
            </DialogTitle>
            <DialogDescription className='text-xs'>
              Billing account details shown to upgrading merchants.
            </DialogDescription>
          </DialogHeader>

          {editing ? (
            <form onSubmit={handleSave} className='space-y-4'>
              <div className='grid gap-3 sm:grid-cols-2'>
                <div className='space-y-1.5'>
                  <Label className='text-xs'>Label</Label>
                  <Input
                    placeholder='e.g. Easypaisa'
                    className='h-9 text-sm'
                    value={editing.label}
                    onChange={(e) =>
                      setEditing({ ...editing, label: e.target.value })
                    }
                  />
                </div>
                <div className='space-y-1.5'>
                  <Label className='text-xs'>Account Title</Label>
                  <Input
                    placeholder='e.g. DuckPay'
                    className='h-9 text-sm'
                    value={editing.accountTitle}
                    onChange={(e) =>
                      setEditing({ ...editing, accountTitle: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className='space-y-1.5'>
                <Label className='text-xs'>Number / IBAN</Label>
                <Input
                  placeholder='03XXXXXXXXX or PK...'
                  className='h-9 font-mono text-xs'
                  value={editing.number}
                  onChange={(e) =>
                    setEditing({ ...editing, number: e.target.value })
                  }
                />
              </div>

              <div className='space-y-1.5'>
                <Label className='text-xs'>
                  Note{' '}
                  <span className='font-normal text-muted-foreground'>
                    (optional)
                  </span>
                </Label>
                <Input
                  placeholder='e.g. Send via Raast for zero fee'
                  className='h-9 text-sm'
                  value={editing.note ?? ''}
                  onChange={(e) =>
                    setEditing({ ...editing, note: e.target.value })
                  }
                />
              </div>

              <DialogFooter className='border-t border-border pt-4'>
                <Button
                  type='button'
                  variant='outline'
                  size='sm'
                  onClick={() => setEditing(null)}
                >
                  Cancel
                </Button>
                <Button type='submit' size='sm' disabled={save.isPending}>
                  {save.isPending ? 'Saving…' : 'Save'}
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  )
}
