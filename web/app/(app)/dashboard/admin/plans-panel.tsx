'use client'

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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
import { Textarea } from '@/components/ui/textarea'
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
  features?: string[]
}

function defaultFeaturesFor(p: EditablePlan): string[] {
  return [
    p.maxDevices < 0
      ? 'Unlimited Android devices'
      : `${p.maxDevices} linked Android ${p.maxDevices === 1 ? 'device' : 'devices'}`,
    p.monthlyTransactions < 0
      ? 'Unlimited transactions / month'
      : `${new Intl.NumberFormat('en-US').format(p.monthlyTransactions)} transactions / month`,
    `${p.apiRequestsPerMinute} req/min verify API`,
    ...(p.hmacWebhooks ? ['HMAC-signed webhooks'] : []),
    ...(p.supportLabel ? [p.supportLabel] : []),
  ]
}

function formatPkr(amount: number): string {
  return amount === 0
    ? 'Free'
    : `Rs. ${new Intl.NumberFormat('en-US').format(amount)}`
}

export default function AdminPlansPanel({ enabled }: { enabled: boolean }) {
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<EditablePlan | null>(null)
  const [featuresText, setFeaturesText] = useState('')

  const settings = useQuery({
    queryKey: ['admin-system-settings'],
    enabled,
    queryFn: () =>
      httpBrowserClient
        .get<{ plans: EditablePlan[] }>('/admin/settings')
        .then((r) => r.data),
  })

  const plans = settings.data?.plans ?? []

  const save = useMutation({
    mutationFn: (nextPlans: EditablePlan[]) =>
      httpBrowserClient
        .post('/admin/settings/plans', { plans: nextPlans })
        .then((r) => r.data),
    onSuccess: () => {
      setEditing(null)
      toast({
        title: 'Plan saved',
        description: 'Checkout catalog updated live.',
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

  const openEdit = (p: EditablePlan) => {
    setEditing({ ...p })
    const initialFeatures = p.features?.length ? p.features : defaultFeaturesFor(p)
    setFeaturesText(initialFeatures.join('\n'))
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing) return
    const parsedFeatures = featuresText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
    const updatedPlan: EditablePlan = {
      ...editing,
      features: parsedFeatures,
    }
    const nextPlans = plans.map((p) =>
      p.tier === updatedPlan.tier ? updatedPlan : p,
    )
    save.mutate(nextPlans)
  }

  return (
    <>
      <div className='grid gap-4 lg:grid-cols-2'>
        {plans.map((p) => (
          <Card key={p.tier}>
            <CardHeader className='flex flex-row items-center justify-between gap-2 pb-3'>
              <div className='flex flex-wrap items-center gap-2'>
                <CardTitle className='text-base'>{p.name || p.tier}</CardTitle>
                <Badge variant='secondary' className='font-mono text-[10px]'>
                  {p.tier}
                </Badge>
                {p.popular ? <Badge className='text-[10px]'>Popular</Badge> : null}
              </div>
              <Button
                type='button'
                size='sm'
                variant='outline'
                onClick={() => openEdit(p)}
              >
                <Pencil className='mr-1.5 h-3.5 w-3.5' />
                Edit
              </Button>
            </CardHeader>
            <CardContent className='divide-y divide-border text-sm'>
              <SummaryRow
                label='Monthly / Yearly'
                value={`${formatPkr(p.monthlyPricePkr)} · ${formatPkr(p.yearlyPricePkr)}`}
              />
              <SummaryRow
                label='Devices'
                value={p.maxDevices < 0 ? 'Unlimited' : String(p.maxDevices)}
              />
              <SummaryRow
                label='Transactions / mo'
                value={
                  p.monthlyTransactions < 0
                    ? 'Unlimited'
                    : new Intl.NumberFormat('en-US').format(p.monthlyTransactions)
                }
              />
              <SummaryRow
                label='Rate Limit'
                value={`${p.apiRequestsPerMinute} req/min`}
              />
              <SummaryRow label='Support' value={p.supportLabel || '—'} />
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null)
        }}
      >
        <DialogContent className='gap-4 p-5 sm:max-w-[500px]'>
          <DialogHeader className='space-y-1'>
            <DialogTitle className='text-base font-semibold'>
              Edit {editing?.tier} Plan
            </DialogTitle>
            <DialogDescription className='text-xs'>
              Changes update the live pricing catalog immediately.
            </DialogDescription>
          </DialogHeader>

          {editing ? (
            <form onSubmit={handleSave} className='space-y-4'>
              <div className='grid gap-3 sm:grid-cols-2'>
                <div className='space-y-1.5'>
                  <Label className='text-xs'>Display Name</Label>
                  <Input
                    className='h-9 text-sm'
                    value={editing.name}
                    onChange={(e) =>
                      setEditing({ ...editing, name: e.target.value })
                    }
                  />
                </div>
                <div className='space-y-1.5'>
                  <Label className='text-xs'>Support Label</Label>
                  <Input
                    className='h-9 text-sm'
                    value={editing.supportLabel}
                    onChange={(e) =>
                      setEditing({ ...editing, supportLabel: e.target.value })
                    }
                  />
                </div>
                <div className='space-y-1.5 sm:col-span-2'>
                  <Label className='text-xs'>Tagline</Label>
                  <Input
                    className='h-9 text-sm'
                    value={editing.tagline}
                    onChange={(e) =>
                      setEditing({ ...editing, tagline: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className='grid gap-3 border-t border-border pt-4 sm:grid-cols-2'>
                <div className='space-y-1.5'>
                  <Label className='text-xs'>Monthly (PKR)</Label>
                  <Input
                    type='number'
                    className='h-9 font-mono text-xs'
                    value={editing.monthlyPricePkr}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        monthlyPricePkr: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>
                <div className='space-y-1.5'>
                  <Label className='text-xs'>Yearly (PKR)</Label>
                  <Input
                    type='number'
                    className='h-9 font-mono text-xs'
                    value={editing.yearlyPricePkr}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        yearlyPricePkr: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>
                <div className='space-y-1.5'>
                  <Label className='text-xs'>Max Devices</Label>
                  <Input
                    type='number'
                    className='h-9 font-mono text-xs'
                    value={editing.maxDevices}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        maxDevices: Number(e.target.value) || 1,
                      })
                    }
                  />
                </div>
                <div className='space-y-1.5'>
                  <Label className='text-xs'>Transactions / mo</Label>
                  <Input
                    type='number'
                    className='h-9 font-mono text-xs'
                    value={editing.monthlyTransactions}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        monthlyTransactions: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>
                <div className='space-y-1.5'>
                  <Label className='text-xs'>API Rate Limit (req/min)</Label>
                  <Input
                    type='number'
                    className='h-9 font-mono text-xs'
                    value={editing.apiRequestsPerMinute}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        apiRequestsPerMinute: Number(e.target.value) || 1,
                      })
                    }
                  />
                </div>
                <div className='flex items-center justify-between rounded-lg border border-border px-3 py-2'>
                  <Label className='text-xs'>Most Popular</Label>
                  <Switch
                    checked={editing.popular}
                    onCheckedChange={(v) =>
                      setEditing({ ...editing, popular: v })
                    }
                  />
                </div>
                <div className='space-y-1.5 sm:col-span-2'>
                  <Label className='text-xs'>
                    Features{' '}
                    <span className='font-normal text-muted-foreground'>
                      (one per line)
                    </span>
                  </Label>
                  <Textarea
                    rows={4}
                    placeholder='1 linked Android device&#10;160 transactions / month'
                    className='text-xs'
                    value={featuresText}
                    onChange={(e) => setFeaturesText(e.target.value)}
                  />
                </div>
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
                  {save.isPending ? 'Saving…' : 'Save Plan'}
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  )
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className='flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0'>
      <span className='shrink-0 text-xs text-muted-foreground'>{label}</span>
      <span className='truncate text-right text-xs font-medium text-foreground'>
        {value}
      </span>
    </div>
  )
}
