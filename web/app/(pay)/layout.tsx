import { PropsWithChildren } from 'react'

export default function PayLayout({ children }: PropsWithChildren) {
  return (
    <div className='min-h-screen bg-zinc-50/70 text-foreground dark:bg-background md:px-6 md:py-12'>
      <main>{children}</main>
    </div>
  )
}
