'use client'

import {
  forwardRef,
  useEffect,
  useId,
  useImperativeHandle,
  useState,
  type FormEvent,
} from 'react'
import Link from 'next/link'
import QRCode from 'react-qr-code'
import { Download, RefreshCw } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Routes } from '@/config/routes'
import { Brand } from '@/config/brand'
import { useGenerateApiKey } from '@/lib/api'
import { useAppVersion } from '@/lib/api/duckpay'
import { cn } from '@/lib/utils'
import {
  BAD_CODE_TEXT,
  CODE_LENGTH,
  normalizeCode,
  openLinkPage,
  storeTypedCode,
  type AddDeviceTab,
} from '@/lib/device-link'
import CodeInput, { incompleteCodeButtonClass } from '@/components/shared/code-input'

export type ReconnectTarget = { id: string; name: string }

export type AddDeviceHandle = {
  open: (target?: ReconnectTarget) => void
}

const AddDeviceDialog = forwardRef<AddDeviceHandle>(function AddDeviceDialog(
  _props,
  ref
) {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<AddDeviceTab>('code')
  const [target, setTarget] = useState<ReconnectTarget | null>(null)

  useImperativeHandle(
    ref,
    () => ({
      open: (next?: ReconnectTarget) => {
        setTarget(next ?? null)
        setTab('code')
        setOpen(true)
      },
    }),
    []
  )

  const onOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen)
    if (!nextOpen) {
      setTarget(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='gap-4 p-5 sm:max-w-[400px]'>
        <DialogHeader className='space-y-0'>
          <DialogTitle className='break-words text-base font-semibold [overflow-wrap:anywhere]'>
            {target ? `Reconnect ${target.name}` : 'Link Device'}
          </DialogTitle>
          <DialogDescription className='sr-only'>
            Pair your Android phone using a code or QR scan.
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v === 'key' ? 'key' : 'code')}
        >
          <TabsList className='grid w-full grid-cols-2'>
            <TabsTrigger value='code'>Code</TabsTrigger>
            <TabsTrigger value='key'>QR Code</TabsTrigger>
          </TabsList>

          <TabsContent value='code' className='mt-4'>
            <CodeTab target={target} />
          </TabsContent>

          <TabsContent value='key' className='mt-4'>
            <QrTab active={open && tab === 'key'} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
})

function QrTab({ active }: { active: boolean }) {
  const {
    mutate: generatePairingCode,
    data,
    isPending,
    isError,
    reset,
  } = useGenerateApiKey()

  const rawKey = data?.data
  const apiBaseUrl =
    process.env.NEXT_PUBLIC_API_BASE_URL || `${Brand.apiUrl}/api/v1`
  const qrPayload = rawKey
    ? JSON.stringify({ v: 1, url: apiBaseUrl, key: rawKey })
    : null

  useEffect(() => {
    if (active && !rawKey && !isPending && !isError) {
      generatePairingCode(undefined)
    }
  }, [active, rawKey, isPending, isError, generatePairingCode])

  const handleRefresh = () => {
    reset()
    generatePairingCode(undefined)
  }

  return (
    <div className='space-y-4'>
      <div className='flex min-h-[196px] flex-col items-center justify-center rounded-xl border border-border bg-white p-4'>
        {isPending ? (
          <Spinner size='sm' />
        ) : qrPayload ? (
          <QRCode value={qrPayload} size={160} />
        ) : (
          <Button type='button' variant='outline' size='sm' onClick={handleRefresh}>
            Try again
          </Button>
        )}
      </div>

      <p className='text-center text-xs text-muted-foreground'>
        Scan with the DuckPay Android app.
      </p>

      <div className='flex items-center justify-between gap-2 border-t border-border pt-4'>
        <GetAppButton />
        <Button
          type='button'
          variant='outline'
          size='sm'
          onClick={handleRefresh}
          disabled={isPending}
        >
          <RefreshCw className={cn('mr-1.5 h-3.5 w-3.5', isPending && 'animate-spin')} />
          Refresh
        </Button>
      </div>
    </div>
  )
}

function CodeTab({ target }: { target: ReconnectTarget | null }) {
  const [chars, setChars] = useState('')
  const [bad, setBad] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const inputId = useId()
  const errorId = useId()
  const complete = chars.length === CODE_LENGTH

  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setLeaving(false)
    }
    window.addEventListener('pageshow', onPageShow)
    return () => window.removeEventListener('pageshow', onPageShow)
  }, [])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (leaving) return
    const code = normalizeCode(chars)
    if (!code) {
      setBad(true)
      return
    }
    setLeaving(true)
    storeTypedCode(code)
    openLinkPage(target?.id)
  }

  return (
    <form
      onSubmit={submit}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return
        if (event.key === 'Enter' && !complete && !leaving) {
          event.preventDefault()
          setBad(true)
        }
      }}
      noValidate
      className='space-y-4'
    >
      <div className='space-y-2.5'>
        <p className='text-xs text-muted-foreground'>
          Enter the 6-character code from the DuckPay app.
        </p>
        <CodeInput
          id={inputId}
          chars={chars}
          acceptLinks={false}
          onChars={(next) => {
            setChars(next)
            setBad(false)
          }}
          invalid={bad}
          describedBy={bad ? errorId : undefined}
          readOnly={leaving}
        />
        {bad && (
          <p id={errorId} role='alert' className='text-xs text-destructive'>
            {BAD_CODE_TEXT}
          </p>
        )}
      </div>

      <div className='flex items-center justify-between gap-2 border-t border-border pt-4'>
        <GetAppButton />
        <Button
          type='submit'
          size='sm'
          className={cn(!complete && incompleteCodeButtonClass)}
          disabled={!complete || leaving}
          aria-busy={leaving}
        >
          Link Device
        </Button>
      </div>
    </form>
  )
}

function GetAppButton() {
  const { data } = useAppVersion()
  const apkUrl = data?.apkUrl?.trim()

  if (apkUrl) {
    return (
      <Button asChild variant='ghost' size='sm'>
        <a href={apkUrl} target='_blank' rel='noopener noreferrer'>
          <Download className='mr-1.5 h-3.5 w-3.5' />
          Get app
        </a>
      </Button>
    )
  }

  return (
    <Button asChild variant='ghost' size='sm'>
      <Link href={Routes.downloadAndroidApp}>
        <Download className='mr-1.5 h-3.5 w-3.5' />
        Get app
      </Link>
    </Button>
  )
}

export default AddDeviceDialog
