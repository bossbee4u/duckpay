export const Brand = {
  name: 'DuckPay',
  domain: 'duckvg.pro',
  appUrl: 'https://duckvg.pro',
  apiUrl: 'https://api.duckvg.pro',
  androidPackage: 'com.duckvg.pro',
  licensePrefix: 'DP-LIVE-',
  apiKeyPrefix: 'sk_live_',
  webhookHeaders: {
    event: 'X-DuckPay-Event',
    timestamp: 'X-DuckPay-Timestamp',
    signature: 'X-DuckPay-Signature',
  },
  supportEmail: 'support@duckvg.pro',
} as const
