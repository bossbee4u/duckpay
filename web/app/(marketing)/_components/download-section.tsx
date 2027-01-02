'use client'

import { useCallback, useEffect, useState } from 'react'
import Image from 'next/image'
import QRCode from 'react-qr-code'
import { Check, Download, RefreshCw } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Brand } from '@/config/brand'

interface AppVersionInfo {
  versionCode: number
  versionName: string
  apkUrl: string
  releaseNotes?: string
  forceUpdate?: boolean
}

const DIRECT_API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL || `${Brand.apiUrl}/api/v1`
)
  .trim()
  .replace(/\/+$/, '')

async function fetchAppVersion(signal?: AbortSignal): Promise<AppVersionInfo | null> {
  const urls = ['/api/app-version', `${DIRECT_API_BASE}/payments/app-version`]
  for (const url of urls) {
    try {
      const res = await fetch(url, { cache: 'no-store', signal })
      if (res.ok) {
        const data = (await res.json()) as AppVersionInfo | null
        if (data && typeof data === 'object') return data
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') throw err
    }
  }
  return null
}

export function DownloadSection() {
  const [versionInfo, setVersionInfo] = useState<AppVersionInfo | null>(null)
  const [loading, setLoading] = useState(true)

  const loadVersion = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const data = await fetchAppVersion(signal)
        if (data?.apkUrl?.trim()) {
          setVersionInfo(data)
          return
        }
        if (data) setVersionInfo(data)
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 1500))
        }
      }
    } catch {
      // Ignore aborts
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void loadVersion(controller.signal)
    return () => controller.abort()
  }, [loadVersion])

  const versionName = versionInfo?.versionName?.trim() || '1.0.0'
  const versionCode = versionInfo?.versionCode ?? 1
  const apkUrl = versionInfo?.apkUrl?.trim() || ''
  const releaseNotes = versionInfo?.releaseNotes?.trim() || ''
  const qrValue = apkUrl || `${Brand.appUrl}/#download`

  return (
    <div className='mx-auto max-w-4xl overflow-hidden rounded-2xl border border-border bg-card shadow-sm'>
      <div className='grid items-center gap-8 p-6 sm:grid-cols-[1fr_auto] sm:p-8'>
        <div className='space-y-4'>
          <div className='flex flex-wrap items-center gap-3'>
            <Image
              src='/images/duckvg-logo.png'
              alt={`${Brand.name} logo`}
              width={44}
              height={44}
              className='h-11 w-11 rounded-xl shadow-xs'
            />
            <h3 className='text-xl font-semibold tracking-tight'>
              {Brand.name} for Android
            </h3>
            <Badge variant='secondary' className='font-normal'>
              Latest · v{versionName}
            </Badge>
          </div>

          <ul className='space-y-2 text-sm text-muted-foreground'>
            <li className='flex items-center gap-2'>
              <Check className='h-4 w-4 shrink-0 text-primary' />
              Updates install directly in-app with live progress bar
            </li>
            <li className='flex items-center gap-2'>
              <Check className='h-4 w-4 shrink-0 text-primary' />
              Zero SMS, Contacts, or Camera permissions required
            </li>
            {releaseNotes ? (
              <li className='flex items-center gap-2'>
                <Check className='h-4 w-4 shrink-0 text-primary' />
                {releaseNotes}
              </li>
            ) : null}
          </ul>

          <div className='pt-1'>
            {apkUrl ? (
              <Button asChild size='lg'>
                <a href={apkUrl} target='_blank' rel='noopener noreferrer'>
                  <Download className='mr-2 h-4 w-4' />
                  Download APK
                </a>
              </Button>
            ) : loading ? (
              <Button size='lg' disabled>
                <Download className='mr-2 h-4 w-4' />
                Loading release…
              </Button>
            ) : (
              <Button size='lg' variant='outline' onClick={() => void loadVersion()}>
                <RefreshCw className='mr-2 h-4 w-4' />
                Retry loading APK
              </Button>
            )}
          </div>
        </div>

        <div className='flex flex-col items-center gap-2'>
          <div className='rounded-xl border border-border bg-white p-3'>
            <QRCode value={qrValue} size={136} />
          </div>
          <p className='text-center text-xs text-muted-foreground'>
            Scan with your
            <br />
            Android phone
          </p>
        </div>
      </div>

      <div className='flex flex-col items-start justify-between gap-3 border-t border-border bg-shell/40 px-6 py-4 sm:flex-row sm:items-center sm:px-8'>
        <div>
          <p className='text-sm font-medium'>
            APK{' '}
            <span className='font-mono text-xs text-muted-foreground'>
              {versionName} (build {versionCode})
            </span>
          </p>
          <p className='text-xs text-muted-foreground'>
            Android 8.0+ · <code className='font-mono'>{Brand.androidPackage}</code>
          </p>
        </div>
        {apkUrl ? (
          <Button asChild variant='outline' size='sm'>
            <a href={apkUrl} target='_blank' rel='noopener noreferrer'>
              <Download className='mr-2 h-3.5 w-3.5' />
              Download APK
            </a>
          </Button>
        ) : loading ? (
          <Button variant='outline' size='sm' disabled>
            <Download className='mr-2 h-3.5 w-3.5' />
            Loading…
          </Button>
        ) : (
          <Button variant='outline' size='sm' onClick={() => void loadVersion()}>
            <RefreshCw className='mr-2 h-3.5 w-3.5' />
            Retry
          </Button>
        )}
      </div>
    </div>
  )
}
