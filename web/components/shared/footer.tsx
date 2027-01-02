import { Routes } from '@/config/routes'
import { Brand } from '@/config/brand'
import Link from 'next/link'
import Image from 'next/image'

const links = [
  { label: 'Download', href: Routes.downloadAndroidApp },
  { label: 'Quick start', href: Routes.quickstart },
  { label: 'Pricing', href: Routes.pricing },
  { label: 'Privacy', href: Routes.privacyPolicy },
  { label: 'Terms', href: Routes.termsOfService },
  { label: 'Refund', href: Routes.refundPolicy },
  { label: 'Security', href: Routes.security },
]

const linkClass =
  'text-sm text-muted-foreground transition-colors hover:text-foreground'

export default function Footer() {
  return (
    <footer className='border-t border-border bg-shell/60'>
      <div className='mx-auto flex max-w-7xl flex-col items-start gap-4 px-4 py-6 sm:items-center sm:px-6 md:flex-row md:justify-between lg:px-8'>
        <Link href={Routes.landingPage} className='flex items-center gap-2'>
          <Image
            src='/images/duckvg-logo.png'
            alt={`${Brand.name} logo`}
            width={22}
            height={22}
            className='h-5.5 w-5.5 rounded-md'
          />
          <span className='text-sm text-muted-foreground'>
            © {new Date().getFullYear()} {Brand.name}
          </span>
        </Link>

        <nav
          aria-label='Footer'
          className='grid w-full grid-cols-2 gap-x-6 gap-y-2.5 sm:flex sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-center sm:gap-x-5 sm:gap-y-2'
        >
          {links.map((link) => (
            <Link key={link.label} href={link.href} className={linkClass}>
              {link.label}
            </Link>
          ))}
          <a
            href={`mailto:${Brand.supportEmail}`}
            className={`${linkClass} col-span-2 sm:col-span-1`}
          >
            {Brand.supportEmail}
          </a>
        </nav>
      </div>
    </footer>
  )
}
