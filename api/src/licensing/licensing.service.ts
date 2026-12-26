import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common'
import { EventEmitter2 } from '@nestjs/event-emitter'
import { InjectModel } from '@nestjs/mongoose'
import { Model, Types } from 'mongoose'
import { License, LicenseDocument } from './schemas/license.schema'
import {
  MerchantApiKey,
  MerchantApiKeyDocument,
} from './schemas/merchant-api-key.schema'
import {
  LICENSE_ACTIVATED_EVENT,
  LicenseActivatedPayload,
  LicenseStatus,
  LicenseTier,
  MerchantKeyScope,
  TIER_DEFAULTS,
  TierLimits,
  generateLicenseKey,
  generateScopedApiKey,
  hashMerchantApiKey,
  maskMerchantApiKey,
  normalizeLicenseKey,
} from './licensing.constants'

export interface EffectivePlan {
  tier: LicenseTier
  limits: TierLimits
  licenseKey: string | null
  businessName: string | null
  expiresAt: Date | null
  isPaid: boolean
}

export interface VerifiedScopedKey {
  userId: Types.ObjectId
  keyId: Types.ObjectId
  scope: MerchantKeyScope
  deviceId: string | null
}

const DAY_MS = 24 * 60 * 60 * 1000

@Injectable()
export class LicensingService {
  constructor(
    @InjectModel(License.name)
    private readonly licenseModel: Model<LicenseDocument>,
    @InjectModel(MerchantApiKey.name)
    private readonly merchantApiKeyModel: Model<MerchantApiKeyDocument>,
    @Optional() private readonly eventEmitter?: EventEmitter2,
  ) {}

  async getEffectivePlan(userId: string | Types.ObjectId): Promise<EffectivePlan> {
    const uid = new Types.ObjectId(userId)
    const now = new Date()
    const active = await this.licenseModel
      .findOne({
        claimedBy: uid,
        status: LicenseStatus.ACTIVE,
        $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
      })
      .sort({ expiresAt: -1, createdAt: -1 })
      .lean()

    if (!active) {
      return {
        tier: LicenseTier.FREE,
        limits: TIER_DEFAULTS[LicenseTier.FREE],
        licenseKey: null,
        businessName: null,
        expiresAt: null,
        isPaid: false,
      }
    }

    const base = TIER_DEFAULTS[active.tier] ?? TIER_DEFAULTS[LicenseTier.PRO]
    return {
      tier: active.tier,
      limits: {
        ...base,
        maxTerminals: active.maxTerminals ?? base.maxTerminals,
      },
      licenseKey: active.licenseKey,
      businessName: active.businessName ?? null,
      expiresAt: active.expiresAt ?? null,
      isPaid: active.tier !== LicenseTier.FREE,
    }
  }

  async activateLicense(
    userId: string | Types.ObjectId,
    rawLicenseKey: string,
    businessName?: string,
  ): Promise<LicenseDocument> {
    const key = normalizeLicenseKey(rawLicenseKey)
    const existing = await this.licenseModel.findOne({ licenseKey: key })
    if (!existing) {
      throw new NotFoundException({
        error: 'License key not found',
        code: 'LICENSE_NOT_FOUND',
      })
    }
    if (existing.status === LicenseStatus.REVOKED) {
      throw new BadRequestException({
        error: 'This license key has been revoked',
        code: 'LICENSE_REVOKED',
      })
    }

    const uid = new Types.ObjectId(userId)
    if (
      existing.status === LicenseStatus.ACTIVE &&
      existing.claimedBy &&
      existing.claimedBy.toString() !== uid.toString()
    ) {
      throw new ConflictException({
        error: 'License key is already claimed by another account',
        code: 'LICENSE_ALREADY_CLAIMED',
      })
    }

    if (existing.status === LicenseStatus.ACTIVE) {
      if (businessName !== undefined) {
        existing.businessName = businessName.trim()
        await existing.save()
      }
      return existing
    }

    const now = new Date()
    const expiresAt = new Date(now.getTime() + existing.validityDays * DAY_MS)
    const claimed = await this.licenseModel.findOneAndUpdate(
      {
        licenseKey: key,
        status: LicenseStatus.UNCLAIMED,
        claimedBy: null,
      },
      {
        $set: {
          status: LicenseStatus.ACTIVE,
          claimedBy: uid,
          claimedAt: now,
          expiresAt,
          ...(businessName !== undefined && {
            businessName: businessName.trim(),
          }),
        },
      },
      { new: true },
    )

    if (!claimed) {
      throw new ConflictException({
        error: 'License key was already claimed',
        code: 'LICENSE_ALREADY_CLAIMED',
      })
    }

    if (claimed.tier !== LicenseTier.FREE && this.eventEmitter) {
      const payload: LicenseActivatedPayload = {
        userId: uid.toString(),
        tier: claimed.tier,
        licenseKey: claimed.licenseKey,
      }
      await this.eventEmitter.emitAsync(LICENSE_ACTIVATED_EVENT, payload)
    }

    return claimed
  }

