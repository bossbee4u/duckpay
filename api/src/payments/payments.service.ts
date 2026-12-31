import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common'
import { OnEvent } from '@nestjs/event-emitter'
import { InjectModel } from '@nestjs/mongoose'
import { Model, Types } from 'mongoose'
import { Device, DeviceDocument } from '../gateway/schemas/device.schema'
import {
  LICENSE_ACTIVATED_EVENT,
  LicenseActivatedPayload,
} from '../licensing/licensing.constants'
import { LicensingService } from '../licensing/licensing.service'
import { WebhookEvent } from '../webhook/webhook-event.enum'
import { WebhookService } from '../webhook/webhook.service'
import {
  DEFAULT_PARSER_RULES,
  ParserRuleDefinition,
} from './default-parser-rules'
import {
  PaymentTransactionStatus,
  buildTxDocId,
  isIncomingPaymentNotification,
  parsePaymentNotification,
} from './parser-engine'
import {
  IngestPaymentDto,
  PaymentHeartbeatDto,
  UpsertParserRuleDto,
  VerifyPaymentDto,
} from './payments.dto'
import { ParserRule, ParserRuleDocument } from './schemas/parser-rule.schema'
import {
  PaymentTransaction,
  PaymentTransactionDocument,
} from './schemas/payment-transaction.schema'
import { assertPackageAllowed } from './security-guards'

export type VerifyMatchType = 'exact_trx_id_amount' | 'amount_name_time' | null

function normalizeSender(name: string | null | undefined): string {
  return (name ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function getStartOfUtcMonth(date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1, 0, 0, 0, 0))
}

function sanitizePublicTransaction(tx: any) {
  return {
    id: tx._id?.toString(),
    txDocId: tx.txDocId,
    provider: tx.provider,
    packageName: tx.packageName,
    amount: tx.amount ?? null,
    currency: tx.currency ?? 'PKR',
    transactionId: tx.transactionId,
    senderName: tx.senderName ?? null,
    status: tx.status,
    postedAt: tx.postedAt,
    createdAt: tx.createdAt,
  }
}

@Injectable()
export class PaymentsService implements OnModuleInit {
  private readonly logger = new Logger(PaymentsService.name)

  constructor(
    @InjectModel(PaymentTransaction.name)
    private readonly txModel: Model<PaymentTransactionDocument>,
    @InjectModel(ParserRule.name)
    private readonly parserRuleModel: Model<ParserRuleDocument>,
    @InjectModel(Device.name)
    private readonly deviceModel: Model<DeviceDocument>,
    private readonly licensingService: LicensingService,
    private readonly webhookService: WebhookService,
  ) {}

  async onModuleInit() {
    try {
      await this.seedDefaultRules()
    } catch (err) {
      this.logger.warn(
        `Skipping default parser rule seed on startup: ${(err as Error).message}`,
      )
    }
  }

  @OnEvent(LICENSE_ACTIVATED_EVENT)
  async handleLicenseActivated(payload: LicenseActivatedPayload) {
    try {
      const unlocked = await this.unlockQuotaLockedTransactions(payload.userId)
      if (unlocked > 0) {
        this.logger.log(
          `Unlocked ${unlocked} QUOTA_LOCKED transaction(s) for user ${payload.userId} after ${payload.tier} activation`,
        )
      }
    } catch (err) {
      this.logger.warn(
        `Failed to unlock QUOTA_LOCKED transactions for ${payload.userId}: ${(err as Error).message}`,
      )
    }
  }

  async unlockQuotaLockedTransactions(
    userId: string | Types.ObjectId,
  ): Promise<number> {
    const uid = new Types.ObjectId(userId)
    const lockedDocs = await this.txModel.find({
      user: uid,
      status: PaymentTransactionStatus.QUOTA_LOCKED,
    })

    let unlocked = 0
    for (const doc of lockedDocs) {
      const isParsed =
        doc.amount !== null &&
        doc.amount !== undefined &&
        doc.amount > 0 &&
        !doc.transactionId.startsWith('RAW_')
      doc.status = isParsed
        ? PaymentTransactionStatus.CLOUD_PARSED
        : PaymentTransactionStatus.NEEDS_CLOUD_PARSE
      await doc.save()
      unlocked += 1
    }
    return unlocked
  }

