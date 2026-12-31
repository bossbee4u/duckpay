'use client'

import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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

export default function AdminAppUpdatesPanel({ enabled }: { enabled: boolean }) {
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const [form, setForm] = useState<AppUpdateConfig>({
    versionCode: 1,
    versionName: '1.0.0',
    apkUrl: '',
    releaseNotes: '',
    forceUpdate: false,
  })

  const settings = useQuery({
    queryKey: ['admin-system-settings'],
    enabled,
    queryFn: () =>
      httpBrowserClient.get<{ appUpdate: AppUpdateConfig }>('/admin/settings').then((r) => r.data),
  })

  useEffect(() => {
    if (settings.data?.appUpdate) {
      setForm(settings.data.appUpdate)
    }
  }, [settings.data])

  const save = useMutation({
    mutationFn: () =>
      httpBrowserClient.post('/admin/settings/app-update', form).then((r) => r.data),
    onSuccess: () => {
      toast({
        title: 'App update saved',
        description:
          'Homepage download button and Android devices will use this release automatically.',
      })
      queryClient.invalidateQueries({ queryKey: ['admin-system-settings'] })
    },
    onError: (err) =>
      toast({
        title: 'Save failed',
        description: apiErrorMessage(err),
        variant: 'destructive',
      }),
  })

  return (
    <Card className='max-w-2xl'>
      <CardHeader>
        <CardTitle className='text-base'>Android In-App Updates</CardTitle>
        <CardDescription>
          Paste an HTTPS APK URL (e.g. GitHub Release). Connected Android devices
          show an in-app download progress bar automatically when versionCode is higher.
        </CardDescription>
      </CardHeader>
      <CardContent className='space-y-4'>
        <div className='grid gap-4 sm:grid-cols-2'>
          <div className='space-y-1.5'>
            <Label>Version Code (integer)</Label>
            <Input
              type='number'
              value={form.versionCode}
              onChange={(e) => setForm({ ...form, versionCode: Number(e.target.value) || 1 })}
            />
          </div>
          <div className='space-y-1.5'>
            <Label>Version Name</Label>
            <Input
              placeholder='1.1.0'
              value={form.versionName}
              onChange={(e) => setForm({ ...form, versionName: e.target.value })}
            />
          </div>
        </div>
        <div className='space-y-1.5'>
          <Label>APK Download URL (https://...)</Label>
          <Input
            placeholder='https://github.com/.../releases/download/v1.1.0/duckpay.apk'
            className='font-mono text-xs'
            value={form.apkUrl}
            onChange={(e) => setForm({ ...form, apkUrl: e.target.value })}
          />
        </div>
        <div className='space-y-1.5'>
          <Label>Release Notes</Label>
          <Input
            placeholder='Bug fixes and performance improvements.'
            value={form.releaseNotes}
            onChange={(e) => setForm({ ...form, releaseNotes: e.target.value })}
          />
        </div>
        <div className='flex items-center justify-between rounded-lg border px-4 py-3'>
          <div>
            <p className='text-sm font-medium'>Force Update</p>
            <p className='text-xs text-muted-foreground'>
              Mark this release as required for older app builds.
            </p>
          </div>
          <Switch
            checked={form.forceUpdate}
            onCheckedChange={(v) => setForm({ ...form, forceUpdate: v })}
          />
        </div>
        <Button disabled={save.isPending} onClick={() => save.mutate()}>
          <Save className='mr-1.5 h-3.5 w-3.5' />
          {save.isPending ? 'Saving…' : 'Save Release Info'}
        </Button>
      </CardContent>
    </Card>
  )
}
