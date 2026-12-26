import { Brand } from './brand'

export const Routes = {
  landingPage: Brand.appUrl,
  contribute: `${Brand.appUrl}/contribute`,
  useCases: `${Brand.appUrl}/use-cases`,
  quickstart: `${Brand.appUrl}/docs/quickstart`,
  login: '/login',
  register: '/register',
  logout: '/logout',
  resetPassword: '/reset-password',
  verifyEmail: '/verify-email',

  dashboard: '/dashboard',
  linkDevice: '/link-device',

  downloadAndroidApp: `${Brand.appUrl}/download`,
  privacyPolicy: `${Brand.appUrl}/privacy-policy`,
  refundPolicy: `${Brand.appUrl}/refund-policy`,
  termsOfService: `${Brand.appUrl}/terms-of-service`,
  statusPage: `https://status.${Brand.domain}`,
}
