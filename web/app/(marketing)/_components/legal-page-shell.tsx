import Link from 'next/link'
import { Mail } from 'lucide-react'
import { Brand } from '@/config/brand'
import { Routes } from '@/config/routes'
import { cn } from '@/lib/utils'

export interface LegalSection {
  title: string
  body: React.ReactNode
}

export interface LegalHighlight {
  label: string
  value: string
}

const LEGAL_NAV = [
  { label: 'Privacy', href: Routes.privacyPolicy },
  { label: 'Terms', href: Routes.termsOfService },
  { label: 'Refund', href: Routes.refundPolicy },
  { label: 'Security', href: Routes.security },
] as const

export function LegalPageShell({
  activeHref,
  eyebrow = 'Legal',
  title,
  summary,
  updatedAt,
  highlights,
  sections,
}: {
  activeHref: string
  eyebrow?: string
  title: string
  summary: string
  updatedAt: string
  highlights?: LegalHighlight[]
  sections: LegalSection[]
}) {
  return (
    <div className='mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8'>
      {/* Cross-navigation pills */}
      <nav
        aria-label='Legal & Trust'
        className='mb-8 flex flex-wrap items-center gap-1.5'
      >
        {LEGAL_NAV.map((item) => {
          const active = item.href === activeHref
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'rounded-full border px-3.5 py-1 text-xs font-medium transition-colors',
                active
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card text-muted-foreground hover:text-foreground'
              )}
            >
              {item.label}
            </Link>
          )
        })}
      </nav>

      {/* Header */}
      <div className='space-y-2'>
        <p className='label-mono text-primary'>{eyebrow}</p>
        <h1 className='text-3xl font-semibold tracking-tight sm:text-4xl'>
          {title}
        </h1>
        <p className='max-w-2xl text-sm text-muted-foreground sm:text-base'>
          {summary}
        </p>
        <p className='pt-1 font-mono text-xs text-muted-foreground'>
          Last updated: {updatedAt}
        </p>
      </div>

      {/* Key highlights */}
      {highlights && highlights.length > 0 ? (
        <div className='mt-8 grid gap-3 sm:grid-cols-3'>
          {highlights.map((h) => (
            <div
              key={h.label}
              className='rounded-xl border border-border bg-shell/40 p-4'
            >
              <p className='text-[11px] font-medium uppercase tracking-wider text-muted-foreground'>
                {h.label}
              </p>
              <p className='mt-1 text-sm font-medium text-foreground'>
                {h.value}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      {/* Sections */}
      <div className='mt-8 divide-y divide-border rounded-2xl border border-border bg-card'>
        {sections.map((section, idx) => (
          <section key={section.title} className='p-5 sm:p-6'>
            <div className='flex items-baseline gap-2.5'>
              <span className='label-mono text-primary'>
                {String(idx + 1).padStart(2, '0')}
              </span>
              <h2 className='text-base font-semibold text-foreground'>
                {section.title}
              </h2>
            </div>
            <div className='mt-2.5 space-y-2.5 text-sm leading-relaxed text-muted-foreground'>
              {section.body}
            </div>
          </section>
        ))}
      </div>

      {/* Contact strip */}
      <div className='mt-8 flex flex-col items-start justify-between gap-3 rounded-xl border border-border bg-shell/40 p-4 sm:flex-row sm:items-center sm:px-5'>
        <p className='text-sm text-muted-foreground'>
          Questions about this document? Reach our team anytime.
        </p>
        <a
          href={`mailto:${Brand.supportEmail}`}
          className='inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline'
        >
          <Mail className='h-4 w-4' />
          {Brand.supportEmail}
        </a>
      </div>
    </div>
  )
}
