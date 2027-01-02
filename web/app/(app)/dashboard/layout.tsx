'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import { NotificationProvider } from '@/components/notifications/notification-provider'
import { NotificationTileStack } from '@/components/notifications/notification-tile-stack'
import { NotificationModalHost } from '@/components/notifications/notification-modal-host'
import ThemeToggle from '@/components/shared/theme-toggle'
import UpdateNotice from '@/components/update-notice'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import BreadcrumbNav from './(components)/breadcrumb-nav'
import CommandMenu from './(components)/search/command-menu'
import SearchTrigger from './(components)/search/search-trigger'
import SidebarPlanCard from './(components)/sidebar-plan-card'
import {
  isNavItemActive,
  isNavSubItemActive,
  mobileNavItems,
  navItems,
  type NavItem,
  type NavSubItem,
} from './(components)/nav-items'
import { Routes } from '@/config/routes'
import { cn } from '@/lib/utils'
import { captureCheckoutSource } from '@/lib/analytics/checkout-source'
import { useCurrentUser, useDeviceLinkSettings } from '@/lib/api'

function findActiveParent(pathname: string): NavItem | null {
  return (
    navItems.find(
      (item) => item.children?.length && isNavItemActive(item, pathname)
    ) ?? null
  )
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
  // Owned here, not inside the palette, so both the sidebar trigger (desktop)
  // and the app header search button (mobile) open the same dialog.
  const [searchOpen, setSearchOpen] = useState(false)
  const [activeSubmenuHref, setActiveSubmenuHref] = useState<string | null>(
    () => findActiveParent(pathname)?.href ?? null
  )
  // Remember the most recently opened submenu so it stays rendered during the
  // 200ms slide-out transition when clicking "Back to menu".
  const [renderedSubmenuHref, setRenderedSubmenuHref] = useState<string | null>(
    () => findActiveParent(pathname)?.href ?? null
  )
  const [mobileSubmenu, setMobileSubmenu] = useState<NavItem | null>(null)

  // Phone sign-in settings, asked once when the dashboard loads
  useDeviceLinkSettings()
  const { data: currentUser } = useCurrentUser()
  const visibleNavItems = navItems.filter(
    (item) => !item.adminOnly || currentUser?.role === 'ADMIN'
  )

  const openSubmenu = (href: string) => {
    setRenderedSubmenuHref(href)
    setActiveSubmenuHref(href)
  }

  const activeSubmenu = activeSubmenuHref
    ? visibleNavItems.find(
        (item) => item.href === activeSubmenuHref && item.children?.length
      ) ?? null
    : null

  const renderedSubmenu = renderedSubmenuHref
    ? visibleNavItems.find(
        (item) => item.href === renderedSubmenuHref && item.children?.length
      ) ?? null
    : null

  const isSubmenuOpen = Boolean(activeSubmenu)

  useEffect(() => {
    captureCheckoutSource()
  }, [pathname])

  useEffect(() => {
    const parent = findActiveParent(pathname)
    if (parent) {
      setRenderedSubmenuHref(parent.href)
      setActiveSubmenuHref(parent.href)
    } else {
      setActiveSubmenuHref(null)
    }
    setMobileSubmenu(null)
  }, [pathname])

  return (
    // One feed query, shared by the tile slot and the modal host, so they cannot
    // disagree about which implementation is live.
    <NotificationProvider>
      <div className='min-h-[calc(100vh-3.5rem)]'>
        {/* Visible only on focus. Without it, keyboard users tab through the
            whole sidebar on every page before reaching the content. */}
        <a
          href='#main-content'
          className='sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2'
        >
          Skip to content
        </a>
        <CommandMenu open={searchOpen} onOpenChange={setSearchOpen} />

        {/* Desktop sidebar, sits below the sticky app header (h-14). */}
        <aside className='fixed inset-y-0 left-0 top-14 z-30 hidden w-60 flex-col border-r border-border bg-shell md:flex'>
          <div className='no-scrollbar flex-1 overflow-y-auto px-3 py-4'>
            <div className='mb-4'>
              <SearchTrigger onOpen={() => setSearchOpen(true)} />
            </div>
            {/* Distinct labels: several nav landmarks on one page are otherwise
                indistinguishable in a screen reader's landmark list. */}
            <div className='overflow-x-clip'>
              <div
                className={cn(
                  'flex w-[200%] items-start transition-transform duration-200 ease-out',
                  isSubmenuOpen ? '-translate-x-1/2' : 'translate-x-0'
                )}
              >
                <nav
                  className={cn(
                    'flex w-1/2 shrink-0 flex-col gap-1 transition-opacity duration-200',
                    isSubmenuOpen && 'pointer-events-none opacity-0'
                  )}
                  aria-label='Main'
                  aria-hidden={isSubmenuOpen}
                >
                  {visibleNavItems.map((item) =>
                    item.children?.length ? (
                      <SidebarSubmenuTrigger
                        key={item.href}
                        item={item}
                        isActive={isNavItemActive(item, pathname)}
                        onOpen={() => openSubmenu(item.href)}
                      />
                    ) : (
                      <SidebarLink
                        key={item.href}
                        item={item}
                        isActive={isNavItemActive(item, pathname)}
                      />
                    )
                  )}
                </nav>

                <nav
                  className={cn(
                    'flex w-1/2 shrink-0 flex-col gap-1 transition-opacity duration-200',
                    !isSubmenuOpen && 'pointer-events-none opacity-0'
                  )}
                  aria-label={renderedSubmenu?.label ?? 'Submenu'}
                  aria-hidden={!isSubmenuOpen}
                >
                  <button
                    type='button'
                    tabIndex={isSubmenuOpen ? 0 : -1}
                    onClick={() => setActiveSubmenuHref(null)}
                    className='group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground'
                  >
                    <ArrowLeft className='h-[18px] w-[18px] shrink-0 stroke-[1.75]' />
                    <span>Back to menu</span>
                  </button>
                  <div className='my-1 border-t border-border' />
                  {(renderedSubmenu?.children ?? []).map((sub) => (
                    <SidebarSubLink
                      key={sub.href}
                      item={sub}
                      isActive={isNavSubItemActive(sub, pathname)}
                    />
                  ))}
                </nav>
              </div>
            </div>
          </div>
          <SidebarPlanCard />
          <div className='space-y-3 border-t border-border px-4 py-3'>
            <p className='text-xs text-muted-foreground'>
              Need help?{' '}
              <a
                href={Routes.quickstart}
                target='_blank'
                rel='noreferrer'
                className='font-medium text-primary hover:underline'
              >
                Quick start
              </a>
            </p>
            <ThemeToggle />
          </div>
        </aside>

        {/* Main content, offset for the fixed sidebar on desktop. */}
        <div className='md:pl-60'>
          <BreadcrumbNav />
          <NotificationTileStack />
          <main id='main-content' tabIndex={-1} className='pb-20 md:pb-8'>
            {children}
          </main>
        </div>

        {/* Mobile submenu sheet for nav items with sub-pages (e.g. Settings). */}
        <Sheet
          open={Boolean(mobileSubmenu)}
          onOpenChange={(open) => {
            if (!open) setMobileSubmenu(null)
          }}
        >
          <SheetContent
            side='bottom'
            className='rounded-t-2xl pb-[calc(2.5rem+env(safe-area-inset-bottom,0px))] md:hidden'
          >
            <SheetHeader className='mb-3 text-left'>
              <SheetTitle>{mobileSubmenu?.label}</SheetTitle>
            </SheetHeader>
            <nav
              className='flex flex-col gap-1'
              aria-label={mobileSubmenu?.label ?? 'Submenu'}
            >
              {(mobileSubmenu?.children ?? []).map((sub) => (
                <SidebarSubLink
                  key={sub.href}
                  item={sub}
                  isActive={isNavSubItemActive(sub, pathname)}
                  onNavigate={() => setMobileSubmenu(null)}
                />
              ))}
            </nav>
          </SheetContent>
        </Sheet>

        {/* Mobile bottom tab bar (max 4 items; the rest are desktop/palette only). */}
        <nav
          aria-label='Primary (mobile)'
          className='fixed inset-x-0 bottom-0 z-40 border-t border-border bg-shell/95 backdrop-blur supports-[backdrop-filter]:bg-shell/85 md:hidden'
        >
          <div className='flex h-16 items-center justify-around'>
            {mobileNavItems.map((item) =>
              item.children?.length ? (
                <MobileSubmenuButton
                  key={item.href}
                  item={item}
                  isActive={isNavItemActive(item, pathname)}
                  onOpen={() => setMobileSubmenu(item)}
                />
              ) : (
                <MobileNavLink
                  key={item.href}
                  item={item}
                  isActive={isNavItemActive(item, pathname)}
                />
              )
            )}
          </div>
        </nav>

        <NotificationModalHost />
        <UpdateNotice />
      </div>
    </NotificationProvider>
  )
}

