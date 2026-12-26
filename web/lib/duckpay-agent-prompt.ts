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
### Optional Dual-Side Webhook Verification
- Add a POST webhook handler endpoint (e.g. \`/api/webhooks/duckpay\`) to receive \`payment.captured\` events.
- Read the **raw request body** and verify HMAC-SHA256 using \`DUCKPAY_WEBHOOK_SECRET\`:
  - Headers: \`${Brand.webhookHeaders.event}\`, \`${Brand.webhookHeaders.timestamp}\`, \`${Brand.webhookHeaders.signature}\` (\`t=<unix>,v1=<hex>\`).
  - Signed payload: \`\${timestamp}.\${rawBody}\`.
  - Compare \`v1\` using constant-time equality (\`crypto.timingSafeEqual\`).
  - Return HTTP \`200\` quickly after updating the order if not already marked paid.`
    : ''

  return `You are helping integrate **${Brand.name}** payment verification into this store backend (${agentLabel}).

### Environment Variables (never hardcode secrets)
- \`DUCKPAY_API_BASE_URL=${base}\`
- \`DUCKPAY_API_KEY=<read-only dp_live_sec_* key from /dashboard/account/billing>\`${includeWebhook ? '\n- `DUCKPAY_WEBHOOK_SECRET=<signing secret from /dashboard/webhooks>`' : ''}

### Strictly Read-Only Verification API
${Brand.name} stores captured Pakistani wallet/bank payment notifications (Easypaisa, JazzCash, SadaPay, NayaPay, HBL, MCB, Alfalah, Meezan). Verification is **read-only** — track used/claimed transaction IDs inside **this store's own database** to prevent double-spend.

- Endpoint: \`POST ${base}/payments/verify\` (also supports \`GET\` with query params)
- Auth header: \`x-api-key: $DUCKPAY_API_KEY\`
- Verification rules (returns \`{ verified: boolean, readOnly: true, matchType, transaction }\`):
  1. \`exact_trx_id_amount\`: \`transactionId\` + \`amount\` match.
  2. \`amount_name_time\`: \`amount\` + \`senderName\` + \`date\` (with optional \`windowMinutes\`, default \`60\`) or \`from\`/\`to\` ISO timestamps match — handles cases where sender and receiver wallet apps generate different TxIDs.
- Additional read-only lookup: \`GET ${base}/payments/store/transactions?provider=&search=&page=1&limit=20\`
${webhookBlock}

### Task
1. Inspect this repository's stack and existing checkout/order model.
2. Add a server-side DuckPay verification helper using \`DUCKPAY_API_KEY\` (never expose keys to the browser).
3. On order payment confirmation, verify against \`POST /payments/verify\` using \`transactionId\` + \`amount\` (and pass \`senderName\` + \`date\` as fallback when available).
4. Record the matched \`transaction.txDocId\` uniquely on the order in this store's database so one payment cannot fulfill two orders.
5. ${includeWebhook ? 'Add the HMAC-SHA256 webhook endpoint and deduplicate by `txDocId`.' : 'Keep verification read-only via the API.'}
6. Add tests for: verified by TxID+amount, verified by amount+senderName+date fallback, rejected mismatch, and duplicate order prevention.`
}
