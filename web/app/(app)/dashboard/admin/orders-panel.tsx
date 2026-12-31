'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, XCircle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useToast } from '@/hooks/use-toast'
import httpBrowserClient from '@/lib/httpBrowserClient'
import { apiErrorMessage } from '@/lib/utils/errorHandler'

interface AdminOrderItem {
  _id: string
  userEmail: string
  targetTier: string
  billingCycle: string
  amountPkr: number
  paymentMethod: string
  transactionId: string
  senderName: string
  note?: string | null
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  createdAt: string
}

export default function AdminOrdersPanel({ enabled }: { enabled: boolean }) {
  const { toast } = useToast()
  const queryClient = useQueryClient()

  const orders = useQuery({
    queryKey: ['admin-plan-orders'],
    enabled,
    queryFn: () =>
      httpBrowserClient.get<AdminOrderItem[]>('/admin/orders').then((r) => r.data),
  })

  const approve = useMutation({
    mutationFn: (id: string) =>
      httpBrowserClient.post(`/admin/orders/${id}/approve`).then((r) => r.data),
    onSuccess: () => {
      toast({
        title: 'Order approved',
        description: 'Plan has been activated directly on the user account.',
      })
      queryClient.invalidateQueries({ queryKey: ['admin-plan-orders'] })
    },
    onError: (err) =>
      toast({
        title: 'Approve failed',
        description: apiErrorMessage(err),
        variant: 'destructive',
      }),
  })

  const reject = useMutation({
    mutationFn: (id: string) =>
      httpBrowserClient.post(`/admin/orders/${id}/reject`, {}).then((r) => r.data),
    onSuccess: () => {
      toast({ title: 'Order rejected' })
      queryClient.invalidateQueries({ queryKey: ['admin-plan-orders'] })
    },
    onError: (err) =>
      toast({
        title: 'Reject failed',
        description: apiErrorMessage(err),
        variant: 'destructive',
      }),
  })

  const rows = orders.data ?? []

  return (
    <Card>
      <CardHeader className='pb-3'>
        <CardTitle className='text-base'>Plan Upgrade Orders</CardTitle>
      </CardHeader>
      <CardContent className='divide-y p-0'>
        {rows.length === 0 ? (
          <p className='px-6 py-8 text-sm text-muted-foreground'>
            No plan upgrade orders yet.
          </p>
        ) : (
          rows.map((o) => (
            <div
              key={o._id}
              className='flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between'
            >
              <div className='space-y-0.5 text-sm'>
                <div className='flex flex-wrap items-center gap-2'>
                  <span className='font-medium'>{o.userEmail}</span>
                  <Badge variant='outline'>
                    {o.targetTier} · {o.billingCycle}
                  </Badge>
                  <Badge
                    variant={
                      o.status === 'APPROVED'
                        ? 'default'
                        : o.status === 'REJECTED'
                          ? 'destructive'
                          : 'secondary'
                    }
                  >
                    {o.status}
                  </Badge>
                </div>
                <p className='font-mono text-xs text-muted-foreground'>
                  Rs. {o.amountPkr.toLocaleString()} · {o.paymentMethod.toUpperCase()} ·{' '}
                  {o.transactionId} · {o.senderName}
                </p>
              </div>
              {o.status === 'PENDING' && (
                <div className='flex items-center gap-2'>
                  <Button
                    size='sm'
                    disabled={approve.isPending}
                    onClick={() => approve.mutate(o._id)}
                  >
                    <CheckCircle2 className='mr-1.5 h-3.5 w-3.5' />
                    Approve &amp; Activate
                  </Button>
                  <Button
                    size='sm'
                    variant='outline'
                    disabled={reject.isPending}
                    onClick={() => reject.mutate(o._id)}
                  >
                    <XCircle className='mr-1.5 h-3.5 w-3.5' />
                    Reject
                  </Button>
                </div>
              )}
            </div>
          ))
        )}
      </CardContent>
    </Card>
  )
}
