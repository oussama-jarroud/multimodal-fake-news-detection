import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

/** An elegant figure placeholder for results that have not been supplied yet. */
export default function EmptyFigure({
  title,
  children,
  action,
  height = 260,
  variant = 'chart',
  className,
}: {
  title: string
  children?: ReactNode
  action?: ReactNode
  height?: number
  variant?: 'chart' | 'table' | 'matrix'
  className?: string
}) {
  return (
    <div
      className={cn('relative overflow-hidden rounded-xs border border-dashed border-ink/25 bg-paper-2/40', className)}
      style={{ minHeight: height }}
    >
      <svg aria-hidden className="absolute inset-0 size-full text-ink/[0.09]" preserveAspectRatio="none">
        {variant === 'chart' && (
          <>
            <line x1="8%" y1="12%" x2="8%" y2="86%" stroke="currentColor" />
            <line x1="8%" y1="86%" x2="94%" y2="86%" stroke="currentColor" />
            {[30, 48, 66].map((y) => (
              <line key={y} x1="8%" x2="94%" y1={`${y}%`} y2={`${y}%`} stroke="currentColor" strokeDasharray="2 5" />
            ))}
          </>
        )}
        {variant === 'table' &&
          [22, 38, 54, 70].map((y) => <line key={y} x1="4%" x2="96%" y1={`${y}%`} y2={`${y}%`} stroke="currentColor" />)}
        {variant === 'matrix' && (
          <>
            <rect x="30%" y="14%" width="40%" height="72%" fill="none" stroke="currentColor" />
            <line x1="50%" x2="50%" y1="14%" y2="86%" stroke="currentColor" />
            <line x1="30%" x2="70%" y1="50%" y2="50%" stroke="currentColor" />
          </>
        )}
      </svg>
      <div className="relative flex h-full flex-col items-center justify-center gap-3 px-6 py-10 text-center" style={{ minHeight: height }}>
        <p className="label-mono text-quiet">Figure awaiting data</p>
        <p className="max-w-md font-serif text-[26px] leading-[1.08]">{title}</p>
        {children && <div className="max-w-md text-[13px] leading-relaxed text-quiet">{children}</div>}
        {action && <div className="mt-2">{action}</div>}
      </div>
    </div>
  )
}
