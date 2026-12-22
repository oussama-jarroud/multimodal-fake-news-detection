import { motion, useInView, useReducedMotion } from 'motion/react'
import { useRef } from 'react'
import type { Binary, ScoreType } from '@/types/api'
import { cn } from '@/utils/cn'
import { formatScore } from '@/utils/format'
import { niceTicks, scaleDomain, scoreInfo } from '@/utils/scores'

interface ScoreScaleProps {
  score: number
  threshold: number
  scoreType: ScoreType
  prediction: Binary
  size?: 'lg' | 'md' | 'sm'
  tone?: 'light' | 'dark'
  domain?: [number, number]
  label?: string
  showAxis?: boolean
  animate?: boolean
  className?: string
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/**
 * Horizontal score visualisation with an explicit decision threshold. Scores
 * are always drawn on their own scale: logits and cosine scores never share an axis.
 */
export default function ScoreScale({
  score,
  threshold,
  scoreType,
  prediction,
  size = 'md',
  tone = 'light',
  domain,
  label,
  showAxis = size !== 'sm',
  animate = true,
  className,
}: ScoreScaleProps) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '0px 0px -5% 0px' })
  const reduce = useReducedMotion()
  const play = animate && !reduce
  const info = scoreInfo(scoreType)
  const [min, max] = domain ?? scaleDomain(score, threshold, scoreType)
  const pct = (v: number) => ((clamp(v, min, max) - min) / (max - min || 1)) * 100
  const s = pct(score)
  const t = pct(threshold)
  const offScale = score < min || score > max
  const mismatch = prediction === 1
  const color = mismatch ? 'var(--color-vermilion)' : 'var(--color-forest)'
  const dark = tone === 'dark'
  const ticks = niceTicks(min, max, size === 'lg' ? 6 : 4)
  const zone = info.mismatchAbove ? { left: `${t}%`, right: 0 } : { left: 0, width: `${t}%` }
  const trackHeight = size === 'lg' ? 'h-11' : size === 'md' ? 'h-8' : 'h-5'
  const scoreText = formatScore(score, info.digits)

  const ariaLabel = `${label ?? info.label}: ${scoreText}, decision threshold ${formatScore(threshold, info.digits)}. ${
    mismatch ? 'Potential mismatch' : 'No mismatch'
  }. ${info.axis}.`

  const track = (
    <div className={cn('relative', trackHeight, size === 'sm' && 'flex-1')}>
      <div
        aria-hidden
        className={cn('absolute inset-y-[28%]', dark ? 'opacity-50' : 'opacity-80', 'hatch-vermilion')}
        style={zone}
      />
      <div aria-hidden className={cn('absolute inset-x-0 top-1/2 h-px -translate-y-1/2', dark ? 'bg-paper/35' : 'bg-ink/30')} />
      <motion.div
        aria-hidden
        className={cn('absolute top-1/2 -translate-y-1/2', size === 'sm' ? 'h-[3px]' : 'h-[5px]')}
        style={{
          left: `${Math.min(s, t)}%`,
          width: `${Math.abs(s - t)}%`,
          background: color,
          transformOrigin: s >= t ? 'left center' : 'right center',
        }}
        initial={play ? { scaleX: 0 } : false}
        animate={inView || !play ? { scaleX: 1 } : { scaleX: 0 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: 0.12 }}
      />
      <div
        aria-hidden
        className={cn('absolute inset-y-0 w-px', dark ? 'bg-paper' : 'bg-ink')}
        style={{ left: `${t}%` }}
      />
      <motion.div
        aria-hidden
        className={cn(
          'absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rotate-45 border-2',
          size === 'sm' ? 'size-2' : 'size-3',
          dark ? 'border-ink' : 'border-paper',
        )}
        style={{ background: color }}
        initial={play ? { left: `${t}%` } : false}
        animate={{ left: inView || !play ? `${s}%` : `${t}%` }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: 0.12 }}
      />
      {offScale && (
        <span
          aria-hidden
          className={cn('label-mono absolute -top-1 text-[9px]', s > 50 ? 'right-0' : 'left-0', dark ? 'text-ash' : 'text-quiet')}
        >
          off scale
        </span>
      )}
    </div>
  )

  if (size === 'sm') {
    return (
      <div ref={ref} role="img" aria-label={ariaLabel} className={cn('flex items-center gap-3', className)}>
        {track}
        <span className="w-14 shrink-0 text-right font-mono text-[12px] tnum" style={{ color }}>
          {scoreText}
        </span>
      </div>
    )
  }

  return (
    <div ref={ref} role="img" aria-label={ariaLabel} className={cn('w-full', className)}>
      <div className="mb-2 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className={cn('label-mono', dark ? 'text-ash' : 'text-quiet')}>{label ?? info.label}</p>
          <p
            className={cn('mt-1 font-mono leading-none tnum', size === 'lg' ? 'text-[34px]' : 'text-[20px]')}
            style={{ color }}
          >
            {scoreText}
          </p>
        </div>
        <p className={cn('label-mono shrink-0 text-right', dark ? 'text-ash' : 'text-quiet')}>
          Threshold
          <span className={cn('mt-1 block font-mono text-[13px] normal-case tracking-normal', dark ? 'text-paper' : 'text-ink')}>
            {formatScore(threshold, info.digits)}
          </span>
        </p>
      </div>
      {track}
      {showAxis && (
        <div aria-hidden className="relative mt-1 h-4">
          {ticks.map((tick) => (
            <span
              key={tick}
              className={cn('absolute -translate-x-1/2 font-mono text-[10px] tnum', dark ? 'text-ash' : 'text-quiet')}
              style={{ left: `${pct(tick)}%` }}
            >
              {formatScore(tick, info.digits >= 3 ? 2 : 0)}
            </span>
          ))}
        </div>
      )}
      {size === 'lg' && (
        <div className={cn('mt-3 flex flex-wrap items-center justify-between gap-2 text-[11.5px]', dark ? 'text-ash' : 'text-quiet')}>
          <span className="font-mono">{info.axis}</span>
          <span className="label-mono">
            {info.mismatchAbove ? 'Mismatch side →' : '← Mismatch side'}
          </span>
        </div>
      )}
    </div>
  )
}
