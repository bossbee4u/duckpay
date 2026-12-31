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
  transactionId: string
  senderName: string | null
  status: PaymentTransactionStatus
  txDocId: string
  matchedByRule: boolean
}

const MAX_INPUT_LENGTH = 2000
const MAX_DOC_ID_LENGTH = 120

const NON_PAYMENT_REGEX =
  /\b(otp|one[- ]time password|verification code|security code|login code|pin code|reset password|cashback|discount|promo|promotional|offer|voucher|coupon|survey|congratulations|win\b|lucky draw|free minutes|data bundle|subscribe|flash sale|limited time)\b/i

const OUTGOING_REGEX =
  /\b(you sent|you have sent|sent rs\.?|sent pkr|transferred to|paid to|payment to|debited|withdrawn|withdrawal|purchase at|bill payment|top[- ]?up successful|recharged)\b/i

const INCOMING_REGEX =
  /\b(received|credited|deposited|sent you|has sent you|payment from|incoming|money received|funds received|you have received)\b/i

/**
 * Conservative filter keeping only incoming payment notifications.
 * Drops OTP/login/promo/cashback/survey alerts and obvious outgoing debits.
 */
export function isIncomingPaymentNotification(
  title: string,
  text: string,
): boolean {
  const combined = `${title} ${text}`.replace(/\s+/g, ' ').trim()
  if (!combined) return false
  if (NON_PAYMENT_REGEX.test(combined)) return false
  const hasIncoming = INCOMING_REGEX.test(combined)
  if (OUTGOING_REGEX.test(combined) && !hasIncoming) return false
  if (hasIncoming) return true
  // Allow numeric currency amounts only when not flagged as promo/OTP/outgoing.
  return /(?:rs\.?|pkr)\s*[0-9][0-9,]*(?:\.[0-9]{1,2})?/i.test(combined)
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

function parseAmount(raw: string | null): number | null {
  if (!raw) return null
  const cleaned = raw.replace(/,/g, '').trim()
  const value = Number.parseFloat(cleaned)
  if (!Number.isFinite(value) || value <= 0) return null
  return Math.round(value * 100) / 100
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
  const matched = rules.find(
    (rule) => rule.packageName.trim().toLowerCase() === normalizedPkg,
  )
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

  const provider = inferProvider(input.provider, input.packageName, activeRules)
  const combined = `${input.title ?? ''} ${input.text ?? ''}`
    .slice(0, MAX_INPUT_LENGTH)
    .trim()

  const preferredRule = activeRules.find(
    (rule) =>
      rule.provider.toLowerCase() === provider ||
      rule.packageName.toLowerCase() === input.packageName.toLowerCase(),
  )

  const orderedRules = preferredRule
    ? [preferredRule, ...activeRules.filter((r) => r !== preferredRule)]
    : activeRules

  let amount: number | null = null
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
      for (const pattern of rule.senderPatterns) {
        const matched = safeMatch(pattern, combined)
        if (matched) {
          senderName = matched.replace(/\s+/g, ' ').trim()
          break
        }
      }
    }
    if (amount !== null && transactionId !== null && senderName !== null) {
      break
    }
  }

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
    transactionId: finalTxId,
    senderName,
    status: matchedByRule
      ? PaymentTransactionStatus.PARSED
      : PaymentTransactionStatus.NEEDS_CLOUD_PARSE,
    txDocId: buildTxDocId(provider, finalTxId),
    matchedByRule,
  }
}
