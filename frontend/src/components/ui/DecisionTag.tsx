import type { Binary } from '@/types/api'
import { cn } from '@/utils/cn'

export default function DecisionTag({
  prediction,
  tone = 'light',
  size = 'md',
  className,
}: {
  prediction: Binary
  tone?: 'light' | 'dark'
  size?: 'sm' | 'md'
  className?: string
}) {
  const mismatch = prediction === 1
  return (
    <span
      className={cn(
        'label-mono inline-flex items-center gap-1.5 whitespace-nowrap rounded-xs border leading-none',
        size === 'sm' ? 'px-1.5 py-[3px] text-[10px]' : 'px-2 py-1 text-[10.5px]',
        mismatch
          ? tone === 'dark'
            ? 'border-vermilion/70 text-[#f08a78]'
            : 'border-vermilion-ink/45 text-vermilion-ink'
          : tone === 'dark'
            ? 'border-[#7fc4a5]/60 text-[#9fd3bb]'
            : 'border-forest/45 text-forest',
        className,
      )}
    >
      <span aria-hidden className={cn('size-[6px] rounded-full', mismatch ? 'bg-vermilion' : 'bg-forest')} />
      {mismatch ? 'Potential mismatch' : 'No mismatch'}
    </span>
  )
}