  async seedDefaultRules(): Promise<{ seeded: number; total: number }> {
    let seeded = 0
    for (const rule of DEFAULT_PARSER_RULES) {
      const res = await this.parserRuleModel.updateOne(
        { provider: rule.provider },
        { $setOnInsert: rule },
        { upsert: true },
      )
      if (res.upsertedCount > 0) seeded += 1
    }
    const total = await this.parserRuleModel.countDocuments()
    return { seeded, total }
  }

  async getActiveRules(): Promise<ParserRuleDefinition[]> {
    const dbRules = await this.parserRuleModel
      .find({ enabled: true })
      .sort({ priority: -1 })
      .lean()
    if (!dbRules.length) {
      return [...DEFAULT_PARSER_RULES]
    }
    return dbRules.map((r) => ({
      provider: r.provider,
      displayName: r.displayName,
      packageName: r.packageName,
      amountPatterns: r.amountPatterns,
      txIdPatterns: r.txIdPatterns,
      senderPatterns: r.senderPatterns,
      enabled: r.enabled,
      priority: r.priority,
    }))
  }

  async listAllRules() {
    return this.parserRuleModel.find().sort({ priority: -1 }).lean()
  }

  async upsertRule(
    provider: string,
    dto: UpsertParserRuleDto,
    updatedBy: string | Types.ObjectId,
  ) {
    assertPackageAllowed(dto.packageName)
    const slug = provider.trim().toLowerCase()
    if (!/^[a-z0-9_-]{2,40}$/.test(slug)) {
      throw new BadRequestException({ error: 'Invalid provider slug' })
    }
    return this.parserRuleModel.findOneAndUpdate(
      { provider: slug },
      {
        $set: {
          provider: slug,
          displayName: dto.displayName.trim(),
          packageName: dto.packageName.trim().toLowerCase(),
          amountPatterns: dto.amountPatterns,
          txIdPatterns: dto.txIdPatterns,
          senderPatterns: dto.senderPatterns,
          enabled: dto.enabled ?? true,
          priority: dto.priority ?? 50,
          updatedBy: new Types.ObjectId(updatedBy),
        },
      },
      { upsert: true, new: true },
    )
  }

  async deleteRule(provider: string) {
    const res = await this.parserRuleModel.deleteOne({
      provider: provider.trim().toLowerCase(),
    })
    if (res.deletedCount === 0) {
      throw new NotFoundException({ error: 'Parser rule not found' })
    }
    return { deleted: true }
  }

