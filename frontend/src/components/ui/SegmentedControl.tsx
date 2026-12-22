import { motion } from 'motion/react'
import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { cn } from '@/utils/cn'

export interface SegmentOption<T extends string | number> {
  value: T
  label: ReactNode
  disabled?: boolean
  title?: string
}

export default function SegmentedControl<T extends string | number>({
  value,
  onChange,
  options,
  label,
  tone = 'light',
  size = 'md',
  className,
}: {
  value: T
  onChange: (value: T) => void
  options: SegmentOption<T>[]
  label: string
  tone?: 'light' | 'dark'
  size?: 'sm' | 'md'
  className?: string
}) {
  const id = useId()
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
    event.preventDefault()
    const enabled = options.filter((o) => !o.disabled)
    const index = enabled.findIndex((o) => o.value === value)
    const next = enabled[(index + (event.key === 'ArrowRight' ? 1 : -1) + enabled.length) % enabled.length]
    onChange(next.value)
    refs.current[options.indexOf(next)]?.focus()
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn(
        'inline-flex items-center rounded-xs border p-0.5',
        tone === 'dark' ? 'border-white/15 bg-white/[0.03]' : 'border-line bg-paper-2/60',
        className,
      )}
    >
      {options.map((option, i) => {
        const active = option.value === value
        return (
          <button
            key={String(option.value)}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            disabled={option.disabled}
            title={option.title}
            onClick={() => onChange(option.value)}
            className={cn(
              'relative whitespace-nowrap rounded-[1px] font-medium transition-colors duration-200 disabled:opacity-40',
              size === 'sm' ? 'h-7 px-2.5 text-[12px]' : 'h-8 px-3 text-[12.5px]',
              active
                ? tone === 'dark'
                  ? 'text-ink'
                  : 'text-paper'
                : tone === 'dark'
                  ? 'text-paper/70 hover:text-paper'
                  : 'text-quiet hover:text-ink',
            )}
          >
            {active && (
              <motion.span
                layoutId={`segment-${id}`}
                aria-hidden
                className={cn('absolute inset-0 rounded-[1px]', tone === 'dark' ? 'bg-paper' : 'bg-ink')}
                transition={{ type: 'spring', stiffness: 520, damping: 40 }}
              />
            )}
            <span className="relative">{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}
