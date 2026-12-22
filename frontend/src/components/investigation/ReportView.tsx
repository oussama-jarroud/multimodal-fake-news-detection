import { motion } from 'motion/react'
import { TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { modelName } from '@/data/models'
import type { AnalysisOutcome } from '@/types/domain'
import { cn } from '@/utils/cn'
import { formatBytes, formatDateTime, formatDuration, formatScore } from '@/utils/format'
import { typeLabel } from '@/utils/image'
import { DECISION_LABEL, scoreInfo } from '@/utils/scores'
import ScoreScale from '../charts/ScoreScale'
import DecisionTag from '../ui/DecisionTag'
import Disclaimer from '../ui/Disclaimer'
import Expandable from '../ui/Expandable'
import ImageWithFallback from '../ui/ImageWithFallback'
import ProvenanceTag from '../ui/ProvenanceTag'
import { EASE_EDITORIAL } from '../ui/Reveal'
import ModelBreakdown from './ModelBreakdown'

export interface ReportImageMeta {
  name: string
  width: number | null
  height: number | null
  size: number | null
  type: string
  source: 'upload' | 'fixture'
}

interface ReportViewProps {
  caseNumber: string
  imageUrl: string | null
  imageAlt: string
  image: ReportImageMeta
  caption: string
  outcome: AnalysisOutcome
  compareOpen: boolean
  onCompareOpenChange: (open: boolean) => void
  actions?: ReactNode
  stale?: boolean
  compact?: boolean
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-b border-line py-3">
      <dt className="label-mono text-quiet">{label}</dt>
      <dd className="mt-1 font-mono text-[13px] text-ink">{children}</dd>
    </div>
  )
}

export default function ReportView({
  caseNumber,
  imageUrl,
  imageAlt,
  image,
  caption,
  outcome,
  compareOpen,
  onCompareOpenChange,
  actions,
  stale,
  compact,
}: ReportViewProps) {
  const r = outcome.response
  const info = scoreInfo(r.score_type)
  const mismatch = r.prediction === 1
  const live = outcome.provenance === 'live'
  const primaryName = modelName(r.primary_model)

  return (
    <motion.article
      aria-labelledby="report-title"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5, ease: EASE_EDITORIAL }}
      className="border-t-2 border-ink pt-5"
    >
      <header>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="label-mono text-quiet">
            Report · <span className="text-ink">{caseNumber}</span> · {formatDateTime(outcome.receivedAt)}
          </p>
          <ProvenanceTag kind={live ? 'live' : 'fixture'} detail={live ? r.model_version : 'not a model output'} />
        </div>
        <h2
          id="report-title"
          className={cn('mt-6 max-w-[16ch] font-serif leading-[0.94] tracking-[-0.02em]', compact ? 'text-[clamp(2.2rem,4vw,3.4rem)]' : 'text-[clamp(2.6rem,5.6vw,5.2rem)]')}
        >
          {DECISION_LABEL[r.decision]}
          <span className={mismatch ? 'text-vermilion' : 'text-forest'}>.</span>
        </h2>
        <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-graphite">
          The primary model, {primaryName}, returned a {info.label.toLowerCase()} of {formatScore(r.score, info.digits)}
          {mismatch ? ', above' : ', not above'} its decision threshold of {formatScore(r.threshold, info.digits)}.
        </p>
      </header>

      {stale && (
        <p className="mt-6 flex items-start gap-2 border-l-2 border-vermilion pl-3 text-[13.5px] text-graphite">
          <TriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0 text-vermilion-ink" />
          The caption has changed since this report was filed. Run the analysis again to assess the new wording.
        </p>
      )}
      {r.contract_warnings && r.contract_warnings.length > 0 && (
        <div className="mt-6 border-l-2 border-vermilion pl-3 text-[13px] text-graphite">
          <p className="label-mono text-vermilion-ink">Contract check</p>
          <ul className="mt-1 list-disc pl-4">
            {r.contract_warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid-editorial mt-10 gap-y-10">
        <figure className={cn('col-span-4 self-start md:col-span-3', compact ? 'lg:col-span-5' : 'lg:sticky lg:top-[calc(var(--nav-offset,64px)+24px)] lg:col-span-5')}>
          <div className="flex aspect-[4/3] items-center justify-center overflow-hidden bg-paper-2">
            <ImageWithFallback src={imageUrl ?? undefined} alt={imageAlt} className="max-h-full max-w-full object-contain" />
          </div>
          <figcaption className="mt-4">
            <p className="label-mono text-quiet">Submitted caption</p>
            <p className="mt-2 font-serif text-[22px] italic leading-snug">“{caption}”</p>
            <p className="label-mono mt-3 text-quiet">
              {image.width && image.height ? `${image.width} × ${image.height} px` : '—'} · {formatBytes(image.size)} ·{' '}
              {typeLabel(image.type, image.name)} · {image.source === 'upload' ? 'upload' : 'demonstration'}
            </p>
          </figcaption>
        </figure>

        <div className="col-span-4 md:col-span-5 lg:col-span-7 lg:col-start-6">
          <Expandable index="01" title="Primary model decision" defaultOpen meta={<DecisionTag prediction={r.prediction} size="sm" />}>
            <ScoreScale
              size="lg"
              label={`${primaryName} · ${info.label}`}
              score={r.score}
              threshold={r.threshold}
              scoreType={r.score_type}
              prediction={r.prediction}
            />
            <dl className="mt-6 grid grid-cols-2 gap-x-6">
              <Fact label="Primary model">{r.primary_model}</Fact>
              <Fact label="Model version">{r.model_version}</Fact>
              <Fact label="Raw score">{formatScore(r.score, info.digits)}</Fact>
              <Fact label="Decision threshold">{formatScore(r.threshold, info.digits)}</Fact>
              <Fact label="Score type">{r.score_type}</Fact>
              <Fact label="Calibrated probability">
                {r.calibrated_probability != null ? r.calibrated_probability.toFixed(3) : 'Not provided'}
              </Fact>
            </dl>
            <p className="mt-4 text-[13px] leading-relaxed text-quiet">
              {info.note}
              {r.calibrated_probability == null && ' No probability is shown because the backend did not supply a validated, calibrated one.'}
            </p>
          </Expandable>

          <Expandable
            index="02"
            id="report-compare"
            title="Model comparison"
            open={compareOpen}
            onOpenChange={onCompareOpenChange}
            meta={<span className="label-mono text-quiet">{r.models.length} models</span>}
          >
            <ModelBreakdown response={r} />
          </Expandable>

          <Expandable index="03" title="Technical record">
            <dl className="grid grid-cols-2 gap-x-6">
              <Fact label="Request ID">
                <span className="break-all">{r.request_id}</span>
              </Fact>
              <Fact label="Provenance">{live ? 'Live model server' : 'Illustrative fixture'}</Fact>
              <Fact label="Processing time (server)">{formatDuration(r.processing_time_ms)}</Fact>
              <Fact label="Round trip (client)">{formatDuration(outcome.roundTripMs)}</Fact>
              <Fact label="Received">{formatDateTime(outcome.receivedAt)}</Fact>
              <Fact label="Models returned">{r.models.map((m) => m.name).join(', ')}</Fact>
            </dl>
          </Expandable>

          <div className="border-t border-ink/80 pt-6">
            <Disclaimer />
          </div>
          {actions && <div className="mt-6">{actions}</div>}
        </div>
      </div>
    </motion.article>
  )
}
