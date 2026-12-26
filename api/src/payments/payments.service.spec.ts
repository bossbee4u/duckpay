import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common'
import { Types } from 'mongoose'
import { LicenseTier, TIER_DEFAULTS } from '../licensing/licensing.constants'
import { PaymentTransactionStatus } from './parser-engine'
import { PaymentsService } from './payments.service'

describe('PaymentsService', () => {
  const userId = new Types.ObjectId()

  function makeService(overrides: {
    txModel?: any
    licensingService?: any
    webhookService?: any
  }) {
    return new PaymentsService(
      overrides.txModel ?? ({} as any),
      { find: () => ({ sort: () => ({ lean: async () => [] }) }) } as any,
      {} as any,
      overrides.licensingService ??
        ({
          getEffectivePlan: async () => ({
            tier: LicenseTier.PRO,
            limits: TIER_DEFAULTS[LicenseTier.PRO],
            licenseKey: 'DP-LIVE-TEST-TEST-TEST',
            businessName: 'Test Store',
            expiresAt: null,
            isPaid: true,
          }),
        } as any),
      overrides.webhookService ??
        ({ deliverPaymentNotification: jest.fn().mockResolvedValue(1) } as any),
    )
  }

  it('rejects blocked packages server-side during ingest', async () => {
    const service = makeService({})
    await expect(
      service.ingestNotification(userId, {
        deviceId: 'dev-1',
        packageName: 'com.whatsapp',
        text: 'Rs. 500 received TID: 123456',
      }),
    ).rejects.toThrow(BadRequestException)
  })

  it('claims payment atomically and rejects double-spend with 409', async () => {
    const txDoc = {
      _id: new Types.ObjectId(),
      user: userId,
      transactionId: '9876543210',
      amount: 1500,
      status: PaymentTransactionStatus.PARSED,
      claimedAt: null,
      claimedByOrderId: null,
    }
    let claimed = false
    const txModel = {
      findOne: async () => ({ ...txDoc, status: claimed ? PaymentTransactionStatus.CLAIMED : PaymentTransactionStatus.PARSED }),
      findOneAndUpdate: async () => {
        if (claimed) return null
        claimed = true
        return { ...txDoc, status: PaymentTransactionStatus.CLAIMED, claimedAt: new Date() }
      },
    }
    const service = makeService({ txModel })

    const first = await service.verifyAndClaimPayment(userId, {
      transactionId: '9876543210',
      amount: 1500,
      orderId: 'ORD-1',
    })
    expect(first.claimed).toBe(true)

    await expect(
      service.verifyAndClaimPayment(userId, {
        transactionId: '9876543210',
        amount: 1500,
        orderId: 'ORD-2',
      }),
    ).rejects.toThrow(ConflictException)
  })

  it('throws 404 when transaction is missing and 422 on amount mismatch', async () => {
    const missingService = makeService({ txModel: { findOne: async () => null } })
    await expect(
      missingService.verifyAndClaimPayment(userId, { transactionId: 'NONE' }),
    ).rejects.toThrow(NotFoundException)

    const mismatchService = makeService({
      txModel: {
        findOne: async () => ({
          _id: new Types.ObjectId(),
          amount: 100,
          status: PaymentTransactionStatus.PARSED,
        }),
      },
    })
    await expect(
      mismatchService.verifyAndClaimPayment(userId, {
        transactionId: '123456',
        amount: 200,
      }),
    ).rejects.toThrow(UnprocessableEntityException)
  })

  it('enforces monthly quota on FREE plan', async () => {
    const service = makeService({
      txModel: {
        countDocuments: async () => 50,
      },
      licensingService: {
        getEffectivePlan: async () => ({
          tier: LicenseTier.FREE,
          limits: TIER_DEFAULTS[LicenseTier.FREE],
          licenseKey: null,
          businessName: null,
          expiresAt: null,
          isPaid: false,
        }),
      },
    })
    await expect(
      service.verifyAndClaimPayment(userId, { transactionId: '123456' }),
    ).rejects.toThrow(UnprocessableEntityException)
  })
})
