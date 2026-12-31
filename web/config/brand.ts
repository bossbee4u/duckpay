export const Brand = {
  name: 'DuckPay',
  domain: 'duckpay.store',
  appUrl: 'https://duckpay.store',
  apiUrl: 'https://duckpay-t6ue.onrender.com',
  androidPackage: 'com.duckpay.app',
  licensePrefix: 'DP-LIVE-',
  apiKeyPrefix: 'sk_live_',
  webhookHeaders: {
    event: 'X-DuckPay-Event',
    timestamp: 'X-DuckPay-Timestamp',
    signature: 'X-DuckPay-Signature',
  },
  supportEmail: 'support@duckpay.store',
} as const
