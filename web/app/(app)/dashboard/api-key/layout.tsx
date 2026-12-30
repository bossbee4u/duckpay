import type { PropsWithChildren } from 'react'

// API page shell: clean container directly under breadcrumbs.
export default function ApiKeyLayout({ children }: PropsWithChildren) {
  return <div className='flex-1 p-4 sm:p-6 md:p-8'>{children}</div>
}
