import { TriangleAlert } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { PlaygroundCaption } from '@/hooks/usePlayground'
import { modelName } from '@/data/models'
import { cn } from '@/utils/cn'
import { diffWords } from '@/utils/diff'
import { formatScore, formatSigned } from '@/utils/format'
import { splitModels } from '@/utils/scores'
import { AXIS_LINE, AXIS_TICK, COLORS } from '../charts/chartTheme'
import ChartTooltip from '../charts/ChartTooltip'
import SegmentedControl from '../ui/SegmentedControl'
import DiffView, { DiffLegend } from './DiffView'

interface Row {
  id: string
  letter: string
  isReference: boolean
  neural: number | null
  neuralThreshold: number | null
  neuralPrediction: 0 | 1 | null
  neuralName: string | null
  cosine: number | null
  cosineThreshold: number | null
  cosinePrediction: 0 | 1 | null
}

export function comparisonRows(captions: PlaygroundCaption[], referenceId: string): Row[] {
  return captions.map((c, i) => {
    const letter = String.fromCharCode(65 + i)
    if (c.result.status !== 'done') {
      return {
        id: c.id,
        letter,
        isReference: c.id === referenceId,
        neural: null,
        neuralThreshold: null,
        neuralPrediction: null,
        neuralName: null,
        cosine: null,
        cosineThreshold: null,
        cosinePrediction: null,
      }
    }
    const r = c.result.outcome.response
    const { neural, baseline } = splitModels(r.models, r.primary_model)
    return {
      id: c.id,
      letter,
      isReference: c.id === referenceId,
      neural: neural?.score ?? null,
      neuralThreshold: neural?.threshold ?? null,
      neuralPrediction: neural?.prediction ?? null,
      neuralName: neural?.name ?? null,
      cosine: baseline?.score ?? null,
      cosineThreshold: baseline?.threshold ?? null,
      cosinePrediction: baseline?.prediction ?? null,
    }
  })
}

