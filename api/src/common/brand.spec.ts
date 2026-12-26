import {
  BRAND_ANDROID_PACKAGE,
  BRAND_API_KEY_PREFIX,
  BRAND_LICENSE_PREFIX,
  BRAND_NAME,
  BRAND_WEBHOOK_HEADERS,
  isBootstrapAdminEmail,
  parseBootstrapAdminEmails,
} from './brand'

describe('brand constants and bootstrap admins', () => {
  it('exposes canonical DuckPay identifiers', () => {
    expect(BRAND_NAME).toBe('DuckPay')
    expect(BRAND_ANDROID_PACKAGE).toBe('com.duckpay.app')
    expect(BRAND_LICENSE_PREFIX).toBe('DP-LIVE-')
    expect(BRAND_API_KEY_PREFIX).toBe('dp_live_sec_')
    expect(BRAND_WEBHOOK_HEADERS.signature).toBe('X-DuckPay-Signature')
  })

  it('parses BOOTSTRAP_ADMIN_EMAILS safely', () => {
    expect([...parseBootstrapAdminEmails('')]).toEqual([])
    expect([
      ...parseBootstrapAdminEmails('  Admin@DuckPay.com, , ops@duckpay.com  '),
    ]).toEqual(['admin@duckpay.com', 'ops@duckpay.com'])
  })

  it('matches bootstrap admin emails case-insensitively', () => {
    const raw = 'owner@duckpay.com, second@duckpay.com'
    expect(isBootstrapAdminEmail('OWNER@duckpay.com', raw)).toBe(true)
    expect(isBootstrapAdminEmail('  second@duckpay.com ', raw)).toBe(true)
    expect(isBootstrapAdminEmail('user@duckpay.com', raw)).toBe(false)
    expect(isBootstrapAdminEmail(undefined, raw)).toBe(false)
    expect(isBootstrapAdminEmail('owner@duckpay.com', '')).toBe(false)
  })
})
