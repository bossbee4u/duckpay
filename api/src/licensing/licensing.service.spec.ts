import {
  BadRequestException,
  ConflictException,
} from '@nestjs/common'
import { Types } from 'mongoose'
import {
  LICENSE_ACTIVATED_EVENT,
  LicenseStatus,
  LicenseTier,
  MerchantKeyScope,
  TIER_DEFAULTS,
  generateDeviceApiKey,
  generateLicenseKey,
  generateMerchantApiKey,
  hashMerchantApiKey,
} from './licensing.constants'
import { LicensingService } from './licensing.service'

describe('LicensingService', () => {
  const userId = new Types.ObjectId()

  it('generates distinct prefixes for licenses, store read keys, and device keys', () => {
    expect(generateLicenseKey()).toMatch(/^DP-LIVE-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/)

    const storeKey = generateMerchantApiKey()
    expect(storeKey).toMatch(/^dp_live_sec_[a-f0-9]{48}$/)
    expect(hashMerchantApiKey(storeKey)).toHaveLength(64)

    const deviceKey = generateDeviceApiKey()
    expect(deviceKey).toMatch(/^dp_dev_[a-f0-9]{48}$/)
    expect(deviceKey).not.toBe(storeKey)
  })

  it('returns FREE plan defaults when no active license exists', async () => {
    const licenseModel = {
      findOne: () => ({
        sort: () => ({ lean: async () => null }),
      }),
    }
    const service = new LicensingService(licenseModel as any, {} as any)
    const plan = await service.getEffectivePlan(userId)

    expect(plan.tier).toBe(LicenseTier.FREE)
    expect(plan.limits.maxTerminals).toBe(1)
    expect(plan.limits.monthlyCapturedPayments).toBe(50)
    expect(plan.limits.readApiRequestsPerMinute).toBe(30)
    expect(plan.isPaid).toBe(false)
  })

  it('blocks pairing devices beyond plan maxTerminals', async () => {
    const licenseModel = {
      findOne: () => ({
        sort: () => ({ lean: async () => null }),
      }),
    }
    const service = new LicensingService(licenseModel as any, {} as any)
    await expect(service.assertCanPairDevice(userId, 1)).rejects.toThrow(
      BadRequestException,
    )
    await expect(service.assertCanPairDevice(userId, 0)).resolves.toMatchObject({
      tier: LicenseTier.FREE,
    })
  })

  it('emits LICENSE_ACTIVATED_EVENT when a paid license is claimed', async () => {
    const emitAsync = jest.fn().mockResolvedValue([])
    const licenseModel = {
      findOne: async () => ({
        licenseKey: 'DP-LIVE-AAAA-BBBB-CCCC',
        status: LicenseStatus.UNCLAIMED,
        validityDays: 30,
      }),
      findOneAndUpdate: async () => ({
        licenseKey: 'DP-LIVE-AAAA-BBBB-CCCC',
        tier: LicenseTier.PRO,
        status: LicenseStatus.ACTIVE,
        claimedBy: userId,
      }),
    }
    const service = new LicensingService(
      licenseModel as any,
      {} as any,
      { emitAsync } as any,
    )
    await service.activateLicense(userId, 'dp-live-aaaa-bbbb-cccc')
    expect(emitAsync).toHaveBeenCalledWith(LICENSE_ACTIVATED_EVENT, {
      userId: userId.toString(),
      tier: LicenseTier.PRO,
      licenseKey: 'DP-LIVE-AAAA-BBBB-CCCC',
    })
  })

  it('prevents claiming a license already claimed by another user', async () => {
    const licenseModel = {
      findOne: async () => ({
        licenseKey: 'DP-LIVE-AAAA-BBBB-CCCC',
        status: LicenseStatus.ACTIVE,
        claimedBy: new Types.ObjectId(),
      }),
    }
    const service = new LicensingService(licenseModel as any, {} as any)
    await expect(
      service.activateLicense(userId, 'dp-live-aaaa-bbbb-cccc'),
    ).rejects.toThrow(ConflictException)
  })

  it('stores only hashed keys with explicit STORE_READ and DEVICE_INGEST scopes', async () => {
    const updateMany = jest.fn().mockResolvedValue({})
    const createdDocs: any[] = []
    const create = jest.fn(async (doc) => {
      createdDocs.push(doc)
      return { ...doc, _id: new Types.ObjectId(), createdAt: new Date() }
    })
    const service = new LicensingService({} as any, { updateMany, create } as any)

    const storeRes = await service.rotateMerchantApiKey(userId, 'Store Read')
    expect(updateMany).toHaveBeenCalled()
    expect(storeRes.scope).toBe(MerchantKeyScope.STORE_READ)
    expect(createdDocs[0].keyHash).toBe(hashMerchantApiKey(storeRes.apiKey))

    const devRes = await service.createDeviceKey(userId, { label: 'Pixel 7' })
    expect(devRes.scope).toBe(MerchantKeyScope.DEVICE_INGEST)
    expect(devRes.deviceKey.startsWith('dp_dev_')).toBe(true)
    expect(createdDocs[1].keyHash).toBe(hashMerchantApiKey(devRes.deviceKey))
    expect(TIER_DEFAULTS[LicenseTier.PRO].monthlyCapturedPayments).toBeNull()
  })
})
