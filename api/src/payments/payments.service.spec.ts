import { BadRequestException } from '@nestjs/common'
import { Types } from 'mongoose'
import { LicenseTier, TIER_DEFAULTS } from '../licensing/licensing.constants'
import { PaymentTransactionStatus } from './parser-engine'
import { PaymentsService } from './payments.service'

describe('PaymentsService (Read-Only Multi-Signal & QUOTA_LOCKED)', () => {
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

  it('stores #51+ notification on FREE plan as QUOTA_LOCKED without firing webhook', async () => {
    const webhookSpy = jest.fn().mockResolvedValue(1)
    let savedDoc: any
    const service = makeService({
      txModel: {
        findOne: async () => null,
        countDocuments: async () => 50,
        create: async (doc: any) => {
          savedDoc = { ...doc, _id: new Types.ObjectId(), save: async () => {} }
          return savedDoc
        },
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
      webhookService: { deliverPaymentNotification: webhookSpy },
    })

    const res = await service.ingestNotification(userId, {
      deviceId: 'dev-1',
      packageName: 'pk.com.telenor.phoenix',
      text: 'You have received Rs. 1,500 from Ali Khan. Trx ID: 9876543210.',
    })
    expect(res.quotaLocked).toBe(true)
    expect(savedDoc.status).toBe(PaymentTransactionStatus.QUOTA_LOCKED)
    expect(webhookSpy).not.toHaveBeenCalled()
  })

  it('unlocks QUOTA_LOCKED transactions when Pro license activates', async () => {
    const doc = {
      amount: 1500,
      transactionId: '9876543210',
      status: PaymentTransactionStatus.QUOTA_LOCKED,
      save: jest.fn().mockResolvedValue(undefined),
    }
    const service = makeService({
      txModel: { find: async () => [doc] },
    })
    const count = await service.unlockQuotaLockedTransactions(userId)
    expect(count).toBe(1)
    expect(doc.status).toBe(PaymentTransactionStatus.CLOUD_PARSED)
    expect(doc.save).toHaveBeenCalled()
  })

  it('verifies read-only via exact_trx_id_amount without mutating status', async () => {
    const sample = {
      _id: new Types.ObjectId(),
      txDocId: 'easypaisa_9876543210',
      provider: 'easypaisa',
      packageName: 'pk.com.telenor.phoenix',
      amount: 1500,
      currency: 'PKR',
      transactionId: '9876543210',
      senderName: 'Ali Khan',
      status: PaymentTransactionStatus.CLOUD_PARSED,
      postedAt: new Date('2026-12-26T10:00:00Z'),
    }
    const service = makeService({
      txModel: {
        findOne: (filter: any) => ({
          lean: async () => (filter.transactionId === '9876543210' ? sample : null),
          sort: () => ({ lean: async () => null }),
        }),
      },
    })

    const res = await service.verifyPaymentReadOnly(userId, {
      transactionId: '9876543210',
      amount: 1500,
    })
    expect(res.verified).toBe(true)
    expect(res.readOnly).toBe(true)
    expect(res.matchType).toBe('exact_trx_id_amount')
    expect(res.transaction?.status).toBe(PaymentTransactionStatus.CLOUD_PARSED)
  })

  it('falls back to amount_name_time when sender and receiver TxIDs differ', async () => {
    const sample = {
      _id: new Types.ObjectId(),
      txDocId: 'jazzcash_JC998877',
      provider: 'jazzcash',
      packageName: 'com.techlogix.mobilinkcustomer',
      amount: 2500,
      currency: 'PKR',
      transactionId: 'JC998877',
      senderName: 'Sara Ahmed',
      status: PaymentTransactionStatus.PARSED,
      postedAt: new Date('2026-12-26T10:15:00Z'),
    }
    const service = makeService({
      txModel: {
        findOne: (filter: any) => ({
          lean: async () =>
            filter.transactionId === 'OTHER_APP_ID' ? null : null,
          sort: () => ({
            lean: async () => (filter.senderName ? sample : null),
          }),
        }),
      },
    })

    const res = await service.verifyPaymentReadOnly(userId, {
      transactionId: 'OTHER_APP_ID',
      amount: 2500,
      senderName: 'Sara Ahmed',
      date: '2026-12-26T10:00:00Z',
      windowMinutes: 60,
    })
    expect(res.verified).toBe(true)
    expect(res.readOnly).toBe(true)
    expect(res.matchType).toBe('amount_name_time')
    expect(res.transaction?.transactionId).toBe('JC998877')
  })

  it('rejects verify requests with insufficient criteria', async () => {
    const service = makeService({})
    await expect(
      service.verifyPaymentReadOnly(userId, { amount: 500 }),
    ).rejects.toThrow(BadRequestException)
  })
})
