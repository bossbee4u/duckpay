import { Brand } from './brand'

export const Routes = {
  landingPage: '/',
  pricing: '/#pricing',
  quickstart: '/docs/quickstart',
  login: '/login',
  register: '/register',
  logout: '/logout',
  resetPassword: '/reset-password',
  verifyEmail: '/verify-email',

  dashboard: '/dashboard',
  linkDevice: '/link-device',

  downloadAndroidApp: '/#download',
  privacyPolicy: '/privacy-policy',
  refundPolicy: '/refund-policy',
  termsOfService: '/terms-of-service',
  security: '/security',
  statusPage: `https://status.${Brand.domain}`,
}
