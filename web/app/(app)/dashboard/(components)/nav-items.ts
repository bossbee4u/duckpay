import {
  BarChart3,
  CreditCard,
  Download,
  KeyRound,
  Landmark,
  LayoutDashboard,
  LifeBuoy,
  Link2,
  Settings,
  Shield,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Store,
  UserCircle,
  Users,
  Wallet,
  Webhook,
  type LucideIcon,
} from 'lucide-react'

export type NavSubItem = {
  href: string
  label: string
  icon: LucideIcon
  exact?: boolean
}

export type NavItem = {
  href: string
  label: string
  icon: LucideIcon
  match?: string
  mobileHidden?: boolean
  adminOnly?: boolean
  children?: NavSubItem[]
}

export const settingsSubItems: NavSubItem[] = [
  {
    href: '/dashboard/settings',
    label: 'General',
    icon: Store,
    exact: true,
  },
  {
    href: '/dashboard/settings/wallets',
    label: 'Wallets',
    icon: Landmark,
  },
  {
    href: '/dashboard/settings/links',
    label: 'Fast Pay',
    icon: Link2,
  },
  {
    href: '/dashboard/settings/devices',
    label: 'Devices',
    icon: Smartphone,
  },
  {
    href: '/dashboard/settings/api-keys',
    label: 'API Keys',
    icon: KeyRound,
  },
  {
    href: '/dashboard/settings/webhooks',
    label: 'Webhooks',
    icon: Webhook,
  },
]

export const adminSubItems: NavSubItem[] = [
  {
    href: '/dashboard/admin',
    label: 'Overview',
    icon: LayoutDashboard,
    exact: true,
  },
  {
    href: '/dashboard/admin/orders',
    label: 'Orders',
    icon: ShoppingBag,
  },
  {
    href: '/dashboard/admin/users',
    label: 'Users',
    icon: Users,
  },
  {
    href: '/dashboard/admin/plans',
    label: 'Plans',
    icon: CreditCard,
  },
  {
    href: '/dashboard/admin/payment-methods',
    label: 'Payment Methods',
    icon: Landmark,
  },
  {
    href: '/dashboard/admin/updates',
    label: 'App Updates',
    icon: Download,
  },
  {
    href: '/dashboard/admin/rules',
    label: 'Parser Rules',
    icon: SlidersHorizontal,
  },
  {
    href: '/dashboard/admin/settings',
    label: 'Settings',
    icon: Settings,
  },
]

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
  {
    href: '/dashboard/settings',
    label: 'Settings',
    icon: Settings,
    match: '/dashboard/settings',
    children: settingsSubItems,
  },
  {
    href: '/dashboard/admin',
    label: 'Admin',
    icon: Shield,
    match: '/dashboard/admin',
    mobileHidden: true,
    adminOnly: true,
    children: adminSubItems,
  },
  {
    href: '/dashboard/usage',
    label: 'Usage',
    icon: BarChart3,
    mobileHidden: true,
  },
  {
    href: '/dashboard/account',
    label: 'Account',
    icon: UserCircle,
    match: '/dashboard/account',
  },
  {
    href: '/dashboard/support',
    label: 'Support',
    icon: LifeBuoy,
    mobileHidden: true,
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

export function isNavSubItemActive(
  item: Pick<NavSubItem, 'href' | 'exact'>,
  pathname: string
): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/'
  if (item.exact) return normalized === item.href
  return normalized === item.href || normalized.startsWith(`${item.href}/`)
}
