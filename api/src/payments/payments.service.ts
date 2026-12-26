import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  UnprocessableEntityException,
} from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model, Types } from 'mongoose'
import { Device, DeviceDocument } from '../gateway/schemas/device.schema'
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

    let status: PaymentTransactionStatus
    if (dto.amount && dto.transactionId) {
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

    const existing = await this.txModel.findOne({ user: uid, txDocId })
    if (existing?.status === PaymentTransactionStatus.CLAIMED) {
      return { transaction: existing, deduplicated: true, skippedClaimed: true }
    }

    const isNew = !existing
    const doc = await this.txModel.findOneAndUpdate(
      {
        user: uid,
        txDocId,
        status: { $ne: PaymentTransactionStatus.CLAIMED },
      },
      {
        $set: {
          deviceId: dto.deviceId,
          provider: parsed.provider,
          packageName: dto.packageName.trim().toLowerCase(),
          amount: amount ?? null,
          transactionId,
          senderName: senderName ?? null,
          rawTitle: (dto.title ?? '').slice(0, 300),
          rawText: dto.text.slice(0, 2000),
          status,
          postedAt,
        },
        $setOnInsert: {
          user: uid,
          txDocId,
          currency: 'PKR',
        },
      },
      { upsert: true, new: true },
    )

    if (isNew && doc && status !== PaymentTransactionStatus.NEEDS_CLOUD_PARSE) {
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

    return { transaction: doc, deduplicated: !isNew, skippedClaimed: false }
  }

  async verifyAndClaimPayment(
    userId: string | Types.ObjectId,
    dto: VerifyPaymentDto,
  ) {
    const uid = new Types.ObjectId(userId)
    const txId = dto.transactionId.trim().toUpperCase()
    if (!txId) {
      throw new UnprocessableEntityException({
        error: 'transactionId is required',
        code: 'INVALID_TRANSACTION_ID',
      })
    }

    const plan = await this.licensingService.getEffectivePlan(uid)
    if (plan.limits.monthlyVerifiedPayments !== null) {
      const startOfMonth = new Date()
      startOfMonth.setUTCDate(1)
      startOfMonth.setUTCHours(0, 0, 0, 0)
      const claimedThisMonth = await this.txModel.countDocuments({
        user: uid,
        status: PaymentTransactionStatus.CLAIMED,
        claimedAt: { $gte: startOfMonth },
      })
      if (claimedThisMonth >= plan.limits.monthlyVerifiedPayments) {
        throw new UnprocessableEntityException({
          error: `Monthly verification limit reached (${plan.limits.monthlyVerifiedPayments}) for ${plan.tier} plan. Activate a Pro license for unlimited verifications.`,
          code: 'PLAN_QUOTA_EXCEEDED',
        })
      }
    }

    const lookup: Record<string, any> = {
      user: uid,
      transactionId: txId,
      ...(dto.provider && { provider: dto.provider.trim().toLowerCase() }),
    }

    const existing = await this.txModel.findOne(lookup)
    if (!existing) {
      throw new NotFoundException({
        error: 'Payment transaction not found',
        code: 'PAYMENT_NOT_FOUND',
      })
    }
    if (existing.status === PaymentTransactionStatus.CLAIMED) {
      throw new ConflictException({
        error: 'Payment transaction has already been claimed',
        code: 'PAYMENT_ALREADY_CLAIMED',
        claimedAt: existing.claimedAt,
        claimedByOrderId: existing.claimedByOrderId,
      })
    }
    if (existing.status === PaymentTransactionStatus.NEEDS_CLOUD_PARSE) {
      throw new UnprocessableEntityException({
        error: 'Transaction requires manual review or parsing before claiming',
        code: 'PAYMENT_UNPARSED',
      })
    }
    if (
      dto.amount !== undefined &&
      (existing.amount === null ||
        existing.amount === undefined ||
        Math.abs(existing.amount - dto.amount) > 0.01)
    ) {
      throw new UnprocessableEntityException({
        error: `Amount mismatch: expected ${dto.amount}, captured ${existing.amount}`,
        code: 'PAYMENT_AMOUNT_MISMATCH',
      })
    }

    const claimed = await this.txModel.findOneAndUpdate(
      {
        _id: existing._id,
        user: uid,
        status: { $ne: PaymentTransactionStatus.CLAIMED },
      },
      {
        $set: {
          status: PaymentTransactionStatus.CLAIMED,
          claimedAt: new Date(),
          claimedByOrderId: dto.orderId?.trim() ?? null,
          claimedMeta: dto.meta ?? null,
        },
      },
      { new: true },
    )

    if (!claimed) {
      throw new ConflictException({
        error: 'Payment transaction has already been claimed',
        code: 'PAYMENT_ALREADY_CLAIMED',
      })
    }

    return {
      claimed: true,
      transaction: claimed,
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
        ...(provider && { provider: provider.trim().toLowerCase() }),
      })
      .lean()
    if (!tx) {
      throw new NotFoundException({
        error: 'Payment transaction not found',
        code: 'PAYMENT_NOT_FOUND',
      })
    }
    return { transaction: tx }
  }

  async listTransactions(
    userId: string | Types.ObjectId,
    query: {
      search?: string
      status?: PaymentTransactionStatus
      provider?: string
      page?: number
      limit?: number
    },
  ) {
    const uid = new Types.ObjectId(userId)
    const page = Math.max(1, query.page ?? 1)
    const limit = Math.min(100, Math.max(1, query.limit ?? 25))
    const filter: Record<string, any> = { user: uid }
    if (query.status) filter.status = query.status
    if (query.provider?.trim()) filter.provider = query.provider.trim().toLowerCase()
    if (query.search?.trim()) {
      const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      filter.$or = [
        { transactionId: { $regex: escaped, $options: 'i' } },
        { senderName: { $regex: escaped, $options: 'i' } },
        { rawText: { $regex: escaped, $options: 'i' } },
      ]
    }
    const [items, total] = await Promise.all([
      this.txModel
        .find(filter)
        .sort({ postedAt: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      this.txModel.countDocuments(filter),
    ])
    return { items, total, page, limit }
  }

  async recordHeartbeat(
    userId: string | Types.ObjectId,
    dto: PaymentHeartbeatDto,
  ) {
    const uid = new Types.ObjectId(userId)
    const update: Record<string, any> = {
      lastHeartbeatAt: new Date(),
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
    const [totalCaptured, totalClaimed, needsCloudParse, parserRules] =
      await Promise.all([
        this.txModel.countDocuments(),
        this.txModel.countDocuments({
          status: PaymentTransactionStatus.CLAIMED,
        }),
        this.txModel.countDocuments({
          status: PaymentTransactionStatus.NEEDS_CLOUD_PARSE,
        }),
        this.parserRuleModel.countDocuments(),
      ])
    return { totalCaptured, totalClaimed, needsCloudParse, parserRules }
  }
}
