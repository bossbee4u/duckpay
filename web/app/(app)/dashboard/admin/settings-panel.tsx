'use client'

import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ExternalLink, Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import { useUpdateCheckoutFooter } from '@/lib/api/duckpay'
import httpBrowserClient from '@/lib/httpBrowserClient'
import { apiErrorMessage } from '@/lib/utils/errorHandler'

interface CheckoutFooterConfig {
  text: string
  url: string
}

export default function AdminSettingsPanel({ enabled }: { enabled: boolean }) {
  const { toast } = useToast()
  const [text, setText] = useState('Powered by DuckPay · © DuckPay')
  const [url, setUrl] = useState('')

  const settings = useQuery({
    queryKey: ['admin-system-settings'],
    enabled,
    queryFn: () =>
      httpBrowserClient
        .get<{ checkoutFooter?: CheckoutFooterConfig }>('/admin/settings')
        .then((r) => r.data),
  })

  useEffect(() => {
    if (settings.data?.checkoutFooter) {
      setText(settings.data.checkoutFooter.text || '')
      setUrl(settings.data.checkoutFooter.url || '')
    }
  }, [settings.data])

  const saveFooter = useUpdateCheckoutFooter()

  const handleSave = () => {
    saveFooter.mutate(
      { text, url },
      {
        onSuccess: () => {
          toast({
            title: 'Settings saved',
            description:
              'Free-plan checkout footer updated across all merchant checkouts.',
          })
        },
        onError: (err) => {
          toast({
            title: 'Save failed',
            description: apiErrorMessage(err),
            variant: 'destructive',
          })
        },
      },
    )
  }

  return (
    <div className='space-y-4'>
      <Card className='max-w-2xl'>
        <CardHeader>
          <CardTitle className='text-base'>Free-Plan Checkout Footer</CardTitle>
          <CardDescription>
            Shown automatically at the bottom of hosted checkouts for merchants
            on the Free plan. Paid plans (Starter, Pro, Enterprise) hide this
            footer automatically.
          </CardDescription>
        </CardHeader>
        <CardContent className='space-y-4'>
          <div className='space-y-1.5'>
            <Label htmlFor='checkout-footer-text'>Footer Text</Label>
            <Input
              id='checkout-footer-text'
              maxLength={160}
              placeholder='Powered by DuckPay · © DuckPay'
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </div>

          <div className='space-y-1.5'>
            <Label htmlFor='checkout-footer-url'>
              Footer Link URL (optional)
            </Label>
            <Input
              id='checkout-footer-url'
              maxLength={300}
              placeholder='https://duckpay-ten.vercel.app'
              className='font-mono text-xs'
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </div>

          <div className='rounded-lg border border-border bg-shell/40 px-4 py-3 text-center text-xs text-muted-foreground'>
            <span className='mr-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground/80'>
              Preview:
            </span>
            {url.trim() ? (
              <a
                href={url.trim()}
                target='_blank'
                rel='noopener noreferrer'
                className='inline-flex items-center gap-1 underline-offset-4 hover:underline'
              >
                {text.trim() || 'Powered by DuckPay · © DuckPay'}
                <ExternalLink className='h-3 w-3' />
              </a>
            ) : (
              <span>{text.trim() || 'Powered by DuckPay · © DuckPay'}</span>
            )}
          </div>

          <Button disabled={saveFooter.isPending} onClick={handleSave}>
            <Save className='mr-1.5 h-3.5 w-3.5' />
            {saveFooter.isPending ? 'Saving…' : 'Save Footer Settings'}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
