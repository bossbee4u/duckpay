import type { PropsWithChildren } from 'react'

// Unified Account page shell: clean container with no tabs.
export default function AccountLayout({ children }: PropsWithChildren) {
  return <div className='flex-1 p-4 sm:p-6 md:p-8'>{children}</div>
}