  async assertCanPairDevice(
    userId: string | Types.ObjectId,
    currentDeviceCount: number,
  ): Promise<EffectivePlan> {
    const plan = await this.getEffectivePlan(userId)
    if (currentDeviceCount >= plan.limits.maxTerminals) {
      throw new BadRequestException({
        error: `Device limit reached for ${plan.tier} plan (${plan.limits.maxTerminals}). Activate a Pro license to pair more devices.`,
        code: 'TERMINAL_LIMIT_REACHED',
      })
    }
    return plan
  }

  async rotateMerchantApiKey(
    userId: string | Types.ObjectId,
    label = 'Primary Store Key',
  ): Promise<{
    id: string
    apiKey: string
    keyPrefix: string
    scope: MerchantKeyScope
    label: string
    createdAt: Date
  }> {
    const uid = new Types.ObjectId(userId)
    const scope = MerchantKeyScope.STORE_READ
    const rawKey = generateScopedApiKey(scope)
    const keyHash = hashMerchantApiKey(rawKey)
    const keyPrefix = maskMerchantApiKey(rawKey)
    const now = new Date()

    await this.merchantApiKeyModel.updateMany(
      {
        user: uid,
        revokedAt: null,
        $or: [{ scope }, { scope: { $exists: false } }],
      },
      { $set: { revokedAt: now } },
    )

    const record = await this.merchantApiKeyModel.create({
      user: uid,
      keyHash,
      keyPrefix,
      scope,
      label: label.trim() || 'Primary Store Key',
    })

    return {
      id: record._id?.toString() ?? '',
      apiKey: rawKey,
      keyPrefix,
      scope,
      label: record.label,
      createdAt: record.createdAt ?? now,
    }
  }

  async createDeviceKey(
    userId: string | Types.ObjectId,
    params: { label?: string; deviceId?: string } = {},
  ): Promise<{
    id: string
    deviceKey: string
    keyPrefix: string
    scope: MerchantKeyScope
    label: string
    deviceId: string | null
    createdAt: Date
  }> {
    const uid = new Types.ObjectId(userId)
    const scope = MerchantKeyScope.DEVICE_INGEST
    const rawKey = generateScopedApiKey(scope)
    const keyHash = hashMerchantApiKey(rawKey)
    const keyPrefix = maskMerchantApiKey(rawKey)
    const now = new Date()

    const record = await this.merchantApiKeyModel.create({
      user: uid,
      keyHash,
      keyPrefix,
      scope,
      label: params.label?.trim() || 'Android Collector',
      deviceId: params.deviceId?.trim() || null,
    })

    return {
      id: record._id?.toString() ?? '',
      deviceKey: rawKey,
      keyPrefix,
      scope,
      label: record.label,
      deviceId: record.deviceId ?? null,
      createdAt: record.createdAt ?? now,
    }
  }

  async listKeys(userId: string | Types.ObjectId) {
    const uid = new Types.ObjectId(userId)
    const docs = await this.merchantApiKeyModel
      .find({ user: uid, revokedAt: null })
      .sort({ createdAt: -1 })
      .select({ keyHash: 0 })
      .lean()

    return docs.map((d) => ({
      id: d._id.toString(),
      keyPrefix: d.keyPrefix,
      scope: d.scope ?? MerchantKeyScope.STORE_READ,
      label: d.label,
      deviceId: d.deviceId ?? null,
      createdAt: d.createdAt ?? null,
      lastUsedAt: d.lastUsedAt ?? null,
    }))
  }

