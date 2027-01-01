export type Crumb = { href: string; label: string }

const LABELS: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/dashboard/payments': 'Payments',
  '/dashboard/payments/api-guide': 'API Guide',
  '/dashboard/store-checkout': 'Store Checkout',
  '/dashboard/api-key': 'API Keys',
  '/dashboard/usage': 'Usage',
  '/dashboard/checkout': 'Checkout',
  '/dashboard/support': 'Support',
  '/dashboard/admin': 'Admin Hub',
  '/dashboard/account': 'Account',
  '/dashboard/account/billing': 'Plan & Keys',
  '/dashboard/account/profile': 'Profile',
  '/dashboard/account/security': 'Security',
  '/dashboard/account/support': 'Support',
}

const LINK_TARGETS: Record<string, string> = {
  '/dashboard/account': '/dashboard/account/billing',
}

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
