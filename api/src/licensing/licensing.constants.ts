import * as crypto from 'crypto'
import {
  BRAND_API_KEY_PREFIX,
  BRAND_DEVICE_KEY_PREFIX,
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

export enum MerchantKeyScope {
  /** Read-only store verification and transaction lookup key (dp_live_sec_*) */
  STORE_READ = 'STORE_READ',
  /** Android collector device key for ingest, heartbeat, parser rules (dp_dev_*) */
  DEVICE_INGEST = 'DEVICE_INGEST',
}

export const LICENSE_ACTIVATED_EVENT = 'duckpay.license.activated'

export interface LicenseActivatedPayload {
  userId: string
  tier: LicenseTier
  licenseKey: string
}

export interface TierLimits {
  tier: LicenseTier
  maxTerminals: number
  /** null means unlimited */
  monthlyCapturedPayments: number | null
  /** Read-only Store API requests per minute per key */
  readApiRequestsPerMinute: number
  hmacWebhooks: boolean
  prioritySupport: boolean
  supportLevel: 'none' | 'basic' | 'priority'
  popular?: boolean
}

export const TIER_DEFAULTS: Record<LicenseTier, TierLimits> = {
  [LicenseTier.FREE]: {
    tier: LicenseTier.FREE,
    maxTerminals: 1,
    monthlyCapturedPayments: 40,
    readApiRequestsPerMinute: 5,
    hmacWebhooks: true,
    prioritySupport: false,
    supportLevel: 'none',
  },
  [LicenseTier.STARTER]: {
    tier: LicenseTier.STARTER,
    maxTerminals: 1,
    monthlyCapturedPayments: 160,
    readApiRequestsPerMinute: 15,
    hmacWebhooks: true,
    prioritySupport: false,
    supportLevel: 'basic',
  },
  [LicenseTier.PRO]: {
    tier: LicenseTier.PRO,
    maxTerminals: 3,
    monthlyCapturedPayments: 400,
    readApiRequestsPerMinute: 50,
    hmacWebhooks: true,
    prioritySupport: true,
    supportLevel: 'priority',
    popular: true,
  },
  [LicenseTier.ENTERPRISE]: {
    tier: LicenseTier.ENTERPRISE,
    maxTerminals: 5,
    monthlyCapturedPayments: 1000,
    readApiRequestsPerMinute: 100,
    hmacWebhooks: true,
    prioritySupport: true,
    supportLevel: 'priority',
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

export function generateScopedApiKey(scope: MerchantKeyScope): string {
  const prefix =
    scope === MerchantKeyScope.DEVICE_INGEST
      ? BRAND_DEVICE_KEY_PREFIX
      : BRAND_API_KEY_PREFIX
  return `${prefix}${crypto.randomBytes(24).toString('hex')}`
}

export function generateMerchantApiKey(): string {
  return generateScopedApiKey(MerchantKeyScope.STORE_READ)
}

export function generateDeviceApiKey(): string {
  return generateScopedApiKey(MerchantKeyScope.DEVICE_INGEST)
}

export function hashMerchantApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey.trim()).digest('hex')
}

export function maskMerchantApiKey(rawKey: string): string {
  const trimmed = rawKey.trim()
  const prefixLen = trimmed.startsWith(BRAND_DEVICE_KEY_PREFIX)
    ? BRAND_DEVICE_KEY_PREFIX.length
    : BRAND_API_KEY_PREFIX.length
  return `${trimmed.slice(0, prefixLen + 4)}...`
}
