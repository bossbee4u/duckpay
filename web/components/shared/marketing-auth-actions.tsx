'use client'

import { useState } from 'react'
import Link from 'next/link'
import type { Session } from 'next-auth'
import { LayoutDashboard, LifeBuoy, Loader2, LogOut } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Routes } from '@/config/routes'
import { toast } from '@/hooks/use-toast'
import { SIGN_OUT_FAILED_TEXT, signOutTo } from '@/lib/sign-out'
import { isSupportChatEnabled, openSupportChat } from './support-hq-widget'

export default function MarketingAuthActions({
  session,
}: {
  session: Session | null
}) {
  const [loggingOut, setLoggingOut] = useState(false)

  if (!session?.user) {
    return (
      <>
        <Button
          asChild
          variant='ghost'
          size='sm'
          className='hidden sm:inline-flex'
        >
          <Link href={Routes.login}>Sign in</Link>
        </Button>
        <Button asChild size='sm'>
          <Link href={Routes.register}>Start free</Link>
        </Button>
      </>
    )
  }

  const handleLogout = async () => {
    if (loggingOut) return
    setLoggingOut(true)
    if (!(await signOutTo(Routes.login))) {
      setLoggingOut(false)
      toast({ variant: 'destructive', title: SIGN_OUT_FAILED_TEXT })
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant='ghost' className='relative h-11 gap-2 px-1.5 md:h-8'>
          <Avatar className='h-8 w-8'>
            <AvatarImage
              src={session.user.avatar ?? undefined}
              alt={session.user.name ?? undefined}
            />
            <AvatarFallback>{session.user.name?.charAt(0)}</AvatarFallback>
          </Avatar>
          <span className='hidden text-sm font-medium md:block'>
            {session.user.name?.split(' ')[0]}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className='w-56' align='end' forceMount>
        <DropdownMenuItem className='flex flex-col items-start'>
          <div className='font-medium'>{session.user.name}</div>
          <div className='text-xs text-muted-foreground'>
            {session.user.email}
          </div>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href={Routes.dashboard} className='flex w-full items-center'>
            <LayoutDashboard className='mr-2 h-4 w-4' />
            <span>Dashboard</span>
          </Link>
        </DropdownMenuItem>
        {isSupportChatEnabled() && (
          <DropdownMenuItem onClick={openSupportChat}>
            <LifeBuoy className='mr-2 h-4 w-4' />
            <span>Help &amp; support</span>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onClick={() => void handleLogout()}
          disabled={loggingOut}
          aria-busy={loggingOut}
          className='text-destructive'
        >
          {loggingOut ? (
            <Loader2 aria-hidden className='mr-2 h-4 w-4 animate-spin' />
          ) : (
            <LogOut className='mr-2 h-4 w-4' />
          )}
          <span>Log out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
