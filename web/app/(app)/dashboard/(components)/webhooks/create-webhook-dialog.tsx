'use client'

import { useEffect } from 'react'
import { RefreshCw, Check } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { CopyButton } from '@/components/shared/copy-button'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import * as z from 'zod'
import { v4 as uuidv4 } from 'uuid'
import { WEBHOOK_EVENTS } from '@/lib/constants'
import { useToast } from '@/hooks/use-toast'
import { useCreateWebhook } from '@/lib/api'
import { apiErrorMessage } from '@/lib/utils/errorHandler'
import { cn } from '@/lib/utils'
import { WebhookDeviceField } from './webhook-device-field'

const PAYMENT_EVENTS = [
  WEBHOOK_EVENTS.PAYMENT_CAPTURED,
  WEBHOOK_EVENTS.CHECKOUT_SESSION_COMPLETED,
  WEBHOOK_EVENTS.PAYMENT_TEST,
] as const

const formSchema = z.object({
  name: z
    .string()
    .max(64, { message: 'Max 64 characters' })
    .optional(),
  deliveryUrl: z.string().url({ message: 'Enter a valid HTTPS URL' }),
  events: z.array(z.string()).min(1, { message: 'Select at least one event' }),
  deviceIds: z.array(z.string()),
  isActive: z.boolean().default(true),
  signingSecret: z
    .string()
    .min(20, { message: 'Minimum 20 characters' }),
})

type WebhookFormInput = z.input<typeof formSchema>
type WebhookFormValues = z.output<typeof formSchema>

interface CreateWebhookDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function CreateWebhookDialog({
  open,
  onOpenChange,
}: CreateWebhookDialogProps) {
  const { toast } = useToast()

  const buildDefaults = (): WebhookFormInput => ({
    name: '',
    deliveryUrl: '',
    events: [WEBHOOK_EVENTS.PAYMENT_CAPTURED],
    deviceIds: [],
    isActive: true,
    signingSecret: uuidv4(),
  })

  const form = useForm<WebhookFormInput, unknown, WebhookFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: buildDefaults(),
  })

  useEffect(() => {
    if (open) form.reset(buildDefaults())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const createWebhookMutation = useCreateWebhook()

  const onSubmit = (values: WebhookFormValues) => {
    const payload = {
      ...values,
      name: values.name?.trim() ? values.name.trim() : undefined,
    }
    createWebhookMutation.mutate(payload, {
      onSuccess: () => {
        toast({
          title: 'Webhook created',
          description: 'Signed payment events will be sent to your URL.',
        })
        onOpenChange(false)
        form.reset(buildDefaults())
      },
      onError: (error) => {
        toast({
          title: 'Error',
          description: apiErrorMessage(error) || 'Failed to create webhook',
          variant: 'destructive',
        })
      },
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='gap-4 p-5 sm:max-w-[460px]'>
        <DialogHeader className='space-y-1'>
          <DialogTitle className='text-base font-semibold'>
            Create Webhook
          </DialogTitle>
          <DialogDescription className='text-xs'>
            POST signed payment events to your store endpoint.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className='space-y-4'>
            <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
              <FormField
                control={form.control}
                name='name'
                render={({ field }) => (
                  <FormItem className='space-y-1.5'>
                    <FormLabel className='text-xs'>Name (optional)</FormLabel>
                    <FormControl>
                      <Input
                        placeholder='e.g. My Store'
                        className='h-9 text-sm'
                        {...field}
                        value={field.value ?? ''}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <WebhookDeviceField control={form.control} name='deviceIds' />
            </div>

            <FormField
              control={form.control}
              name='deliveryUrl'
              render={({ field }) => (
                <FormItem className='space-y-1.5'>
                  <FormLabel className='text-xs'>Delivery URL</FormLabel>
                  <FormControl>
                    <Input
                      placeholder='https://yourstore.com/api/webhooks/duckpay'
                      className='h-9 font-mono text-xs'
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='signingSecret'
              render={({ field }) => (
                <FormItem className='space-y-1.5'>
                  <FormLabel className='text-xs'>Signing Secret</FormLabel>
                  <FormControl>
                    <div className='flex items-center gap-1.5'>
                      <Input
                        {...field}
                        type='text'
                        className='h-9 font-mono text-xs'
                      />
                      <CopyButton value={field.value ?? ''} label='Signing secret' />
                      <Button
                        type='button'
                        variant='outline'
                        size='icon'
                        className='h-9 w-9 shrink-0 max-sm:h-11 max-sm:w-11 max-sm:rounded-xl'
                        title='Generate new secret'
                        aria-label='Generate new secret'
                        onClick={() => field.onChange(uuidv4())}
                      >
                        <RefreshCw className='h-3.5 w-3.5' />
                      </Button>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='events'
              render={({ field }) => (
                <FormItem className='space-y-1.5'>
                  <FormLabel className='text-xs'>Events</FormLabel>
                  <div className='flex flex-wrap gap-2'>
                    {PAYMENT_EVENTS.map((event) => {
                      const selected = field.value?.includes(event) ?? false
                      return (
                        <button
                          key={event}
                          type='button'
                          aria-pressed={selected}
                          onClick={() => {
                            const current = field.value || []
                            field.onChange(
                              selected
                                ? current.filter((v) => v !== event)
                                : [...current, event]
                            )
                          }}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-xs transition-colors',
                            selected
                              ? 'border-primary bg-primary/10 text-primary'
                              : 'border-border bg-background text-muted-foreground hover:text-foreground'
                          )}
                        >
                          {selected && <Check className='h-3 w-3' />}
                          {event}
                        </button>
                      )
                    })}
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter className='border-t border-border pt-4'>
              <Button
                type='button'
                variant='outline'
                size='sm'
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button
                type='submit'
                size='sm'
                disabled={createWebhookMutation.isPending}
              >
                {createWebhookMutation.isPending
                  ? 'Creating…'
                  : 'Create Webhook'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
