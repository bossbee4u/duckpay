'use client'

import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Save } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { useToast } from '@/hooks/use-toast'
import httpBrowserClient from '@/lib/httpBrowserClient'
import { apiErrorMessage } from '@/lib/utils/errorHandler'

export interface EditablePlan {
  tier: 'FREE' | 'STARTER' | 'PRO' | 'ENTERPRISE'
  name: string
  tagline: string
  popular: boolean
  monthlyPricePkr: number
  yearlyPricePkr: number
  maxDevices: number
  monthlyTransactions: number
  apiRequestsPerMinute: number
  supportLabel: string
  hmacWebhooks: boolean
}

export default function AdminPlansPanel({ enabled }: { enabled: boolean }) {
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const [plans, setPlans] = useState<EditablePlan[]>([])

  const settings = useQuery({
    queryKey: ['admin-system-settings'],
    enabled,
    queryFn: () =>
      httpBrowserClient.get<{ plans: EditablePlan[] }>('/admin/settings').then((r) => r.data),
  })

  useEffect(() => {
    if (settings.data?.plans) {
      setPlans(settings.data.plans)
    }
  }, [settings.data])

  const save = useMutation({
    mutationFn: () =>
      httpBrowserClient.post('/admin/settings/plans', { plans }).then((r) => r.data),
    onSuccess: () => {
      toast({ title: 'Plans saved', description: 'Checkout catalog updated live.' })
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

  const update = (idx: number, patch: Partial<EditablePlan>) => {
    setPlans((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)))
  }

  return (
    <div className='space-y-4'>
      <div className='flex items-center justify-between'>
        <h2 className='text-base font-semibold'>Plans &amp; Pricing</h2>
        <Button size='sm' disabled={save.isPending || plans.length === 0} onClick={() => save.mutate()}>
          <Save className='mr-1.5 h-3.5 w-3.5' />
          {save.isPending ? 'Saving…' : 'Save Plans'}
        </Button>
      </div>

      <div className='grid gap-4 lg:grid-cols-2'>
        {plans.map((p, idx) => (
          <Card key={p.tier}>
            <CardHeader className='pb-3'>
              <div className='flex items-center justify-between'>
                <div className='flex items-center gap-2'>
                  <CardTitle className='text-sm'>{p.tier}</CardTitle>
                  {p.popular && <Badge>Most Popular</Badge>}
                </div>
                <div className='flex items-center gap-2 text-xs text-muted-foreground'>
                  <span>Popular</span>
                  <Switch
                    checked={p.popular}
                    onCheckedChange={(v) => update(idx, { popular: v })}
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent className='grid gap-3 sm:grid-cols-2'>
              <div className='space-y-1'>
                <Label className='text-xs'>Display Name</Label>
                <Input value={p.name} onChange={(e) => update(idx, { name: e.target.value })} />
              </div>
              <div className='space-y-1'>
                <Label className='text-xs'>Support Label</Label>
                <Input
                  value={p.supportLabel}
                  onChange={(e) => update(idx, { supportLabel: e.target.value })}
                />
              </div>
              <div className='space-y-1 sm:col-span-2'>
                <Label className='text-xs'>Tagline</Label>
                <Input value={p.tagline} onChange={(e) => update(idx, { tagline: e.target.value })} />
              </div>
              <div className='space-y-1'>
                <Label className='text-xs'>Monthly (PKR)</Label>
                <Input
                  type='number'
                  value={p.monthlyPricePkr}
                  onChange={(e) => update(idx, { monthlyPricePkr: Number(e.target.value) || 0 })}
                />
              </div>
              <div className='space-y-1'>
                <Label className='text-xs'>Yearly (PKR)</Label>
                <Input
                  type='number'
                  value={p.yearlyPricePkr}
                  onChange={(e) => update(idx, { yearlyPricePkr: Number(e.target.value) || 0 })}
                />
              </div>
              <div className='space-y-1'>
                <Label className='text-xs'>Max Devices</Label>
                <Input
                  type='number'
                  value={p.maxDevices}
                  onChange={(e) => update(idx, { maxDevices: Number(e.target.value) || 1 })}
                />
              </div>
              <div className='space-y-1'>
                <Label className='text-xs'>Transactions / mo</Label>
                <Input
                  type='number'
                  value={p.monthlyTransactions}
                  onChange={(e) => update(idx, { monthlyTransactions: Number(e.target.value) || 0 })}
                />
              </div>
              <div className='space-y-1 sm:col-span-2'>
                <Label className='text-xs'>API Rate Limit (req/min)</Label>
                <Input
                  type='number'
                  value={p.apiRequestsPerMinute}
                  onChange={(e) => update(idx, { apiRequestsPerMinute: Number(e.target.value) || 1 })}
                />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
