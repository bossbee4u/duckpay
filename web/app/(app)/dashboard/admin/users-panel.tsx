'use client'

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import httpBrowserClient from '@/lib/httpBrowserClient'
import { apiErrorMessage } from '@/lib/utils/errorHandler'

interface AdminUserRow {
  id: string
  name: string
  email: string
  role: string
  tier: string
  expiresAt?: string | null
}

const TIERS = ['FREE', 'STARTER', 'PRO', 'ENTERPRISE'] as const

export default function AdminUsersPanel({ enabled }: { enabled: boolean }) {
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')

  const users = useQuery({
    queryKey: ['admin-users', search],
    enabled,
    queryFn: () =>
      httpBrowserClient
        .get<AdminUserRow[]>('/admin/users', { params: { search: search || undefined } })
        .then((r) => r.data),
  })

  const assignPlan = useMutation({
    mutationFn: ({ email, tier }: { email: string; tier: string }) =>
      httpBrowserClient.post('/admin/users/plan', { email, tier, validityDays: 30 }).then((r) => r.data),
    onSuccess: (_data, vars) => {
      toast({
        title: 'Plan updated',
        description: `${vars.email} is now on ${vars.tier}.`,
      })
      queryClient.invalidateQueries({ queryKey: ['admin-users'] })
    },
    onError: (err) =>
      toast({
        title: 'Update failed',
        description: apiErrorMessage(err),
        variant: 'destructive',
      }),
  })

  const rows = users.data ?? []

  return (
    <Card>
      <CardHeader className='flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between'>
        <CardTitle className='text-base'>Users &amp; Direct Plans</CardTitle>
        <Input
          placeholder='Search by email or name...'
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className='sm:max-w-xs'
        />
      </CardHeader>
      <CardContent className='divide-y p-0'>
        {rows.length === 0 ? (
          <p className='px-6 py-8 text-sm text-muted-foreground'>No users found.</p>
        ) : (
          rows.map((u) => (
            <div
              key={u.id}
              className='flex flex-col gap-2.5 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6'
            >
              <div className='min-w-0 text-sm'>
                <div className='flex items-center gap-2'>
                  <span className='truncate font-medium'>
                    {u.name || u.email}
                  </span>
                  {u.role === 'ADMIN' && (
                    <Badge variant='outline' className='text-[10px]'>
                      ADMIN
                    </Badge>
                  )}
                </div>
                <p className='truncate font-mono text-xs text-muted-foreground'>
                  {u.email}
                </p>
              </div>
              <Select
                value={u.tier}
                disabled={assignPlan.isPending}
                onValueChange={(tier) => assignPlan.mutate({ email: u.email, tier })}
              >
                <SelectTrigger className='w-full max-sm:h-10 sm:w-36'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIERS.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  )
}