  async ingestNotification(
    userId: string | Types.ObjectId,
    dto: IngestPaymentDto,
  ) {
    assertPackageAllowed(dto.packageName)
    if (!isIncomingPaymentNotification(dto.title ?? '', dto.text)) {
      return {
        transaction: null,
        deduplicated: false,
        ignored: true,
        reason: 'NON_PAYMENT_OR_OUTGOING',
      }
    }
    const uid = new Types.ObjectId(userId)
    const rules = await this.getActiveRules()
    const postedAt = dto.postedAt ? new Date(dto.postedAt) : new Date()

    const parsed = parsePaymentNotification({
      provider: dto.provider,
      packageName: dto.packageName,
      title: dto.title ?? '',
      text: dto.text,
      postedAt: postedAt.toISOString(),
      rules,
    })

    const amount = dto.amount ?? parsed.amount
    const transactionId =
      dto.transactionId?.trim().toUpperCase() || parsed.transactionId
    const senderName = dto.senderName?.trim() || parsed.senderName
    const txDocId = buildTxDocId(parsed.provider, transactionId)

    const existing = await this.txModel.findOne({ user: uid, txDocId })
    if (existing) {
      return {
        transaction: existing,
        deduplicated: true,
        quotaLocked: existing.status === PaymentTransactionStatus.QUOTA_LOCKED,
      }
    }

    // Check monthly captured quota (FREE: 40, STARTER: 160, PRO: 400, ENTERPRISE: 1000).
    // Only parsed real payment transactions count toward quota — unparsed alerts never do.
    const plan = await this.licensingService.getEffectivePlan(uid)
    let isQuotaLocked = false
    if (plan.limits.monthlyCapturedPayments !== null) {
      const startOfMonth = getStartOfUtcMonth()
      const capturedThisMonth = await this.txModel.countDocuments({
        user: uid,
        status: {
          $in: [
            PaymentTransactionStatus.PARSED,
            PaymentTransactionStatus.CLOUD_PARSED,
            PaymentTransactionStatus.CLAIMED,
          ],
        },
        createdAt: { $gte: startOfMonth },
      })
      if (capturedThisMonth >= plan.limits.monthlyCapturedPayments) {
        isQuotaLocked = true
      }
    }

    let status: PaymentTransactionStatus
    if (isQuotaLocked) {
      status = PaymentTransactionStatus.QUOTA_LOCKED
    } else if (dto.amount && dto.transactionId) {
      status = PaymentTransactionStatus.PARSED
    } else if (
      dto.clientStatus === PaymentTransactionStatus.NEEDS_CLOUD_PARSE &&
      parsed.matchedByRule
    ) {
      status = PaymentTransactionStatus.CLOUD_PARSED
    } else if (amount && amount > 0 && !transactionId.startsWith('RAW_')) {
      status = PaymentTransactionStatus.CLOUD_PARSED
    } else {
      status = PaymentTransactionStatus.NEEDS_CLOUD_PARSE
    }

    const doc = await this.txModel.create({
      user: uid,
      txDocId,
      deviceId: dto.deviceId,
      provider: parsed.provider,
      packageName: dto.packageName.trim().toLowerCase(),
      amount: amount ?? null,
      currency: 'PKR',
      transactionId,
      senderName: senderName ?? null,
      rawTitle: (dto.title ?? '').slice(0, 300),
      rawText: dto.text.slice(0, 2000),
      status,
      postedAt,
    })

    // Fire optional HMAC-signed webhook only for newly captured & parsed transactions.
    if (
      status !== PaymentTransactionStatus.QUOTA_LOCKED &&
      status !== PaymentTransactionStatus.NEEDS_CLOUD_PARSE
    ) {
      try {
        await this.webhookService.deliverPaymentNotification({
          userId: uid,
          deviceId: dto.deviceId,
          event: WebhookEvent.PAYMENT_CAPTURED,
          payload: {
            event: WebhookEvent.PAYMENT_CAPTURED,
            id: doc._id?.toString(),
            txDocId: doc.txDocId,
            provider: doc.provider,
            packageName: doc.packageName,
            amount: doc.amount,
            currency: doc.currency,
            transactionId: doc.transactionId,
            senderName: doc.senderName,
            status: doc.status,
            deviceId: doc.deviceId,
            postedAt: doc.postedAt,
          },
        })
        doc.webhookDispatchedAt = new Date()
        await doc.save()
      } catch (err) {
        this.logger.warn(
          `Failed to enqueue payment.captured webhook for ${txDocId}: ${(err as Error).message}`,
        )
      }
    }

    return {
      transaction: doc,
      deduplicated: false,
      quotaLocked: isQuotaLocked,
    }
  }

