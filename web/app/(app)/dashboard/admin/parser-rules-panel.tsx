'use client'

import { useState } from 'react'
import {
  CheckCircle2,
  FlaskConical,
  Globe,
  Inbox,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react'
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/hooks/use-toast'
import {
  useAdminParserRules,
  useAdminUnparsedTransactions,
  useDeleteParserRule,
  useReparseTransactions,
  useSyncDefaultParserRules,
  useTestParserRule,
  useUpsertParserRule,
  type ParserRuleItem,
  type UnparsedTransactionSample,
} from '@/lib/api/duckpay'
import { apiErrorMessage } from '@/lib/utils/errorHandler'

function linesToArray(value: string): string[] {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

function arrayToLines(arr?: string[]): string {
  return (arr ?? []).join('\n')
}

interface DraftForm {
  provider: string
  displayName: string
  packageName: string
  packageNamesText: string
  region: string
  defaultCurrency: string
  priority: string
  enabled: boolean
  amountPatternsText: string
  currencyPatternsText: string
  txIdPatternsText: string
  senderPatternsText: string
  incomingPatternsText: string
  ignorePatternsText: string
}

const EMPTY_FORM: DraftForm = {
  provider: '',
  displayName: '',
  packageName: '',
  packageNamesText: '',
  region: 'PK',
  defaultCurrency: 'PKR',
  priority: '50',
  enabled: true,
  amountPatternsText:
    '(?:Rs\\.?|PKR|\\$|€|£)\\s*([0-9][0-9.,]*)',
  currencyPatternsText:
    '\\b(PKR|USD|EUR|GBP|AED|SAR|INR|BDT|PHP|KES|USDT)\\b\n(Rs\\.?|\\$|€|£|₹|₱|৳)',
  txIdPatternsText:
    '(?:TRX\\s*ID|TID|TxID|Transaction\\s*ID|Ref(?:erence)?\\s*(?:No\\.?|ID|#)?)[:\\s#-]*([A-Za-z0-9-]{4,36})',
  senderPatternsText:
    'from\\s+([A-Za-z][A-Za-z0-9 ._-]{1,50}?)(?:\\s+(?:on|at|with|via|trx|tid|txid|ref|id)\\b|[.,!]|$)',
  incomingPatternsText: '',
  ignorePatternsText: '',
}

function ruleToForm(rule: ParserRuleItem): DraftForm {
  return {
    provider: rule.provider,
    displayName: rule.displayName,
    packageName: rule.packageName,
    packageNamesText: arrayToLines(rule.packageNames),
    region: rule.region || 'PK',
    defaultCurrency: rule.defaultCurrency || 'PKR',
    priority: String(rule.priority ?? 50),
    enabled: rule.enabled,
    amountPatternsText: arrayToLines(rule.amountPatterns),
    currencyPatternsText: arrayToLines(rule.currencyPatterns),
    txIdPatternsText: arrayToLines(rule.txIdPatterns),
    senderPatternsText: arrayToLines(rule.senderPatterns),
    incomingPatternsText: arrayToLines(rule.incomingPatterns),
    ignorePatternsText: arrayToLines(rule.ignorePatterns),
  }
}

function formToRule(form: DraftForm): ParserRuleItem {
  const pkg = form.packageName.trim().toLowerCase()
  const extraPkgs = linesToArray(form.packageNamesText).map((p) =>
    p.toLowerCase()
  )
  return {
    provider: form.provider.trim().toLowerCase(),
    displayName: form.displayName.trim(),
    packageName: pkg,
    packageNames: Array.from(new Set([pkg, ...extraPkgs].filter(Boolean))),
    region: form.region.trim().toUpperCase() || 'PK',
    defaultCurrency: form.defaultCurrency.trim().toUpperCase() || 'PKR',
    priority: Number.parseInt(form.priority, 10) || 50,
    enabled: form.enabled,
    amountPatterns: linesToArray(form.amountPatternsText),
    currencyPatterns: linesToArray(form.currencyPatternsText),
    txIdPatterns: linesToArray(form.txIdPatternsText),
    senderPatterns: linesToArray(form.senderPatternsText),
    incomingPatterns: linesToArray(form.incomingPatternsText),
    ignorePatterns: linesToArray(form.ignorePatternsText),
  }
}

export default function AdminParserRulesPanel({
  enabled,
}: {
  enabled: boolean
}) {
  const { toast } = useToast()
  const [regionFilter, setRegionFilter] = useState<'ALL' | 'PK' | 'INTL'>('ALL')
  const [showBuilder, setShowBuilder] = useState(false)
  const [form, setForm] = useState<DraftForm>(EMPTY_FORM)

  // Sample notification for the live tester
  const [samplePackage, setSamplePackage] = useState('pk.com.telenor.phoenix')
  const [sampleTitle, setSampleTitle] = useState('Money Received')
  const [sampleText, setSampleText] = useState(
    'You have received Rs. 1,500 from Ali Khan. Trx ID: 9876543210.'
  )

  const parserRules = useAdminParserRules(enabled)
  const unparsed = useAdminUnparsedTransactions(enabled)
  const syncRules = useSyncDefaultParserRules()
  const upsertRule = useUpsertParserRule()
  const deleteRule = useDeleteParserRule()
  const testRule = useTestParserRule()
  const reparse = useReparseTransactions()

  const rules = parserRules.data ?? []
  const filteredRules = rules.filter((r) => {
    if (regionFilter === 'ALL') return true
    return (r.region || 'PK').toUpperCase() === regionFilter
  })

  const openNewRule = () => {
    setForm(EMPTY_FORM)
    setShowBuilder(true)
  }

  const openEditRule = (rule: ParserRuleItem) => {
    setForm(ruleToForm(rule))
    setSamplePackage(rule.packageName)
    setShowBuilder(true)
  }

  const openFromUnparsed = (sample: UnparsedTransactionSample) => {
    const existing = rules.find(
      (r) =>
        r.packageName === sample.packageName ||
        r.packageNames?.includes(sample.packageName)
    )
    if (existing) {
      setForm(ruleToForm(existing))
    } else {
      const slug =
        sample.provider ||
        sample.packageName.split('.').pop()?.replace(/[^a-z0-9_-]/g, '') ||
        'wallet'
      setForm({
        ...EMPTY_FORM,
        provider: slug,
        displayName: slug.charAt(0).toUpperCase() + slug.slice(1),
        packageName: sample.packageName,
        packageNamesText: sample.packageName,
        defaultCurrency: sample.currency || 'PKR',
      })
    }
    setSamplePackage(sample.packageName)
    setSampleTitle(sample.rawTitle || '')
    setSampleText(sample.rawText || '')
    setShowBuilder(true)
  }

  const handleRunTest = () => {
    const draft = form.provider.trim() && form.packageName.trim()
      ? formToRule(form)
      : undefined
    testRule.mutate(
      {
        packageName: samplePackage.trim() || form.packageName.trim(),
        title: sampleTitle,
        text: sampleText,
        provider: form.provider.trim() || undefined,
        draftRule: draft,
      },
      {
        onError: (err) =>
          toast({
            title: 'Test failed',
            description: apiErrorMessage(err),
            variant: 'destructive',
          }),
      }
    )
  }

  const handleSaveRule = (alsoReparse: boolean) => {
    const payload = formToRule(form)
    if (!payload.provider || !payload.displayName || !payload.packageName) {
      toast({
        title: 'Missing fields',
        description: 'Provider ID, display name, and package name are required.',
        variant: 'destructive',
      })
      return
    }
    upsertRule.mutate(payload, {
      onSuccess: () => {
        toast({
          title: 'Rule saved',
          description: `${payload.displayName} is now live and will sync to Android devices.`,
        })
        if (alsoReparse) {
          reparse.mutate(
            { packageName: payload.packageName },
            {
              onSuccess: (res) =>
                toast({
                  title: 'Re-parse complete',
                  description: `Updated ${res.reparsed} of ${res.scanned} unparsed notifications.`,
                }),
            }
          )
        }
      },
      onError: (err) =>
        toast({
          title: 'Could not save rule',
          description: apiErrorMessage(err),
          variant: 'destructive',
        }),
    })
  }

  return (
    <div className='space-y-6'>
      {/* 1. Unparsed Inbox */}
      <Card>
        <CardHeader className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
          <div>
            <div className='flex flex-wrap items-center gap-2'>
              <Inbox className='h-4 w-4 text-primary' />
              <CardTitle className='text-base'>
                Unparsed Notifications Inbox
              </CardTitle>
              <Badge variant='secondary'>
                {unparsed.data?.total ?? 0} waiting
              </Badge>
              <Badge
                variant={unparsed.data?.aiParserEnabled ? 'default' : 'outline'}
                className='gap-1'
              >
                <Sparkles className='h-3 w-3' />
                {unparsed.data?.aiParserEnabled
                  ? 'Cloud AI Backup: Active'
                  : 'Cloud AI Backup: Off'}
              </Badge>
            </div>
            <CardDescription className='mt-1'>
              Real notifications from wallets that didn&apos;t match a rule yet.
              Click any sample to build or update a rule for that wallet.
            </CardDescription>
          </div>
          <div className='flex flex-wrap gap-2'>
            <Button
              variant='outline'
              size='sm'
              disabled={reparse.isPending || (unparsed.data?.total ?? 0) === 0}
              onClick={() =>
                reparse.mutate(
                  {},
                  {
                    onSuccess: (res) =>
                      toast({
                        title: 'Re-parse finished',
                        description: `${res.reparsed} fixed, ${res.stillUnparsed} still unparsed.`,
                      }),
                  }
                )
              }
            >
              <RotateCcw className='mr-1.5 h-3.5 w-3.5' />
              Re-parse all
            </Button>
            <Button size='sm' onClick={openNewRule}>
              <Plus className='mr-1.5 h-3.5 w-3.5' />
              Add Wallet Rule
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {(unparsed.data?.byPackage.length ?? 0) > 0 && (
            <div className='mb-4 flex flex-wrap gap-2'>
              {unparsed.data!.byPackage.map((grp) => (
                <Badge key={grp.packageName} variant='outline' className='font-mono text-xs'>
                  {grp.packageName} ({grp.count})
                </Badge>
              ))}
            </div>
          )}

          {(unparsed.data?.items.length ?? 0) === 0 ? (
            <p className='text-sm text-muted-foreground'>
              All captured notifications have been parsed cleanly. New
              unrecognized wallet alerts will show up here automatically.
            </p>
          ) : (
            <div className='divide-y rounded-lg border'>
              {unparsed.data!.items.slice(0, 10).map((item) => (
                <div
                  key={item._id}
                  className='flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between'
                >
                  <div className='min-w-0 space-y-0.5'>
                    <div className='flex flex-wrap items-center gap-2'>
                      <span className='font-mono text-xs font-medium text-primary'>
                        {item.packageName}
                      </span>
                      {item.rawTitle && (
                        <span className='text-xs font-medium'>
                          · {item.rawTitle}
                        </span>
                      )}
                    </div>
                    <p className='truncate text-xs text-muted-foreground'>
                      {item.rawText}
                    </p>
                  </div>
                  <Button
                    size='sm'
                    variant='outline'
                    className='shrink-0'
                    onClick={() => openFromUnparsed(item)}
                  >
                    <FlaskConical className='mr-1.5 h-3.5 w-3.5' />
                    Build rule
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 2. Live Rule Builder & Tester Dialog / Mobile Bottom Sheet */}
      <Dialog open={showBuilder} onOpenChange={setShowBuilder}>
        <DialogContent className='gap-4 p-5 sm:max-w-2xl'>
          <DialogHeader className='space-y-1'>
            <DialogTitle className='text-base font-semibold'>
              Wallet Rule Builder &amp; Live Tester
            </DialogTitle>
            <DialogDescription className='text-xs'>
              Edit patterns below and test against a sample notification before
              saving. One pattern per line.
            </DialogDescription>
          </DialogHeader>

          <div className='space-y-4'>
            <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
              <div className='space-y-1.5'>
                <Label className='text-xs'>Wallet ID</Label>
                <Input
                  placeholder='e.g. wise, ubl'
                  className='h-9 text-sm'
                  value={form.provider}
                  onChange={(e) =>
                    setForm({ ...form, provider: e.target.value })
                  }
                />
              </div>
              <div className='space-y-1.5'>
                <Label className='text-xs'>Display Name</Label>
                <Input
                  placeholder='e.g. Wise'
                  className='h-9 text-sm'
                  value={form.displayName}
                  onChange={(e) =>
                    setForm({ ...form, displayName: e.target.value })
                  }
                />
              </div>
              <div className='space-y-1.5'>
                <Label className='text-xs'>Region</Label>
                <Input
                  placeholder='PK or INTL'
                  className='h-9 text-sm'
                  value={form.region}
                  onChange={(e) => setForm({ ...form, region: e.target.value })}
                />
              </div>
              <div className='space-y-1.5'>
                <Label className='text-xs'>Currency</Label>
                <Input
                  placeholder='PKR, USD...'
                  className='h-9 font-mono text-xs uppercase'
                  value={form.defaultCurrency}
                  onChange={(e) =>
                    setForm({ ...form, defaultCurrency: e.target.value })
                  }
                />
              </div>
            </div>

            <div className='grid gap-3 sm:grid-cols-3'>
              <div className='space-y-1.5 sm:col-span-2'>
                <Label className='text-xs'>Primary Android Package</Label>
                <Input
                  placeholder='e.g. com.transferwise.android'
                  className='h-9 font-mono text-xs'
                  value={form.packageName}
                  onChange={(e) =>
                    setForm({ ...form, packageName: e.target.value })
                  }
                />
              </div>
              <div className='space-y-1.5'>
                <Label className='text-xs'>Priority (0–1000)</Label>
                <Input
                  type='number'
                  className='h-9 font-mono text-xs'
                  value={form.priority}
                  onChange={(e) =>
                    setForm({ ...form, priority: e.target.value })
                  }
                />
              </div>
            </div>

            <div className='grid gap-3 md:grid-cols-2'>
              <div className='space-y-1.5'>
                <Label className='text-xs'>Amount Patterns</Label>
                <Textarea
                  rows={3}
                  className='font-mono text-xs'
                  value={form.amountPatternsText}
                  onChange={(e) =>
                    setForm({ ...form, amountPatternsText: e.target.value })
                  }
                />
              </div>
              <div className='space-y-1.5'>
                <Label className='text-xs'>Transaction ID Patterns</Label>
                <Textarea
                  rows={3}
                  className='font-mono text-xs'
                  value={form.txIdPatternsText}
                  onChange={(e) =>
                    setForm({ ...form, txIdPatternsText: e.target.value })
                  }
                />
              </div>
              <div className='space-y-1.5'>
                <Label className='text-xs'>Sender Name Patterns</Label>
                <Textarea
                  rows={3}
                  className='font-mono text-xs'
                  value={form.senderPatternsText}
                  onChange={(e) =>
                    setForm({ ...form, senderPatternsText: e.target.value })
                  }
                />
              </div>
              <div className='space-y-1.5'>
                <Label className='text-xs'>Extra Packages (optional)</Label>
                <Textarea
                  rows={3}
                  className='font-mono text-xs'
                  placeholder='com.wallet.business'
                  value={form.packageNamesText}
                  onChange={(e) =>
                    setForm({ ...form, packageNamesText: e.target.value })
                  }
                />
              </div>
              <div className='space-y-1.5'>
                <Label className='text-xs'>Incoming Phrases (optional)</Label>
                <Textarea
                  rows={2}
                  className='font-mono text-xs'
                  placeholder='money in|received|paid you'
                  value={form.incomingPatternsText}
                  onChange={(e) =>
                    setForm({ ...form, incomingPatternsText: e.target.value })
                  }
                />
              </div>
              <div className='space-y-1.5'>
                <Label className='text-xs'>Ignore Phrases (optional)</Label>
                <Textarea
                  rows={2}
                  className='font-mono text-xs'
                  placeholder='bonus points|you sent'
                  value={form.ignorePatternsText}
                  onChange={(e) =>
                    setForm({ ...form, ignorePatternsText: e.target.value })
                  }
                />
              </div>
            </div>

            {/* Live Tester Box */}
            <div className='space-y-3 rounded-lg border bg-muted/30 p-3.5'>
              <div className='flex items-center justify-between gap-2'>
                <p className='text-xs font-medium'>
                  Test with a sample notification
                </p>
                <Button
                  type='button'
                  size='sm'
                  variant='secondary'
                  disabled={testRule.isPending}
                  onClick={handleRunTest}
                >
                  <FlaskConical className='mr-1.5 h-3.5 w-3.5' />
                  {testRule.isPending ? 'Testing…' : 'Run Test'}
                </Button>
              </div>
              <div className='grid gap-2.5 sm:grid-cols-2'>
                <Input
                  placeholder='App package name'
                  className='h-9 font-mono text-xs'
                  value={samplePackage}
                  onChange={(e) => setSamplePackage(e.target.value)}
                />
                <Input
                  placeholder='Notification title'
                  className='h-9 text-sm'
                  value={sampleTitle}
                  onChange={(e) => setSampleTitle(e.target.value)}
                />
              </div>
              <Textarea
                rows={2}
                placeholder='Paste notification text here...'
                className='text-xs'
                value={sampleText}
                onChange={(e) => setSampleText(e.target.value)}
              />

              {testRule.data && (
                <div className='space-y-1.5 rounded-md border bg-card p-3 text-xs'>
                  <div className='flex flex-wrap items-center gap-2'>
                    {testRule.data.parsed.matchedByRule &&
                    testRule.data.isIncoming ? (
                      <Badge className='gap-1'>
                        <CheckCircle2 className='h-3 w-3' />
                        Matched!
                      </Badge>
                    ) : (
                      <Badge variant='destructive' className='gap-1'>
                        <XCircle className='h-3 w-3' />
                        {!testRule.data.isIncoming
                          ? 'Ignored (not an incoming payment)'
                          : 'Did not match amount or Transaction ID'}
                      </Badge>
                    )}
                    <span>
                      Wallet: <strong>{testRule.data.parsed.provider}</strong>
                    </span>
                    <span>
                      Amount:{' '}
                      <strong>
                        {testRule.data.parsed.amount ?? '—'}{' '}
                        {testRule.data.parsed.currency}
                      </strong>
                    </span>
                    <span>
                      TxID:{' '}
                      <strong className='font-mono'>
                        {testRule.data.parsed.transactionId}
                      </strong>
                    </span>
                    <span>
                      Sender:{' '}
                      <strong>{testRule.data.parsed.senderName ?? '—'}</strong>
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          <DialogFooter className='border-t border-border pt-4'>
            <Button
              type='button'
              variant='outline'
              size='sm'
              disabled={upsertRule.isPending}
              onClick={() => handleSaveRule(false)}
            >
              Save Rule
            </Button>
            <Button
              type='button'
              size='sm'
              disabled={upsertRule.isPending || reparse.isPending}
              onClick={() => handleSaveRule(true)}
            >
              Save &amp; Re-parse Unmatched
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 3. All Wallet Rules Table */}
      <Card>
        <CardHeader className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
          <div>
            <CardTitle className='text-base'>
              Supported Wallets &amp; Banks ({filteredRules.length})
            </CardTitle>
            <CardDescription>
              Synced automatically to connected Android phones and used on the
              server.
            </CardDescription>
          </div>
          <div className='flex flex-wrap items-center gap-2'>
            <div className='flex rounded-md border p-0.5'>
              {(['ALL', 'PK', 'INTL'] as const).map((region) => (
                <Button
                  key={region}
                  type='button'
                  size='sm'
                  variant={regionFilter === region ? 'default' : 'ghost'}
                  className='h-7 px-2.5 text-xs'
                  onClick={() => setRegionFilter(region)}
                >
                  {region === 'ALL'
                    ? 'All'
                    : region === 'PK'
                      ? 'Pakistan'
                      : 'International'}
                </Button>
              ))}
            </div>
            <Button
              variant='outline'
              size='sm'
              disabled={syncRules.isPending}
              onClick={() =>
                syncRules.mutate(undefined, {
                  onSuccess: (res) =>
                    toast({
                      title: 'Synced defaults',
                      description: `${res.seeded} new wallets added (${res.total} total).`,
                    }),
                })
              }
            >
              <RefreshCw className='mr-2 h-4 w-4' />
              Sync Defaults
            </Button>
          </div>
        </CardHeader>
        <CardContent className='p-0'>
          {/* Mobile list view (<768px) */}
          <div className='divide-y divide-border md:hidden'>
            {filteredRules.map((rule) => (
              <div
                key={rule.provider}
                className='space-y-2 px-4 py-3.5'
              >
                <div className='flex items-center justify-between gap-2'>
                  <div className='flex min-w-0 flex-wrap items-center gap-1.5'>
                    <span className='truncate text-sm font-medium text-foreground'>
                      {rule.displayName}
                    </span>
                    <Badge variant='outline' className='gap-1 text-[10px]'>
                      {(rule.region || 'PK') === 'INTL' && (
                        <Globe className='h-2.5 w-2.5' />
                      )}
                      {rule.region || 'PK'}
                    </Badge>
                    <Badge
                      variant='secondary'
                      className='font-mono text-[10px] font-normal'
                    >
                      {rule.defaultCurrency || 'PKR'}
                    </Badge>
                  </div>
                  <Switch
                    checked={rule.enabled}
                    onCheckedChange={(checked) =>
                      upsertRule.mutate({ ...rule, enabled: checked })
                    }
                    aria-label={`Toggle ${rule.displayName}`}
                  />
                </div>
                <div className='flex items-center justify-between gap-2'>
                  <p className='min-w-0 truncate font-mono text-[11px] text-muted-foreground'>
                    {rule.packageName}
                    {(rule.packageNames?.length ?? 0) > 1 && (
                      <span className='ml-1'>
                        +{(rule.packageNames?.length ?? 1) - 1}
                      </span>
                    )}
                  </p>
                  <div className='flex shrink-0 items-center gap-1'>
                    <Button
                      variant='ghost'
                      size='icon'
                      className='h-8 w-8'
                      aria-label={`Edit ${rule.displayName}`}
                      onClick={() => openEditRule(rule)}
                    >
                      <Pencil className='h-3.5 w-3.5' />
                    </Button>
                    <Button
                      variant='ghost'
                      size='icon'
                      className='h-8 w-8'
                      aria-label={`Delete ${rule.displayName}`}
                      onClick={() =>
                        deleteRule.mutate(rule.provider, {
                          onSuccess: () =>
                            toast({
                              title: 'Rule deleted',
                              description: `${rule.displayName} removed.`,
                            }),
                        })
                      }
                    >
                      <Trash2 className='h-3.5 w-3.5 text-destructive' />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop table view (>=768px) */}
          <div className='hidden overflow-x-auto md:block'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Wallet / Bank</TableHead>
                  <TableHead>Region</TableHead>
                  <TableHead>Currency</TableHead>
                  <TableHead>Android Package</TableHead>
                  <TableHead>Enabled</TableHead>
                  <TableHead className='text-right'>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRules.map((rule) => (
                  <TableRow key={rule.provider}>
                    <TableCell className='font-medium'>
                      {rule.displayName}
                    </TableCell>
                    <TableCell>
                      <Badge variant='outline' className='gap-1 text-xs'>
                        {(rule.region || 'PK') === 'INTL' && (
                          <Globe className='h-3 w-3' />
                        )}
                        {rule.region || 'PK'}
                      </Badge>
                    </TableCell>
                    <TableCell className='font-mono text-xs'>
                      {rule.defaultCurrency || 'PKR'}
                    </TableCell>
                    <TableCell className='font-mono text-xs'>
                      {rule.packageName}
                      {(rule.packageNames?.length ?? 0) > 1 && (
                        <span className='ml-1.5 text-muted-foreground'>
                          +{(rule.packageNames?.length ?? 1) - 1}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={rule.enabled}
                        onCheckedChange={(checked) =>
                          upsertRule.mutate({ ...rule, enabled: checked })
                        }
                      />
                    </TableCell>
                    <TableCell className='text-right'>
                      <div className='flex justify-end gap-1'>
                        <Button
                          variant='ghost'
                          size='icon'
                          className='h-8 w-8'
                          aria-label={`Edit ${rule.displayName}`}
                          onClick={() => openEditRule(rule)}
                        >
                          <Pencil className='h-4 w-4' />
                        </Button>
                        <Button
                          variant='ghost'
                          size='icon'
                          className='h-8 w-8'
                          aria-label={`Delete ${rule.displayName}`}
                          onClick={() =>
                            deleteRule.mutate(rule.provider, {
                              onSuccess: () =>
                                toast({
                                  title: 'Rule deleted',
                                  description: `${rule.displayName} removed.`,
                                }),
                            })
                          }
                        >
                          <Trash2 className='h-4 w-4 text-destructive' />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
