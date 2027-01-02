import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  Optional,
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
import { CloudParserService } from './cloud-parser.service'
import {
  DEFAULT_PARSER_RULES,
  ParserRuleDefinition,
} from './default-parser-rules'
import {
  PaymentTransactionStatus,
  buildTxDocId,
  isIncomingPaymentNotification,
  normalizeCurrency,
  parsePaymentNotification,
} from './parser-engine'
import {
  IngestPaymentDto,
  PaymentHeartbeatDto,
  ReparseTransactionsDto,
  TestParserRuleDto,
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
    @Optional()
    private readonly cloudParserService?: CloudParserService,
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
      packageNames: r.packageNames ?? [],
      region: r.region ?? 'PK',
      defaultCurrency: r.defaultCurrency ?? 'PKR',
      amountPatterns: r.amountPatterns ?? [],
      currencyPatterns: r.currencyPatterns ?? [],
      txIdPatterns: r.txIdPatterns ?? [],
      senderPatterns: r.senderPatterns ?? [],
      incomingPatterns: r.incomingPatterns ?? [],
      ignorePatterns: r.ignorePatterns ?? [],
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
    const extraPackages = (dto.packageNames ?? [])
      .map((p) => p.trim().toLowerCase())
      .filter(Boolean)
    for (const pkg of extraPackages) {
      assertPackageAllowed(pkg)
    }
    const primaryPkg = dto.packageName.trim().toLowerCase()
    const mergedPackages = Array.from(new Set([primaryPkg, ...extraPackages]))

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
          packageName: primaryPkg,
          packageNames: mergedPackages,
          region: (dto.region?.trim() || 'PK').toUpperCase(),
          defaultCurrency: normalizeCurrency(dto.defaultCurrency, 'PKR'),
          amountPatterns: dto.amountPatterns,
          currencyPatterns: dto.currencyPatterns ?? [],
          txIdPatterns: dto.txIdPatterns,
          senderPatterns: dto.senderPatterns,
          incomingPatterns: dto.incomingPatterns ?? [],
          ignorePatterns: dto.ignorePatterns ?? [],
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

  async listUnparsedTransactions(limit = 50, packageName?: string) {
    const safeLimit = Math.min(200, Math.max(1, limit))
    const filter: Record<string, any> = {
      status: PaymentTransactionStatus.NEEDS_CLOUD_PARSE,
    }
    if (packageName?.trim()) {
      filter.packageName = packageName.trim().toLowerCase()
    }
    const [items, total] = await Promise.all([
      this.txModel
        .find(filter)
        .sort({ createdAt: -1 })
        .limit(safeLimit)
        .select(
          '_id provider packageName rawTitle rawText amount currency transactionId senderName postedAt createdAt',
        )
        .lean(),
      this.txModel.countDocuments(filter),
    ])

    // Group counts by packageName for quick triage in Admin UI
    const byPackageMap = new Map<
      string,
      { packageName: string; provider: string; count: number; latestAt: Date }
    >()
    for (const item of items) {
      const existing = byPackageMap.get(item.packageName)
      if (existing) {
        existing.count += 1
      } else {
        byPackageMap.set(item.packageName, {
          packageName: item.packageName,
          provider: item.provider,
          count: 1,
          latestAt: item.createdAt ?? item.postedAt,
        })
      }
    }

    return {
      items,
      total,
      byPackage: Array.from(byPackageMap.values()).sort((a, b) => b.count - a.count),
      aiParserEnabled: this.cloudParserService?.isEnabled() ?? false,
    }
  }

  async testParserRule(dto: TestParserRuleDto) {
    const activeRules = await this.getActiveRules()
    let rulesToUse: ParserRuleDefinition[] = activeRules

    if (dto.draftRule) {
      const draftSlug = (
        dto.draftRule.provider?.trim() ||
        dto.provider?.trim() ||
        dto.packageName.split('.').pop() ||
        'draft'
      )
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '')
      const draftRuleDef: ParserRuleDefinition = {
        provider: draftSlug || 'draft',
        displayName: dto.draftRule.displayName || draftSlug,
        packageName: dto.draftRule.packageName.trim().toLowerCase(),
        packageNames: dto.draftRule.packageNames ?? [
          dto.draftRule.packageName.trim().toLowerCase(),
        ],
        region: (dto.draftRule.region || 'PK').toUpperCase(),
        defaultCurrency: normalizeCurrency(dto.draftRule.defaultCurrency, 'PKR'),
        amountPatterns: dto.draftRule.amountPatterns ?? [],
        currencyPatterns: dto.draftRule.currencyPatterns ?? [],
        txIdPatterns: dto.draftRule.txIdPatterns ?? [],
        senderPatterns: dto.draftRule.senderPatterns ?? [],
        incomingPatterns: dto.draftRule.incomingPatterns ?? [],
        ignorePatterns: dto.draftRule.ignorePatterns ?? [],
        enabled: true,
        priority: 1000,
      }
      rulesToUse = [
        draftRuleDef,
        ...activeRules.filter((r) => r.provider !== draftRuleDef.provider),
      ]
    }

    const parsed = parsePaymentNotification({
      provider: dto.provider,
      packageName: dto.packageName,
      title: dto.title ?? '',
      text: dto.text,
      rules: rulesToUse,
    })

    return {
      isIncoming: parsed.isIncoming,
      parsed,
      aiParserEnabled: this.cloudParserService?.isEnabled() ?? false,
    }
  }

  async reparseUnparsedTransactions(dto: ReparseTransactionsDto) {
    const rules = await this.getActiveRules()
    const limit = Math.min(500, Math.max(1, dto.limit ?? 100))
    const filter: Record<string, any> = {
      status: PaymentTransactionStatus.NEEDS_CLOUD_PARSE,
    }
    if (dto.packageName?.trim()) {
      filter.packageName = dto.packageName.trim().toLowerCase()
    }
    if (dto.provider?.trim()) {
      filter.provider = dto.provider.trim().toLowerCase()
    }

    const docs = await this.txModel.find(filter).sort({ createdAt: -1 }).limit(limit)
    let reparsed = 0
    let stillUnparsed = 0
    let skippedConflicts = 0

    for (const doc of docs) {
      const parsed = parsePaymentNotification({
        packageName: doc.packageName,
        title: doc.rawTitle ?? '',
        text: doc.rawText ?? '',
        postedAt: doc.postedAt,
        rules,
      })

      if (!parsed.matchedByRule) {
        stillUnparsed += 1
        continue
      }

      const newTxDocId = buildTxDocId(parsed.provider, parsed.transactionId)
      if (newTxDocId !== doc.txDocId) {
        const collision = await this.txModel.exists({
          user: doc.user,
          txDocId: newTxDocId,
          _id: { $ne: doc._id },
        })
        if (collision) {
          skippedConflicts += 1
          continue
        }
      }

      doc.provider = parsed.provider
      doc.amount = parsed.amount
      doc.currency = parsed.currency
      doc.transactionId = parsed.transactionId
      doc.txDocId = newTxDocId
      if (parsed.senderName) doc.senderName = parsed.senderName
      doc.status = PaymentTransactionStatus.CLOUD_PARSED
      doc.parseSource = 'RULE'
      await doc.save()
      reparsed += 1
    }

    return {
      scanned: docs.length,
      reparsed,
      stillUnparsed,
      skippedConflicts,
    }
  }

  async ingestNotification(
    userId: string | Types.ObjectId,
    dto: IngestPaymentDto,
  ) {
    assertPackageAllowed(dto.packageName)
    const rules = await this.getActiveRules()
    const normalizedPkg = dto.packageName.trim().toLowerCase()
    const matchedRule = rules.find(
      (r) =>
        r.packageName.toLowerCase() === normalizedPkg ||
        r.packageNames?.some((p) => p.toLowerCase() === normalizedPkg),
    )

    if (!isIncomingPaymentNotification(dto.title ?? '', dto.text, matchedRule)) {
      return {
        transaction: null,
        deduplicated: false,
        ignored: true,
        reason: 'NON_PAYMENT_OR_OUTGOING',
      }
    }
    const uid = new Types.ObjectId(userId)
    const postedAt = dto.postedAt ? new Date(dto.postedAt) : new Date()

    const parsed = parsePaymentNotification({
      provider: dto.provider,
      packageName: dto.packageName,
      title: dto.title ?? '',
      text: dto.text,
      postedAt: postedAt.toISOString(),
      rules,
    })

    let amount = dto.amount ?? parsed.amount
    let currency = normalizeCurrency(dto.currency ?? parsed.currency, 'PKR')
    let transactionId =
      dto.transactionId?.trim().toUpperCase() || parsed.transactionId
    let senderName = dto.senderName?.trim() || parsed.senderName
    let parseSource: 'RULE' | 'AI_CLOUD' | 'CLIENT' | null =
      dto.amount && dto.transactionId
        ? 'CLIENT'
        : parsed.matchedByRule
          ? 'RULE'
          : null

    // Layer-2 optional Cloud AI fallback when Layer-1 rules could not parse
    const needsAiFallback =
      (!amount || amount <= 0 || transactionId.startsWith('RAW_')) &&
      this.cloudParserService?.isEnabled()
    if (needsAiFallback) {
      const aiResult = await this.cloudParserService!.parseWithAi({
        packageName: dto.packageName,
        title: dto.title ?? '',
        text: dto.text,
        defaultCurrency: parsed.currency,
      })
      if (aiResult && !aiResult.isIncomingPayment) {
        return {
          transaction: null,
          deduplicated: false,
          ignored: true,
          reason: 'AI_FILTERED_NON_PAYMENT',
        }
      }
      if (aiResult) {
        if ((!amount || amount <= 0) && aiResult.amount) {
          amount = aiResult.amount
        }
        if (aiResult.currency) {
          currency = aiResult.currency
        }
        if (transactionId.startsWith('RAW_') && aiResult.transactionId) {
          transactionId = aiResult.transactionId
        }
        if (!senderName && aiResult.senderName) {
          senderName = aiResult.senderName
        }
        if (amount && amount > 0 && !transactionId.startsWith('RAW_')) {
          parseSource = 'AI_CLOUD'
        }
      }
    }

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
        isTest: { $ne: true },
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
      (dto.clientStatus === PaymentTransactionStatus.NEEDS_CLOUD_PARSE &&
        parsed.matchedByRule) ||
      parseSource === 'AI_CLOUD'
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
      packageName: normalizedPkg,
      amount: amount ?? null,
      currency,
      transactionId,
      senderName: senderName ?? null,
      rawTitle: (dto.title ?? '').slice(0, 300),
      rawText: dto.text.slice(0, 2000),
      status,
      parseSource,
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
      isTest: { $ne: true },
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
        isTest: { $ne: true },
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
    const now = new Date()
    const andClauses: Record<string, any>[] = [
      {
        $or: [
          { expiresAt: null },
          { expiresAt: { $exists: false } },
          { expiresAt: { $gt: now } },
        ],
      },
    ]
    const filter: Record<string, any> = { user: uid }
    if (query.excludeQuotaLocked) {
      filter.status = { $ne: PaymentTransactionStatus.QUOTA_LOCKED }
      filter.isTest = { $ne: true }
    } else if (query.status) {
      filter.status = query.status
    }
    if (query.provider?.trim()) filter.provider = query.provider.trim().toLowerCase()
    if (query.search?.trim()) {
      const escaped = escapeRegex(query.search.trim())
      andClauses.push({
        $or: [
          { transactionId: { $regex: escaped, $options: 'i' } },
          { senderName: { $regex: escaped, $options: 'i' } },
          { rawText: { $regex: escaped, $options: 'i' } },
        ],
      })
    }
    filter.$and = andClauses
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
          isTest: { $ne: true },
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

  /**
   * Sends a dummy test payment notification from Android Settings to confirm
   * end-to-end connectivity in the web dashboard. Automatically expires and
   * is deleted by MongoDB TTL index after 15 minutes; never counts toward quota.
   */
  async sendTestPing(
    userId: string | Types.ObjectId,
    dto: PaymentHeartbeatDto,
  ) {
    await this.recordHeartbeat(userId, dto)

    const uid = new Types.ObjectId(userId)
    const now = new Date()
    const expiresAt = new Date(now.getTime() + 15 * 60 * 1000)
    const suffix = Math.floor(100000 + Math.random() * 900000).toString()
    const transactionId = `TEST-${suffix}`
    const txDocId = `test_${now.getTime()}_${suffix}`

    const doc = await this.txModel.create({
      user: uid,
      txDocId,
      deviceId: dto.deviceId || 'android-device',
      provider: 'test',
      packageName: 'com.duckvg.pro',
      amount: 100,
      currency: 'PKR',
      transactionId,
      senderName: 'DuckVG Test Ping',
      rawTitle: 'Test Payment Notification',
      rawText:
        'Dummy test payment sent from Android Settings. Auto-deletes after 15 minutes.',
      status: PaymentTransactionStatus.PARSED,
      parseSource: 'CLIENT',
      postedAt: now,
      isTest: true,
      expiresAt,
    })

    return {
      ok: true,
      serverTime: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
      transaction: {
        id: doc._id?.toString(),
        txDocId: doc.txDocId,
        provider: doc.provider,
        amount: doc.amount,
        currency: doc.currency,
        transactionId: doc.transactionId,
      },
    }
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
        senderName: 'DuckVG Test',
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
