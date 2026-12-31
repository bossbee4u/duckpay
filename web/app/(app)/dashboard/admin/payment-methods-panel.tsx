'use client'

import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Save, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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

export default function AdminPaymentMethodsPanel({ enabled }: { enabled: boolean }) {
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const [methods, setMethods] = useState<EditablePaymentMethod[]>([])

  const settings = useQuery({
    queryKey: ['admin-system-settings'],
    enabled,
    queryFn: () =>
      httpBrowserClient
        .get<{ paymentMethods: EditablePaymentMethod[] }>('/admin/settings')
        .then((r) => r.data),
  })

  useEffect(() => {
    if (settings.data?.paymentMethods) {
      setMethods(settings.data.paymentMethods)
    }
  }, [settings.data])

  const save = useMutation({
    mutationFn: () =>
      httpBrowserClient
        .post('/admin/settings/payment-methods', { paymentMethods: methods })
        .then((r) => r.data),
    onSuccess: () => {
      toast({
        title: 'Payment methods saved',
        description: 'Checkout wallet options updated live.',
      })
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

  const update = (idx: number, patch: Partial<EditablePaymentMethod>) => {
    setMethods((prev) => prev.map((m, i) => (i === idx ? { ...m, ...patch } : m)))
  }

  const addMethod = () => {
    setMethods((prev) => [
      ...prev,
      {
        id: `method_${Date.now()}`,
        label: 'Bank Transfer',
        accountTitle: 'DuckPay',
        number: '',
        note: '',
        enabled: true,
      },
    ])
  }

  return (
    <div className='space-y-4'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h2 className='text-base font-semibold'>Payment Methods</h2>
        <div className='flex items-center gap-2'>
          <Button size='sm' variant='outline' onClick={addMethod}>
            <Plus className='mr-1.5 h-3.5 w-3.5' />
            Add Method
          </Button>
          <Button size='sm' disabled={save.isPending} onClick={() => save.mutate()}>
            <Save className='mr-1.5 h-3.5 w-3.5' />
            {save.isPending ? 'Saving…' : 'Save Changes'}
          </Button>
        </div>
      </div>

      <div className='grid gap-4 lg:grid-cols-2'>
        {methods.map((m, idx) => (
          <Card key={m.id}>
            <CardHeader className='pb-3'>
              <div className='flex items-center justify-between gap-2'>
                <CardTitle className='text-sm'>{m.label || 'Method'}</CardTitle>
                <div className='flex items-center gap-2'>
                  <Switch
                    checked={m.enabled}
                    onCheckedChange={(v) => update(idx, { enabled: v })}
                  />
                  <Button
                    variant='ghost'
                    size='icon'
                    aria-label='Delete method'
                    onClick={() => setMethods((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className='h-4 w-4 text-destructive' />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className='space-y-3'>
              <div className='grid gap-3 sm:grid-cols-2'>
                <div className='space-y-1'>
                  <Label className='text-xs'>Label</Label>
                  <Input
                    value={m.label}
                    onChange={(e) => update(idx, { label: e.target.value })}
                  />
                </div>
                <div className='space-y-1'>
                  <Label className='text-xs'>Account Title</Label>
                  <Input
                    value={m.accountTitle}
                    onChange={(e) => update(idx, { accountTitle: e.target.value })}
                  />
                </div>
              </div>
              <div className='space-y-1'>
                <Label className='text-xs'>Number / IBAN</Label>
                <Input
                  placeholder='03XXXXXXXXX or PK...'
                  className='font-mono'
                  value={m.number}
                  onChange={(e) => update(idx, { number: e.target.value })}
                />
              </div>
              <div className='space-y-1'>
                <Label className='text-xs'>Note (optional)</Label>
                <Input
                  placeholder='e.g. Send via Raast for zero fee'
                  value={m.note ?? ''}
                  onChange={(e) => update(idx, { note: e.target.value })}
                />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
