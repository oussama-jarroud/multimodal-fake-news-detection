import { cn } from '@/utils/cn'

/** Visible 12-column measurement grid, as on a drafting table. */
export default function GridLines({ tone = 'light', className }: { tone?: 'light' | 'dark'; className?: string }) {
  return (
    <div aria-hidden className={cn('pointer-events-none absolute inset-0', className)}>
      <div className="shell h-full">
        <div className="grid-editorial h-full">
          {Array.from({ length: 12 }, (_, i) => (
            <div
              key={i}
              className={cn(
                'h-full border-l',
                tone === 'dark' ? 'border-white/[0.06]' : 'border-ink/[0.055]',
                i >= 4 && 'hidden md:block',
                i >= 8 && 'md:hidden lg:block',
                i === 3 && 'border-r md:border-r-0',
                i === 7 && 'md:border-r lg:border-r-0',
                i === 11 && 'lg:border-r',
              )}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
