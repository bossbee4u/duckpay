import { PropsWithChildren } from 'react'

export default function PayLayout({ children }: PropsWithChildren) {
  return (
    <div className='min-h-screen bg-card text-foreground md:bg-shell/40 md:px-6 md:py-12'>
      <main>{children}</main>
    </div>
  )
}
