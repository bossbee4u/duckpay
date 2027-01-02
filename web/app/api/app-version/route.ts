import { NextResponse } from 'next/server'
import { Brand } from '@/config/brand'

export const dynamic = 'force-dynamic'

function getApiBaseUrl(): string {
  const raw =
    process.env.CONTAINER_RUNTIME === 'docker'
      ? 'http://textbee-api:3001/api/v1'
      : process.env.NEXT_PUBLIC_API_BASE_URL || `${Brand.apiUrl}/api/v1`
  return raw.trim().replace(/\/+$/, '')
}

export async function GET() {
  const apiBase = getApiBaseUrl()
  try {
    const res = await fetch(`${apiBase}/payments/app-version`, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) {
      return NextResponse.json(
        { error: 'Unable to fetch latest app version' },
        { status: res.status },
      )
    }
    const data = await res.json()
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch {
    return NextResponse.json(
      { error: 'App version service temporarily unavailable' },
      { status: 502 },
    )
  }
}
