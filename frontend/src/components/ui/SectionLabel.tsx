import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

/** Mono section marker, e.g. "02 — Exhibit". */
export default function SectionLabel({
  index,
  children,
  tone = 'light',
  className,
}: {
  index?: string
  children: ReactNode
  tone?: 'light' | 'dark'
  className?: string
}) {
  return (
    <p className={cn('label-mono flex items-center gap-2', tone === 'dark' ? 'text-ash' : 'text-quiet', className)}>
      {index && <span className={tone === 'dark' ? 'text-paper' : 'text-ink'}>{index}</span>}
      {index && <span aria-hidden className={cn('h-px w-6', tone === 'dark' ? 'bg-paper/40' : 'bg-ink/40')} />}
      <span>{children}</span>
    </p>
  )
}
