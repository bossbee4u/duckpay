import * as crypto from 'crypto'
import {
  DEFAULT_PARSER_RULES,
  ParserRuleDefinition,
} from './default-parser-rules'

export enum PaymentTransactionStatus {
  PARSED = 'PARSED',
  CLOUD_PARSED = 'CLOUD_PARSED',
  NEEDS_CLOUD_PARSE = 'NEEDS_CLOUD_PARSE',
  QUOTA_LOCKED = 'QUOTA_LOCKED',
  /** Legacy read-only compatibility; new flows never mutate status to CLAIMED */
  CLAIMED = 'CLAIMED',
}

export interface ParseInput {
  provider?: string
  packageName: string
  title?: string
  text: string
  postedAt?: Date | string | number
  rules?: ReadonlyArray<ParserRuleDefinition>
}

export interface ParseResult {
  provider: string
  amount: number | null
  currency: string
  transactionId: string
  senderName: string | null
  status: PaymentTransactionStatus
  txDocId: string
  matchedByRule: boolean
  isIncoming: boolean
}

const MAX_INPUT_LENGTH = 2000
const MAX_DOC_ID_LENGTH = 120

const NON_PAYMENT_REGEX =
  /\b(otp|one[- ]time password|verification code|security code|login code|pin code|reset password|cashback|discount|promo|promotional|offer|voucher|coupon|survey|congratulations|win\b|lucky draw|free minutes|data bundle|subscribe|flash sale|limited time)\b/i

const OUTGOING_REGEX =
  /\b(you sent|you have sent|sent rs\.?|sent pkr|sent usd|sent \$|sent €|sent £|transferred to|paid to|payment to|debited|withdrawn|withdrawal|purchase at|bill payment|top[- ]?up successful|recharged)\b/i

const INCOMING_REGEX =
  /\b(received|credited|deposited|sent you|has sent you|paid you|payment from|incoming|money received|funds received|you have received|money in|deposit successful|cash in)\b/i

const ANY_CURRENCY_AMOUNT_REGEX =
  /(?:rs\.?|pkr|usd|eur|gbp|aed|sar|cad|aud|inr|bdt|php|kes|tk\.?|usdt|usdc|\$|€|£|₹|₱|৳)\s*[0-9][0-9.,]*/i

const SYMBOL_TO_CURRENCY: Record<string, string> = {
  'RS': 'PKR',
  'RS.': 'PKR',
  'PKR': 'PKR',
  '$': 'USD',
  'USD': 'USD',
  '€': 'EUR',
  'EUR': 'EUR',
  '£': 'GBP',
  'GBP': 'GBP',
  'AED': 'AED',
  'SAR': 'SAR',
  'CAD': 'CAD',
  'AUD': 'AUD',
  '₹': 'INR',
  'INR': 'INR',
  '৳': 'BDT',
  'TK': 'BDT',
  'TK.': 'BDT',
  'BDT': 'BDT',
  '₱': 'PHP',
  'PHP': 'PHP',
  'KES': 'KES',
  'USDT': 'USDT',
  'USDC': 'USDC',
}

export function normalizeCurrency(raw: string | null | undefined, fallback = 'PKR'): string {
  if (!raw?.trim()) return fallback.toUpperCase()
  const key = raw.trim().toUpperCase()
  return SYMBOL_TO_CURRENCY[key] ?? (key.length <= 10 ? key : fallback.toUpperCase())
}

function safeTest(pattern: string, input: string): boolean {
  if (!pattern || pattern.length > 300) return false
  try {
    return new RegExp(pattern, 'i').test(input)
  } catch {
    return false
  }
}

function safeMatch(pattern: string, input: string): string | null {
  if (!pattern || pattern.length > 300) return null
  try {
    const regex = new RegExp(pattern, 'i')
    const match = regex.exec(input)
    return match?.[1]?.trim() || null
  } catch {
    return null
  }
}

/**
 * Conservative filter keeping only incoming payment notifications.
 * Drops OTP/login/promo/cashback/survey alerts and obvious outgoing debits.
 * Supports optional per-wallet ignorePatterns and incomingPatterns.
 */
export function isIncomingPaymentNotification(
  title: string,
  text: string,
  rule?: Pick<ParserRuleDefinition, 'incomingPatterns' | 'ignorePatterns'>,
): boolean {
  const combined = `${title} ${text}`.replace(/\s+/g, ' ').trim()
  if (!combined) return false
  if (NON_PAYMENT_REGEX.test(combined)) return false
  if (rule?.ignorePatterns?.some((pat) => safeTest(pat, combined))) {
    return false
  }
  const hasRuleIncoming = Boolean(
    rule?.incomingPatterns?.some((pat) => safeTest(pat, combined)),
  )
  const hasIncoming = hasRuleIncoming || INCOMING_REGEX.test(combined)
  if (OUTGOING_REGEX.test(combined) && !hasIncoming) return false
  if (hasIncoming) return true
  // Allow numeric currency amounts only when not flagged as promo/OTP/outgoing.
  return ANY_CURRENCY_AMOUNT_REGEX.test(combined)
}

