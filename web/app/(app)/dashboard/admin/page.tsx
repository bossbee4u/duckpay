'use client'

import { useState } from 'react'
import {
  KeyRound,
  RefreshCw,
  Shield,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'
import PageHeader from '@/components/shared/page-header'
import { CopyButton } from '@/components/shared/copy-button'
import { Badge } from '@/components/ui/badge'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useToast } from '@/hooks/use-toast'
import { useCurrentUser } from '@/lib/api'
import {
  useAdminLicenses,
  useAdminList,
  useAdminParserRules,
  useAdminTelemetry,
  useGrantAdmin,
  useLicenseAction,
  useMintLicense,
  useRevokeAdmin,
  useSyncDefaultParserRules,
  useUpsertParserRule,
  type AdminLicenseItem,
  type LicenseStatus,
  type LicenseTier,
} from '@/lib/api/duckpay'
import { apiErrorMessage } from '@/lib/utils/errorHandler'

export default function AdminHubPage() {
  const { toast } = useToast()
  const { data: user, isLoading: userLoading } = useCurrentUser()
  const isAdmin = user?.role === 'ADMIN'

  const [mintTier, setMintTier] = useState<LicenseTier>('PRO')
  const [mintDays, setMintDays] = useState('30')
  const [mintTerminals, setMintTerminals] = useState('5')
  const [mintNote, setMintNote] = useState('')
  const [lastMinted, setLastMinted] = useState<AdminLicenseItem | null>(null)

  const [licSearch, setLicSearch] = useState('')
  const [licStatus, setLicStatus] = useState<LicenseStatus | ''>('')
  const [adminEmail, setAdminEmail] = useState('')

  const telemetry = useAdminTelemetry(isAdmin)
  const licenses = useAdminLicenses({ search: licSearch, status: licStatus }, isAdmin)
  const admins = useAdminList(isAdmin)
  const parserRules = useAdminParserRules(isAdmin)

  const mintLicense = useMintLicense()
  const licenseAction = useLicenseAction()
  const grantAdmin = useGrantAdmin()
  const revokeAdmin = useRevokeAdmin()
  const syncRules = useSyncDefaultParserRules()
  const upsertRule = useUpsertParserRule()

  if (userLoading) {
    return (
      <div className='mx-auto max-w-6xl px-4 py-12 text-center text-sm text-muted-foreground'>
        Checking admin permissions…
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className='mx-auto max-w-xl px-4 py-16'>
        <Card>
          <CardHeader className='text-center'>
            <ShieldAlert className='mx-auto mb-2 h-8 w-8 text-destructive' />
            <CardTitle>Admin Access Required</CardTitle>
            <CardDescription>
              This console is restricted to DuckPay administrators.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  const handleMint = (e: React.FormEvent) => {
    e.preventDefault()
    mintLicense.mutate(
      {
        tier: mintTier,
        validityDays: Number(mintDays) || 30,
        maxTerminals: Number(mintTerminals) || 5,
        note: mintNote.trim() || undefined,
      },
      {
        onSuccess: (item) => {
          setLastMinted(item)
          setMintNote('')
          toast({
            title: 'License minted',
            description: `${item.licenseKey} created.`,
          })
        },
        onError: (err) => {
          toast({
            title: 'Failed to mint license',
            description: apiErrorMessage(err),
            variant: 'destructive',
          })
        },
      }
    )
  }

  const handleGrantAdmin = (e: React.FormEvent) => {
    e.preventDefault()
    if (!adminEmail.trim()) return
    grantAdmin.mutate(adminEmail.trim(), {
      onSuccess: () => {
        setAdminEmail('')
        toast({ title: 'Admin access granted' })
      },
      onError: (err) => {
        toast({
          title: 'Failed to grant admin',
          description: apiErrorMessage(err),
          variant: 'destructive',
        })
      },
    })
  }

  return (
    <div className='mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8'>
      <PageHeader
        title='Admin Hub'
        description='Manage licenses, telemetry, delegated admins, and remote wallet parser rules.'
        icon={Shield}
      />

      <Tabs defaultValue='overview' className='space-y-6'>
        <TabsList>
          <TabsTrigger value='overview'>Overview</TabsTrigger>
          <TabsTrigger value='licenses'>Licenses</TabsTrigger>
          <TabsTrigger value='admins'>Admins</TabsTrigger>
          <TabsTrigger value='rules'>Parser Rules</TabsTrigger>
        </TabsList>

        <TabsContent value='overview' className='space-y-4'>
          <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
            <Card>
              <CardHeader className='pb-2'>
                <CardDescription>Total Users</CardDescription>
                <CardTitle className='text-2xl tabular-nums'>
                  {telemetry.data?.users.total ?? '—'}
                </CardTitle>
              </CardHeader>
              <CardContent className='text-xs text-muted-foreground'>
                {telemetry.data?.users.admins ?? 0} admins
              </CardContent>
            </Card>
            <Card>
              <CardHeader className='pb-2'>
                <CardDescription>Active Licenses</CardDescription>
                <CardTitle className='text-2xl tabular-nums'>
                  {telemetry.data?.licenses.active ?? '—'}
                </CardTitle>
              </CardHeader>
              <CardContent className='text-xs text-muted-foreground'>
                {telemetry.data?.licenses.unclaimed ?? 0} unclaimed ·{' '}
                {telemetry.data?.licenses.revoked ?? 0} revoked
              </CardContent>
            </Card>
            <Card>
              <CardHeader className='pb-2'>
                <CardDescription>Captured Payments</CardDescription>
                <CardTitle className='text-2xl tabular-nums'>
                  {telemetry.data?.payments.totalCaptured ?? '—'}
                </CardTitle>
              </CardHeader>
              <CardContent className='text-xs text-muted-foreground'>
                {telemetry.data?.payments.totalClaimed ?? 0} claimed
              </CardContent>
            </Card>
            <Card>
              <CardHeader className='pb-2'>
                <CardDescription>Parser Rules</CardDescription>
                <CardTitle className='text-2xl tabular-nums'>
                  {telemetry.data?.payments.parserRules ?? '—'}
                </CardTitle>
              </CardHeader>
              <CardContent className='text-xs text-muted-foreground'>
                {telemetry.data?.payments.needsCloudParse ?? 0} awaiting review
              </CardContent>
            </Card>
          </div>
          <Button
            variant='outline'
            onClick={() =>
              syncRules.mutate(undefined, {
                onSuccess: (res) =>
                  toast({
                    title: 'Default rules synced',
                    description: `${res.seeded} added (${res.total} total).`,
                  }),
              })
            }
            disabled={syncRules.isPending}
          >
            <RefreshCw className='mr-2 h-4 w-4' />
            Sync Default Parser Rules
          </Button>
        </TabsContent>

        <TabsContent value='licenses' className='space-y-6'>
          <Card>
            <CardHeader>
              <div className='flex items-center gap-2'>
                <Sparkles className='h-5 w-5 text-primary' />
                <CardTitle className='text-base'>Mint License Key</CardTitle>
              </div>
            </CardHeader>
            <CardContent className='space-y-4'>
              <form
                onSubmit={handleMint}
                className='grid gap-3 sm:grid-cols-2 lg:grid-cols-5'
              >
                <div className='space-y-1.5'>
                  <Label>Tier</Label>
                  <Select
                    value={mintTier}
                    onValueChange={(v) => setMintTier(v as LicenseTier)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='STARTER'>STARTER</SelectItem>
                      <SelectItem value='PRO'>PRO</SelectItem>
                      <SelectItem value='ENTERPRISE'>ENTERPRISE</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className='space-y-1.5'>
                  <Label>Validity</Label>
                  <Select value={mintDays} onValueChange={setMintDays}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='30'>30 days</SelectItem>
                      <SelectItem value='90'>90 days</SelectItem>
                      <SelectItem value='365'>1 year</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className='space-y-1.5'>
                  <Label>Terminals</Label>
                  <Select value={mintTerminals} onValueChange={setMintTerminals}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='1'>1</SelectItem>
                      <SelectItem value='3'>3</SelectItem>
                      <SelectItem value='5'>5</SelectItem>
                      <SelectItem value='10'>10</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className='space-y-1.5'>
                  <Label>Note</Label>
                  <Input
                    placeholder='Merchant name'
                    value={mintNote}
                    onChange={(e) => setMintNote(e.target.value)}
                  />
                </div>
                <div className='flex items-end'>
                  <Button
                    type='submit'
                    className='w-full'
                    disabled={mintLicense.isPending}
                  >
                    <KeyRound className='mr-2 h-4 w-4' />
                    Generate
                  </Button>
                </div>
              </form>

              {lastMinted && (
                <div className='flex items-center justify-between rounded-lg border border-primary/40 bg-primary/5 px-3 py-2 text-sm'>
                  <span className='font-mono text-xs font-medium'>
                    {lastMinted.licenseKey} ({lastMinted.tier}, {lastMinted.validityDays}d)
                  </span>
                  <CopyButton value={lastMinted.licenseKey} label='License key' />
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
              <CardTitle className='text-base'>Licenses</CardTitle>
              <div className='flex gap-2'>
                <Input
                  placeholder='Search key or note…'
                  value={licSearch}
                  onChange={(e) => setLicSearch(e.target.value)}
                  className='w-48'
                />
                <Select
                  value={licStatus || 'ALL'}
                  onValueChange={(v) =>
                    setLicStatus(v === 'ALL' ? '' : (v as LicenseStatus))
                  }
                >
                  <SelectTrigger className='w-36'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='ALL'>All</SelectItem>
                    <SelectItem value='UNCLAIMED'>Unclaimed</SelectItem>
                    <SelectItem value='ACTIVE'>Active</SelectItem>
                    <SelectItem value='REVOKED'>Revoked</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent className='p-0'>
              <div className='overflow-x-auto'>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Key</TableHead>
                      <TableHead>Tier</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Owner</TableHead>
                      <TableHead>Terminals</TableHead>
                      <TableHead className='text-right'>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(licenses.data?.items ?? []).map((lic) => (
                      <TableRow key={lic._id}>
                        <TableCell>
                          <div className='flex items-center gap-1 font-mono text-xs'>
                            <span>{lic.licenseKey}</span>
                            <CopyButton
                              value={lic.licenseKey}
                              label='License key'
                              className='h-6 w-6'
                            />
                          </div>
                        </TableCell>
                        <TableCell>{lic.tier}</TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              lic.status === 'ACTIVE'
                                ? 'default'
                                : lic.status === 'REVOKED'
                                  ? 'destructive'
                                  : 'secondary'
                            }
                          >
                            {lic.status}
                          </Badge>
                        </TableCell>
                        <TableCell className='text-xs'>
                          {lic.claimedBy?.email || lic.note || '—'}
                        </TableCell>
                        <TableCell className='tabular-nums'>
                          {lic.boundDeviceIds.length} / {lic.maxTerminals}
                        </TableCell>
                        <TableCell className='space-x-1 text-right'>
                          <Button
                            variant='outline'
                            size='sm'
                            disabled={lic.status === 'REVOKED'}
                            onClick={() =>
                              licenseAction.mutate(
                                {
                                  type: 'extend',
                                  licenseKey: lic.licenseKey,
                                  days: 30,
                                },
                                { onSuccess: () => toast({ title: '+30 days added' }) }
                              )
                            }
                          >
                            +30d
                          </Button>
                          <Button
                            variant='outline'
                            size='sm'
                            onClick={() =>
                              licenseAction.mutate(
                                { type: 'unbind', licenseKey: lic.licenseKey },
                                { onSuccess: () => toast({ title: 'Devices unbound' }) }
                              )
                            }
                          >
                            Unbind
                          </Button>
                          <Button
                            variant='ghost'
                            size='sm'
                            className='text-destructive'
                            disabled={lic.status === 'REVOKED'}
                            onClick={() =>
                              licenseAction.mutate(
                                { type: 'revoke', licenseKey: lic.licenseKey },
                                { onSuccess: () => toast({ title: 'License revoked' }) }
                              )
                            }
                          >
                            Revoke
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value='admins' className='space-y-6'>
          <Card>
            <CardHeader>
              <div className='flex items-center gap-2'>
                <Users className='h-5 w-5 text-primary' />
                <CardTitle className='text-base'>Delegated Admins</CardTitle>
              </div>
              <CardDescription>
                Bootstrap emails from <code className='font-mono text-xs'>BOOTSTRAP_ADMIN_EMAILS</code> cannot be revoked from the UI.
              </CardDescription>
            </CardHeader>
            <CardContent className='space-y-4'>
              <form onSubmit={handleGrantAdmin} className='flex gap-2'>
                <Input
                  type='email'
                  placeholder='teammate@duckpay.com'
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                />
                <Button type='submit' disabled={grantAdmin.isPending}>
                  <UserPlus className='mr-2 h-4 w-4' />
                  Grant
                </Button>
              </form>

              <div className='divide-y rounded-lg border'>
                {(admins.data?.admins ?? []).map((a) => {
                  const isBootstrap = admins.data?.bootstrapEmails.includes(
                    a.email.toLowerCase()
                  )
                  return (
                    <div
                      key={a._id}
                      className='flex items-center justify-between px-4 py-3 text-sm'
                    >
                      <div>
                        <p className='font-medium'>{a.name || a.email}</p>
                        <p className='text-xs text-muted-foreground'>{a.email}</p>
                      </div>
                      <div className='flex items-center gap-2'>
                        {isBootstrap && <Badge variant='outline'>Bootstrap</Badge>}
                        {!isBootstrap && a.email !== user?.email && (
                          <Button
                            variant='ghost'
                            size='icon'
                            aria-label={`Revoke ${a.email}`}
                            onClick={() =>
                              revokeAdmin.mutate(a.email, {
                                onSuccess: () => toast({ title: 'Admin revoked' }),
                                onError: (err) =>
                                  toast({
                                    title: 'Failed to revoke',
                                    description: apiErrorMessage(err),
                                    variant: 'destructive',
                                  }),
                              })
                            }
                          >
                            <Trash2 className='h-4 w-4 text-destructive' />
                          </Button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value='rules' className='space-y-4'>
          <Card>
            <CardHeader className='flex flex-row items-center justify-between'>
              <div>
                <CardTitle className='text-base'>Parser Rules</CardTitle>
                <CardDescription>
                  Synced to Android devices and used for cloud fallback parsing.
                </CardDescription>
              </div>
              <Button
                variant='outline'
                size='sm'
                onClick={() =>
                  syncRules.mutate(undefined, {
                    onSuccess: (res) =>
                      toast({
                        title: 'Synced defaults',
                        description: `${res.seeded} added (${res.total} total).`,
                      }),
                  })
                }
              >
                <RefreshCw className='mr-2 h-4 w-4' />
                Sync Defaults
              </Button>
            </CardHeader>
            <CardContent className='p-0'>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Provider</TableHead>
                    <TableHead>Package</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead className='text-right'>Enabled</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(parserRules.data ?? []).map((rule) => (
                    <TableRow key={rule.provider}>
                      <TableCell className='font-medium'>
                        {rule.displayName}
                      </TableCell>
                      <TableCell className='font-mono text-xs'>
                        {rule.packageName}
                      </TableCell>
                      <TableCell className='tabular-nums'>{rule.priority}</TableCell>
                      <TableCell className='text-right'>
                        <Switch
                          checked={rule.enabled}
                          onCheckedChange={(checked) =>
                            upsertRule.mutate({ ...rule, enabled: checked })
                          }
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
