import { ForbiddenException, HttpException, UnauthorizedException } from '@nestjs/common'
import { Types } from 'mongoose'
import { LicenseTier, MerchantKeyScope, TIER_DEFAULTS } from '../licensing.constants'
import { DeviceIngestGuard } from './device-ingest.guard'
import {
  MerchantApiKeyGuard,
  resetStoreRateLimits,
} from './merchant-api-key.guard'

function makeCtx(headers: Record<string, string>) {
  const req: any = { headers, query: {} }
  return {
    req,
    ctx: { switchToHttp: () => ({ getRequest: () => req }) } as any,
  }
}

describe('Scoped Key Guards (STORE_READ vs DEVICE_INGEST)', () => {
  const userId = new Types.ObjectId()

  beforeEach(() => resetStoreRateLimits())

  it('blocks DEVICE_INGEST keys from read-only store verification endpoints', async () => {
    const licensingService = {
      verifyMerchantApiKey: async () => ({
        userId,
        keyId: new Types.ObjectId(),
        scope: MerchantKeyScope.DEVICE_INGEST,
        deviceId: null,
      }),
    }
    const guard = new MerchantApiKeyGuard(licensingService as any)
    const { ctx } = makeCtx({ 'x-api-key': 'dp_dev_abc' })
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException)
  })

  it('blocks STORE_READ keys from ingest/heartbeat endpoints', async () => {
    const licensingService = {
      verifyMerchantApiKey: async () => ({
        userId,
        keyId: new Types.ObjectId(),
        scope: MerchantKeyScope.STORE_READ,
        deviceId: null,
      }),
    }
    const guard = new DeviceIngestGuard(licensingService as any, {} as any)
    const { ctx } = makeCtx({ 'x-api-key': 'dp_live_sec_abc' })
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException)
  })

  it('allows DEVICE_INGEST keys on ingest endpoints', async () => {
    const licensingService = {
      verifyMerchantApiKey: async () => ({
        userId,
        keyId: new Types.ObjectId(),
        scope: MerchantKeyScope.DEVICE_INGEST,
        deviceId: 'dev-1',
      }),
    }
    const guard = new DeviceIngestGuard(licensingService as any, {} as any)
    const { ctx, req } = makeCtx({ 'x-api-key': 'dp_dev_abc' })
    await expect(guard.canActivate(ctx)).resolves.toBe(true)
    expect(req.user._id).toBe(userId)
  })

  it('enforces FREE tier read-only rate limit (30 req/min)', async () => {
    const keyId = new Types.ObjectId()
    const licensingService = {
      verifyMerchantApiKey: async () => ({
        userId,
        keyId,
        scope: MerchantKeyScope.STORE_READ,
        deviceId: null,
      }),
      getEffectivePlan: async () => ({
        tier: LicenseTier.FREE,
        limits: TIER_DEFAULTS[LicenseTier.FREE],
      }),
    }
    const guard = new MerchantApiKeyGuard(licensingService as any)
    for (let i = 0; i < 30; i++) {
      await expect(
        guard.canActivate(makeCtx({ 'x-api-key': 'dp_live_sec_abc' }).ctx),
      ).resolves.toBe(true)
    }
    await expect(
      guard.canActivate(makeCtx({ 'x-api-key': 'dp_live_sec_abc' }).ctx),
    ).rejects.toThrow(HttpException)
  })

  it('rejects missing store API key with 401', async () => {
    const guard = new MerchantApiKeyGuard({} as any)
    await expect(guard.canActivate(makeCtx({}).ctx)).rejects.toThrow(
      UnauthorizedException,
    )
  })
})
