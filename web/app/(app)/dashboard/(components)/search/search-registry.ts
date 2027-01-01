import {
  BarChart3,
  BookOpen,
  Code2,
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
  UserCircle,
  Users,
  Wallet,
  Webhook,
  type LucideIcon,
} from 'lucide-react'
import { Routes } from '@/config/routes'

export type SearchGroup =
  | 'Overview'
  | 'Payments'
  | 'API Keys'
  | 'Account'
  | 'Resources'

export type SearchEntry = {
  href: string
  label: string
  group: SearchGroup
  icon: LucideIcon
  description?: string
  keywords: string[]
  external?: boolean
}

export const searchEntries: SearchEntry[] = [
  {
    href: '/dashboard',
    label: 'Dashboard',
    group: 'Overview',
    icon: LayoutDashboard,
    description: 'Overview, setup checklist, and devices',
    keywords: ['home', 'overview', 'stats', 'devices', 'setup', 'start'],
  },
  {
    href: '/dashboard/payments',
    label: 'Payments',
    group: 'Payments',
    icon: Wallet,
    description: 'Captured wallet and bank transactions',
    keywords: ['payments', 'transactions', 'easypaisa', 'jazzcash', 'sadapay', 'nayapay', 'history', 'logs'],
  },
  {
    href: '/dashboard/settings',
    label: 'Brand Settings',
    group: 'Payments',
    icon: Settings,
    description: 'Store name, logo, support contact, and confirmation page',
    keywords: ['settings', 'checkout', 'store', 'branding', 'logo', 'redirect'],
  },
  {
    href: '/dashboard/settings/wallets',
    label: 'Receiving Wallets',
    group: 'Payments',
    icon: Landmark,
    description: 'Configure wallets and bank accounts for checkout payments',
    keywords: ['wallets', 'banks', 'easypaisa', 'jazzcash', 'sadapay', 'nayapay', 'iban', 'account'],
  },
  {
    href: '/dashboard/settings/links',
    label: 'Fast Pay',
    group: 'Payments',
    icon: Link2,
    description: 'Create and share hosted Fast Pay links for customers',
    keywords: ['fast pay', 'payment links', 'checkout link', 'hosted', 'share', 'invoice'],
  },
  {
    href: '/dashboard/settings/devices',
    label: 'Linked Devices',
    group: 'Payments',
    icon: Smartphone,
    description: 'Pair and manage Android devices capturing payments',
    keywords: ['devices', 'android', 'phone', 'pair', 'qr', 'link device'],
  },
  {
    href: '/dashboard/payments/api-guide',
    label: 'API guide',
    group: 'Payments',
    icon: Code2,
    description: 'Read-only verification API and AI agent prompt',
    keywords: ['api', 'docs', 'curl', 'verify', 'integration', 'prompt', 'cursor', 'claude', 'antigravity', 'codex'],
  },
  {
    href: '/dashboard/settings/api-keys',
    label: 'API Keys',
    group: 'API Keys',
    icon: KeyRound,
    description: 'Store API keys (sk_live_*) for payment verification',
    keywords: ['api', 'api key', 'store key', 'sk_live', 'token', 'credentials'],
  },
  {
    href: '/dashboard/settings/webhooks',
    label: 'Webhooks',
    group: 'API Keys',
    icon: Webhook,
    description: 'Instant payment webhook endpoints and HMAC signatures',
    keywords: ['webhook', 'endpoint', 'callback', 'events', 'hmac', 'signature', 'alerts'],
  },
  {
    href: '/dashboard/usage',
    label: 'Usage & Devices',
    group: 'Account',
    icon: BarChart3,
    description: 'Monthly transactions, device limit, and registered devices',
    keywords: ['usage', 'quota', 'devices', 'limit', 'plan'],
  },
  {
    href: '/dashboard/checkout',
    label: 'Plans & Checkout',
    group: 'Account',
    icon: CreditCard,
    description: 'Upgrade to Starter, Pro, or Enterprise',
    keywords: ['checkout', 'upgrade', 'pricing', 'plans', 'starter', 'pro', 'enterprise', 'billing'],
  },
  {
    href: '/dashboard/account',
    label: 'Account',
    group: 'Account',
    icon: UserCircle,
    description: 'Profile and password settings',
    keywords: ['account', 'profile', 'name', 'email', 'password', 'security'],
  },
  {
    href: '/dashboard/support',
    label: 'Support',
    group: 'Account',
    icon: LifeBuoy,
    description: 'Get help from the DuckPay team',
    keywords: ['support', 'contact', 'help', 'ticket'],
  },
  {
    href: '/dashboard/admin',
    label: 'Admin Overview',
    group: 'Account',
    icon: Shield,
    description: 'Platform telemetry and admin overview',
    keywords: ['admin', 'overview', 'telemetry', 'stats', 'platform'],
  },
  {
    href: '/dashboard/admin/orders',
    label: 'Admin Orders',
    group: 'Account',
    icon: ShoppingBag,
    description: 'Review and approve billing orders',
    keywords: ['admin', 'orders', 'billing', 'approve', 'payments'],
  },
  {
    href: '/dashboard/admin/users',
    label: 'Admin Users',
    group: 'Account',
    icon: Users,
    description: 'Manage users, plans, and admin access',
    keywords: ['admin', 'users', 'accounts', 'roles', 'licenses'],
  },
  {
    href: '/dashboard/admin/plans',
    label: 'Admin Plans',
    group: 'Account',
    icon: CreditCard,
    description: 'Configure pricing tiers and limits',
    keywords: ['admin', 'plans', 'pricing', 'tiers', 'limits'],
  },
  {
    href: '/dashboard/admin/payment-methods',
    label: 'Admin Payment Methods',
    group: 'Account',
    icon: Landmark,
    description: 'Manage billing payment accounts',
    keywords: ['admin', 'payment methods', 'banks', 'wallets', 'billing'],
  },
  {
    href: '/dashboard/admin/updates',
    label: 'Admin App Updates',
    group: 'Account',
    icon: Download,
    description: 'Publish Android APK releases and version notes',
    keywords: ['admin', 'app updates', 'apk', 'release', 'android'],
  },
  {
    href: '/dashboard/admin/rules',
    label: 'Admin Parser Rules',
    group: 'Account',
    icon: SlidersHorizontal,
    description: 'Configure notification parser rules',
    keywords: ['admin', 'parser', 'rules', 'regex', 'notifications'],
  },
  {
    href: '/dashboard/admin/settings',
    label: 'Admin Settings',
    group: 'Account',
    icon: Settings,
    description: 'Global checkout footer and system settings',
    keywords: ['admin', 'settings', 'footer', 'copyright', 'system'],
  },
  {
    href: Routes.downloadAndroidApp,
    label: 'Download Android app',
    group: 'Resources',
    icon: Download,
    keywords: ['apk', 'install', 'download', 'android', 'phone', 'device'],
  },
  {
    href: Routes.quickstart,
    label: 'Quick start',
    group: 'Resources',
    icon: BookOpen,
    keywords: ['getting started', 'setup', 'tutorial', 'guide'],
  },
]

export const searchGroupOrder: SearchGroup[] = [
  'Overview',
  'Payments',
  'API Keys',
  'Account',
  'Resources',
]
