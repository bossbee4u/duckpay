'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import QRCode from 'react-qr-code'
import { Check, Download } from 'lucide-react'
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

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL || `${Brand.apiUrl}/api/v1`

export function DownloadSection() {
  const [versionInfo, setVersionInfo] = useState<AppVersionInfo | null>(null)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    fetch(`${API_BASE}/payments/app-version`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AppVersionInfo | null) => {
        if (data) setVersionInfo(data)
      })
      .catch(() => {
        // Leave null if API is temporarily unreachable
      })
      .finally(() => setLoaded(true))
    return () => controller.abort()
  }, [])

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
            <div className='flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-shell'>
              <Image
                src='/images/logo.png'
                alt={`${Brand.name} logo`}
                width={26}
                height={26}
                className='h-6.5 w-6.5 rounded-full bg-white'
              />
            </div>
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
            ) : (
              <Button size='lg' disabled>
                <Download className='mr-2 h-4 w-4' />
                {loaded ? 'Download APK' : 'Loading release…'}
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
        ) : (
          <Button variant='outline' size='sm' disabled>
            <Download className='mr-2 h-3.5 w-3.5' />
            Download APK
          </Button>
        )}
      </div>
    </div>
  )
}
