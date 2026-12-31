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
import { Label } from '@/components/ui/label'
import { Spinner } from '@/components/ui/spinner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Routes } from '@/config/routes'
import { Brand } from '@/config/brand'
import { useGenerateApiKey } from '@/lib/api'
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
      <DialogContent className='max-h-[90vh] gap-4 overflow-y-auto p-5 sm:max-w-[440px]'>
        <DialogHeader className='space-y-1'>
          <DialogTitle className='break-words text-base font-semibold [overflow-wrap:anywhere]'>
            {target ? `Reconnect ${target.name}` : 'Link Android Device'}
          </DialogTitle>
          <DialogDescription className='text-xs'>
            Pair your phone using a code from the DuckPay app or scan a QR code.
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v === 'key' ? 'key' : 'code')}
        >
          <TabsList className='grid w-full grid-cols-2'>
            <TabsTrigger value='code'>Enter code</TabsTrigger>
            <TabsTrigger value='key'>Scan QR code</TabsTrigger>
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
      <div className='flex min-h-[188px] flex-col items-center justify-center rounded-lg border border-border bg-white p-4'>
        {isPending ? (
          <div className='flex flex-col items-center gap-2 text-xs text-muted-foreground'>
            <Spinner size='sm' />
            <span>Generating QR code…</span>
          </div>
        ) : qrPayload ? (
          <QRCode value={qrPayload} size={156} />
        ) : (
          <div className='flex flex-col items-center gap-2 text-center text-xs text-muted-foreground'>
            <p>Could not generate QR code.</p>
            <Button type='button' variant='outline' size='sm' onClick={handleRefresh}>
              Try again
            </Button>
          </div>
        )}
      </div>

      <ol className='list-decimal space-y-1.5 pl-5 text-xs text-muted-foreground'>
        <li>Open the DuckPay app on your Android device.</li>
        <li>Allow Notification Access if prompted.</li>
        <li>Tap <strong>Scan QR code</strong> and point your camera here.</li>
      </ol>

      <div className='flex items-center justify-between gap-2 border-t border-border pt-3'>
        <Button asChild variant='ghost' size='sm'>
          <Link href={Routes.downloadAndroidApp}>
            <Download className='mr-1.5 h-3.5 w-3.5' />
            Get app
          </Link>
        </Button>
        <Button
          type='button'
          variant='outline'
          size='sm'
          onClick={handleRefresh}
          disabled={isPending}
        >
          <RefreshCw className={cn('mr-1.5 h-3.5 w-3.5', isPending && 'animate-spin')} />
          Refresh QR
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
    <div className='space-y-4'>
      <ol className='list-decimal space-y-2 pl-5 text-sm text-muted-foreground'>
        {target ? (
          <li>
            Open DuckPay on <strong>{target.name}</strong> and tap{' '}
            <strong>Reconnect</strong>.
          </li>
        ) : (
          <>
            <li>
              Install the{' '}
              <Link
                href={Routes.downloadAndroidApp}
                className='font-medium text-primary underline-offset-4 hover:underline'
              >
                DuckPay Android app
              </Link>{' '}
              and allow Notification Access.
            </li>
            <li>Open the app and tap <strong>Link device</strong>.</li>
          </>
        )}
        <li>Enter the 6-character code shown on your phone below.</li>
      </ol>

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
        className='space-y-2'
      >
        <Label htmlFor={inputId} className='text-xs'>
          Pairing code
        </Label>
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

        <div className='flex items-center justify-end gap-2 border-t border-border pt-3'>
          <Button
            type='submit'
            size='sm'
            className={cn('w-full', !complete && incompleteCodeButtonClass)}
            disabled={!complete || leaving}
            aria-busy={leaving}
          >
            Link Device
          </Button>
        </div>
      </form>
    </div>
  )
}

export default AddDeviceDialog