function parseAmount(raw: string | null): number | null {
  if (!raw) return null
  let cleaned = raw.trim()
  // Handle European format like "1.250,50" (dot thousands, comma decimal)
  if (/^\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(cleaned)) {
    cleaned = cleaned.replace(/\./g, '').replace(',', '.')
  } else if (/^\d+,\d{1,2}$/.test(cleaned)) {
    cleaned = cleaned.replace(',', '.')
  } else {
    cleaned = cleaned.replace(/,/g, '')
  }
  const value = Number.parseFloat(cleaned)
  if (!Number.isFinite(value) || value <= 0) return null
  return Math.round(value * 100) / 100
}

function ruleMatchesPackage(
  rule: ParserRuleDefinition,
  normalizedPkg: string,
): boolean {
  if (rule.packageName.trim().toLowerCase() === normalizedPkg) return true
  if (
    Array.isArray(rule.packageNames) &&
    rule.packageNames.some((p) => p.trim().toLowerCase() === normalizedPkg)
  ) {
    return true
  }
  return false
}

function inferProvider(
  explicitProvider: string | undefined,
  packageName: string,
  rules: ReadonlyArray<ParserRuleDefinition>,
): string {
  if (explicitProvider?.trim()) {
    return explicitProvider
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '')
  }
  const normalizedPkg = packageName.trim().toLowerCase()
  const matched = rules.find((rule) => ruleMatchesPackage(rule, normalizedPkg))
  if (matched) return matched.provider.toLowerCase()
  const lastSegment = normalizedPkg.split('.').pop() || 'custom'
  return lastSegment.replace(/[^a-z0-9_-]/g, '') || 'custom'
}

export function buildTxDocId(provider: string, transactionId: string): string {
  const safeProvider = provider
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
  const safeTxId = transactionId
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
  return `${safeProvider || 'custom'}_${safeTxId}`.slice(0, MAX_DOC_ID_LENGTH)
}

export function buildFallbackTransactionId(
  packageName: string,
  title: string,
  text: string,
  postedAt?: Date | string | number,
): string {
  const seed = `${packageName.trim().toLowerCase()}|${title.trim()}|${text.trim()}|${postedAt ?? ''}`
  const hash = crypto
    .createHash('sha256')
    .update(seed)
    .digest('hex')
    .slice(0, 16)
    .toUpperCase()
  return `RAW_${hash}`
}

export function parsePaymentNotification(input: ParseInput): ParseResult {
  const activeRules = (input.rules ?? DEFAULT_PARSER_RULES)
    .filter((r) => r.enabled)
    .slice()
    .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))

  const normalizedPkg = input.packageName.trim().toLowerCase()
  const provider = inferProvider(input.provider, input.packageName, activeRules)
  const combined = `${input.title ?? ''} ${input.text ?? ''}`
    .slice(0, MAX_INPUT_LENGTH)
    .trim()

  const preferredRule = activeRules.find(
    (rule) =>
      rule.provider.toLowerCase() === provider ||
      ruleMatchesPackage(rule, normalizedPkg),
  )

  const isIncoming = isIncomingPaymentNotification(
    input.title ?? '',
    input.text ?? '',
    preferredRule,
  )

  const orderedRules = preferredRule
    ? [preferredRule, ...activeRules.filter((r) => r !== preferredRule)]
    : activeRules

  let amount: number | null = null
  let currency: string | null = null
  let transactionId: string | null = null
  let senderName: string | null = null

  for (const rule of orderedRules) {
    if (amount === null) {
      for (const pattern of rule.amountPatterns) {
        const parsed = parseAmount(safeMatch(pattern, combined))
        if (parsed !== null) {
          amount = parsed
          break
        }
      }
    }
    if (currency === null && Array.isArray(rule.currencyPatterns)) {
      for (const pattern of rule.currencyPatterns) {
        const matched = safeMatch(pattern, combined)
        if (matched) {
          currency = normalizeCurrency(matched, rule.defaultCurrency ?? 'PKR')
          break
        }
      }
    }
    if (transactionId === null) {
      for (const pattern of rule.txIdPatterns) {
        const matched = safeMatch(pattern, combined)
        if (matched) {
          transactionId = matched.toUpperCase()
          break
        }
      }
    }
    if (senderName === null) {
      const textOnly = (input.text ?? '').slice(0, MAX_INPUT_LENGTH).trim()
      for (const pattern of rule.senderPatterns) {
        const matched =
          (textOnly ? safeMatch(pattern, textOnly) : null) ??
          safeMatch(pattern, combined)
        if (matched) {
          senderName = matched.replace(/\s+/g, ' ').trim()
          break
        }
      }
    }
    if (
      amount !== null &&
      currency !== null &&
      transactionId !== null &&
      senderName !== null
    ) {
      break
    }
  }

  const finalCurrency =
    currency ?? normalizeCurrency(preferredRule?.defaultCurrency, 'PKR')

  const matchedByRule = amount !== null && transactionId !== null
  const finalTxId =
    transactionId ??
    buildFallbackTransactionId(
      input.packageName,
      input.title ?? '',
      input.text ?? '',
      input.postedAt,
    )

  return {
    provider,
    amount,
    currency: finalCurrency,
    transactionId: finalTxId,
    senderName,
    status: matchedByRule
      ? PaymentTransactionStatus.PARSED
      : PaymentTransactionStatus.NEEDS_CLOUD_PARSE,
    txDocId: buildTxDocId(provider, finalTxId),
    matchedByRule,
    isIncoming,
  }
}
