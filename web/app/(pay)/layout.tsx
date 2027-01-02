import { PropsWithChildren } from 'react'

export default function PayLayout({ children }: PropsWithChildren) {
  return (
    <div className='min-h-screen bg-white text-foreground dark:bg-zinc-950'>
      <main>{children}</main>
    </div>
  )
}
