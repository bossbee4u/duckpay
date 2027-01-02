export interface ReceiptPngInput {
  storeName: string
  amount: number
  currency: string
  walletLabel: string
  transactionId: string
  senderName?: string | null
  orderId?: string | null
  description?: string | null
  paidAt?: string | null
  footerText?: string | null
}

function formatAmount(amount: number, currency: string): string {
  const code = (currency || 'PKR').toUpperCase()
  const num = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 2,
  }).format(amount)
  return code === 'PKR' ? `Rs. ${num}` : `${code} ${num}`
}

function formatDate(iso?: string | null): string {
  if (!iso) return new Date().toLocaleString()
  try {
    return new Date(iso).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
  } catch {
    return iso
  }
}

/**
 * Renders a crisp 2x high-DPI PNG payment receipt on an offscreen canvas
 * and downloads it directly in the browser.
 */
export function downloadReceiptPng(input: ReceiptPngInput): void {
  const dpr = 2
  const width = 440
  const rows: Array<[string, string]> = [
    ['Store', input.storeName || 'Merchant'],
    ['Wallet', input.walletLabel || 'Wallet'],
    ['Transaction ID', input.transactionId || 'Verified'],
    ...(input.senderName
      ? [['Sender', input.senderName.slice(0, 42)] as [string, string]]
      : []),
    ...(input.orderId ? [['Order Reference', input.orderId] as [string, string]] : []),
    ...(input.description
      ? [['Description', input.description.slice(0, 42)] as [string, string]]
      : []),
    ['Paid At', formatDate(input.paidAt)],
  ]

  const headerHeight = 165
  const rowHeight = 42
  const footerHeight = input.footerText ? 54 : 28
  const height = headerHeight + rows.length * rowHeight + footerHeight + 28

  const canvas = document.createElement('canvas')
  canvas.width = width * dpr
  canvas.height = height * dpr
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.scale(dpr, dpr)

  // Card background
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, width, height)

  // Subtle neutral header band
  ctx.fillStyle = '#FAFAFA'
  ctx.fillRect(0, 0, width, headerHeight)

  // Emerald success checkmark circle
  const cx = width / 2
  const cy = 44
  ctx.beginPath()
  ctx.arc(cx, cy, 22, 0, Math.PI * 2)
  ctx.fillStyle = '#DCFCE7'
  ctx.fill()

  ctx.strokeStyle = '#059669'
  ctx.lineWidth = 2.75
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(cx - 7, cy + 1)
  ctx.lineTo(cx - 2, cy + 6)
  ctx.lineTo(cx + 8, cy - 5)
  ctx.stroke()

  // Title
  ctx.fillStyle = '#059669'
  ctx.font = '600 12px Inter, system-ui, -apple-system, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('PAYMENT CONFIRMED', cx, 88)

  // Amount
  ctx.fillStyle = '#09090B'
  ctx.font = '700 28px Inter, system-ui, -apple-system, sans-serif'
  ctx.fillText(formatAmount(input.amount, input.currency), cx, 126)

  // Store subtitle
  ctx.fillStyle = '#71717A'
  ctx.font = '500 12px Inter, system-ui, -apple-system, sans-serif'
  ctx.fillText(input.storeName || 'Merchant', cx, 148)

  // Header divider
  ctx.strokeStyle = '#E4E4E7'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(0, headerHeight)
  ctx.lineTo(width, headerHeight)
  ctx.stroke()

  // Details rows
  let y = headerHeight + 16
  for (let i = 0; i < rows.length; i++) {
    const [label, value] = rows[i]
    ctx.textAlign = 'left'
    ctx.fillStyle = '#71717A'
    ctx.font = '500 12px Inter, system-ui, -apple-system, sans-serif'
    ctx.fillText(label, 28, y + 24)

    ctx.textAlign = 'right'
    ctx.fillStyle = '#09090B'
    ctx.font =
      label === 'Transaction ID'
        ? '600 12px ui-monospace, SFMono-Regular, Menlo, monospace'
        : '600 12px Inter, system-ui, -apple-system, sans-serif'
    ctx.fillText(value, width - 28, y + 24)

    if (i < rows.length - 1) {
      ctx.strokeStyle = '#F4F4F5'
      ctx.beginPath()
      ctx.moveTo(28, y + rowHeight)
      ctx.lineTo(width - 28, y + rowHeight)
      ctx.stroke()
    }
    y += rowHeight
  }

  // Optional Free-plan footer
  if (input.footerText) {
    ctx.strokeStyle = '#E7E5E4'
    ctx.beginPath()
    ctx.moveTo(0, height - footerHeight)
    ctx.lineTo(width, height - footerHeight)
    ctx.stroke()

    ctx.textAlign = 'center'
    ctx.fillStyle = '#78716C'
    ctx.font = '500 11px Inter, system-ui, -apple-system, sans-serif'
    ctx.fillText(input.footerText, width / 2, height - footerHeight / 2 + 4)
  }

  const ref = (input.orderId || input.transactionId || 'payment')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 32)
  const link = document.createElement('a')
  link.download = `duckvg-receipt-${ref || 'confirmed'}.png`
  link.href = canvas.toDataURL('image/png')
  link.click()
}
