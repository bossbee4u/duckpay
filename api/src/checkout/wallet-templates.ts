export type WalletRegion = 'PK' | 'INTL'
export type WalletCategory = 'MOBILE_WALLET' | 'BANK' | 'INTERNATIONAL'

export interface WalletMerchantFieldSpec {
  key: 'accountTitle' | 'accountNumber' | 'iban'
  label: string
  placeholder: string
  required: boolean
}

export interface WalletBuyerInputSpec {
  key: 'transactionId' | 'senderName'
  label: string
  placeholder: string
  helperText: string
  required: boolean
}

export interface WalletTemplate {
  provider: string
  displayName: string
  region: WalletRegion
  category: WalletCategory
  defaultCurrency: string
  merchantFields: WalletMerchantFieldSpec[]
  buyerInputs: {
    primary: WalletBuyerInputSpec
    fallback: WalletBuyerInputSpec
  }
}

const FALLBACK_SENDER_INPUT: WalletBuyerInputSpec = {
  key: 'senderName',
  label: 'Sender Name',
  placeholder: 'Full name on your wallet or bank account',
  helperText: 'Use if Transaction ID is missing or different on your receipt',
  required: true,
}

const MOBILE_WALLET_FIELDS: WalletMerchantFieldSpec[] = [
  {
    key: 'accountTitle',
    label: 'Account Title',
    placeholder: 'e.g. Bilal Ahmed',
    required: true,
  },
  {
    key: 'accountNumber',
    label: 'Mobile / Account Number',
    placeholder: 'e.g. 03001234567',
    required: true,
  },
]

const BANK_FIELDS: WalletMerchantFieldSpec[] = [
  {
    key: 'accountTitle',
    label: 'Account Title',
    placeholder: 'e.g. Bilal Electronics',
    required: true,
  },
  {
    key: 'accountNumber',
    label: 'Account Number',
    placeholder: 'e.g. 01234567890123',
    required: true,
  },
  {
    key: 'iban',
    label: 'IBAN (optional)',
    placeholder: 'e.g. PK36MEZN0001230101234567',
    required: false,
  },
]

const INTL_WALLET_FIELDS = (
  numberLabel: string,
  numberPlaceholder: string,
): WalletMerchantFieldSpec[] => [
  {
    key: 'accountTitle',
    label: 'Account Holder Name',
    placeholder: 'e.g. Bilal Ahmed',
    required: true,
  },
  {
    key: 'accountNumber',
    label: numberLabel,
    placeholder: numberPlaceholder,
    required: true,
  },
]

function txInput(
  label: string,
  placeholder: string,
  helperText: string,
): WalletBuyerInputSpec {
  return {
    key: 'transactionId',
    label,
    placeholder,
    helperText,
    required: true,
  }
}

