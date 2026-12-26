'use client'

import { useState } from 'react'
import { Bot, Check, Copy, Sparkles } from 'lucide-react'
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
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import {
  AGENT_PRESETS,
  buildAgentSetupPrompt,
  type AgentPresetId,
} from '@/lib/duckpay-agent-prompt'

export function AgentSetupPromptCard() {
  const { toast } = useToast()
  const [agent, setAgent] = useState<AgentPresetId>('antigravity')
  const [includeWebhook, setIncludeWebhook] = useState(true)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  const prompt = buildAgentSetupPrompt({ agent, includeWebhook })

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(prompt)
      setCopied(true)
      toast({
        title: 'Prompt copied',
        description: `Paste it into ${AGENT_PRESETS.find((p) => p.id === agent)?.label} to wire DuckPay automatically.`,
      })
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast({
        title: 'Copy failed',
        description: 'Open preview to copy manually.',
        variant: 'destructive',
      })
    }
  }

  return (
    <Card>
      <CardHeader className='flex flex-col gap-3 pb-4 sm:flex-row sm:items-start sm:justify-between'>
        <div className='space-y-1'>
          <div className='flex items-center gap-2'>
            <Bot className='h-5 w-5 text-primary' />
            <CardTitle className='text-base'>AI Agent Setup Prompt</CardTitle>
          </div>
          <CardDescription>
            Copy a ready-made prompt for your coding agent to integrate read-only verification and optional webhooks into your store.
          </CardDescription>
        </div>
        <div className='flex flex-wrap items-center gap-2'>
          <Button
            variant='outline'
            size='sm'
            onClick={() => setPreviewOpen(true)}
          >
            <Sparkles className='mr-2 h-4 w-4' />
            Preview
          </Button>
          <Button size='sm' onClick={handleCopy}>
            {copied ? (
              <Check className='mr-2 h-4 w-4' />
            ) : (
              <Copy className='mr-2 h-4 w-4' />
            )}
            {copied ? 'Copied' : 'Copy Prompt'}
          </Button>
        </div>
      </CardHeader>
      <CardContent className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
        <div className='flex flex-wrap gap-1.5'>
          {AGENT_PRESETS.map((preset) => (
            <Button
              key={preset.id}
              type='button'
              size='sm'
              variant={agent === preset.id ? 'default' : 'outline'}
              onClick={() => setAgent(preset.id)}
              className='h-8 text-xs'
            >
              {preset.label}
            </Button>
          ))}
        </div>
        <div className='flex items-center gap-2'>
          <Switch
            id='agent-prompt-webhook'
            checked={includeWebhook}
            onCheckedChange={setIncludeWebhook}
          />
          <Label htmlFor='agent-prompt-webhook' className='text-xs text-muted-foreground'>
            Include dual-side webhook
          </Label>
        </div>
      </CardContent>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className='max-w-2xl'>
          <DialogHeader>
            <DialogTitle>AI Agent Integration Prompt</DialogTitle>
            <DialogDescription>
              Paste this directly into{' '}
              {AGENT_PRESETS.find((p) => p.id === agent)?.label}.
            </DialogDescription>
          </DialogHeader>
          <pre className='max-h-[55vh] overflow-auto whitespace-pre-wrap rounded-lg border bg-muted/40 p-4 font-mono text-xs leading-relaxed'>
            {prompt}
          </pre>
          <div className='flex justify-end gap-2'>
            <Button variant='outline' onClick={() => setPreviewOpen(false)}>
              Close
            </Button>
            <Button onClick={handleCopy}>
              <Copy className='mr-2 h-4 w-4' />
              Copy Prompt
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
