import {
  Activity,
  BookOpen,
  Code2,
  CreditCard,
  Download,
  LayoutDashboard,
  LifeBuoy,
  ListChecks,
  Shield,
  UserCircle,
  Wallet,
  Webhook,
  type LucideIcon,
} from 'lucide-react'
import { Routes } from '@/config/routes'

export type SearchGroup =
  | 'Overview'
  | 'Payments'
  | 'Webhooks'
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
    description: 'Setup checklist, plan quota and devices',
    keywords: ['home', 'overview', 'stats', 'usage', 'quota', 'devices', 'setup', 'start'],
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
    href: '/dashboard/payments/api-guide',
    label: 'API guide',
    group: 'Payments',
    icon: Code2,
    description: 'Read-only verification API and AI agent prompt',
    keywords: ['api', 'docs', 'curl', 'verify', 'integration', 'prompt', 'cursor', 'claude', 'antigravity', 'codex'],
  },
  {
    href: '/dashboard/webhooks',
    label: 'Webhooks',
    group: 'Webhooks',
    icon: Webhook,
    description: 'HMAC-signed payment.captured endpoints',
    keywords: ['webhook', 'endpoint', 'callback', 'events', 'hmac', 'signature', 'url'],
  },
  {
    href: '/dashboard/webhooks/deliveries',
    label: 'Webhook deliveries',
    group: 'Webhooks',
    icon: ListChecks,
    description: 'Delivery attempts and failures',
    keywords: ['deliveries', 'delivery', 'logs', 'failed', 'retry', 'attempts', 'payload'],
  },
  {
    href: '/dashboard/account/billing',
    label: 'Plan, licenses & API keys',
    group: 'Account',
    icon: CreditCard,
    description: 'Free/Pro plan, DP-LIVE-* license, Store & Device keys',
    keywords: ['billing', 'plan', 'license', 'pro', 'free', 'api key', 'device key', 'quota', 'upgrade'],
  },
  {
    href: '/dashboard/account/profile',
    label: 'Profile',
    group: 'Account',
    icon: UserCircle,
    description: 'Your name, email and avatar',
    keywords: ['profile', 'name', 'email', 'avatar'],
  },
  {
    href: '/dashboard/account/security',
    label: 'Security',
    group: 'Account',
    icon: Shield,
    description: 'Password and account deletion',
    keywords: ['password', 'security', 'delete account'],
  },
  {
    href: '/dashboard/account/support',
    label: 'Support',
    group: 'Account',
    icon: LifeBuoy,
    description: 'Get help from the team',
    keywords: ['support', 'contact', 'help', 'ticket'],
  },
  {
    href: '/dashboard/admin',
    label: 'Admin Hub',
    group: 'Account',
    icon: Shield,
    description: 'Telemetry, licenses, delegated admins and parser rules',
    keywords: ['admin', 'licenses', 'mint', 'parser', 'rules', 'telemetry'],
  },
  {
    href: Routes.downloadAndroidApp,
    label: 'Download Android app',
    group: 'Resources',
    icon: Download,
    external: true,
    keywords: ['apk', 'install', 'download', 'android', 'phone', 'collector'],
  },
  {
    href: Routes.quickstart,
    label: 'Quick start',
    group: 'Resources',
    icon: BookOpen,
    external: true,
    keywords: ['getting started', 'setup', 'tutorial', 'guide'],
  },
  {
    href: Routes.statusPage,
    label: 'System status',
    group: 'Resources',
    icon: Activity,
    external: true,
    keywords: ['status', 'uptime', 'health'],
  },
]

export const searchGroupOrder: SearchGroup[] = [
  'Overview',
  'Payments',
  'Webhooks',
  'Account',
  'Resources',
]
