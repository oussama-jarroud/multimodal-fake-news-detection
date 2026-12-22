import { modelName } from '@/data/models'
import type { AnalysisOutcome } from '@/types/domain'
import { formatBytes, formatDateTime, formatDuration, formatScore } from '@/utils/format'
import { typeLabel } from '@/utils/image'
import { DECISION_LABEL, scoreInfo } from '@/utils/scores'
import ScoreScale from '../charts/ScoreScale'
import { DISCLAIMER_TEXT } from '../ui/Disclaimer'
import { agreementSentence } from './ModelBreakdown'
import type { ReportImageMeta } from './ReportView'

export interface PrintJob {
  caseNumber: string
  imageUrl: string | null
  imageAlt: string
  image: ReportImageMeta
  caption: string
  outcome: AnalysisOutcome
}

export function reportJson(job: PrintJob) {
  return {
    report: 'CONTEXT. investigation report',
    case: job.caseNumber,
    generated_at: new Date().toISOString(),
    received_at: new Date(job.outcome.receivedAt).toISOString(),
    provenance: job.outcome.provenance === 'live' ? 'live_model_output' : 'illustrative_fixture',
    caption: job.caption,
    image: { name: job.image.name, width: job.image.width, height: job.image.height, size_bytes: job.image.size, type: job.image.type, source: job.image.source },
    response: job.outcome.response,
    client_round_trip_ms: job.outcome.roundTripMs,
    disclaimer: DISCLAIMER_TEXT,
  }
}

/** Print-only A4 layout, rendered into #print-root. */
export default function PrintReport({ job }: { job: PrintJob }) {
  const r = job.outcome.response
  const info = scoreInfo(r.score_type)
  const agreement = agreementSentence(r)
  const live = job.outcome.provenance === 'live'
  return (
    <article className="mx-auto max-w-[180mm] bg-white font-sans text-[11pt] text-ink">
      <header className="flex items-end justify-between border-b-2 border-ink pb-3">
        <div>
          <p className="text-[18pt] font-[800] uppercase leading-none tracking-[-0.04em]">
            Context<span className="text-vermilion">.</span>
          </p>
          <p className="label-mono mt-1 text-quiet">Investigation report</p>
        </div>
        <div className="label-mono text-right text-quiet">
          <p className="text-ink">{job.caseNumber}</p>
          <p>{formatDateTime(job.outcome.receivedAt)}</p>
          <p>{live ? `Live model output · ${r.model_version}` : 'Illustrative fixture · not a model output'}</p>
        </div>
      </header>

      <h1 className="mt-6 font-serif text-[30pt] leading-[1]">
        {DECISION_LABEL[r.decision]}
        <span className={r.prediction === 1 ? 'text-vermilion' : 'text-forest'}>.</span>
      </h1>
      <p className="mt-2 text-[10.5pt] text-graphite">
        Primary model {modelName(r.primary_model)} ({r.primary_model}) returned a {info.label.toLowerCase()} of{' '}
        {formatScore(r.score, info.digits)} against a decision threshold of {formatScore(r.threshold, info.digits)}.
      </p>

      <section className="print-avoid-break mt-6 grid grid-cols-[1fr_1.1fr] gap-6">
        <figure>
          {job.imageUrl && <img src={job.imageUrl} alt={job.imageAlt} className="max-h-[80mm] w-full object-contain" />}
          <p className="label-mono mt-2 text-quiet">
            {job.image.width} × {job.image.height} px · {formatBytes(job.image.size)} · {typeLabel(job.image.type, job.image.name)}
          </p>
        </figure>
        <div>
          <p className="label-mono text-quiet">Submitted caption</p>
          <p className="mt-1 font-serif text-[15pt] italic leading-snug">“{job.caption}”</p>
          <div className="mt-6">
            <ScoreScale
              size="md"
              animate={false}
              label={`${info.label} · primary`}
              score={r.score}
              threshold={r.threshold}
              scoreType={r.score_type}
              prediction={r.prediction}
            />
          </div>
        </div>
      </section>

      <section className="print-avoid-break mt-6">
        <p className="label-mono border-b border-ink pb-1">Models</p>
        <table className="mt-1 w-full text-left text-[9.5pt]">
          <thead className="label-mono text-quiet">
            <tr>
              <th className="py-1.5 font-medium">Model</th>
              <th className="py-1.5 font-medium">Score type</th>
              <th className="py-1.5 text-right font-medium">Score</th>
              <th className="py-1.5 text-right font-medium">Threshold</th>
              <th className="py-1.5 text-right font-medium">Prediction</th>
            </tr>
          </thead>
          <tbody className="font-mono">
            {r.models.map((m) => (
              <tr key={m.name} className="border-t border-line">
                <td className="py-1.5 font-sans">
                  {modelName(m.name, m.display_name)} {m.name === r.primary_model && '(primary)'}
                </td>
                <td className="py-1.5">{m.score_type}</td>
                <td className="py-1.5 text-right">{formatScore(m.score, scoreInfo(m.score_type).digits)}</td>
                <td className="py-1.5 text-right">{formatScore(m.threshold, scoreInfo(m.score_type).digits)}</td>
                <td className="py-1.5 text-right">{m.prediction === 1 ? 'Potential mismatch' : 'No mismatch'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {agreement && <p className="mt-2 text-[10pt]">{agreement.text}</p>}
        <p className="mt-1 text-[9pt] text-quiet">Scores are on separate scales and are not probabilities.</p>
      </section>

      <section className="print-avoid-break mt-6 grid grid-cols-3 gap-4 text-[9pt]">
        <div>
          <p className="label-mono text-quiet">Request ID</p>
          <p className="break-all font-mono">{r.request_id}</p>
        </div>
        <div>
          <p className="label-mono text-quiet">Processing time</p>
          <p className="font-mono">{formatDuration(r.processing_time_ms)}</p>
        </div>
        <div>
          <p className="label-mono text-quiet">Calibrated probability</p>
          <p className="font-mono">{r.calibrated_probability != null ? r.calibrated_probability.toFixed(3) : 'Not provided'}</p>
        </div>
      </section>

      <footer className="mt-8 border-t border-ink pt-3 text-[9pt] text-graphite">
        <p className="font-medium">{DISCLAIMER_TEXT}</p>
        <p className="mt-1 text-quiet">
          Generated by CONTEXT. — Beyond Shortcuts: Deep Learning for Out-of-Context Multimodal Misinformation Detection.
        </p>
      </footer>
    </article>
  )
}
