import {
  BadRequestException,
  ConflictException,
  GoneException,
  HttpException,
} from '@nestjs/common'
import { Types } from 'mongoose'
import { WebhookEvent } from '../webhook/webhook-event.enum'
import {
  CheckoutService,
  validateLogoUrl,
  validateRedirectUrl,
} from './checkout.service'

describe('CheckoutService (Phase 1 & 2)', () => {
  const userId = new Types.ObjectId().toString()
  let storedConfig: any
  let storedSessions: any[]
  let isPaid: boolean
  let verifyResult: any
  let duplicateKeyOnPaid: boolean
  let deliverPaymentNotification: jest.Mock
  let service: CheckoutService

  beforeEach(() => {
    storedConfig = null
    storedSessions = []
    isPaid = false
    duplicateKeyOnPaid = false
    verifyResult = { verified: false, readOnly: true, matchType: null, transaction: null }
    deliverPaymentNotification = jest.fn(async () => 1)

    const configModel = {
      findOne: jest.fn(() => ({
        lean: jest.fn(async () => storedConfig),
      })),
      findOneAndUpdate: jest.fn(async (_filter, update) => {
        storedConfig = { ...(storedConfig ?? {}), ...update.$set }
        return storedConfig
      }),
    }

    const sessionModel = {
      findOne: jest.fn((filter: any) => ({
        lean: jest.fn(async () =>
          storedSessions.find((s) => {
            if (filter.sessionId && s.sessionId !== filter.sessionId) return false
            if (filter.idempotencyKey && s.idempotencyKey !== filter.idempotencyKey) return false
            if (filter.user && String(s.user) !== String(filter.user)) return false
            return true
          }) ?? null,
        ),
      })),
      create: jest.fn(async (doc: any) => {
        const record = {
          _id: new Types.ObjectId(),
          createdAt: new Date(),
          ...doc,
        }
        storedSessions.push(record)
        return { toObject: () => record }
      }),
      updateOne: jest.fn(async (filter: any, update: any) => {
        const target = storedSessions.find((s) => String(s._id) === String(filter._id))
        if (!target) return
        if (update.$set) Object.assign(target, update.$set)
        if (update.$inc) {
          for (const [k, v] of Object.entries(update.$inc)) {
            target[k] = (target[k] ?? 0) + Number(v)
          }
        }
      }),
      findOneAndUpdate: jest.fn((filter: any, update: any) => ({
        lean: jest.fn(async () => {
          if (duplicateKeyOnPaid) {
            const err: any = new Error('E11000 duplicate key')
            err.code = 11000
            throw err
          }
          const target = storedSessions.find(
            (s) =>
              String(s._id) === String(filter._id) &&
              (!filter.status || s.status === filter.status),
          )
          if (!target) return null
          Object.assign(target, update.$set)
          return target
        }),
      })),
    }

    const licensingService = {
      getEffectivePlan: jest.fn(async () => ({
        tier: isPaid ? 'PRO' : 'FREE',
        isPaid,
      })),
    }
    const settingsService = {
      getSettings: jest.fn(async () => ({
        checkoutFooter: {
          text: 'Powered by DuckPay · © DuckPay',
          url: 'https://duckpay-ten.vercel.app',
        },
      })),
    }
    const paymentsService = {
      verifyPaymentReadOnly: jest.fn(async () => verifyResult),
    }
    const webhookService = {
      deliverPaymentNotification,
    }

    service = new CheckoutService(
      configModel as any,
      sessionModel as any,
      licensingService as any,
      settingsService as any,
      paymentsService as any,
      webhookService as any,
    )
  })

  it('shows admin copyright footer on Free plan and hides it on Paid plans', async () => {
    isPaid = false
    const freeRes = await service.getMerchantConfig(userId)
    expect(freeRes.footer.show).toBe(true)
    expect(freeRes.walletTemplates.length).toBe(24)

    isPaid = true
    const paidRes = await service.getMerchantConfig(userId)
    expect(paidRes.footer.show).toBe(false)
  })

  it('validates logo URLs and rejects SVG / JS / >100KB data URIs', () => {
    expect(validateLogoUrl('https://cdn.example.com/logo.png')).toBe(
      'https://cdn.example.com/logo.png',
    )
    const smallWebp = `data:image/webp;base64,${Buffer.from('hello').toString('base64')}`
    expect(validateLogoUrl(smallWebp)).toBe(smallWebp)

    expect(() =>
      validateLogoUrl('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='),
    ).toThrow(BadRequestException)
    expect(() => validateLogoUrl('javascript:alert(1)')).toThrow(
      BadRequestException,
    )
    const hugePng = `data:image/png;base64,${Buffer.alloc(105 * 1024, 1).toString('base64')}`
    expect(() => validateLogoUrl(hugePng)).toThrow(BadRequestException)
  })

  it('validates confirmation redirect URLs (https or localhost only)', () => {
    expect(validateRedirectUrl('https://mystore.com/thanks')).toBe(
      'https://mystore.com/thanks',
    )
    expect(validateRedirectUrl('http://localhost:3000/thanks')).toBe(
      'http://localhost:3000/thanks',
    )
    expect(() => validateRedirectUrl('http://evil.example.com/x')).toThrow(
      BadRequestException,
    )
  })

  it('enforces single account per wallet provider', async () => {
    await expect(
      service.updateMerchantConfig(userId, {
        wallets: [
          { provider: 'easypaisa', accountTitle: 'A', accountNumber: '0300111' },
          { provider: 'easypaisa', accountTitle: 'B', accountNumber: '0300222' },
        ],
      }),
    ).rejects.toThrow(BadRequestException)
  })

  it('creates idempotent API sessions and forces DUCKPAY mode on Payment Links', async () => {
    await service.updateMerchantConfig(userId, {
      branding: { storeName: 'Bilal Store' },
      confirmation: { mode: 'REDIRECT', customUrl: 'https://bilal.pk/thanks' },
      wallets: [
        { provider: 'easypaisa', accountTitle: 'Bilal', accountNumber: '03001234567' },
      ],
    })

    const s1 = await service.createSession(
      userId,
      'API',
      { amount: 1500, orderId: 'ORD-1', metadata: { cart: 'abc' } },
      'idem-1',
    )
    const s2 = await service.createSession(
      userId,
      'API',
      { amount: 1500, orderId: 'ORD-1' },
      'idem-1',
    )
    expect(s1.sessionId).toBe(s2.sessionId)
    expect(s1.confirmationMode).toBe('REDIRECT')
    expect((s2 as any).idempotentReplay).toBe(true)

    const link = await service.createSession(userId, 'PAYMENT_LINK', {
      amount: 2000,
      expiresInMinutes: 1440,
    })
    expect(link.confirmationMode).toBe('DUCKPAY')
  })

  it('verifies a public session, dispatches checkout.session.completed webhook, and blocks double-spend', async () => {
    await service.updateMerchantConfig(userId, {
      branding: { storeName: 'Bilal Store' },
      wallets: [
        { provider: 'easypaisa', accountTitle: 'Bilal', accountNumber: '03001234567' },
      ],
    })
    const created = await service.createSession(userId, 'PAYMENT_LINK', {
      amount: 1500,
      orderId: 'ORD-9',
    })

    verifyResult = {
      verified: true,
      readOnly: true,
      matchType: 'exact_trx_id_amount',
      transaction: {
        txDocId: 'tx_unique_1',
        provider: 'easypaisa',
        transactionId: 'TID888111',
        senderName: 'Ali',
      },
    }

    const paid = await service.verifyPublicSession(created.sessionId, {
      provider: 'easypaisa',
      mode: 'transaction_id',
      transactionId: 'TID888111',
    })
    expect(paid.verified).toBe(true)
    expect(paid.status).toBe('PAID')
    expect(deliverPaymentNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        event: WebhookEvent.CHECKOUT_SESSION_COMPLETED,
      }),
    )

    // Second session attempting to reuse the exact same captured payment fails with 409
    const second = await service.createSession(userId, 'PAYMENT_LINK', {
      amount: 1500,
    })
    duplicateKeyOnPaid = true
    await expect(
      service.verifyPublicSession(second.sessionId, {
        provider: 'easypaisa',
        mode: 'transaction_id',
        transactionId: 'TID888111',
      }),
    ).rejects.toThrow(ConflictException)
  })

  it('rejects expired sessions (410) and enforces max verify attempts (429)', async () => {
    await service.updateMerchantConfig(userId, {
      wallets: [
        { provider: 'easypaisa', accountTitle: 'Bilal', accountNumber: '03001234567' },
      ],
    })
    const created = await service.createSession(userId, 'PAYMENT_LINK', {
      amount: 500,
    })

    // Force attempts to 20
    storedSessions[0].verifyAttempts = 20
    await expect(
      service.verifyPublicSession(created.sessionId, {
        provider: 'easypaisa',
        mode: 'transaction_id',
        transactionId: 'NOPE',
      }),
    ).rejects.toThrow(HttpException)

    // Force expired
    storedSessions[0].verifyAttempts = 0
    storedSessions[0].expiresAt = new Date(Date.now() - 1000)
    await expect(
      service.verifyPublicSession(created.sessionId, {
        provider: 'easypaisa',
        mode: 'transaction_id',
        transactionId: 'NOPE',
      }),
    ).rejects.toThrow(GoneException)
  })
})