  /**
   * Strictly read-only multi-signal verification.
   * Returns verified: true when:
   *  (1) transactionId + amount match (`exact_trx_id_amount`), OR
   *  (2) amount + senderName + date/time window match (`amount_name_time`).
   * Never mutates transaction state; excludes QUOTA_LOCKED and NEEDS_CLOUD_PARSE.
   */
  async verifyPaymentReadOnly(
    userId: string | Types.ObjectId,
    dto: VerifyPaymentDto,
  ): Promise<{
    verified: boolean
    readOnly: true
    matchType: VerifyMatchType
    transaction: ReturnType<typeof sanitizePublicTransaction> | null
  }> {
    const uid = new Types.ObjectId(userId)
    const txId = dto.transactionId?.trim().toUpperCase() || undefined
    const hasAmount =
      typeof dto.amount === 'number' && Number.isFinite(dto.amount) && dto.amount > 0
    const normalizedName = normalizeSender(dto.senderName)
    const hasTimeBound = Boolean(dto.date || dto.from || dto.to)

    if ((!txId || !hasAmount) && (!hasAmount || !normalizedName || !hasTimeBound)) {
      throw new BadRequestException({
        error:
          'Provide either (transactionId + amount) OR (amount + senderName + date or from/to)',
        code: 'VERIFY_CRITERIA_REQUIRED',
      })
    }

    const baseFilter: Record<string, any> = {
      user: uid,
      status: {
        $in: [
          PaymentTransactionStatus.PARSED,
          PaymentTransactionStatus.CLOUD_PARSED,
          PaymentTransactionStatus.CLAIMED,
        ],
      },
      ...(dto.provider?.trim() && {
        provider: dto.provider.trim().toLowerCase(),
      }),
    }

    // Rule 1: exact transactionId + amount match
    if (txId && hasAmount) {
      const byTxId = await this.txModel
        .findOne({
          ...baseFilter,
          transactionId: txId,
          amount: { $gte: dto.amount! - 0.01, $lte: dto.amount! + 0.01 },
        })
        .lean()

      if (byTxId) {
        return {
          verified: true,
          readOnly: true,
          matchType: 'exact_trx_id_amount',
          transaction: sanitizePublicTransaction(byTxId),
        }
      }
    }

    // Rule 2: amount + senderName + date/time window match (handles differing app TxIDs)
    if (hasAmount && normalizedName && hasTimeBound) {
      const windowMinutes = Math.min(1440, Math.max(1, dto.windowMinutes ?? 60))
      const windowMs = windowMinutes * 60 * 1000
      let start: Date
      let end: Date

      if (dto.from || dto.to) {
        start = dto.from
          ? new Date(dto.from)
          : new Date(new Date(dto.to!).getTime() - windowMs)
        end = dto.to
          ? new Date(dto.to)
          : new Date(new Date(dto.from!).getTime() + windowMs)
      } else {
        const refMs = new Date(dto.date!).getTime()
        start = new Date(refMs - windowMs)
        end = new Date(refMs + windowMs)
      }

      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        throw new BadRequestException({
          error: 'Invalid date/from/to timestamp',
          code: 'INVALID_DATE_RANGE',
        })
      }

      const bySignals = await this.txModel
        .findOne({
          ...baseFilter,
          amount: { $gte: dto.amount! - 0.01, $lte: dto.amount! + 0.01 },
          postedAt: { $gte: start, $lte: end },
          senderName: {
            $regex: `^${escapeRegex(normalizedName)}$`,
            $options: 'i',
          },
        })
        .sort({ postedAt: -1 })
        .lean()

      if (bySignals) {
        return {
          verified: true,
          readOnly: true,
          matchType: 'amount_name_time',
          transaction: sanitizePublicTransaction(bySignals),
        }
      }
    }

