import {
  BadRequestException,
  ConflictException,
  GoneException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { randomBytes } from 'crypto'
import { Model, Types } from 'mongoose'
import { SystemSettingsService } from '../admin/system-settings.service'
import { LicensingService } from '../licensing/licensing.service'
import { PaymentsService } from '../payments/payments.service'
import { WebhookEvent } from '../webhook/webhook-event.enum'
import { WebhookService } from '../webhook/webhook.service'
import {
  CreateCheckoutSessionDto,
  UpdateCheckoutConfigDto,
  VerifyCheckoutSessionDto,
} from './checkout.dto'
import {
  CheckoutSessionSource,
  StoreCheckoutSession,
  StoreCheckoutSessionDocument,
} from './schemas/checkout-session.schema'
import {
  StoreCheckoutConfig,
  StoreCheckoutConfigDocument,
  StoredCheckoutBranding,
  StoredCheckoutConfirmation,
  StoredMerchantWallet,
} from './schemas/store-checkout-config.schema'
import {
  WALLET_TEMPLATES,
  WALLET_TEMPLATE_BY_PROVIDER,
} from './wallet-templates'

const MAX_LOGO_BYTES = 100 * 1024
const MAX_VERIFY_ATTEMPTS = 20
const SAFE_DATA_IMAGE_RE =
  /^data:image\/(webp|png|jpeg);base64,([A-Za-z0-9+/=]+)$/

function defaultBranding(): StoredCheckoutBranding {
  return {
    storeName: '',
    logoUrl: '',
    email: '',
    whatsapp: '',
    phone: '',
  }
}

function defaultConfirmation(): StoredCheckoutConfirmation {
  return {
    mode: 'DUCKPAY',
    customUrl: '',
  }
}

function frontendBaseUrl(): string {
  return (
    process.env.FRONTEND_URL?.trim() ||
    process.env.APP_PUBLIC_URL?.trim() ||
    'https://duckpay-ten.vercel.app'
  ).replace(/\/+$/, '')
}

function buildRedirectUrl(
  baseUrl: string | null | undefined,
  session: { sessionId: string; orderId?: string | null },
): string | null {
  if (!baseUrl) return null
  try {
    const u = new URL(baseUrl)
    u.searchParams.set('sessionId', session.sessionId)
    if (session.orderId) u.searchParams.set('orderId', session.orderId)
    u.searchParams.set('status', 'paid')
    return u.toString()
  } catch {
    return null
  }
}

function sanitizeMetadata(
  raw?: Record<string, string>,
): Record<string, string> {
  if (!raw || typeof raw !== 'object') return {}
  const out: Record<string, string> = {}
  let count = 0
  for (const [k, v] of Object.entries(raw)) {
    if (count >= 10) break
    const key = String(k).trim().slice(0, 40)
    if (!key) continue
    out[key] = String(v ?? '').trim().slice(0, 200)
    count += 1
  }
  return out
}

export function validateLogoUrl(raw: string): string {
  const value = raw.trim()
  if (!value) return ''

  if (value.startsWith('data:')) {
    const match = SAFE_DATA_IMAGE_RE.exec(value)
    if (!match) {
      throw new BadRequestException({
        code: 'INVALID_LOGO',
        message: 'Logo upload must be a valid WebP, PNG, or JPEG image.',
      })
    }
    const base64 = match[2]
    const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0
    const decodedBytes = Math.floor((base64.length * 3) / 4) - padding
    if (decodedBytes > MAX_LOGO_BYTES) {
      throw new BadRequestException({
        code: 'LOGO_TOO_LARGE',
        message:
          'Logo image exceeds the 100 KB limit. Please compress or use a smaller image.',
      })
    }
    return value
  }

  let parsed: URL
  try {
    parsed = new URL(value)
  } catch {
    throw new BadRequestException({
      code: 'INVALID_LOGO',
      message: 'Logo URL must be a valid http(s) URL.',
    })
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new BadRequestException({
      code: 'INVALID_LOGO',
      message: 'Logo URL must use http:// or https://.',
    })
  }
  return value.slice(0, 500)
}

export function validateRedirectUrl(raw: string): string {
  const value = raw.trim()
  if (!value) return ''

  let parsed: URL
  try {
    parsed = new URL(value)
  } catch {
    throw new BadRequestException({
      code: 'INVALID_REDIRECT_URL',
      message: 'Confirmation redirect URL must be a valid URL.',
    })
  }

  const isLocalhost =
    parsed.protocol === 'http:' &&
    (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')

  if (parsed.protocol !== 'https:' && !isLocalhost) {
    throw new BadRequestException({
      code: 'INVALID_REDIRECT_URL',
      message: 'Confirmation redirect URL must start with https://.',
    })
  }
  return value.slice(0, 500)
}

@Injectable()
export class CheckoutService {
  private readonly logger = new Logger(CheckoutService.name)

  constructor(
    @InjectModel(StoreCheckoutConfig.name)
    private readonly configModel: Model<StoreCheckoutConfigDocument>,
    @InjectModel(StoreCheckoutSession.name)
    private readonly sessionModel: Model<StoreCheckoutSessionDocument>,
    private readonly licensingService: LicensingService,
    private readonly settingsService: SystemSettingsService,
    private readonly paymentsService: PaymentsService,
    private readonly webhookService: WebhookService,
  ) {}

  async getMerchantConfig(userId: string) {
    const uid = new Types.ObjectId(userId)
    const [doc, plan, settings] = await Promise.all([
      this.configModel.findOne({ user: uid }).lean(),
      this.licensingService.getEffectivePlan(userId),
      this.settingsService.getSettings(),
    ])

    const config = {
      branding: { ...defaultBranding(), ...(doc?.branding ?? {}) },
      confirmation: { ...defaultConfirmation(), ...(doc?.confirmation ?? {}) },
      wallets: Array.isArray(doc?.wallets)
        ? [...doc.wallets].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
        : [],
    }

    return {
      config,
      walletTemplates: WALLET_TEMPLATES,
      plan: {
        tier: plan.tier,
        isPaid: plan.isPaid,
      },
      footer: {
        show: !plan.isPaid,
        text: settings.checkoutFooter.text,
        url: settings.checkoutFooter.url,
      },
    }
  }

  async updateMerchantConfig(userId: string, dto: UpdateCheckoutConfigDto) {
    const uid = new Types.ObjectId(userId)
    const existing = await this.configModel.findOne({ user: uid }).lean()

    const prevBranding = { ...defaultBranding(), ...(existing?.branding ?? {}) }
    const nextBranding: StoredCheckoutBranding = dto.branding
      ? {
          storeName: (dto.branding.storeName ?? prevBranding.storeName)
            .trim()
            .slice(0, 80),
          logoUrl:
            dto.branding.logoUrl !== undefined
              ? validateLogoUrl(dto.branding.logoUrl)
              : prevBranding.logoUrl,
          email: (dto.branding.email ?? prevBranding.email).trim().slice(0, 120),
          whatsapp: (dto.branding.whatsapp ?? prevBranding.whatsapp)
            .trim()
            .slice(0, 40),
          phone: (dto.branding.phone ?? prevBranding.phone).trim().slice(0, 40),
        }
      : prevBranding

    const prevConfirmation = {
      ...defaultConfirmation(),
      ...(existing?.confirmation ?? {}),
    }
    const mode = dto.confirmation?.mode ?? prevConfirmation.mode
    const rawCustomUrl =
      dto.confirmation?.customUrl !== undefined
        ? validateRedirectUrl(dto.confirmation.customUrl)
        : prevConfirmation.customUrl

    if (mode === 'REDIRECT' && !rawCustomUrl) {
      throw new BadRequestException({
        code: 'INVALID_REDIRECT_URL',
        message:
          'Please enter a custom https:// confirmation URL when Redirect mode is selected.',
      })
    }

    const nextConfirmation: StoredCheckoutConfirmation = {
      mode,
      customUrl: rawCustomUrl,
    }

    let nextWallets: StoredMerchantWallet[] = Array.isArray(existing?.wallets)
      ? existing.wallets
      : []

    if (dto.wallets !== undefined) {
      const seenProviders = new Set<string>()
      nextWallets = dto.wallets.map((w, idx) => {
        const provider = (w.provider || '').trim().toLowerCase()
        const template = WALLET_TEMPLATE_BY_PROVIDER.get(provider)
        if (!template) {
          throw new BadRequestException({
            code: 'UNSUPPORTED_WALLET',
            message: `Unsupported wallet provider: ${provider}`,
          })
        }
        if (seenProviders.has(provider)) {
          throw new BadRequestException({
            code: 'DUPLICATE_WALLET_PROVIDER',
            message: `Only one account per wallet is allowed (duplicate: ${template.displayName}).`,
          })
        }
        seenProviders.add(provider)

        const accountTitle = (w.accountTitle || '').trim().slice(0, 100)
        const accountNumber = (w.accountNumber || '').trim().slice(0, 120)
        if (!accountTitle || !accountNumber) {
          throw new BadRequestException({
            code: 'WALLET_DETAILS_REQUIRED',
            message: `${template.displayName} requires both Account Title and Account Number.`,
          })
        }

        return {
          id: `w_${provider}`,
          provider,
          label: (w.label || template.displayName).trim().slice(0, 60),
          currency: (w.currency || template.defaultCurrency)
            .trim()
            .toUpperCase()
            .slice(0, 10),
          accountTitle,
          accountNumber,
          iban: (w.iban || '').trim().slice(0, 60),
          instructions: (w.instructions || '').trim().slice(0, 200),
          enabled: w.enabled !== false,
          sortOrder: typeof w.sortOrder === 'number' ? w.sortOrder : idx,
        }
      })
    }

    await this.configModel.findOneAndUpdate(
      { user: uid },
      {
        $set: {
          branding: nextBranding,
          confirmation: nextConfirmation,
          wallets: nextWallets,
        },
      },
      { upsert: true, new: true },
    )

    return this.getMerchantConfig(userId)
  }

  // --- Phase 2: Checkout Sessions & Single-Use Payment Links ---

  async createSession(
    userId: string,
    source: CheckoutSessionSource,
    dto: CreateCheckoutSessionDto,
    rawIdempotencyKey?: string,
  ) {
    const uid = new Types.ObjectId(userId)
    const idempotencyKey = rawIdempotencyKey?.trim().slice(0, 120) || null

    if (idempotencyKey) {
      const existing = await this.sessionModel
        .findOne({ user: uid, idempotencyKey })
        .lean()
      if (existing) {
        return this.formatMerchantSession(existing, true)
      }
    }

    const amount = Number(dto.amount)
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new BadRequestException({
        code: 'INVALID_AMOUNT',
        message: 'Amount must be a positive number.',
      })
    }
    const currency = (dto.currency || 'PKR').trim().toUpperCase().slice(0, 10)

    const configDoc = await this.configModel.findOne({ user: uid }).lean()
    const enabledWallets = (configDoc?.wallets ?? []).filter(
      (w) => w.enabled !== false && (w.currency || 'PKR').toUpperCase() === currency,
    )

    const requestedProviders = (dto.allowedWalletProviders ?? [])
      .map((p) => p.trim().toLowerCase())
      .filter(Boolean)

    const matchingWallets = requestedProviders.length
      ? enabledWallets.filter((w) => requestedProviders.includes(w.provider))
      : enabledWallets

    if (matchingWallets.length === 0) {
      throw new BadRequestException({
        code: 'NO_WALLETS_FOR_CURRENCY',
        message: `No enabled receiving wallets found for ${currency}. Enable a ${currency} wallet in Store Checkout Setup first.`,
      })
    }

    // Confirmation mode: Payment Links always use DuckPay's built-in receipt page.
    let confirmationMode: 'DUCKPAY' | 'REDIRECT' = 'DUCKPAY'
    let successUrl: string | null = null
    let cancelUrl: string | null = null

    if (source === 'API') {
      if (dto.successUrl?.trim()) {
        successUrl = validateRedirectUrl(dto.successUrl)
        confirmationMode = 'REDIRECT'
      } else if (
        configDoc?.confirmation?.mode === 'REDIRECT' &&
        configDoc.confirmation.customUrl
      ) {
        successUrl = validateRedirectUrl(configDoc.confirmation.customUrl)
        confirmationMode = 'REDIRECT'
      }
      if (dto.cancelUrl?.trim()) {
        cancelUrl = validateRedirectUrl(dto.cancelUrl)
      }
    }

    const defaultMinutes = source === 'PAYMENT_LINK' ? 1440 : 30
    const minMinutes = source === 'PAYMENT_LINK' ? 15 : 5
    const maxMinutes = source === 'PAYMENT_LINK' ? 10080 : 1440
    const expiresInMinutes = Math.min(
      maxMinutes,
      Math.max(minMinutes, Number(dto.expiresInMinutes) || defaultMinutes),
    )
    const expiresAt = new Date(Date.now() + expiresInMinutes * 60 * 1000)

    const sessionId = `cs_${randomBytes(12).toString('hex')}`

    const created = await this.sessionModel.create({
      sessionId,
      user: uid,
      source,
      status: 'PENDING',
      amount,
      currency,
      orderId: dto.orderId?.trim().slice(0, 80) || null,
      description: dto.description?.trim().slice(0, 200) || null,
      customerName: dto.customerName?.trim().slice(0, 100) || null,
      metadata: sanitizeMetadata(dto.metadata),
      allowedWalletProviders: matchingWallets.map((w) => w.provider),
      confirmationMode,
      successUrl,
      cancelUrl,
      idempotencyKey,
      expiresAt,
      verifyAttempts: 0,
    })

    return this.formatMerchantSession(created.toObject(), false)
  }

  async listSessions(userId: string, limit = 30) {
    const uid = new Types.ObjectId(userId)
    const safeLimit = Math.min(100, Math.max(1, limit))
    const now = new Date()

    // Immediately remove expired unpaid payment links rather than waiting for
    // MongoDB's background 60s TTL sweep.
    await this.sessionModel.deleteMany({
      user: uid,
      source: 'PAYMENT_LINK',
      $or: [
        { status: 'EXPIRED' },
        { status: 'PENDING', expiresAt: { $lte: now } },
      ],
    })

    const docs = await this.sessionModel
      .find({ user: uid })
      .sort({ createdAt: -1 })
      .limit(safeLimit)
      .lean()

    return {
      items: docs.map((doc) => {
        const effectiveStatus =
          doc.status === 'PENDING' && new Date(doc.expiresAt) <= now
            ? 'EXPIRED'
            : doc.status
        return this.formatMerchantSession({ ...doc, status: effectiveStatus })
      }),
    }
  }

  async getSessionForMerchant(userId: string, sessionId: string) {
    const uid = new Types.ObjectId(userId)
    const doc = await this.sessionModel
      .findOne({ user: uid, sessionId: sessionId.trim() })
      .lean()
    if (!doc) {
      throw new NotFoundException({
        code: 'SESSION_NOT_FOUND',
        message: 'Checkout session not found.',
      })
    }
    const effectiveStatus =
      doc.status === 'PENDING' && new Date(doc.expiresAt) <= new Date()
        ? 'EXPIRED'
        : doc.status
    return this.formatMerchantSession({ ...doc, status: effectiveStatus })
  }

  async getPublicSession(sessionId: string) {
    const doc = await this.sessionModel
      .findOne({ sessionId: sessionId.trim() })
      .lean()
    if (!doc) {
      throw new NotFoundException({
        code: 'SESSION_NOT_FOUND',
        message: 'Checkout session not found.',
      })
    }

    const now = new Date()
    let status = doc.status
    if (
      doc.source === 'PAYMENT_LINK' &&
      (status === 'EXPIRED' ||
        (status === 'PENDING' && new Date(doc.expiresAt) <= now))
    ) {
      await this.sessionModel.deleteOne({ _id: doc._id })
      throw new NotFoundException({
        code: 'SESSION_NOT_FOUND',
        message: 'This payment link has expired.',
      })
    }
    if (status === 'PENDING' && new Date(doc.expiresAt) <= now) {
      status = 'EXPIRED'
      await this.sessionModel.updateOne(
        { _id: doc._id, status: 'PENDING' },
        { $set: { status: 'EXPIRED' } },
      )
    }

    const userId = String(doc.user)
    const [configDoc, plan, settings] = await Promise.all([
      this.configModel.findOne({ user: doc.user }).lean(),
      this.licensingService.getEffectivePlan(userId),
      this.settingsService.getSettings(),
    ])

    const branding = { ...defaultBranding(), ...(configDoc?.branding ?? {}) }
    const allowedSet = new Set(doc.allowedWalletProviders ?? [])
    const wallets = (configDoc?.wallets ?? [])
      .filter(
        (w) =>
          w.enabled !== false &&
          (w.currency || 'PKR').toUpperCase() === doc.currency &&
          (allowedSet.size === 0 || allowedSet.has(w.provider)),
      )
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))

    const walletTemplates = wallets
      .map((w) => WALLET_TEMPLATE_BY_PROVIDER.get(w.provider))
      .filter(Boolean)

    const receipt =
      status === 'PAID'
        ? {
            storeName: branding.storeName || 'Merchant',
            amount: doc.amount,
            currency: doc.currency,
            provider: doc.matchedProvider || '',
            walletLabel:
              wallets.find((w) => w.provider === doc.matchedProvider)?.label ||
              WALLET_TEMPLATE_BY_PROVIDER.get(doc.matchedProvider || '')
                ?.displayName ||
              doc.matchedProvider ||
              'Wallet',
            transactionId: doc.matchedTransactionId || '',
            senderName: doc.matchedSenderName || null,
            orderId: doc.orderId || null,
            description: doc.description || null,
            paidAt: doc.paidAt ? new Date(doc.paidAt).toISOString() : null,
          }
        : null

    const redirectUrl =
      status === 'PAID' && doc.confirmationMode === 'REDIRECT'
        ? buildRedirectUrl(doc.successUrl, doc)
        : null

    return {
      sessionId: doc.sessionId,
      source: doc.source,
      status,
      amount: doc.amount,
      currency: doc.currency,
      orderId: doc.orderId,
      description: doc.description,
      expiresAt: new Date(doc.expiresAt).toISOString(),
      branding,
      wallets,
      walletTemplates,
      confirmation: {
        mode: doc.confirmationMode,
      },
      footer: {
        show: !plan.isPaid,
        text: settings.checkoutFooter.text,
        url: settings.checkoutFooter.url,
      },
      receipt,
      redirectUrl,
    }
  }

  async verifyPublicSession(sessionId: string, dto: VerifyCheckoutSessionDto) {
    const doc = await this.sessionModel
      .findOne({ sessionId: sessionId.trim() })
      .lean()
    if (!doc) {
      throw new NotFoundException({
        code: 'SESSION_NOT_FOUND',
        message: 'Checkout session not found.',
      })
    }

    if (doc.status === 'PAID') {
      const view = await this.getPublicSession(doc.sessionId)
      return {
        verified: true,
        status: 'PAID',
        receipt: view.receipt,
        redirectUrl: view.redirectUrl,
      }
    }

    const now = new Date()
    if (
      doc.status === 'EXPIRED' ||
      doc.status === 'CANCELLED' ||
      new Date(doc.expiresAt) <= now
    ) {
      if (doc.status === 'PENDING') {
        await this.sessionModel.updateOne(
          { _id: doc._id, status: 'PENDING' },
          { $set: { status: 'EXPIRED' } },
        )
      }
      throw new GoneException({
        code: 'SESSION_EXPIRED',
        message: 'This payment link has expired. Please request a new one.',
      })
    }

    if ((doc.verifyAttempts ?? 0) >= MAX_VERIFY_ATTEMPTS) {
      throw new HttpException(
        {
          code: 'MAX_ATTEMPTS_EXCEEDED',
          message:
            'Too many verification attempts on this session. Please contact the store.',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      )
    }

    const provider = (dto.provider || '').trim().toLowerCase()
    if (
      doc.allowedWalletProviders?.length &&
      !doc.allowedWalletProviders.includes(provider)
    ) {
      throw new BadRequestException({
        code: 'INVALID_WALLET_PROVIDER',
        message: 'Selected wallet is not enabled for this checkout session.',
      })
    }

    const txId = dto.transactionId?.trim()
    const senderName = dto.senderName?.trim()
    if (!txId) {
      throw new BadRequestException({
        code: 'TRANSACTION_ID_REQUIRED',
        message: 'Please enter your Transaction ID.',
      })
    }

    await this.sessionModel.updateOne(
      { _id: doc._id },
      { $inc: { verifyAttempts: 1 } },
    )

    const createdAt = doc.createdAt
      ? new Date(doc.createdAt)
      : new Date(now.getTime() - 60 * 60 * 1000)
    const verifyRes = await this.paymentsService.verifyPaymentReadOnly(
      doc.user,
      {
        amount: doc.amount,
        provider,
        transactionId: txId,
        ...(senderName
          ? {
              senderName,
              from: createdAt.toISOString(),
              to: now.toISOString(),
              windowMinutes: 60,
            }
          : {}),
      },
    )

    if (!verifyRes.verified || !verifyRes.transaction) {
      return {
        verified: false,
        status: 'PENDING',
        message: 'Payment not received yet. Checking again…',
      }
    }

    const tx = verifyRes.transaction
    const paidAt = new Date()

    try {
      const updated = await this.sessionModel
        .findOneAndUpdate(
          { _id: doc._id, status: 'PENDING' },
          {
            $set: {
              status: 'PAID',
              matchedTxDocId: tx.txDocId,
              matchedProvider: tx.provider || provider,
              matchedTransactionId: tx.transactionId || txId || '',
              matchedSenderName: tx.senderName || senderName || null,
              paidAt,
            },
          },
          { new: true },
        )
        .lean()

      if (!updated) {
        const latest = await this.getPublicSession(doc.sessionId)
        return {
          verified: latest.status === 'PAID',
          status: latest.status,
          receipt: latest.receipt,
          redirectUrl: latest.redirectUrl,
        }
      }
    } catch (err: any) {
      if (err?.code === 11000) {
        throw new ConflictException({
          code: 'PAYMENT_ALREADY_USED',
          message:
            'This payment was already used for another order. Please send a new transfer.',
        })
      }
      throw err
    }

    // Dispatch checkout.session.completed webhook (non-blocking)
    try {
      await this.webhookService.deliverPaymentNotification({
        userId: doc.user,
        event: WebhookEvent.CHECKOUT_SESSION_COMPLETED,
        payload: {
          event: WebhookEvent.CHECKOUT_SESSION_COMPLETED,
          sessionId: doc.sessionId,
          source: doc.source,
          status: 'PAID',
          amount: doc.amount,
          currency: doc.currency,
          orderId: doc.orderId,
          description: doc.description,
          customerName: doc.customerName,
          metadata: doc.metadata ?? {},
          provider: tx.provider || provider,
          transactionId: tx.transactionId || txId || '',
          senderName: tx.senderName || senderName || null,
          txDocId: tx.txDocId,
          paidAt: paidAt.toISOString(),
        },
      })
    } catch (err: any) {
      this.logger.warn(
        `checkout.session.completed webhook dispatch failed for ${doc.sessionId}: ${err?.message}`,
      )
    }

    const publicView = await this.getPublicSession(doc.sessionId)
    return {
      verified: true,
      status: 'PAID',
      receipt: publicView.receipt,
      redirectUrl: publicView.redirectUrl,
    }
  }

  private formatMerchantSession(doc: any, idempotentReplay = false) {
    const checkoutUrl = `${frontendBaseUrl()}/pay/${doc.sessionId}`
    return {
      sessionId: doc.sessionId,
      checkoutUrl,
      source: doc.source,
      status: doc.status,
      amount: doc.amount,
      currency: doc.currency,
      orderId: doc.orderId ?? null,
      description: doc.description ?? null,
      customerName: doc.customerName ?? null,
      metadata: doc.metadata ?? {},
      confirmationMode: doc.confirmationMode,
      expiresAt: new Date(doc.expiresAt).toISOString(),
      paidAt: doc.paidAt ? new Date(doc.paidAt).toISOString() : null,
      matchedProvider: doc.matchedProvider ?? null,
      matchedTransactionId: doc.matchedTransactionId ?? null,
      matchedSenderName: doc.matchedSenderName ?? null,
      createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
      ...(idempotentReplay ? { idempotentReplay: true } : {}),
    }
  }
}
