'use client'

import { useState } from 'react'
import { Bot, Check, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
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
        description: 'Please try copying again.',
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
            <CardTitle className='text-base'>Connect your store with AI</CardTitle>
          </div>
          <CardDescription>
            Paste this ready-made prompt into your AI coding tool to add DuckPay
            to your store checkout automatically.
          </CardDescription>
        </div>
        <Button size='sm' onClick={handleCopy}>
          {copied ? (
            <Check className='mr-2 h-4 w-4' />
          ) : (
            <Copy className='mr-2 h-4 w-4' />
          )}
          {copied ? 'Copied' : 'Copy Prompt'}
        </Button>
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
            Include automatic store alerts
          </Label>
        </div>
      </CardContent>
    </Card>
  )
}
