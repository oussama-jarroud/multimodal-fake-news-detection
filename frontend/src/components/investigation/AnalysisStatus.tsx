import { motion } from 'motion/react'
import { Images, RotateCcw, Server, TriangleAlert, Unplug } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ApiError } from '@/services/api'
import { cn } from '@/utils/cn'
import { Button } from '../ui/Button'
import { IndeterminateBar } from '../ui/Progress'

export function AnalysisProgress({
  startedAt,
  onCancel,
  live,
}: {
  startedAt: number | null
  onCancel: () => void
  live: boolean
}) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 100)
    return () => window.clearInterval(id)
  }, [])
  const elapsed = startedAt ? (now - startedAt) / 1000 : 0
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="border-t-2 border-ink pt-5"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label-mono text-quiet">Processing</p>
          <p className="mt-2 font-serif text-[clamp(2rem,4vw,3.4rem)] leading-none">
            Reading the pairing<span className="text-vermilion">…</span>
          </p>
        </div>
        <div className="flex items-center gap-5">
          <p className="font-mono text-[13px] tnum text-quiet">{elapsed.toFixed(1)} s</p>
          <Button variant="secondary" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </div>
      <IndeterminateBar className="mt-6" />
      <p className="mt-3 text-[13px] text-quiet">
        {live
          ? 'The model server is encoding the image and caption and scoring the pair. Stage-level progress is not reported by the API.'
          : 'Replaying the recorded fixture for this demonstration example.'}
      </p>
    </motion.div>
  )
}

const ERROR_TITLE: Record<ApiError['kind'], string> = {
  timeout: 'The request timed out',
  network: 'Server unavailable',
  http: 'The server rejected the request',
  invalid_response: 'Unexpected response',
  aborted: 'Cancelled',
  demo_unavailable: 'Not available in demo mode',
  validation: 'Something is missing',
}

export function AnalysisError({
  error,
  onRetry,
  onOpenStatus,
  onPickExample,
}: {
  error: ApiError
  onRetry: () => void
  onOpenStatus: () => void
  onPickExample: () => void
}) {
  const Icon = error.kind === 'network' || error.kind === 'timeout' ? Unplug : TriangleAlert
  const demo = error.kind === 'demo_unavailable'
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      role="alert"
      className={cn('border-t-2 pt-5', demo ? 'border-ink' : 'border-vermilion')}
    >
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className={cn('label-mono flex items-center gap-2', demo ? 'text-quiet' : 'text-vermilion-ink')}>
            <Icon aria-hidden className="size-3.5" /> {error.status ? `HTTP ${error.status}` : error.kind.replace('_', ' ')}
          </p>
          <p className="mt-3 font-serif text-[clamp(2rem,4vw,3.2rem)] leading-[0.98]">{ERROR_TITLE[error.kind]}.</p>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-graphite">{error.message}</p>
          {error.detail && error.kind === 'invalid_response' && (
            <p className="mt-3 max-w-xl font-mono text-[12px] text-quiet">{error.detail}</p>
          )}
          {!demo && (
            <p className="mt-3 max-w-xl text-[13px] text-quiet">
              No demonstration result was substituted. The assessment is only shown when the model server returns one.
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-start gap-2 lg:col-span-5 lg:justify-end">
          {demo ? (
            <>
              <Button onClick={onOpenStatus}>
                <Server aria-hidden className="size-4" /> Connect model server
              </Button>
              <Button variant="secondary" onClick={onPickExample}>
                <Images aria-hidden className="size-4" /> Choose an example
              </Button>
            </>
          ) : (
            <>
              <Button onClick={onRetry}>
                <RotateCcw aria-hidden className="size-4" /> Try again
              </Button>
              <Button variant="secondary" onClick={onOpenStatus}>
                <Server aria-hidden className="size-4" /> System status
              </Button>
            </>
          )}
        </div>
      </div>
    </motion.div>
  )
}

export function DemoNotice({
  reason,
  onOpenStatus,
  onPickExample,
}: {
  reason: 'upload' | 'caption'
  onOpenStatus: () => void
  onPickExample: () => void
}) {
  return (
    <div className="mt-4 border border-ink/15 bg-paper-2/70 p-4">
      <p className="label-mono text-ink">Demo mode</p>
      <p className="mt-2 text-[13.5px] leading-relaxed text-graphite">
        {reason === 'upload'
          ? 'Your own photograph cannot be analysed without the model server. Connect it, or choose a demonstration example.'
          : 'This caption has no recorded fixture prediction. Connect the model server to analyse edited or new captions, or pick one of the demonstration captions.'}
      </p>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
        <button type="button" onClick={onOpenStatus} className="label-mono underline decoration-ink/30 underline-offset-4 hover:decoration-ink">
          Connect model server
        </button>
        <button type="button" onClick={onPickExample} className="label-mono underline decoration-ink/30 underline-offset-4 hover:decoration-ink">
          Choose an example
        </button>
      </div>
    </div>
  )
}

export function EmptyReport() {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="border-t-2 border-ink/15 pt-5">
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <p className="label-mono text-quiet">Report</p>
          <p className="mt-3 font-serif text-[clamp(1.9rem,3.6vw,2.9rem)] leading-[1.02] text-ink/45">
            The assessment will be filed here.
          </p>
        </div>
        <ul className="label-mono grid gap-2 text-quiet sm:grid-cols-2 lg:col-span-7">
          {[
            'Primary decision & raw score',
            'Decision threshold on its own scale',
            'Neural classifier result',
            'CLIP cosine baseline result',
            'Model agreement',
            'Model version & processing time',
          ].map((item, i) => (
            <li key={item} className="flex items-center gap-3 border-b border-line py-2.5">
              <span className="text-ink/40">{String(i + 1).padStart(2, '0')}</span> {item}
            </li>
          ))}
        </ul>
      </div>
    </motion.div>
  )
}
