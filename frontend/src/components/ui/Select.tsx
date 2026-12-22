import { ChevronDown } from 'lucide-react'
import type { SelectHTMLAttributes } from 'react'
import { cn } from '@/utils/cn'

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string
  hideLabel?: boolean
  options: { value: string; label: string }[]
}

export default function Select({ label, hideLabel, options, className, id, ...props }: SelectProps) {
  const selectId = id ?? `select-${label.replace(/\s+/g, '-').toLowerCase()}`
  return (
    <label htmlFor={selectId} className={cn('inline-flex flex-col gap-1', className)}>
      <span className={cn('label-mono text-quiet', hideLabel && 'sr-only')}>{label}</span>
      <span className="relative inline-flex">
        <select
          id={selectId}
          className="h-9 w-full appearance-none rounded-xs border border-line bg-paper py-0 pl-3 pr-8 text-[13px] text-ink outline-none transition-colors hover:border-ink/40 focus-visible:border-ink"
          {...props}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-quiet" />
      </span>
    </label>
  )
}
