import { cn } from '@/utils/cn'

/** CONTEXT. — the full stop marks the claim. */
export default function Wordmark({ className }: { className?: string }) {
  return (
    <span aria-label="CONTEXT" className={cn('inline-block font-sans font-[800] uppercase leading-none tracking-[-0.045em]', className)}>
      <span aria-hidden>Context</span>
      <span aria-hidden className="text-vermilion">
        .
      </span>
    </span>
  )
}
