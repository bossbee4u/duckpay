import { Brand } from '@/config/brand'

export type AgentPresetId =
  | 'antigravity'
  | 'cursor'
  | 'claude-code'
  | 'codex'
  | 'generic'

export const AGENT_PRESETS: ReadonlyArray<{ id: AgentPresetId; label: string }> = [
  { id: 'antigravity', label: 'Antigravity' },
  { id: 'cursor', label: 'Cursor' },
  { id: 'claude-code', label: 'Claude Code' },
  { id: 'codex', label: 'Codex' },
  { id: 'generic', label: 'Other Agent' },
]

export function buildAgentSetupPrompt({
  agent,
  apiBaseUrl,
  includeWebhook = true,
}: {
  agent: AgentPresetId
  apiBaseUrl?: string
  includeWebhook?: boolean
}): string {
  const base =
    apiBaseUrl ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    `${Brand.apiUrl}/api/v1`

  const agentLabel =
    AGENT_PRESETS.find((p) => p.id === agent)?.label ?? 'Coding Agent'

  const webhookBlock = includeWebhook
    ? `
### Optional Automatic Store Alerts
- Add a POST endpoint (e.g. \`/api/webhooks/duckpay\`) to receive \`payment.captured\` events when money arrives on the merchant's phone.
- Read the **raw request body** and verify the signature header using \`DUCKPAY_WEBHOOK_SECRET\`:
  - Headers: \`${Brand.webhookHeaders.event}\`, \`${Brand.webhookHeaders.timestamp}\`, \`${Brand.webhookHeaders.signature}\` (\`t=<unix>,v1=<hex>\`).
  - Signed payload: \`\${timestamp}.\${rawBody}\` with SHA-256 and \`DUCKPAY_WEBHOOK_SECRET\`.
  - Compare \`v1\` using constant-time equality (\`crypto.timingSafeEqual\`).
  - Return HTTP \`200\` quickly after updating the order if not already marked paid.`
    : ''

  return `You are helping integrate **${Brand.name}** payment confirmation into this store (${agentLabel}).

### Environment Variables (never hardcode secrets)
- \`DUCKPAY_API_BASE_URL=${base}\`
- \`DUCKPAY_API_KEY=<read-only ${Brand.apiKeyPrefix}* key from /dashboard/api-key>\`${includeWebhook ? '\n- `DUCKPAY_WEBHOOK_SECRET=<signing secret from /dashboard/api-key>`' : ''}

### How ${Brand.name} Works
${Brand.name} captures incoming Pakistani wallet and bank payment notifications (Easypaisa, JazzCash, SadaPay, NayaPay, HBL, MCB, Alfalah, Meezan) from the merchant's Android phone. Customers send money directly to the merchant's own account, then enter their Transaction ID on checkout. Verification is **read-only** — save \`transaction.txDocId\` uniquely on the order in **this store's own database** so one payment can never be used twice.

- Endpoint: \`POST ${base}/payments/verify\` (also supports \`GET\` with query params)
- Auth header: \`x-api-key: $DUCKPAY_API_KEY\`
- Verification rules (returns \`{ verified: boolean, readOnly: true, matchType, transaction }\`):
  1. \`exact_trx_id_amount\`: \`transactionId\` + \`amount\` match.
  2. \`amount_name_time\`: \`amount\` + \`senderName\` + \`date\` (with optional \`windowMinutes\`, default \`60\`) or \`from\`/\`to\` ISO timestamps match — handles cases where sender and receiver wallet apps show different Transaction IDs.
- Additional read-only lookup: \`GET ${base}/payments/store/transactions?provider=&search=&page=1&limit=20\`
${webhookBlock}

### Task
1. Inspect this repository's stack and existing checkout/order model.
2. Add or update the checkout UI so customers see the merchant's wallet/bank account details and a clear form to enter their Transaction ID (and optional sender name) after paying.
3. Add a server-side ${Brand.name} check helper using \`DUCKPAY_API_KEY\` (never expose keys to the browser).
4. On order payment confirmation, verify against \`POST /payments/verify\` using \`transactionId\` + \`amount\` (and pass \`senderName\` + \`date\` as fallback when available).
5. Record the matched \`transaction.txDocId\` uniquely on the order in this store's database so one payment cannot fulfill two orders.
6. ${includeWebhook ? 'Add the automatic payment alert endpoint and skip duplicates using `txDocId`.' : 'Keep verification read-only via the verify endpoint.'}
7. Add tests for: verified by Transaction ID + amount, verified by amount + sender name + date fallback, rejected mismatch, and duplicate order prevention.`
}
