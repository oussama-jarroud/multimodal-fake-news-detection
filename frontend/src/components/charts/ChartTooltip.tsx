import type { ReactNode } from 'react'

interface TooltipEntry {
  name?: unknown
  value?: unknown
  color?: string
  dataKey?: unknown
}

/** Editorial tooltip for Recharts. */
export default function ChartTooltip({
  active,
  payload,
  label,
  formatValue,
  formatLabel,
}: {
  active?: boolean
  payload?: readonly TooltipEntry[]
  label?: unknown
  formatValue?: (value: number, name: string) => ReactNode
  formatLabel?: (label: unknown) => ReactNode
}) {
  if (!active || !payload || payload.length === 0) return null
  return (
    <div className="min-w-[160px] rounded-xs border border-ink/15 bg-paper px-3 py-2.5 text-ink shadow-[0_16px_40px_-20px_rgba(0,0,0,0.45)]">
      <p className="label-mono mb-1.5 text-quiet">{formatLabel ? formatLabel(label) : String(label ?? '')}</p>
      <ul className="space-y-1">
        {payload.map((entry, i) => {
          const value = typeof entry.value === 'number' ? entry.value : Number(entry.value)
          const name = String(entry.name ?? entry.dataKey ?? '')
          return (
            <li key={i} className="flex items-center justify-between gap-4 text-[12px]">
              <span className="flex items-center gap-2">
                <span aria-hidden className="size-2 rounded-full" style={{ background: entry.color }} />
                {name}
              </span>
              <span className="font-mono tnum">
                {Number.isFinite(value) ? (formatValue ? formatValue(value, name) : value.toFixed(3)) : '—'}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
