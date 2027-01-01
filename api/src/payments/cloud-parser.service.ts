import { Injectable, Logger } from '@nestjs/common'
import axios from 'axios'
import { normalizeCurrency } from './parser-engine'

export interface CloudAiParseResult {
  isIncomingPayment: boolean
  amount: number | null
  currency: string
  transactionId: string | null
  senderName: string | null
}

/**
 * Optional Layer-2 AI fallback parser.
 * Only called when deterministic Layer-1 rules fail to extract amount/TxID
 * (status === NEEDS_CLOUD_PARSE) AND an API key is configured in env.
 *
 * Supported env vars:
 * - DUCKPAY_AI_PARSER_API_KEY (or OPENAI_API_KEY)
 * - DUCKPAY_AI_PARSER_URL (default: https://api.openai.com/v1/chat/completions)
 * - DUCKPAY_AI_PARSER_MODEL (default: gpt-4o-mini)
 */
@Injectable()
export class CloudParserService {
  private readonly logger = new Logger(CloudParserService.name)

  private getApiKey(): string | null {
    const key =
      process.env.DUCKPAY_AI_PARSER_API_KEY?.trim() ||
      process.env.OPENAI_API_KEY?.trim() ||
      ''
    return key || null
  }

  isEnabled(): boolean {
    return Boolean(this.getApiKey())
  }

  async parseWithAi(input: {
    packageName: string
    title: string
    text: string
    defaultCurrency?: string
  }): Promise<CloudAiParseResult | null> {
    const apiKey = this.getApiKey()
    if (!apiKey) return null

    const url =
      process.env.DUCKPAY_AI_PARSER_URL?.trim() ||
      'https://api.openai.com/v1/chat/completions'
    const model = process.env.DUCKPAY_AI_PARSER_MODEL?.trim() || 'gpt-4o-mini'

    try {
      const response = await axios.post(
        url,
        {
          model,
          temperature: 0,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'You extract incoming payment details from mobile banking/wallet push notifications. Return ONLY valid JSON with keys: isIncomingPayment (boolean), amount (positive number or null), currency (3-4 letter uppercase code like PKR, USD, EUR, GBP, AED, INR, BDT, PHP, USDT or null), transactionId (string or null), senderName (string or null). Set isIncomingPayment=false for OTPs, promos, balance checks, or outgoing payments.',
            },
            {
              role: 'user',
              content: JSON.stringify({
                app: input.packageName,
                title: input.title.slice(0, 300),
                text: input.text.slice(0, 1000),
              }),
            },
          ],
        },
        {
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: 5000,
        },
      )

      const content = response.data?.choices?.[0]?.message?.content
      if (typeof content !== 'string' || !content.trim()) return null

      const parsed = JSON.parse(content) as Record<string, unknown>
      const isIncomingPayment = Boolean(parsed.isIncomingPayment)
      const rawAmount =
        typeof parsed.amount === 'number'
          ? parsed.amount
          : typeof parsed.amount === 'string'
            ? Number.parseFloat(parsed.amount.replace(/,/g, ''))
            : null
      const amount =
        rawAmount !== null && Number.isFinite(rawAmount) && rawAmount > 0
          ? Math.round(rawAmount * 100) / 100
          : null

      const currency = normalizeCurrency(
        typeof parsed.currency === 'string' ? parsed.currency : null,
        input.defaultCurrency ?? 'PKR',
      )

      const transactionId =
        typeof parsed.transactionId === 'string' &&
        parsed.transactionId.trim().length >= 4 &&
        parsed.transactionId.trim().length <= 48
          ? parsed.transactionId.trim().toUpperCase()
          : null

      const senderName =
        typeof parsed.senderName === 'string' && parsed.senderName.trim()
          ? parsed.senderName.trim().slice(0, 120)
          : null

      return {
        isIncomingPayment,
        amount,
        currency,
        transactionId,
        senderName,
      }
    } catch (err: any) {
      this.logger.warn(
        `Cloud AI fallback parse skipped for ${input.packageName}: ${err?.message ?? err}`,
      )
      return null
    }
  }
}
