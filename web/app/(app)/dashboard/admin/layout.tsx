'use client'

import { ShieldAlert } from 'lucide-react'
import { useCurrentUser } from '@/lib/api'

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { data: user, isLoading } = useCurrentUser()
  const isAdmin = user?.role === 'ADMIN'

  if (isLoading) {
    return (
      <div className='flex-1 p-4 text-sm text-muted-foreground sm:p-6 md:p-8'>
        Loading Admin Hub…
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className='flex-1 p-4 py-16 text-center sm:p-6 md:p-8'>
        <ShieldAlert className='mx-auto h-10 w-10 text-destructive' />
        <h1 className='mt-3 text-xl font-semibold'>Admin access required</h1>
        <p className='mt-1 text-sm text-muted-foreground'>
          Your account does not have permission to view this page.
        </p>
      </div>
    )
  }

  return <div className='flex-1 p-4 sm:p-6 md:p-8'>{children}</div>
}
