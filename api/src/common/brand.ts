export const BRAND_NAME = 'DuckPay'
export const BRAND_DOMAIN = 'duckpay.com'
export const BRAND_APP_URL = `https://${BRAND_DOMAIN}`
export const BRAND_API_URL = `https://api.${BRAND_DOMAIN}`
export const BRAND_ANDROID_PACKAGE = 'com.duckpay.app'
export const BRAND_ANDROID_DEV_PACKAGE = 'com.duckpay.app.dev'

export const BRAND_LICENSE_PREFIX = 'DP-LIVE-'
export const BRAND_API_KEY_PREFIX = 'dp_live_sec_'
export const BRAND_DEVICE_KEY_PREFIX = 'dp_dev_'
export const BRAND_USER_AGENT_PREFIX = 'DuckPay'

export const BRAND_WEBHOOK_HEADERS = {
  event: 'X-DuckPay-Event',
  timestamp: 'X-DuckPay-Timestamp',
  signature: 'X-DuckPay-Signature',
} as const

export const BRAND_SUPPORT_EMAIL = `support@${BRAND_DOMAIN}`
export const BRAND_NO_REPLY_EMAIL = `noreply@${BRAND_DOMAIN}`
export const BRAND_NOTIFICATIONS_EMAIL = `notifications@${BRAND_DOMAIN}`

export function parseBootstrapAdminEmails(
  raw: string | undefined = process.env.BOOTSTRAP_ADMIN_EMAILS,
): Set<string> {
  if (!raw) return new Set()
  return new Set(
    raw
      .split(',')
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean),
  )
}

export function isBootstrapAdminEmail(
  email: string | null | undefined,
  raw: string | undefined = process.env.BOOTSTRAP_ADMIN_EMAILS,
): boolean {
  if (!email) return false
  return parseBootstrapAdminEmails(raw).has(email.trim().toLowerCase())
}