    return {
      verified: false,
      readOnly: true,
      matchType: null,
      transaction: null,
    }
  }

  async checkPaymentStatus(
    userId: string | Types.ObjectId,
    transactionId: string,
    provider?: string,
  ) {
    const uid = new Types.ObjectId(userId)
    const tx = await this.txModel
      .findOne({
        user: uid,
        transactionId: transactionId.trim().toUpperCase(),
        status: { $ne: PaymentTransactionStatus.QUOTA_LOCKED },
        ...(provider && { provider: provider.trim().toLowerCase() }),
      })
      .lean()
    if (!tx) {
      throw new NotFoundException({
        error: 'Payment transaction not found',
        code: 'PAYMENT_NOT_FOUND',
      })
    }
    return { readOnly: true, transaction: sanitizePublicTransaction(tx) }
  }

  async listTransactions(
    userId: string | Types.ObjectId,
    query: {
      search?: string
      status?: PaymentTransactionStatus
      provider?: string
      page?: number
      limit?: number
      excludeQuotaLocked?: boolean
    },
  ) {
    const uid = new Types.ObjectId(userId)
    const page = Math.max(1, query.page ?? 1)
    const limit = Math.min(100, Math.max(1, query.limit ?? 25))
    const filter: Record<string, any> = { user: uid }
    if (query.excludeQuotaLocked) {
      filter.status = { $ne: PaymentTransactionStatus.QUOTA_LOCKED }
    } else if (query.status) {
      filter.status = query.status
    }
    if (query.provider?.trim()) filter.provider = query.provider.trim().toLowerCase()
    if (query.search?.trim()) {
      const escaped = escapeRegex(query.search.trim())
      filter.$or = [
        { transactionId: { $regex: escaped, $options: 'i' } },
        { senderName: { $regex: escaped, $options: 'i' } },
        { rawText: { $regex: escaped, $options: 'i' } },
      ]
    }
    const startOfMonth = getStartOfUtcMonth()
    const [items, total, quotaLockedCount, monthlyCapturedCount] =
      await Promise.all([
        this.txModel
          .find(filter)
          .sort({ postedAt: -1, createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
        this.txModel.countDocuments(filter),
        this.txModel.countDocuments({
          user: uid,
          status: PaymentTransactionStatus.QUOTA_LOCKED,
        }),
        this.txModel.countDocuments({
          user: uid,
          status: { $ne: PaymentTransactionStatus.QUOTA_LOCKED },
          createdAt: { $gte: startOfMonth },
        }),
      ])
    return {
      items: query.excludeQuotaLocked
        ? items.map(sanitizePublicTransaction)
        : items.map((item) =>
            item.status === PaymentTransactionStatus.QUOTA_LOCKED
              ? {
                  ...item,
                  amount: null,
                  senderName: 'Locked (Upgrade to Pro)',
                  rawTitle: '',
                  rawText: 'Upgrade to a Pro license to unlock this payment record.',
                }
              : item,
          ),
      total,
      page,
      limit,
      quotaLockedCount,
      monthlyCapturedCount,
    }
  }

  async recordHeartbeat(
    userId: string | Types.ObjectId,
    dto: PaymentHeartbeatDto,
  ) {
    const uid = new Types.ObjectId(userId)
    const now = new Date()
    const update: Record<string, any> = {
      lastHeartbeat: now,
      lastHeartbeatAt: now,
      ...(dto.batteryLevel !== undefined && { batteryLevel: dto.batteryLevel }),
      ...(dto.appVersionName && { appVersionName: dto.appVersionName }),
    }
    if (Types.ObjectId.isValid(dto.deviceId)) {
      await this.deviceModel.updateOne(
        { _id: new Types.ObjectId(dto.deviceId), user: uid },
        { $set: update },
      )
    }
    return { ok: true, serverTime: new Date().toISOString() }
  }

  async sendTestPaymentWebhook(userId: string | Types.ObjectId) {
    const uid = new Types.ObjectId(userId)
    const count = await this.webhookService.deliverPaymentNotification({
      userId: uid,
      event: WebhookEvent.PAYMENT_TEST,
      payload: {
        event: WebhookEvent.PAYMENT_TEST,
        txDocId: `test_${Date.now()}`,
        provider: 'easypaisa',
        amount: 100,
        currency: 'PKR',
        transactionId: `TEST${Math.floor(100000 + Math.random() * 900000)}`,
        senderName: 'DuckPay Test',
        status: PaymentTransactionStatus.PARSED,
        postedAt: new Date().toISOString(),
      },
    })
    return { enqueued: count }
  }

  async getPaymentTelemetry() {
    const [totalCaptured, quotaLocked, needsCloudParse, parserRules] =
      await Promise.all([
        this.txModel.countDocuments(),
        this.txModel.countDocuments({
          status: PaymentTransactionStatus.QUOTA_LOCKED,
        }),
        this.txModel.countDocuments({
          status: PaymentTransactionStatus.NEEDS_CLOUD_PARSE,
        }),
        this.parserRuleModel.countDocuments(),
      ])
    return {
      totalCaptured,
      totalClaimed: 0,
      quotaLocked,
      needsCloudParse,
      parserRules,
    }
  }
}
