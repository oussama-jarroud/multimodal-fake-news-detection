import { Info } from 'lucide-react'
import { cn } from '@/utils/cn'

export const DISCLAIMER_TEXT =
  'This assessment measures image-caption consistency. It cannot establish factual truth, authenticity or intent.'

export default function Disclaimer({ tone = 'light', className }: { tone?: 'light' | 'dark'; className?: string }) {
  return (
    <p
      className={cn(
        'flex items-start gap-2.5 border-l-2 py-1 pl-3 text-[12.5px] leading-snug',
        tone === 'dark' ? 'border-paper/40 text-ash' : 'border-ink/60 text-quiet',
        className,
      )}
    >
      <Info aria-hidden className="mt-[1px] size-3.5 shrink-0" strokeWidth={1.8} />
      <span>{DISCLAIMER_TEXT}</span>
    </p>
  )
}