function MiniChart({
  rows,
  dataKey,
  threshold,
  hoveredId,
  onHover,
  onSelect,
  digits,
  height,
  zeroLabel,
}: {
  rows: (Row & { value: number | null })[]
  dataKey: 'value'
  threshold: number | null
  hoveredId: string | null
  onHover: (id: string | null) => void
  onSelect: (id: string) => void
  digits: number
  height: number
  zeroLabel: string
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={rows} margin={{ top: 12, right: 8, bottom: 0, left: 0 }} onMouseLeave={() => onHover(null)}>
        <CartesianGrid vertical={false} stroke={COLORS.line} strokeDasharray="2 4" />
        <XAxis dataKey="letter" tick={AXIS_TICK} axisLine={AXIS_LINE} tickLine={false} />
        <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} width={48} tickFormatter={(v: number) => v.toFixed(digits === 3 ? 2 : 1)} />
        <Tooltip
          cursor={{ fill: 'rgba(23,23,23,0.04)' }}
          content={(props) => (
            <ChartTooltip
              active={props.active}
              payload={props.payload as never}
              label={props.label}
              formatLabel={(l) => `Caption ${String(l)}`}
              formatValue={(v) => formatScore(v, digits)}
            />
          )}
        />
        {threshold !== null && (
          <ReferenceLine
            y={threshold}
            stroke={COLORS.ink}
            strokeDasharray="4 3"
            label={{ value: zeroLabel, position: 'insideTopRight', fill: COLORS.quiet, fontSize: 10, fontFamily: 'IBM Plex Mono' }}
          />
        )}
        <Bar
          dataKey={dataKey}
          name="Score"
          radius={[2, 2, 2, 2]}
          maxBarSize={56}
          onMouseEnter={(entry) => onHover((entry as { payload?: Row }).payload?.id ?? null)}
          onClick={(entry) => {
            const id = (entry as { payload?: Row }).payload?.id
            if (id) onSelect(id)
          }}
          isAnimationActive
          animationDuration={600}
        >
          {rows.map((row) => {
            const pred = dataKey === 'value' ? row.neuralPrediction ?? row.cosinePrediction : null
            const fill = row.isReference ? COLORS.ink : pred === 1 ? COLORS.vermilion : COLORS.forest
            return (
              <Cell
                key={row.id}
                cursor="pointer"
                fill={fill}
                fillOpacity={hoveredId && hoveredId !== row.id ? 0.35 : 1}
              />
            )
          })}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export default function ScoreComparison({
  captions,
  referenceId,
  hoveredId,
  onHover,
  onSelect,
}: {
  captions: PlaygroundCaption[]
  referenceId: string
  hoveredId: string | null
  onHover: (id: string | null) => void
  onSelect: (id: string) => void
}) {
  const [view, setView] = useState<'raw' | 'delta'>('raw')
  const rows = useMemo(() => comparisonRows(captions, referenceId), [captions, referenceId])
  const reference = rows.find((r) => r.isReference) ?? null
  const referenceCaption = captions.find((c) => c.id === referenceId)
  const scored = rows.filter((r) => r.neural !== null)
  const neuralName = scored[0]?.neuralName ?? null
  const canDelta = reference?.neural !== null && reference?.neural !== undefined

  const neuralRows = rows.map((r) => ({
    ...r,
    value:
      r.neural === null ? null : view === 'delta' && canDelta && reference?.neural != null ? r.neural - reference.neural : r.neural,
  }))
  const cosineRows = rows.map((r) => ({
    ...r,
    value:
      r.cosine === null ? null : view === 'delta' && reference?.cosine != null ? r.cosine - reference.cosine : r.cosine,
  }))
  const neuralThreshold = view === 'delta' ? 0 : (scored[0]?.neuralThreshold ?? null)
  const cosineThreshold = view === 'delta' ? 0 : (rows.find((r) => r.cosineThreshold !== null)?.cosineThreshold ?? null)

  return (
    <section aria-labelledby="comparison-title" className="border-t-2 border-ink pt-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label-mono text-quiet">Comparison</p>
          <h2 id="comparison-title" className="mt-2 font-serif text-[clamp(2rem,3.4vw,3rem)] leading-none">
            How the score <em>moves.</em>
          </h2>
        </div>
        <SegmentedControl
          label="Chart values"
          size="sm"
          value={view}
          onChange={setView}
          options={[
            { value: 'raw', label: 'Raw score' },
            { value: 'delta', label: 'Δ vs reference', disabled: !canDelta, title: canDelta ? undefined : 'Analyse the reference caption first' },
          ]}
        />
      </div>

      <div
        role="note"
        className="mt-6 flex items-start gap-3 border border-vermilion/40 bg-vermilion/[0.05] px-4 py-3 text-[13.5px] leading-snug text-graphite"
      >
        <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-vermilion-ink" />
        <p>
          <strong className="font-semibold">Correlation, not causation.</strong> Variations in model scores do not prove that
          individual words caused a prediction. Each edit changes the whole embedding of the caption.
        </p>
      </div>

      {scored.length === 0 ? (
        <p className="mt-8 border border-dashed border-ink/25 px-5 py-10 text-center text-[14px] text-quiet">
          Analyse two or more captions to compare their scores. Charts keep the neural logit and the cosine baseline on
          separate scales.
        </p>
      ) : (
        <div className="mt-8 grid gap-8 xl:grid-cols-[1.4fr_1fr]">
          <figure>
            <figcaption className="label-mono mb-2 flex justify-between text-quiet">
              <span>{neuralName ? modelName(neuralName) : 'Neural classifier'} · {view === 'delta' ? 'Δ logit' : 'logit'}</span>
              <span>Higher = more inconsistent</span>
            </figcaption>
            <MiniChart
              rows={neuralRows}
              dataKey="value"
              threshold={neuralThreshold}
              hoveredId={hoveredId}
              onHover={onHover}
              onSelect={onSelect}
              digits={2}
              height={230}
              zeroLabel={view === 'delta' ? 'reference' : 'threshold'}
            />
          </figure>
          <figure>
            <figcaption className="label-mono mb-2 flex justify-between text-quiet">
              <span>CLIP baseline · {view === 'delta' ? 'Δ −cos' : '−cos'}</span>
              <span>Separate scale</span>
            </figcaption>
            <MiniChart
              rows={cosineRows}
              dataKey="value"
              threshold={cosineThreshold}
              hoveredId={hoveredId}
              onHover={onHover}
              onSelect={onSelect}
              digits={3}
              height={230}
              zeroLabel={view === 'delta' ? 'reference' : 'threshold'}
            />
          </figure>
        </div>
      )}

      <div className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="label-mono text-quiet">Word-level differences against reference {reference?.letter}</p>
          <DiffLegend />
        </div>
        <ol className="mt-3 border-t border-line">
          {captions.map((caption, i) => {
            const row = rows[i]
            const stats = referenceCaption ? diffWords(referenceCaption.text, caption.text).stats : null
            const delta = row.neural !== null && reference?.neural != null && !row.isReference ? row.neural - reference.neural : null
            return (
              <li
                key={caption.id}
                onMouseEnter={() => onHover(caption.id)}
                onMouseLeave={() => onHover(null)}
                className={cn(
                  'grid grid-cols-[2rem_1fr] gap-3 border-b border-line py-4 transition-colors md:grid-cols-[2rem_1fr_9rem]',
                  hoveredId === caption.id && 'bg-paper-2/70',
                )}
              >
                <button type="button" onClick={() => onSelect(caption.id)} className="font-serif text-[24px] leading-none hover:text-vermilion-ink" aria-label={`Go to caption ${row.letter}`}>
                  {row.letter}
                </button>
                {row.isReference ? (
                  <p className="font-serif text-[18px] leading-snug">
                    {caption.text || <span className="text-muted">Empty caption</span>}
                    <span className="label-mono ml-2 align-middle text-quiet">reference</span>
                  </p>
                ) : (
                  <DiffView reference={referenceCaption?.text ?? ''} text={caption.text} className="text-[18px] leading-snug" />
                )}
                <div className="label-mono col-start-2 flex gap-4 text-quiet md:col-start-auto md:flex-col md:items-end md:gap-1 md:text-right">
                  {stats && !row.isReference && (
                    <span>
                      +{stats.inserted} · −{stats.removed} · ~{stats.changed}
                    </span>
                  )}
                  {delta !== null && (
                    <span className={delta > 0 ? 'text-vermilion-ink' : 'text-forest'}>Δ logit {formatSigned(delta, 2)}</span>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
