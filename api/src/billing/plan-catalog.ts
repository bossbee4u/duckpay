import { LicenseTier, TIER_DEFAULTS } from '../licensing/licensing.constants'

export interface PlanCatalogItem {
  tier: LicenseTier
  name: string
  tagline: string
  popular: boolean
  monthlyPricePkr: number
  yearlyPricePkr: number
  maxDevices: number
  monthlyTransactions: number
  apiRequestsPerMinute: number
  supportLabel: string
  hmacWebhooks: boolean
}

export const PLAN_CATALOG: PlanCatalogItem[] = [
  {
    tier: LicenseTier.FREE,
    name: 'Free',
    tagline: 'For testing and trying DuckPay.',
    popular: false,
    monthlyPricePkr: 0,
    yearlyPricePkr: 0,
    maxDevices: TIER_DEFAULTS[LicenseTier.FREE].maxTerminals,
    monthlyTransactions: TIER_DEFAULTS[LicenseTier.FREE].monthlyCapturedPayments ?? 40,
    apiRequestsPerMinute: TIER_DEFAULTS[LicenseTier.FREE].readApiRequestsPerMinute,
    supportLabel: 'No support',
    hmacWebhooks: true,
  },
  {
    tier: LicenseTier.STARTER,
    name: 'Starter',
    tagline: 'For small stores getting started.',
    popular: false,
    monthlyPricePkr: 990,
    yearlyPricePkr: 9900,
    maxDevices: TIER_DEFAULTS[LicenseTier.STARTER].maxTerminals,
    monthlyTransactions: TIER_DEFAULTS[LicenseTier.STARTER].monthlyCapturedPayments ?? 160,
    apiRequestsPerMinute: TIER_DEFAULTS[LicenseTier.STARTER].readApiRequestsPerMinute,
    supportLabel: 'Basic support',
    hmacWebhooks: true,
  },
  {
    tier: LicenseTier.PRO,
    name: 'Pro',
    tagline: 'For growing merchants needing more scale.',
    popular: true,
    monthlyPricePkr: 2490,
    yearlyPricePkr: 24900,
    maxDevices: TIER_DEFAULTS[LicenseTier.PRO].maxTerminals,
    monthlyTransactions: TIER_DEFAULTS[LicenseTier.PRO].monthlyCapturedPayments ?? 400,
    apiRequestsPerMinute: TIER_DEFAULTS[LicenseTier.PRO].readApiRequestsPerMinute,
    supportLabel: 'Priority support',
    hmacWebhooks: true,
  },
  {
    tier: LicenseTier.ENTERPRISE,
    name: 'Enterprise',
    tagline: 'For high-volume multi-device teams.',
    popular: false,
    monthlyPricePkr: 4990,
    yearlyPricePkr: 49900,
    maxDevices: TIER_DEFAULTS[LicenseTier.ENTERPRISE].maxTerminals,
    monthlyTransactions: TIER_DEFAULTS[LicenseTier.ENTERPRISE].monthlyCapturedPayments ?? 1000,
    apiRequestsPerMinute: TIER_DEFAULTS[LicenseTier.ENTERPRISE].readApiRequestsPerMinute,
    supportLabel: 'Priority support',
    hmacWebhooks: true,
  },
]

export function getPaymentInstructions() {
  return {
    accountTitle: process.env.CHECKOUT_ACCOUNT_TITLE?.trim() || 'DuckPay',
    methods: [
      {
        id: 'easypaisa',
        label: 'Easypaisa',
        number: process.env.CHECKOUT_EASYPAISA_NUMBER?.trim() || '',
      },
      {
        id: 'jazzcash',
        label: 'JazzCash',
        number: process.env.CHECKOUT_JAZZCASH_NUMBER?.trim() || '',
      },
      {
        id: 'sadapay',
        label: 'SadaPay',
        number: process.env.CHECKOUT_SADAPAY_NUMBER?.trim() || '',
      },
      {
        id: 'nayapay',
        label: 'NayaPay',
        number: process.env.CHECKOUT_NAYAPAY_NUMBER?.trim() || '',
      },
    ],
  }
}
