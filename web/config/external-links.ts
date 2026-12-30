import { Brand } from './brand'

export function polarCustomerPortalRequestUrl(_email?: string | null): string {
  return '/dashboard/account/billing'
}

export function smsPermissionGuideUrl(_source?: string): string {
  return '/download'
}

export const ExternalLinks = {
  patreon: `mailto:${Brand.supportEmail}`,
  github: 'https://github.com/bossbee4u/duckpay',
  discord: `mailto:${Brand.supportEmail}`,
  polar: '/dashboard/account/billing',
  twitter: Brand.appUrl,
  linkedin: Brand.appUrl,
}
