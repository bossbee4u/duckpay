import * as crypto from 'crypto'
import {
  BRAND_API_KEY_PREFIX,
  BRAND_LICENSE_PREFIX,
} from '../common/brand'

export enum LicenseTier {
  FREE = 'FREE',
  STARTER = 'STARTER',
  PRO = 'PRO',
  ENTERPRISE = 'ENTERPRISE',
}

export enum LicenseStatus {
  UNCLAIMED = 'UNCLAIMED',
  ACTIVE = 'ACTIVE',
  REVOKED = 'REVOKED',
  EXPIRED = 'EXPIRED',
}

export interface TierLimits {
  tier: LicenseTier
  maxTerminals: number
  /** null means unlimited */
  monthlyVerifiedPayments: number | null
  hmacWebhooks: boolean
  prioritySupport: boolean
}

export const TIER_DEFAULTS: Record<LicenseTier, TierLimits> = {
  [LicenseTier.FREE]: {
    tier: LicenseTier.FREE,
    maxTerminals: 1,
    monthlyVerifiedPayments: 50,
    hmacWebhooks: false,
    prioritySupport: false,
  },
  [LicenseTier.STARTER]: {
    tier: LicenseTier.STARTER,
    maxTerminals: 3,
    monthlyVerifiedPayments: null,
    hmacWebhooks: true,
    prioritySupport: false,
  },
  [LicenseTier.PRO]: {
    tier: LicenseTier.PRO,
    maxTerminals: 5,
    monthlyVerifiedPayments: null,
    hmacWebhooks: true,
    prioritySupport: true,
  },
  [LicenseTier.ENTERPRISE]: {
    tier: LicenseTier.ENTERPRISE,
    maxTerminals: 10,
    monthlyVerifiedPayments: null,
    hmacWebhooks: true,
    prioritySupport: true,
  },
}

const KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function randomSegment(length: number): string {
  const bytes = crypto.randomBytes(length)
  let out = ''
  for (let i = 0; i < length; i++) {
    out += KEY_ALPHABET[bytes[i] % KEY_ALPHABET.length]
  }
  return out
}

export function generateLicenseKey(): string {
  return `${BRAND_LICENSE_PREFIX}${randomSegment(4)}-${randomSegment(4)}-${randomSegment(4)}`
}

export function normalizeLicenseKey(raw: string): string {
  return raw.trim().toUpperCase()
}

export function generateMerchantApiKey(): string {
  return `${BRAND_API_KEY_PREFIX}${crypto.randomBytes(24).toString('hex')}`
}

export function hashMerchantApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey.trim()).digest('hex')
}

export function maskMerchantApiKey(rawKey: string): string {
  const trimmed = rawKey.trim()
  return `${trimmed.slice(0, BRAND_API_KEY_PREFIX.length + 4)}...`
}
