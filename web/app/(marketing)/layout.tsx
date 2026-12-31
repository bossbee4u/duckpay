import { PropsWithChildren } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Brand } from '@/config/brand'
import { Routes } from '@/config/routes'
import Footer from '@/components/shared/footer'
import ThemeToggle from '@/components/shared/theme-toggle'
import { Button } from '@/components/ui/button'

const navLinks = [
  { label: 'Features', href: '/#features' },
  { label: 'How it works', href: '/#how-it-works' },
  { label: 'Docs', href: Routes.quickstart },
  { label: 'Pricing', href: Routes.pricing },
  { label: 'Download', href: Routes.downloadAndroidApp },
]

export default function MarketingLayout({ children }: PropsWithChildren) {
  return (
    <div className='flex min-h-screen flex-col bg-background text-foreground'>
      <header className='sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur'>
        <div className='mx-auto flex h-15 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8'>
          <Link href={Routes.landingPage} className='flex items-center gap-2'>
            <Image
              src='/images/logo.png'
              alt={`${Brand.name} logo`}
              width={26}
              height={26}
              className='h-6.5 w-6.5 rounded-full bg-white'
            />
            <span className='text-sm font-semibold tracking-tight'>
              {Brand.name}
            </span>
          </Link>

          <nav
            aria-label='Primary'
            className='hidden items-center gap-6 md:flex'
          >
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className='text-sm text-muted-foreground transition-colors hover:text-foreground'
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className='flex items-center gap-2'>
            <ThemeToggle />
            <Button asChild variant='ghost' size='sm' className='hidden sm:inline-flex'>
              <Link href={Routes.login}>Sign in</Link>
            </Button>
            <Button asChild size='sm'>
              <Link href={Routes.register}>Start free</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className='flex-1'>{children}</main>

      <Footer />
    </div>
  )
}
