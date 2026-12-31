export const Brand = {
  name: 'DuckPay',
  domain: 'duckpay.com',
  appUrl: 'https://duckpay.com',
  apiUrl: 'https://api.duckpay.com',
  androidPackage: 'com.duckpay.app',
  licensePrefix: 'DP-LIVE-',
  apiKeyPrefix: 'sk_live_',
  webhookHeaders: {
    event: 'X-DuckPay-Event',
    timestamp: 'X-DuckPay-Timestamp',
    signature: 'X-DuckPay-Signature',
  },
  supportEmail: 'support@duckpay.com',
} as const
