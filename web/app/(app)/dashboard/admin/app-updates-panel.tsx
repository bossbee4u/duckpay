'use client'

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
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
import { Switch } from '@/components/ui/switch'
import { useToast } from '@/hooks/use-toast'
import httpBrowserClient from '@/lib/httpBrowserClient'
import { apiErrorMessage } from '@/lib/utils/errorHandler'

interface AppUpdateConfig {
  versionCode: number
  versionName: string
  apkUrl: string
  releaseNotes: string
  forceUpdate: boolean
}

const DEFAULT_RELEASE: AppUpdateConfig = {
  versionCode: 1,
  versionName: '1.0.0',
  apkUrl: '',
  releaseNotes: '',
  forceUpdate: false,
}

export default function AdminAppUpdatesPanel({ enabled }: { enabled: boolean }) {
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<AppUpdateConfig>(DEFAULT_RELEASE)

  const settings = useQuery({
    queryKey: ['admin-system-settings'],
    enabled,
    queryFn: () =>
      httpBrowserClient
        .get<{ appUpdate: AppUpdateConfig }>('/admin/settings')
        .then((r) => r.data),
  })

  const current = settings.data?.appUpdate ?? DEFAULT_RELEASE

  const save = useMutation({
    mutationFn: (payload: AppUpdateConfig) =>
      httpBrowserClient
        .post('/admin/settings/app-update', payload)
        .then((r) => r.data),
    onSuccess: () => {
      setOpen(false)
      toast({
        title: 'App update saved',
        description:
          'Download buttons and Android devices now use this release.',
      })
      queryClient.invalidateQueries({ queryKey: ['admin-system-settings'] })
      queryClient.invalidateQueries({ queryKey: ['duckpay', 'app-version'] })
    },
    onError: (err) =>
      toast({
        title: 'Save failed',
        description: apiErrorMessage(err),
        variant: 'destructive',
      }),
  })

  const openDialog = () => {
    setDraft({ ...current })
    setOpen(true)
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    save.mutate(draft)
  }

  return (
    <>
      <Card>
        <CardHeader className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
          <div>
            <CardTitle className='text-base'>Android In-App Updates</CardTitle>
            <CardDescription>
              Latest APK release served to website and connected Android phones.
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
            <span className='text-muted-foreground'>Version</span>
            <span className='font-mono text-xs font-medium text-foreground'>
              v{current.versionName || '1.0.0'} (build {current.versionCode})
            </span>
          </div>
          <div className='flex items-center justify-between gap-4 py-3'>
            <span className='shrink-0 text-muted-foreground'>APK URL</span>
            <span className='truncate font-mono text-xs font-medium text-foreground'>
              {current.apkUrl || 'Not set'}
            </span>
          </div>
          <div className='flex items-center justify-between gap-4 py-3'>
            <span className='shrink-0 text-muted-foreground'>Release Notes</span>
            <span className='truncate text-right font-medium text-foreground'>
              {current.releaseNotes || 'Not set'}
            </span>
          </div>
          <div className='flex items-center justify-between gap-4 py-3 last:pb-0'>
            <span className='text-muted-foreground'>Force Update</span>
            <Badge variant={current.forceUpdate ? 'default' : 'secondary'}>
              {current.forceUpdate ? 'Required' : 'Optional'}
            </Badge>
          </div>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className='gap-4 p-5 sm:max-w-[460px]'>
          <DialogHeader className='space-y-1'>
            <DialogTitle className='text-base font-semibold'>
              Edit Android Release
            </DialogTitle>
            <DialogDescription className='text-xs'>
              Connected devices prompt for update when Version Code is higher.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className='space-y-4'>
            <div className='grid gap-3 sm:grid-cols-2'>
              <div className='space-y-1.5'>
                <Label className='text-xs'>Version Code</Label>
                <Input
                  type='number'
                  className='h-9 font-mono text-xs'
                  value={draft.versionCode}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      versionCode: Number(e.target.value) || 1,
                    })
                  }
                />
              </div>
              <div className='space-y-1.5'>
                <Label className='text-xs'>Version Name</Label>
                <Input
                  placeholder='1.1.0'
                  className='h-9 font-mono text-xs'
                  value={draft.versionName}
                  onChange={(e) =>
                    setDraft({ ...draft, versionName: e.target.value })
                  }
                />
              </div>
            </div>

            <div className='space-y-1.5'>
              <Label className='text-xs'>APK Download URL</Label>
              <Input
                placeholder='https://github.com/.../releases/download/v1.1.0/duckpay.apk'
                className='h-9 font-mono text-xs'
                value={draft.apkUrl}
                onChange={(e) => setDraft({ ...draft, apkUrl: e.target.value })}
              />
            </div>

            <div className='space-y-1.5'>
              <Label className='text-xs'>Release Notes</Label>
              <Input
                placeholder='Bug fixes and performance improvements.'
                className='h-9 text-sm'
                value={draft.releaseNotes}
                onChange={(e) =>
                  setDraft({ ...draft, releaseNotes: e.target.value })
                }
              />
            </div>

            <div className='flex items-center justify-between rounded-lg border border-border px-3.5 py-2.5'>
              <div>
                <p className='text-xs font-medium'>Force Update</p>
                <p className='text-[11px] text-muted-foreground'>
                  Require older builds to update.
                </p>
              </div>
              <Switch
                checked={draft.forceUpdate}
                onCheckedChange={(v) => setDraft({ ...draft, forceUpdate: v })}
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
              <Button type='submit' size='sm' disabled={save.isPending}>
                {save.isPending ? 'Saving…' : 'Save Release'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
