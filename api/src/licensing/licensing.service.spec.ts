import {
  BadRequestException,
  ConflictException,
} from '@nestjs/common'
import { Types } from 'mongoose'
import {
  LicenseStatus,
  LicenseTier,
  TIER_DEFAULTS,
  generateLicenseKey,
  generateMerchantApiKey,
  hashMerchantApiKey,
} from './licensing.constants'
import { LicensingService } from './licensing.service'

describe('LicensingService', () => {
  const userId = new Types.ObjectId()

  it('generates keys with DuckPay prefixes and SHA-256 hashes', () => {
    const license = generateLicenseKey()
    expect(license).toMatch(/^DP-LIVE-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/)

    const apiKey = generateMerchantApiKey()
    expect(apiKey).toMatch(/^dp_live_sec_[a-f0-9]{48}$/)
    expect(hashMerchantApiKey(apiKey)).toHaveLength(64)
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
    expect(plan.limits.monthlyVerifiedPayments).toBe(50)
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

  it('stores only hashed merchant API key on rotation and revokes prior keys', async () => {
    const updateMany = jest.fn().mockResolvedValue({})
    let createdDoc: any
    const create = jest.fn(async (doc) => {
      createdDoc = doc
      return { ...doc, createdAt: new Date() }
    })
    const service = new LicensingService({} as any, { updateMany, create } as any)
    const result = await service.rotateMerchantApiKey(userId, 'Checkout')

    expect(updateMany).toHaveBeenCalled()
    expect(result.apiKey.startsWith('dp_live_sec_')).toBe(true)
    expect(createdDoc.keyHash).toBe(hashMerchantApiKey(result.apiKey))
    expect(createdDoc).not.toHaveProperty('apiKey')
    expect(TIER_DEFAULTS[LicenseTier.PRO].monthlyVerifiedPayments).toBeNull()
  })
})
