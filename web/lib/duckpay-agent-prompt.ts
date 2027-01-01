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
### Automatic Store Alerts (Webhooks)
- Add a POST endpoint (e.g. \`/api/webhooks/duckpay\`) to receive \`checkout.session.completed\` (Hosted Checkout) or \`payment.captured\` (Custom Verify) events.
- Read the **raw request body** and verify the signature header using \`DUCKPAY_WEBHOOK_SECRET\`:
  - Headers: \`${Brand.webhookHeaders.event}\`, \`${Brand.webhookHeaders.timestamp}\`, \`${Brand.webhookHeaders.signature}\` (\`t=<unix>,v1=<hex>\`).
  - Reject requests where \`t\` is older than 300 seconds.
  - Signed payload: \`\${timestamp}.\${rawBody}\` with HMAC-SHA256 and \`DUCKPAY_WEBHOOK_SECRET\`.
  - Compare \`v1\` using constant-time equality (\`crypto.timingSafeEqual\`).
  - Return HTTP \`200\` quickly after idempotently marking the order paid.`
    : ''

  return `You are helping integrate **${Brand.name}** payment verification into this store (${agentLabel}).

### Environment Variables (never hardcode secrets or expose them to the browser)
- \`DUCKPAY_API_BASE_URL=${base}\`
- \`DUCKPAY_API_KEY=<Store API key starting with ${Brand.apiKeyPrefix} from /dashboard/api-key>\`${includeWebhook ? '\n- `DUCKPAY_WEBHOOK_SECRET=<signing secret from /dashboard/api-key>`' : ''}

### Auth Header
Send \`x-api-key: $DUCKPAY_API_KEY\` or \`Authorization: Bearer $DUCKPAY_API_KEY\` from your backend server only.

### Option A — Hosted Checkout (Recommended, zero checkout UI to build)
1. When the customer clicks Pay, your server calls \`POST ${base}/checkout/sessions\` with an \`Idempotency-Key\` header (e.g. \`order-\${orderId}\`) and JSON body:
   \`{ amount, currency: "PKR", orderId, description, metadata: { orderId }, successUrl, cancelUrl }\`.
2. ${Brand.name} returns \`{ sessionId, checkoutUrl, expiresAt }\`. Redirect the customer to \`checkoutUrl\`.
3. On ${Brand.name}'s hosted page, the customer sees the merchant's wallets configured in **Dashboard → Store Checkout**, transfers money, and verifies with Transaction ID (or Sender Name fallback). ${Brand.name} handles 30s auto-retry and atomic double-spend protection automatically.
4. **Never trust the redirect URL alone.** Confirm payment via \`checkout.session.completed\` webhook AND/OR server-side \`GET ${base}/checkout/sessions/:sessionId\` checking \`status === "PAID"\` and \`amount === order.total\`.

### Option B — Custom Checkout Form (Direct Verification API)
If this store keeps its own custom checkout form instead of redirecting:
- Endpoint: \`POST ${base}/payments/verify\` (also supports \`GET\` with query params)
- Rules (returns \`{ verified: boolean, readOnly: true, matchType, transaction }\`):
  1. \`exact_trx_id_amount\`: \`transactionId\` + \`amount\` match.
  2. \`amount_name_time\`: \`amount\` + \`senderName\` + \`date\` (optional \`windowMinutes\`, default \`60\`) or \`from\`/\`to\` ISO timestamps.
- Save \`transaction.txDocId\` uniquely on the order in this store's database so one payment can never fulfill two orders.
${webhookBlock}

### Task
1. Inspect this repository's stack and existing checkout/order model.
2. Prefer **Option A (Hosted Checkout)** unless the store explicitly requires an inline custom Transaction ID form (Option B).
3. Add a server-side ${Brand.name} client using \`DUCKPAY_API_KEY\` (never expose keys in client components).
4. Implement order confirmation using dual-side verification (server status check${includeWebhook ? ' + signed webhook handler' : ''}) and prevent duplicate order fulfillment.
5. Add unit tests covering session creation / verification, mismatch rejection, and duplicate-payment protection.`
}