  async revokeKey(userId: string | Types.ObjectId, keyId: string) {
    if (!Types.ObjectId.isValid(keyId)) {
      throw new BadRequestException({ error: 'Invalid key id' })
    }
    const uid = new Types.ObjectId(userId)
    const res = await this.merchantApiKeyModel.updateOne(
      { _id: new Types.ObjectId(keyId), user: uid, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    )
    if (res.matchedCount === 0) {
      throw new NotFoundException({ error: 'Key not found or already revoked' })
    }
    return { revoked: true }
  }

  async verifyMerchantApiKey(rawKey: string): Promise<VerifiedScopedKey | null> {
    if (!rawKey || !rawKey.trim()) return null
    const keyHash = hashMerchantApiKey(rawKey)
    const doc = await this.merchantApiKeyModel.findOneAndUpdate(
      { keyHash, revokedAt: null },
      { $set: { lastUsedAt: new Date() } },
      { new: true },
    )
    if (!doc) return null
    return {
      userId: doc.user,
      keyId: doc._id,
      scope: doc.scope ?? MerchantKeyScope.STORE_READ,
      deviceId: doc.deviceId ?? null,
    }
  }

  async getMerchantApiKeySummary(userId: string | Types.ObjectId) {
    const uid = new Types.ObjectId(userId)
    const doc = await this.merchantApiKeyModel
      .findOne({
        user: uid,
        revokedAt: null,
        $or: [
          { scope: MerchantKeyScope.STORE_READ },
          { scope: { $exists: false } },
        ],
      })
      .sort({ createdAt: -1 })
      .select({ keyHash: 0 })
      .lean()
    if (!doc) return null
    return {
      id: doc._id.toString(),
      keyPrefix: doc.keyPrefix,
      scope: doc.scope ?? MerchantKeyScope.STORE_READ,
      label: doc.label,
      createdAt: doc.createdAt ?? null,
      lastUsedAt: doc.lastUsedAt ?? null,
    }
  }

  // --- Admin operations ---

  async mintLicense(params: {
    createdBy: string | Types.ObjectId
    tier: LicenseTier
    validityDays: number
    maxTerminals?: number
    note?: string
  }): Promise<LicenseDocument> {
    const defaults = TIER_DEFAULTS[params.tier] ?? TIER_DEFAULTS[LicenseTier.PRO]
    const maxTerminals = params.maxTerminals ?? defaults.maxTerminals
    const licenseKey = generateLicenseKey()

    return this.licenseModel.create({
      licenseKey,
      tier: params.tier,
      status: LicenseStatus.UNCLAIMED,
      validityDays: params.validityDays,
      maxTerminals,
      note: params.note?.trim(),
      createdBy: new Types.ObjectId(params.createdBy),
    })
  }

  async listLicenses(query: {
    search?: string
    status?: LicenseStatus
    page?: number
    limit?: number
  }) {
    const page = Math.max(1, query.page ?? 1)
    const limit = Math.min(100, Math.max(1, query.limit ?? 25))
    const filter: Record<string, any> = {}
    if (query.status) {
      filter.status = query.status
    }
    if (query.search?.trim()) {
      const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      filter.$or = [
        { licenseKey: { $regex: escaped, $options: 'i' } },
        { note: { $regex: escaped, $options: 'i' } },
        { businessName: { $regex: escaped, $options: 'i' } },
      ]
    }
    const [items, total] = await Promise.all([
      this.licenseModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('claimedBy', 'name email')
        .lean(),
      this.licenseModel.countDocuments(filter),
    ])
    return { items, total, page, limit }
  }

  async extendLicense(
    rawLicenseKey: string,
    days: number,
  ): Promise<LicenseDocument> {
    if (!Number.isFinite(days) || days < 1 || days > 3650) {
      throw new BadRequestException({ error: 'days must be between 1 and 3650' })
    }
    const license = await this.licenseModel.findOne({
      licenseKey: normalizeLicenseKey(rawLicenseKey),
    })
    if (!license) {
      throw new NotFoundException({ error: 'License key not found' })
    }
    if (license.status === LicenseStatus.REVOKED) {
      throw new BadRequestException({ error: 'Cannot extend a revoked license' })
    }
    const baseTime =
      license.expiresAt && license.expiresAt.getTime() > Date.now()
        ? license.expiresAt.getTime()
        : Date.now()
    license.validityDays += days
    if (
      license.status === LicenseStatus.ACTIVE ||
      license.status === LicenseStatus.EXPIRED
    ) {
      license.expiresAt = new Date(baseTime + days * DAY_MS)
      license.status = LicenseStatus.ACTIVE
    }
    return license.save()
  }

  async unbindDevice(
    rawLicenseKey: string,
    deviceId?: string,
  ): Promise<LicenseDocument> {
    const license = await this.licenseModel.findOne({
      licenseKey: normalizeLicenseKey(rawLicenseKey),
    })
    if (!license) {
      throw new NotFoundException({ error: 'License key not found' })
    }
    license.boundDeviceIds = deviceId
      ? license.boundDeviceIds.filter((id) => id !== deviceId)
      : []
    return license.save()
  }

  async revokeLicense(
    rawLicenseKey: string,
    reason?: string,
  ): Promise<LicenseDocument> {
    const license = await this.licenseModel.findOne({
      licenseKey: normalizeLicenseKey(rawLicenseKey),
    })
    if (!license) {
      throw new NotFoundException({ error: 'License key not found' })
    }
    license.status = LicenseStatus.REVOKED
    license.revokedAt = new Date()
    license.revokedReason = reason?.trim()
    return license.save()
  }

  async getLicenseTelemetry() {
    const [active, unclaimed, revoked, expired] = await Promise.all([
      this.licenseModel.countDocuments({ status: LicenseStatus.ACTIVE }),
      this.licenseModel.countDocuments({ status: LicenseStatus.UNCLAIMED }),
      this.licenseModel.countDocuments({ status: LicenseStatus.REVOKED }),
      this.licenseModel.countDocuments({ status: LicenseStatus.EXPIRED }),
    ])
    return { active, unclaimed, revoked, expired }
  }
}