function SidebarLink({ item, isActive }: { item: NavItem; isActive: boolean }) {
  const Icon = item.icon
  return (
    <Link
      href={item.href}
      prefetch
      aria-current={isActive ? 'page' : undefined}
      className={cn(
        'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
        isActive
          ? 'bg-card text-primary shadow-[0_0_0_1px_hsl(var(--border))]'
          : 'text-muted-foreground hover:bg-muted hover:text-foreground'
      )}
    >
      <Icon className='h-[18px] w-[18px] shrink-0 stroke-[1.75]' />
      <span>{item.label}</span>
    </Link>
  )
}

function SidebarSubmenuTrigger({
  item,
  isActive,
  onOpen,
}: {
  item: NavItem
  isActive: boolean
  onOpen: () => void
}) {
  const Icon = item.icon
  const firstHref = item.children?.[0]?.href ?? item.href
  return (
    <Link
      href={firstHref}
      prefetch
      onClick={onOpen}
      className={cn(
        'group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
        isActive
          ? 'bg-card text-primary shadow-[0_0_0_1px_hsl(var(--border))]'
          : 'text-muted-foreground hover:bg-muted hover:text-foreground'
      )}
    >
      <Icon className='h-[18px] w-[18px] shrink-0 stroke-[1.75]' />
      <span className='flex-1 text-left'>{item.label}</span>
      <ChevronRight className='h-4 w-4 shrink-0 opacity-60' />
    </Link>
  )
}

