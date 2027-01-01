'use client'

import { useState } from 'react'
import { Check, Copy, Terminal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { useToast } from '@/hooks/use-toast'
import {
  AGENT_PRESETS,
  buildAgentSetupPrompt,
  type AgentPresetId,
} from '@/lib/duckpay-agent-prompt'
import { cn } from '@/lib/utils'

function AgentToolIcon({ id, className }: { id: AgentPresetId; className?: string }) {
  switch (id) {
    case 'antigravity':
      return (
        <svg viewBox='0 0 24 24' fill='none' className={className} aria-hidden>
          <path
            d='M12 3.5L4.5 19.5h3.2l1.6-3.6h5.4l1.6 3.6h3.2L12 3.5zm-1.5 9.6L12 9.4l1.5 3.7h-3z'
            fill='currentColor'
          />
          <circle cx='18.5' cy='6' r='2' fill='currentColor' />
        </svg>
      )
    case 'cursor':
      return (
        <svg viewBox='0 0 24 24' fill='none' className={className} aria-hidden>
          <path
            d='M12 2.5L20.5 7.4v9.2L12 21.5l-8.5-4.9V7.4L12 2.5z'
            stroke='currentColor'
            strokeWidth='1.75'
            strokeLinejoin='round'
          />
          <path
            d='M12 2.5v19M20.5 7.4L12 12.2 3.5 7.4'
            stroke='currentColor'
            strokeWidth='1.5'
            strokeLinejoin='round'
          />
        </svg>
      )
    case 'claude-code':
      return (
        <svg viewBox='0 0 24 24' fill='none' className={className} aria-hidden>
          <path
            d='M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4'
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
          />
        </svg>
      )
    case 'codex':
      return (
        <svg viewBox='0 0 24 24' fill='none' className={className} aria-hidden>
          <path
            d='M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5.5l-3 13'
            stroke='currentColor'
            strokeWidth='1.85'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
        </svg>
      )
    default:
      return <Terminal className={className} aria-hidden />
  }
}

export function AgentSetupPromptCard() {
  const { toast } = useToast()
  const [agent, setAgent] = useState<AgentPresetId>('antigravity')
  const [includeWebhook, setIncludeWebhook] = useState(true)
  const [copied, setCopied] = useState(false)

  const activePreset = AGENT_PRESETS.find((p) => p.id === agent)
  const prompt = buildAgentSetupPrompt({ agent, includeWebhook })

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(prompt)
      setCopied(true)
      toast({
        title: 'Prompt copied',
        description: `Ready to paste into ${activePreset?.label ?? 'your AI tool'}.`,
      })
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast({
        title: 'Copy failed',
        description: 'Please try copying again.',
        variant: 'destructive',
      })
    }
  }

  return (
    <Card>
      <CardContent className='flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between'>
        <div className='flex flex-wrap items-center gap-3'>
          <span className='text-sm font-semibold text-foreground'>
            AI Prompt
          </span>
          <div className='flex items-center gap-1.5' role='radiogroup' aria-label='AI coding tool'>
            {AGENT_PRESETS.map((preset) => {
              const selected = agent === preset.id
              return (
                <button
                  key={preset.id}
                  type='button'
                  role='radio'
                  aria-checked={selected}
                  aria-label={preset.label}
                  title={preset.label}
                  onClick={() => setAgent(preset.id)}
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-lg border transition-colors',
                    selected
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground'
                  )}
                >
                  <AgentToolIcon id={preset.id} className='h-4 w-4' />
                </button>
              )
            })}
          </div>
          <span className='text-xs text-muted-foreground'>
            {activePreset?.label}
          </span>
        </div>

        <div className='flex items-center justify-between gap-3 sm:justify-end'>
          <div className='flex items-center gap-2'>
            <Switch
              id='agent-prompt-webhook'
              checked={includeWebhook}
              onCheckedChange={setIncludeWebhook}
            />
            <Label
              htmlFor='agent-prompt-webhook'
              className='text-xs text-muted-foreground'
            >
              Webhooks
            </Label>
          </div>
          <Button size='sm' className='h-8 px-3 text-xs' onClick={handleCopy}>
            {copied ? (
              <Check className='mr-1.5 h-3.5 w-3.5' />
            ) : (
              <Copy className='mr-1.5 h-3.5 w-3.5' />
            )}
            {copied ? 'Copied' : 'Copy Prompt'}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
