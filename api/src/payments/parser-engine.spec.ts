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

  it('matches secondary packageNames (e.g. JazzCash Business)', () => {
    const res = parsePaymentNotification({
      packageName: 'com.jazzcash.business',
      title: 'Payment Received',
      text: 'Rs. 4,500 received from Hamza Tariq. TID: JCB990011',
    })
    expect(res.provider).toBe('jazzcash')
    expect(res.amount).toBe(4500)
    expect(res.currency).toBe('PKR')
    expect(res.transactionId).toBe('JCB990011')
    expect(res.senderName).toBe('Hamza Tariq')
    expect(res.status).toBe(PaymentTransactionStatus.PARSED)
  })

  it('parses international wallets and currencies (Wise, PayPal, Revolut, bKash, UPI, Binance)', () => {
    const wise = parsePaymentNotification({
      packageName: 'com.transferwise.android',
      title: 'Money received',
      text: 'You received $149.99 from John Doe. Ref: WISE882211',
    })
    expect(wise.provider).toBe('wise')
    expect(wise.amount).toBe(149.99)
    expect(wise.currency).toBe('USD')
    expect(wise.transactionId).toBe('WISE882211')
    expect(wise.senderName).toBe('John Doe')
    expect(wise.isIncoming).toBe(true)

    const revolut = parsePaymentNotification({
      packageName: 'com.revolut.revolut',
      title: 'Revolut',
      text: 'Money in: €1.250,50 from Anna Weber. Ref: REV774411',
    })
    expect(revolut.provider).toBe('revolut')
    expect(revolut.amount).toBe(1250.5)
    expect(revolut.currency).toBe('EUR')
    expect(revolut.transactionId).toBe('REV774411')

    const bkash = parsePaymentNotification({
      packageName: 'com.bkash.merchantapp',
      title: 'bKash',
      text: 'You have received Tk 850.00 from Rahim. TrxID: BK991122',
    })
    expect(bkash.provider).toBe('bkash')
    expect(bkash.amount).toBe(850)
    expect(bkash.currency).toBe('BDT')
    expect(bkash.transactionId).toBe('BK991122')

    const upi = parsePaymentNotification({
      packageName: 'com.phonepe.app',
      title: 'Payment Received',
      text: 'Amit paid you ₹1,200. UTR: 412345678901',
    })
    expect(upi.provider).toBe('upi')
    expect(upi.amount).toBe(1200)
    expect(upi.currency).toBe('INR')
    expect(upi.transactionId).toBe('412345678901')
    expect(upi.senderName).toBe('Amit')

    const binance = parsePaymentNotification({
      packageName: 'com.binance.dev',
      title: 'Deposit Successful',
      text: 'You received 250.50 USDT. Order ID: BN55667788',
    })
    expect(binance.provider).toBe('binance')
    expect(binance.amount).toBe(250.5)
    expect(binance.currency).toBe('USDT')
    expect(binance.transactionId).toBe('BN55667788')
  })

  it('respects per-wallet ignorePatterns and drops outgoing international debits', () => {
    const outgoingUsd = parsePaymentNotification({
      packageName: 'com.paypal.android.p2pmobile',
      title: 'PayPal',
      text: 'You sent $40.00 to Netflix',
    })
    expect(outgoingUsd.isIncoming).toBe(false)

    const ignoredByRule = parsePaymentNotification({
      packageName: 'com.custom.wallet',
      title: 'Wallet',
      text: 'Bonus points credited: $5.00. Ref: BONUS123',
      rules: [
        {
          provider: 'customwallet',
          displayName: 'Custom Wallet',
          packageName: 'com.custom.wallet',
          defaultCurrency: 'USD',
          amountPatterns: ['\\$([0-9.]+)'],
          txIdPatterns: ['Ref:\\s*([A-Z0-9]+)'],
          senderPatterns: [],
          ignorePatterns: ['bonus points'],
          enabled: true,
          priority: 100,
        },
      ],
    })
    expect(ignoredByRule.isIncoming).toBe(false)
  })
})
