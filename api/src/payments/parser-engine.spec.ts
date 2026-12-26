import {
  PaymentTransactionStatus,
  buildFallbackTransactionId,
  buildTxDocId,
  parsePaymentNotification,
} from './parser-engine'

describe('ParserEngine', () => {
  it('parses Easypaisa payment notifications', () => {
    const res = parsePaymentNotification({
      packageName: 'pk.com.telenor.phoenix',
      title: 'Money Received',
      text: 'You have received Rs. 2,500.50 from Ali Khan. Trx ID: 9876543210.',
    })
    expect(res.provider).toBe('easypaisa')
    expect(res.amount).toBe(2500.5)
    expect(res.transactionId).toBe('9876543210')
    expect(res.senderName).toBe('Ali Khan')
    expect(res.status).toBe(PaymentTransactionStatus.PARSED)
    expect(res.txDocId).toBe('easypaisa_9876543210')
  })

  it('parses JazzCash payment notifications', () => {
    const res = parsePaymentNotification({
      packageName: 'com.techlogix.mobilinkcustomer',
      title: 'JazzCash',
      text: 'PKR 1,200 received from Sara Ahmed on 26/12/2026. TID: JC55443322',
    })
    expect(res.provider).toBe('jazzcash')
    expect(res.amount).toBe(1200)
    expect(res.transactionId).toBe('JC55443322')
    expect(res.status).toBe(PaymentTransactionStatus.PARSED)
  })

  it('parses SadaPay and NayaPay notifications', () => {
    const sada = parsePaymentNotification({
      packageName: 'com.sadapay.app',
      text: 'Received PKR 500 from Usman. Ref: SP998877',
    })
    expect(sada.provider).toBe('sadapay')
    expect(sada.amount).toBe(500)
    expect(sada.transactionId).toBe('SP998877')

    const naya = parsePaymentNotification({
      packageName: 'com.nayapay.app',
      text: 'PKR 3,000 credited from Bilal. Transaction ID: NP11223344',
    })
    expect(naya.provider).toBe('nayapay')
    expect(naya.amount).toBe(3000)
    expect(naya.transactionId).toBe('NP11223344')
  })

  it('falls back to NEEDS_CLOUD_PARSE with deterministic RAW_<sha256-16>', () => {
    const input = {
      packageName: 'pk.com.telenor.phoenix',
      title: 'Update',
      text: 'Promotional offer available today',
      postedAt: '2026-12-26T00:00:00.000Z',
    }
    const r1 = parsePaymentNotification(input)
    const r2 = parsePaymentNotification(input)
    expect(r1.status).toBe(PaymentTransactionStatus.NEEDS_CLOUD_PARSE)
    expect(r1.transactionId).toMatch(/^RAW_[A-F0-9]{16}$/)
    expect(r1.transactionId).toBe(r2.transactionId)
    expect(
      buildFallbackTransactionId(
        input.packageName,
        input.title,
        input.text,
        input.postedAt,
      ),
    ).toBe(r1.transactionId)
  })

  it('caps txDocId at 120 chars and ignores malformed remote regex', () => {
    const longDocId = buildTxDocId('easypaisa', 'A'.repeat(200))
    expect(longDocId.length).toBe(120)

    const res = parsePaymentNotification({
      packageName: 'com.custom.bank',
      text: 'Rs. 100 received. TID: 123456',
      rules: [
        {
          provider: 'custom',
          displayName: 'Custom',
          packageName: 'com.custom.bank',
          amountPatterns: ['([unclosed', 'Rs\\.\\s*([0-9]+)'],
          txIdPatterns: ['TID:\\s*([0-9]+)'],
          senderPatterns: [],
          enabled: true,
          priority: 100,
        },
      ],
    })
    expect(res.amount).toBe(100)
    expect(res.transactionId).toBe('123456')
  })
})
