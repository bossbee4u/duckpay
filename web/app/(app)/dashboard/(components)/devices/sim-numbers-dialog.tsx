'use client'

import { useId, useState, type FormEvent } from 'react'
import type { AxiosError } from 'axios'
import { Loader2 } from 'lucide-react'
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
import { Label } from '@/components/ui/label'
import { useUpdateSimNumbers, type Device, type SimNumber } from '@/lib/api'
import { formatError } from '@/lib/utils/errorHandler'
import { SIM_NUMBER_ERROR, normalizeSimNumber, simSlots } from '@/lib/sim-slots'

type SimNumbersDialogProps = {
  device?: Device | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

// The API puts its reason in `error`; validation errors may use `message`.
const saveErrorMessage = (err: unknown) => {
  const data = (err as AxiosError<{ error?: unknown; message?: unknown }>)?.response?.data
  if (typeof data?.error === 'string' && data.error) return data.error
  if (typeof data?.message === 'string' && data.message) return data.message
  return formatError(err).message
}

export function SimNumbersDialog({ device, open, onOpenChange }: SimNumbersDialogProps) {
  return (
    <Dialog open={open && Boolean(device)} onOpenChange={onOpenChange}>
      <DialogContent className='gap-4 p-5 sm:max-w-[420px]'>
        <DialogHeader className='space-y-1'>
          <DialogTitle className='text-base font-semibold'>
            SIM numbers
          </DialogTitle>
          <DialogDescription className='text-xs'>
            Only a label for you. DuckPay does not check it.
          </DialogDescription>
        </DialogHeader>
        {/* Mounts on open, so the fields start from the saved numbers */}
        {device && (
          <SimNumbersForm
            key={device._id}
            device={device}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function SimNumbersForm({ device, onDone }: { device: Device; onDone: () => void }) {
  const baseId = useId()
  const slots = simSlots(device.simInfo, device.simNumbers)
  const [texts, setTexts] = useState<Record<number, string>>(() =>
    Object.fromEntries(slots.map((s) => [s.slotIndex, s.phoneNumber ?? '']))
  )
  const { mutate, isPending, error } = useUpdateSimNumbers()

  const parsed = slots.map((s) => ({
    slotIndex: s.slotIndex,
    phoneNumber: normalizeSimNumber(texts[s.slotIndex] ?? ''),
  }))
  const invalid = parsed.some((p) => p.phoneNumber === null)
  // Only edited slots are sent, so a save never undoes another editor's label
  const changed = parsed.filter(
    (p, i) => p.phoneNumber !== (slots[i].phoneNumber ?? '')
  )

  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    // The dialog is portalled, but React still bubbles submit to a parent form
    e.stopPropagation()
    if (invalid || isPending) return
    if (changed.length === 0) return onDone()
    mutate(
      { id: device._id, simNumbers: changed as SimNumber[] },
      { onSuccess: onDone }
    )
  }

  return (
    <form onSubmit={save} noValidate className='space-y-4'>
      {slots.map((slot) => {
        const fieldId = `${baseId}-sim-${slot.slotIndex}`
        const fieldInvalid = normalizeSimNumber(texts[slot.slotIndex] ?? '') === null
        return (
          <div key={slot.slotIndex} className='space-y-1.5'>
            <Label htmlFor={fieldId} className='flex items-baseline gap-1.5 text-xs'>
              SIM {slot.slotIndex + 1}
              {slot.carrier && (
                <span className='text-[11px] font-normal text-muted-foreground'>
                  {slot.carrier}
                </span>
              )}
            </Label>
            <Input
              id={fieldId}
              type='tel'
              inputMode='tel'
              autoComplete='off'
              placeholder='Phone number (optional)'
              className='h-9 font-mono text-xs'
              value={texts[slot.slotIndex] ?? ''}
              onChange={(e) =>
                setTexts((prev) => ({ ...prev, [slot.slotIndex]: e.target.value }))
              }
              aria-invalid={fieldInvalid || undefined}
              aria-describedby={fieldInvalid ? `${fieldId}-error` : undefined}
            />
            {fieldInvalid && (
              <p id={`${fieldId}-error`} role='alert' className='text-xs text-destructive'>
                {SIM_NUMBER_ERROR}
              </p>
            )}
          </div>
        )
      })}

      {error && (
        <p role='alert' className='text-sm text-destructive'>
          {saveErrorMessage(error)}
        </p>
      )}

      <DialogFooter className='border-t border-border pt-4'>
        <Button type='button' variant='outline' size='sm' onClick={onDone} disabled={isPending}>
          Cancel
        </Button>
        <Button type='submit' size='sm' disabled={invalid || isPending}>
          {isPending && <Loader2 className='mr-1.5 h-3.5 w-3.5 animate-spin' />}
          Save
        </Button>
      </DialogFooter>
    </form>
  )
}
