export interface ParserRuleDefinition {
  provider: string
  displayName: string
  packageName: string
  amountPatterns: string[]
  txIdPatterns: string[]
  senderPatterns: string[]
  enabled: boolean
  priority: number
}

const COMMON_AMOUNT_PATTERNS = [
  '(?:Rs\\.?|PKR)\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)',
  'amount\\s*(?:of\\s*)?(?:Rs\\.?|PKR)?\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)',
]

const COMMON_TX_ID_PATTERNS = [
  '(?:TRX\\s*ID|TID|TxID|Transaction\\s*ID|Ref(?:erence)?\\s*(?:No\\.?|ID|#)?|STAN)[:\\s#-]*([A-Za-z0-9-]{4,32})',
  'ID[:\\s#-]+([0-9]{6,20})',
]

const COMMON_SENDER_PATTERNS = [
  'from\\s+([A-Za-z][A-Za-z0-9 ._-]{1,50}?)(?:\\s+(?:on|at|with|via|trx|tid|txid|ref|id)\\b|[.,!]|$)',
  'by\\s+([A-Za-z][A-Za-z0-9 ._-]{1,50}?)(?:\\s+(?:on|at|with|via|trx|tid|txid|ref|id)\\b|[.,!]|$)',
]

export const DEFAULT_PARSER_RULES: ReadonlyArray<ParserRuleDefinition> = [
  {
    provider: 'easypaisa',
    displayName: 'Easypaisa',
    packageName: 'pk.com.telenor.phoenix',
    amountPatterns: [
      '(?:received|credited)\\s+(?:Rs\\.?|PKR)\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)',
      ...COMMON_AMOUNT_PATTERNS,
    ],
    txIdPatterns: [
      '(?:Trx\\s*ID|TID)[:\\s#-]*([A-Za-z0-9]{5,24})',
      ...COMMON_TX_ID_PATTERNS,
    ],
    senderPatterns: [...COMMON_SENDER_PATTERNS],
    enabled: true,
    priority: 100,
  },
  {
    provider: 'jazzcash',
    displayName: 'JazzCash',
    packageName: 'com.techlogix.mobilinkcustomer',
    amountPatterns: [
      '(?:Rs\\.?|PKR)\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)\\s+(?:received|credited|transferred)',
      ...COMMON_AMOUNT_PATTERNS,
    ],
    txIdPatterns: [
      '(?:TID|TxID|Transaction\\s*ID)[:\\s#-]*([A-Za-z0-9]{5,24})',
      ...COMMON_TX_ID_PATTERNS,
    ],
    senderPatterns: [...COMMON_SENDER_PATTERNS],
    enabled: true,
    priority: 95,
  },
  {
    provider: 'sadapay',
    displayName: 'SadaPay',
    packageName: 'com.sadapay.app',
    amountPatterns: [
      '(?:PKR|Rs\\.?)\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)',
      ...COMMON_AMOUNT_PATTERNS,
    ],
    txIdPatterns: [...COMMON_TX_ID_PATTERNS],
    senderPatterns: [...COMMON_SENDER_PATTERNS],
    enabled: true,
    priority: 90,
  },
  {
    provider: 'nayapay',
    displayName: 'NayaPay',
    packageName: 'com.nayapay.app',
    amountPatterns: [
      '(?:PKR|Rs\\.?)\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)',
      ...COMMON_AMOUNT_PATTERNS,
    ],
    txIdPatterns: [...COMMON_TX_ID_PATTERNS],
    senderPatterns: [...COMMON_SENDER_PATTERNS],
    enabled: true,
    priority: 85,
  },
  {
    provider: 'hbl',
    displayName: 'HBL',
    packageName: 'com.hbl.mobilebanking',
    amountPatterns: [...COMMON_AMOUNT_PATTERNS],
    txIdPatterns: [...COMMON_TX_ID_PATTERNS],
    senderPatterns: [...COMMON_SENDER_PATTERNS],
    enabled: true,
    priority: 80,
  },
  {
    provider: 'mcb',
    displayName: 'MCB',
    packageName: 'com.mcb.mobilebanking',
    amountPatterns: [...COMMON_AMOUNT_PATTERNS],
    txIdPatterns: [...COMMON_TX_ID_PATTERNS],
    senderPatterns: [...COMMON_SENDER_PATTERNS],
    enabled: true,
    priority: 75,
  },
  {
    provider: 'alfalah',
    displayName: 'Bank Alfalah',
    packageName: 'com.bankalfalah.alfa',
    amountPatterns: [...COMMON_AMOUNT_PATTERNS],
    txIdPatterns: [...COMMON_TX_ID_PATTERNS],
    senderPatterns: [...COMMON_SENDER_PATTERNS],
    enabled: true,
    priority: 70,
  },
  {
    provider: 'meezan',
    displayName: 'Meezan Bank',
    packageName: 'com.softech.shajar',
    amountPatterns: [...COMMON_AMOUNT_PATTERNS],
    txIdPatterns: [...COMMON_TX_ID_PATTERNS],
    senderPatterns: [...COMMON_SENDER_PATTERNS],
    enabled: true,
    priority: 65,
  },
]