function SidebarSubLink({
  item,
  isActive,
  onNavigate,
}: {
  item: NavSubItem
  isActive: boolean
  onNavigate?: () => void
}) {
  const Icon = item.icon
  return (
    <Link
      href={item.href}
      prefetch
      onClick={onNavigate}
      aria-current={isActive ? 'page' : undefined}
      className={cn(
        'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
        isActive
          ? 'bg-card text-primary shadow-[0_0_0_1px_hsl(var(--border))]'
          : 'text-muted-foreground hover:bg-muted hover:text-foreground'
      )}
    >
      <Icon className='h-[18px] w-[18px] shrink-0 stroke-[1.75]' />
      <span>{item.label}</span>
    </Link>
  )
}

function MobileNavLink({
  item,
  isActive,
}: {
  item: NavItem
  isActive: boolean
}) {
  const Icon = item.icon
  return (
    <Link
      href={item.href}
      prefetch
      aria-current={isActive ? 'page' : undefined}
      className={cn(
        'flex flex-1 flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition-colors',
        isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
      )}
    >
      <Icon className='h-5 w-5 stroke-[1.75]' />
      <span>{item.label}</span>
    </Link>
  )
}

function MobileSubmenuButton({
  item,
  isActive,
  onOpen,
}: {
  item: NavItem
  isActive: boolean
  onOpen: () => void
}) {
  const Icon = item.icon
  return (
    <button
      type='button'
      onClick={onOpen}
      className={cn(
        'flex flex-1 flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition-colors',
        isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
      )}
    >
      <Icon className='h-5 w-5 stroke-[1.75]' />
      <span>{item.label}</span>
    </button>
  )
}
