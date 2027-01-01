'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import httpBrowserClient from '@/lib/httpBrowserClient'
import { ApiEndpoints } from '@/config/api'
import { useMutation } from '@tanstack/react-query'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useTurnstile } from '@/lib/turnstile'
import { useCurrentUser } from '@/lib/api'

export default function DeleteAccountForm() {
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [deleteConfirmEmail, setDeleteConfirmEmail] = useState('')
  const [deleteReason, setDeleteReason] = useState('')
  const [turnstileError, setTurnstileError] = useState<string | null>(null)
  const { toast } = useToast()

  const { data: currentUser } = useCurrentUser()

  const {
    containerRef: turnstileRef,
    token: turnstileToken,
    error: turnstileHookError,
  } = useTurnstile({
    siteKey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
  })

  useEffect(() => {
    if (turnstileToken) {
      setTurnstileError(null)
    }
  }, [turnstileToken])

  useEffect(() => {
    if (turnstileHookError) {
      setTurnstileError(turnstileHookError)
    }
  }, [turnstileHookError])

  const handleDeleteAccount = () => {
    if (deleteConfirmEmail !== currentUser?.email) {
      toast({
        title: 'Please enter your correct email address',
      })
      return
    } else if (deleteReason.length < 4) {
      toast({
        title: 'Please enter a reason for deletion',
      })
      return
    } else if (!turnstileToken) {
      setTurnstileError('Please complete the bot verification')
      return
    }
    requestAccountDeletion()
  }

  const {
    mutate: requestAccountDeletion,
    isPending: isRequestingAccountDeletion,
    error: requestAccountDeletionError,
    isSuccess: isRequestAccountDeletionSuccess,
  } = useMutation({
    mutationFn: () =>
      httpBrowserClient.post(ApiEndpoints.support.requestAccountDeletion(), {
        message: deleteReason,
        turnstileToken,
      }),
    onSuccess: () => {
      toast({
        title: 'Account deletion request submitted',
      })
      setIsDeleteDialogOpen(false)
    },
    onError: () => {
      toast({
        title: 'Failed to submit account deletion request',
      })
    },
  })

  return (
    <>
      <p className='text-sm text-muted-foreground mb-6'>
        Once you delete your account, there is no going back. This action
        permanently removes all your data, cancels subscriptions, and revokes
        access to all services.
      </p>

      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <Button
          variant='destructive'
          className='w-full'
          onClick={() => setIsDeleteDialogOpen(true)}
        >
          <AlertTriangle className='mr-2 h-4 w-4' />
          Delete Account
        </Button>
        <DialogContent className='gap-4 p-5 sm:max-w-[460px]'>
          <DialogHeader className='space-y-1'>
            <DialogTitle className='flex items-center gap-2 text-base font-semibold'>
              <AlertTriangle className='h-4 w-4 text-destructive' />
              Delete Account
            </DialogTitle>
            {/* Description holds prose only. The form controls used to live
                inside it, and Radix points the dialog's aria-describedby here,
                so opening the dialog read the labels, placeholders and all
                back as one long description string. */}
            <DialogDescription className='pt-2 text-xs'>
              <p className='mb-2'>
                Are you sure you want to delete your account? This action:
              </p>
              <ul className='list-inside list-disc space-y-1'>
                <li>Cannot be undone</li>
                <li>Will permanently delete all your data</li>
                <li>Will cancel all active subscriptions</li>
                <li>Will remove access to all services</li>
              </ul>
            </DialogDescription>
          </DialogHeader>

          <div className='space-y-3'>
            <div className='space-y-1.5'>
              <Label htmlFor='deleteReason' className='text-xs'>
                Reason for deletion
              </Label>
              {/* htmlFor pointed at an id this field never had, so the label
                  was decorative and the textarea was announced unlabelled. */}
              <Textarea
                id='deleteReason'
                placeholder='Enter your reason for deletion'
                className='min-h-[72px] text-sm'
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
              />
            </div>

            <div className='space-y-1.5'>
              <Label htmlFor='deleteConfirmEmail' className='text-xs'>
                Type your email address to confirm
              </Label>
              <Input
                id='deleteConfirmEmail'
                type='email'
                autoComplete='off'
                placeholder='Enter your email address'
                className='h-9 text-sm'
                value={deleteConfirmEmail}
                onChange={(e) => setDeleteConfirmEmail(e.target.value)}
              />
            </div>

            <div className='space-y-1.5'>
              <div
                ref={turnstileRef}
                className='flex min-h-[65px] w-full justify-center'
              />
              {turnstileError && (
                <p role='alert' className='text-xs text-destructive'>
                  {turnstileError}
                </p>
              )}
            </div>

            {requestAccountDeletionError && (
              <p role='alert' className='text-xs text-destructive'>
                {(requestAccountDeletionError as any).response?.data?.message ||
                  requestAccountDeletionError.message ||
                  'Failed to submit account deletion request'}
              </p>
            )}

            {isRequestAccountDeletionSuccess && (
              <p role='status' className='text-xs text-success'>
                Account deletion request submitted
              </p>
            )}
          </div>

          <DialogFooter className='border-t border-border pt-4'>
            <Button
              variant='outline'
              size='sm'
              onClick={() => setIsDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant='destructive'
              size='sm'
              onClick={handleDeleteAccount}
              disabled={isRequestingAccountDeletion || !deleteConfirmEmail}
            >
              {isRequestingAccountDeletion ? (
                <Loader2 className='mr-1.5 h-3.5 w-3.5 animate-spin' />
              ) : (
                <AlertTriangle className='mr-1.5 h-3.5 w-3.5' />
              )}
              Delete Account
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
