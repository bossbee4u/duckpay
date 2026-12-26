import {
  LayoutDashboard,
  Shield,
  UserCircle,
  Wallet,
  Webhook,
  type LucideIcon,
} from 'lucide-react'

export type NavItem = {
  href: string
  label: string
  icon: LucideIcon
  match?: string
  mobileHidden?: boolean
  adminOnly?: boolean
}

// Primary dashboard navigation, shared by the desktop sidebar, the mobile tab
// bar, and the command palette so they never drift out of sync.
export const navItems: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  {
    href: '/dashboard/payments',
    label: 'Payments',
    icon: Wallet,
    match: '/dashboard/payments',
  },
  { href: '/dashboard/webhooks', label: 'Webhooks', icon: Webhook },
  {
    href: '/dashboard/admin',
    label: 'Admin',
    icon: Shield,
    mobileHidden: true,
    adminOnly: true,
  },
  {
    href: '/dashboard/account/billing',
    label: 'Account',
    icon: UserCircle,
    match: '/dashboard/account',
  },
]

export const mobileNavItems = navItems.filter((item) => !item.mobileHidden)

export function isNavItemActive(
  item: Pick<NavItem, 'href' | 'match'>,
  pathname: string
): boolean {
  const prefix = item.match ?? item.href
  return prefix === '/dashboard'
    ? pathname === prefix
    : pathname === prefix || pathname.startsWith(`${prefix}/`)
}
