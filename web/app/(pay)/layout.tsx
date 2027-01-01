import { PropsWithChildren } from 'react'

export default function PayLayout({ children }: PropsWithChildren) {
  return (
    <div className='min-h-screen bg-shell/40 px-4 py-8 text-foreground sm:py-12'>
      <main>{children}</main>
    </div>
  )
}
