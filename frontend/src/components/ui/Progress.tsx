import { cn } from '@/utils/cn'

/** Indeterminate progress line, used only while a request is in flight. */
export function IndeterminateBar({ tone = 'light', className }: { tone?: 'light' | 'dark'; className?: string }) {
  return (
    <div
      role="progressbar"
      aria-label="Processing"
      className={cn('relative h-[2px] w-full overflow-hidden', tone === 'dark' ? 'bg-white/15' : 'bg-ink/10', className)}
    >
      <span
        className={cn(
          'absolute inset-y-0 left-0 w-1/3 animate-[ctx-indeterminate_1.25s_cubic-bezier(0.65,0,0.35,1)_infinite]',
          tone === 'dark' ? 'bg-paper' : 'bg-ink',
        )}
      />
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('animate-pulse rounded-xs bg-ink/[0.07]', className)} />
}