export const WALLET_TEMPLATES: WalletTemplate[] = [
  // --- Pakistan (14) ---
  {
    provider: 'easypaisa',
    displayName: 'Easypaisa',
    region: 'PK',
    category: 'MOBILE_WALLET',
    defaultCurrency: 'PKR',
    merchantFields: MOBILE_WALLET_FIELDS,
    buyerInputs: {
      primary: txInput(
        'Easypaisa Trx ID',
        'e.g. 28471920456',
        'Found on your Easypaisa receipt right after sending',
      ),
      fallback: FALLBACK_SENDER_INPUT,
    },
  },
  {
    provider: 'jazzcash',
    displayName: 'JazzCash',
    region: 'PK',
    category: 'MOBILE_WALLET',
    defaultCurrency: 'PKR',
    merchantFields: MOBILE_WALLET_FIELDS,
    buyerInputs: {
      primary: txInput(
        'JazzCash TID',
        'e.g. 01984726153',
        'Found on your JazzCash confirmation receipt or SMS',
      ),
      fallback: FALLBACK_SENDER_INPUT,
    },
  },
  {
    provider: 'sadapay',
    displayName: 'SadaPay',
    region: 'PK',
    category: 'MOBILE_WALLET',
    defaultCurrency: 'PKR',
    merchantFields: MOBILE_WALLET_FIELDS,
    buyerInputs: {
      primary: txInput(
        'SadaPay Reference / Trx ID',
        'e.g. SP8472910',
        'Shown in your SadaPay transaction details',
      ),
      fallback: FALLBACK_SENDER_INPUT,
    },
  },
  {
    provider: 'nayapay',
    displayName: 'NayaPay',
    region: 'PK',
    category: 'MOBILE_WALLET',
    defaultCurrency: 'PKR',
    merchantFields: MOBILE_WALLET_FIELDS,
    buyerInputs: {
      primary: txInput(
        'NayaPay Transaction ID',
        'e.g. NP74829103',
        'Shown on your NayaPay payment receipt',
      ),
      fallback: FALLBACK_SENDER_INPUT,
    },
  },
  {
    provider: 'upaisa',
    displayName: 'UPaisa',
    region: 'PK',
    category: 'MOBILE_WALLET',
    defaultCurrency: 'PKR',
    merchantFields: MOBILE_WALLET_FIELDS,
    buyerInputs: {
      primary: txInput(
        'UPaisa Trx ID',
        'e.g. 9283746510',
        'Shown on your UPaisa transfer confirmation',
      ),
      fallback: FALLBACK_SENDER_INPUT,
    },
  },
  {
    provider: 'meezan',
    displayName: 'Meezan Bank',
    region: 'PK',
    category: 'BANK',
    defaultCurrency: 'PKR',
    merchantFields: BANK_FIELDS,
    buyerInputs: {
      primary: txInput(
        'Reference / STAN Number',
        'e.g. 48291034',
        'Shown on your Meezan / Raast transfer receipt',
      ),
      fallback: FALLBACK_SENDER_INPUT,
    },
  },
  {
    provider: 'hbl',
    displayName: 'HBL / Konnect',
    region: 'PK',
    category: 'BANK',
    defaultCurrency: 'PKR',
    merchantFields: BANK_FIELDS,
    buyerInputs: {
      primary: txInput(
        'HBL Reference / Trx ID',
        'e.g. 84729104',
        'Shown on your HBL Mobile or Konnect receipt',
      ),
      fallback: FALLBACK_SENDER_INPUT,
    },
  },
  {
    provider: 'mcb',
    displayName: 'MCB Live',
    region: 'PK',
    category: 'BANK',
    defaultCurrency: 'PKR',
    merchantFields: BANK_FIELDS,
    buyerInputs: {
      primary: txInput(
        'MCB Reference Number',
        'e.g. 64738291',
        'Shown on your MCB Live transfer receipt',
      ),
      fallback: FALLBACK_SENDER_INPUT,
    },
  },
  {
    provider: 'alfalah',
    displayName: 'Bank Alfalah (Alfa)',
    region: 'PK',
    category: 'BANK',
    defaultCurrency: 'PKR',
    merchantFields: BANK_FIELDS,
    buyerInputs: {
      primary: txInput(
        'Alfa Reference / Trx ID',
        'e.g. 74829103',
        'Shown on your Alfa transfer confirmation',
      ),
      fallback: FALLBACK_SENDER_INPUT,
    },
  },
  {
    provider: 'ubl',
    displayName: 'UBL Digital',
    region: 'PK',
    category: 'BANK',
    defaultCurrency: 'PKR',
    merchantFields: BANK_FIELDS,
    buyerInputs: {
      primary: txInput(
        'UBL Reference / STAN',
        'e.g. 58291034',
        'Shown on your UBL Digital transfer receipt',
      ),
      fallback: FALLBACK_SENDER_INPUT,
    },
  },
  {
    provider: 'abl',
    displayName: 'Allied Bank (myABL)',
    region: 'PK',
    category: 'BANK',
    defaultCurrency: 'PKR',
    merchantFields: BANK_FIELDS,
    buyerInputs: {
      primary: txInput(
        'myABL Reference Number',
        'e.g. 38492014',
        'Shown on your myABL transfer receipt',
      ),
      fallback: FALLBACK_SENDER_INPUT,
    },
  },
  {
    provider: 'faysal',
    displayName: 'Faysal Digibank',
    region: 'PK',
    category: 'BANK',
    defaultCurrency: 'PKR',
    merchantFields: BANK_FIELDS,
    buyerInputs: {
      primary: txInput(
        'Faysal Reference ID',
        'e.g. 29481034',
        'Shown on your Faysal Digibank receipt',
      ),
      fallback: FALLBACK_SENDER_INPUT,
    },
  },
  {
    provider: 'zindigi',
    displayName: 'Zindigi (JS Bank)',
    region: 'PK',
    category: 'BANK',
    defaultCurrency: 'PKR',
    merchantFields: BANK_FIELDS,
    buyerInputs: {
      primary: txInput(
        'Zindigi Trx ID',
        'e.g. 19482736',
        'Shown on your Zindigi payment confirmation',
      ),
      fallback: FALLBACK_SENDER_INPUT,
    },
  },
  {
    provider: 'askari',
    displayName: 'Askari Bank',
    region: 'PK',
    category: 'BANK',
    defaultCurrency: 'PKR',
    merchantFields: BANK_FIELDS,
    buyerInputs: {
      primary: txInput(
        'Askari Reference Number',
        'e.g. 94827163',
        'Shown on your Askari transfer receipt',
      ),
      fallback: FALLBACK_SENDER_INPUT,
    },
  },

  // --- International (10) ---
  {
    provider: 'wise',
    displayName: 'Wise',
    region: 'INTL',
    category: 'INTERNATIONAL',
    defaultCurrency: 'USD',
    merchantFields: INTL_WALLET_FIELDS(
      'Wise Email / Wisetag / Account',
      'e.g. @bilal or pay@store.com',
    ),
    buyerInputs: {
      primary: txInput(
        'Wise Transfer Number',
        'e.g. 1234567890',
        'Shown in your Wise transfer receipt',
      ),
      fallback: FALLBACK_SENDER_INPUT,
    },
  },
  {
    provider: 'paypal',
    displayName: 'PayPal',
    region: 'INTL',
    category: 'INTERNATIONAL',
    defaultCurrency: 'USD',
    merchantFields: INTL_WALLET_FIELDS(
      'PayPal Email / PayPal.Me',
      'e.g. pay@store.com',
    ),
    buyerInputs: {
      primary: txInput(
        'PayPal Transaction ID',
        'e.g. 5TY12345AB678901C',
        'Found in your PayPal activity details',
      ),
      fallback: FALLBACK_SENDER_INPUT,
    },
  },
  {
    provider: 'payoneer',
    displayName: 'Payoneer',
    region: 'INTL',
    category: 'INTERNATIONAL',
    defaultCurrency: 'USD',
    merchantFields: INTL_WALLET_FIELDS(
      'Payoneer Email',
      'e.g. pay@store.com',
    ),
    buyerInputs: {
      primary: txInput(
        'Payoneer Payment ID',
        'e.g. 482910384',
        'Shown in your Payoneer transfer confirmation',
      ),
      fallback: FALLBACK_SENDER_INPUT,
    },
  },
  {
    provider: 'revolut',
    displayName: 'Revolut',
    region: 'INTL',
    category: 'INTERNATIONAL',
    defaultCurrency: 'EUR',
    merchantFields: INTL_WALLET_FIELDS('Revtag / IBAN', 'e.g. @bilal'),
    buyerInputs: {
      primary: txInput(
        'Revolut Reference / ID',
        'e.g. REV8472910',
        'Shown in your Revolut transfer details',
      ),
      fallback: FALLBACK_SENDER_INPUT,
    },
  },
  {
    provider: 'cashapp',
    displayName: 'Cash App',
    region: 'INTL',
    category: 'INTERNATIONAL',
    defaultCurrency: 'USD',
    merchantFields: INTL_WALLET_FIELDS('$Cashtag', 'e.g. $bilalstore'),
    buyerInputs: {
      primary: txInput(
        'Cash App Identifier',
        'e.g. #A1B2C3D4',
        'Found at the bottom of your Cash App receipt',
      ),
      fallback: FALLBACK_SENDER_INPUT,
    },
  },
  {
    provider: 'venmo',
    displayName: 'Venmo',
    region: 'INTL',
    category: 'INTERNATIONAL',
    defaultCurrency: 'USD',
    merchantFields: INTL_WALLET_FIELDS('Venmo Handle', 'e.g. @bilalstore'),
    buyerInputs: {
      primary: txInput(
        'Venmo Transaction ID',
        'e.g. 384920184726',
        'Found in your Venmo payment details',
      ),
      fallback: FALLBACK_SENDER_INPUT,
    },
  },
  {
    provider: 'gcash',
    displayName: 'GCash',
    region: 'INTL',
    category: 'MOBILE_WALLET',
    defaultCurrency: 'PHP',
    merchantFields: MOBILE_WALLET_FIELDS,
    buyerInputs: {
      primary: txInput(
        'GCash Ref No.',
        'e.g. 9012 345 678901',
        '13-digit Reference Number on your GCash receipt',
      ),
      fallback: FALLBACK_SENDER_INPUT,
    },
  },
  {
    provider: 'bkash',
    displayName: 'bKash',
    region: 'INTL',
    category: 'MOBILE_WALLET',
    defaultCurrency: 'BDT',
    merchantFields: MOBILE_WALLET_FIELDS,
    buyerInputs: {
      primary: txInput(
        'bKash TrxID',
        'e.g. 9K4L7M2N8P',
        '10-character TrxID from your bKash receipt or SMS',
      ),
      fallback: FALLBACK_SENDER_INPUT,
    },
  },
  {
    provider: 'upi',
    displayName: 'UPI (GPay / PhonePe / Paytm)',
    region: 'INTL',
    category: 'INTERNATIONAL',
    defaultCurrency: 'INR',
    merchantFields: INTL_WALLET_FIELDS('UPI ID', 'e.g. store@okaxis'),
    buyerInputs: {
      primary: txInput(
        'UPI UTR / Reference No.',
        'e.g. 412345678901',
        '12-digit UTR number in your UPI app receipt',
      ),
      fallback: FALLBACK_SENDER_INPUT,
    },
  },
  {
    provider: 'binance',
    displayName: 'Binance Pay',
    region: 'INTL',
    category: 'INTERNATIONAL',
    defaultCurrency: 'USDT',
    merchantFields: INTL_WALLET_FIELDS(
      'Binance Pay ID / Email',
      'e.g. 123456789',
    ),
    buyerInputs: {
      primary: txInput(
        'Binance Order / Pay ID',
        'e.g. 28471920456123',
        'Shown on your Binance Pay transfer details',
      ),
      fallback: FALLBACK_SENDER_INPUT,
    },
  },
]

export const WALLET_TEMPLATE_BY_PROVIDER = new Map<string, WalletTemplate>(
  WALLET_TEMPLATES.map((t) => [t.provider, t]),
)
