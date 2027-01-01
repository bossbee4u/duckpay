'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ExternalLink, Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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

const DEFAULT_FOOTER: CheckoutFooterConfig = {
  text: 'Powered by DuckPay · © DuckPay',
  url: '',
}

export default function AdminSettingsPanel({ enabled }: { enabled: boolean }) {
  const { toast } = useToast()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<CheckoutFooterConfig>(DEFAULT_FOOTER)

  const settings = useQuery({
    queryKey: ['admin-system-settings'],
    enabled,
    queryFn: () =>
      httpBrowserClient
        .get<{ checkoutFooter?: CheckoutFooterConfig }>('/admin/settings')
        .then((r) => r.data),
  })

  const current: CheckoutFooterConfig = {
    text: settings.data?.checkoutFooter?.text || DEFAULT_FOOTER.text,
    url: settings.data?.checkoutFooter?.url || '',
  }

  const saveFooter = useUpdateCheckoutFooter()

  const openDialog = () => {
    setDraft({ ...current })
    setOpen(true)
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    saveFooter.mutate(draft, {
      onSuccess: () => {
        setOpen(false)
        toast({
          title: 'Settings saved',
          description: 'Free-plan checkout footer updated.',
        })
      },
      onError: (err) => {
        toast({
          title: 'Save failed',
          description: apiErrorMessage(err),
          variant: 'destructive',
        })
      },
    })
  }

  return (
    <>
      <Card>
        <CardHeader className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
          <div>
            <CardTitle className='text-base'>Free-Plan Checkout Footer</CardTitle>
            <CardDescription>
              Shown on hosted checkouts for Free-plan merchants; hidden on paid
              plans.
            </CardDescription>
          </div>
          <Button
            type='button'
            size='sm'
            variant='outline'
            className='self-start sm:self-auto'
            onClick={openDialog}
          >
            <Pencil className='mr-1.5 h-3.5 w-3.5' />
            Edit
          </Button>
        </CardHeader>
        <CardContent className='divide-y divide-border text-sm'>
          <div className='flex items-center justify-between gap-4 py-3 first:pt-0'>
            <span className='shrink-0 text-muted-foreground'>Footer Text</span>
            <span className='truncate text-right font-medium text-foreground'>
              {current.text}
            </span>
          </div>
          <div className='flex items-center justify-between gap-4 py-3'>
            <span className='shrink-0 text-muted-foreground'>Link URL</span>
            <span className='truncate font-mono text-xs font-medium text-foreground'>
              {current.url || 'Not set'}
            </span>
          </div>
          <div className='pt-3'>
            <div className='rounded-lg border border-border bg-shell/40 px-4 py-2.5 text-center text-xs text-muted-foreground'>
              {current.url.trim() ? (
                <a
                  href={current.url.trim()}
                  target='_blank'
                  rel='noopener noreferrer'
                  className='inline-flex items-center gap-1 underline-offset-4 hover:underline'
                >
                  {current.text}
                  <ExternalLink className='h-3 w-3' />
                </a>
              ) : (
                <span>{current.text}</span>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className='gap-4 p-5 sm:max-w-[460px]'>
          <DialogHeader className='space-y-1'>
            <DialogTitle className='text-base font-semibold'>
              Edit Checkout Footer
            </DialogTitle>
            <DialogDescription className='text-xs'>
              Displayed at the bottom of Free-plan checkout pages.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className='space-y-4'>
            <div className='space-y-1.5'>
              <Label htmlFor='checkout-footer-text' className='text-xs'>
                Footer Text
              </Label>
              <Input
                id='checkout-footer-text'
                maxLength={160}
                placeholder='Powered by DuckPay · © DuckPay'
                className='h-9 text-sm'
                value={draft.text}
                onChange={(e) => setDraft({ ...draft, text: e.target.value })}
              />
            </div>

            <div className='space-y-1.5'>
              <Label htmlFor='checkout-footer-url' className='text-xs'>
                Footer Link URL{' '}
                <span className='font-normal text-muted-foreground'>
                  (optional)
                </span>
              </Label>
              <Input
                id='checkout-footer-url'
                maxLength={300}
                placeholder='https://duckpay-ten.vercel.app'
                className='h-9 font-mono text-xs'
                value={draft.url}
                onChange={(e) => setDraft({ ...draft, url: e.target.value })}
              />
            </div>

            <DialogFooter className='border-t border-border pt-4'>
              <Button
                type='button'
                variant='outline'
                size='sm'
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type='submit'
                size='sm'
                disabled={saveFooter.isPending}
              >
                {saveFooter.isPending ? 'Saving…' : 'Save'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
