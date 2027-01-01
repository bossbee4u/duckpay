import {
  BarChart3,
  BookOpen,
  Code2,
  CreditCard,
  Download,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  Shield,
  Store,
  UserCircle,
  Wallet,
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
    href: '/dashboard/store-checkout',
    label: 'Store Checkout',
    group: 'Payments',
    icon: Store,
    description: 'Checkout branding, receiving wallets, and live preview',
    keywords: ['checkout', 'store', 'branding', 'logo', 'wallets', 'payment links', 'preview'],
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
    href: '/dashboard/api-key',
    label: 'API Keys & Webhooks',
    group: 'API Keys',
    icon: KeyRound,
    description: 'Store API keys (sk_live_*) and payment.captured webhooks',
    keywords: ['api', 'api key', 'store key', 'sk_live', 'webhook', 'endpoint', 'callback', 'events', 'hmac', 'signature'],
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
    label: 'Admin Hub',
    group: 'Account',
    icon: Shield,
    description: 'Orders, users, plans, payment methods, app updates, and parser rules',
    keywords: ['admin', 'orders', 'users', 'plans', 'payments', 'updates', 'parser', 'rules'],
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
