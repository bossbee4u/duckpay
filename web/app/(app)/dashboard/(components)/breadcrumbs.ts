export type Crumb = { href: string; label: string }

const LABELS: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/dashboard/payments': 'Payments',
  '/dashboard/payments/api-guide': 'API Guide',
  '/dashboard/settings': 'Settings',
  '/dashboard/settings/wallets': 'Wallets',
  '/dashboard/settings/links': 'Fast Pay',
  '/dashboard/settings/devices': 'Devices',
  '/dashboard/settings/api-keys': 'API Keys',
  '/dashboard/settings/webhooks': 'Webhooks',
  '/dashboard/usage': 'Usage',
  '/dashboard/checkout': 'Checkout',
  '/dashboard/support': 'Support',
  '/dashboard/admin': 'Admin',
  '/dashboard/admin/orders': 'Orders',
  '/dashboard/admin/users': 'Users',
  '/dashboard/admin/plans': 'Plans',
  '/dashboard/admin/payment-methods': 'Payment Methods',
  '/dashboard/admin/updates': 'App Updates',
  '/dashboard/admin/rules': 'Parser Rules',
  '/dashboard/admin/settings': 'Settings',
  '/dashboard/account': 'Account',
}

const LINK_TARGETS: Record<string, string> = {}

const titleCase = (segment: string) =>
  decodeURIComponent(segment)
    .split('-')
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(' ')

export function buildBreadcrumbs(pathname: string): Crumb[] {
  const path = pathname.replace(/\/+$/, '') || '/'
  if (path !== '/dashboard' && !path.startsWith('/dashboard/')) return []

  const segments = path.split('/').filter(Boolean)
  return segments.map((segment, index) => {
    const href = `/${segments.slice(0, index + 1).join('/')}`
    return {
      href: LINK_TARGETS[href] ?? href,
      label: LABELS[href] ?? titleCase(segment),
    }
  })
}
