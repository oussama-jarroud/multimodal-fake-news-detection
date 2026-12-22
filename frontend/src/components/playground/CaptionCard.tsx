import { AnimatePresence, motion } from 'motion/react'
import { Copy, Play, SlidersHorizontal, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import type { PlaygroundCaption } from '@/hooks/usePlayground'
import { normalizeCaption } from '@/services/fixtures'
import type { FacetChange } from '@/types/domain'
import { modelName } from '@/data/models'
import { cn } from '@/utils/cn'
import { splitModels } from '@/utils/scores'
import ScoreScale from '../charts/ScoreScale'
import DecisionTag from '../ui/DecisionTag'
import { IconButton } from '../ui/IconButton'
import { IndeterminateBar } from '../ui/Progress'
import ProvenanceTag from '../ui/ProvenanceTag'
import DiffView from './DiffView'
import FacetEditor, { type FacetHints } from './FacetEditor'

export default function CaptionCard({
  caption,
  letter,
  isReference,
  referenceText,
  hints,
  canRemove,
  canAdd,
  highlighted,
  onHover,
  onText,
  onApply,
  onDuplicate,
  onRemove,
  onSetReference,
  onAnalyze,
}: {
  caption: PlaygroundCaption
  letter: string
  isReference: boolean
  referenceText: string
  hints: FacetHints | null
  canRemove: boolean
  canAdd: boolean
  highlighted: boolean
  onHover: (on: boolean) => void
  onText: (text: string) => void
  onApply: (text: string, change: FacetChange, mode: 'replace' | 'variant') => void
  onDuplicate: () => void
  onRemove: () => void
  onSetReference: () => void
  onAnalyze: () => void
}) {
  const [editorOpen, setEditorOpen] = useState(false)
  const [selection, setSelection] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const { result } = caption
  const stale =
    (result.status === 'done' || result.status === 'unavailable' || result.status === 'error') &&
    result.analyzedText !== '' &&
    normalizeCaption(result.analyzedText) !== normalizeCaption(caption.text)
  const differs = !isReference && normalizeCaption(caption.text) !== normalizeCaption(referenceText)

  const captureSelection = () => {
    const el = textareaRef.current
    if (!el) return
    const selected = el.value.slice(el.selectionStart, el.selectionEnd).trim()
    setSelection(selected)
  }

  return (
    <motion.article
      layout="position"
      id={`caption-${caption.id}`}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -16 }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      className={cn(
        'scroll-mt-28 border-t px-1 py-6 transition-colors duration-300',
        isReference ? 'border-ink' : 'border-line',
        highlighted && 'bg-paper-2/70',
      )}
      aria-label={`Caption ${letter}${isReference ? ', reference' : ''}`}
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-serif text-[30px] leading-none">{letter}</span>
          {isReference ? (
            <span className="label-mono rounded-xs bg-ink px-1.5 py-1 text-[10px] text-paper">Reference</span>
          ) : (
            <button type="button" onClick={onSetReference} className="label-mono text-quiet underline decoration-ink/25 underline-offset-4 hover:text-ink">
              Set as reference
            </button>
          )}
          {caption.changes.map((c, i) => (
            <span
              key={`${c.facet}-${i}`}
              title={`${c.from} → ${c.to}`}
              className="label-mono rounded-xs border border-vermilion/50 px-1.5 py-1 text-[10px] text-vermilion-ink"
            >
              Δ {c.facet}
            </span>
          ))}
        </div>
        <div className="flex items-center gap-0.5">
          <IconButton icon={SlidersHorizontal} label={`Change one fact in caption ${letter}`} onClick={() => setEditorOpen((o) => !o)} aria-expanded={editorOpen} />
          <IconButton icon={Copy} label={`Duplicate caption ${letter}`} onClick={onDuplicate} disabled={!canAdd} />
          <IconButton icon={Trash2} label={`Remove caption ${letter}`} onClick={onRemove} disabled={!canRemove} />
        </div>
      </header>

      <textarea
        ref={textareaRef}
        value={caption.text}
        onChange={(e) => onText(e.target.value)}
        onSelect={captureSelection}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault()
            onAnalyze()
          }
        }}
        rows={2}
        maxLength={400}
        aria-label={`Caption ${letter}`}
        placeholder="Write a caption for this photograph…"
        className="mt-3 w-full resize-y border-0 border-b border-ink/15 bg-transparent pb-2 font-serif text-[clamp(1.2rem,1.6vw,1.45rem)] leading-[1.25] outline-none placeholder:text-muted focus:border-ink focus-visible:outline-none"
      />

      {differs && caption.text.trim() && (
        <div className="mt-2">
          <p className="label-mono text-quiet">Against reference</p>
          <DiffView reference={referenceText} text={caption.text} className="mt-1 text-[16px] leading-snug text-graphite" />
        </div>
      )}

      <AnimatePresence initial={false}>
        {editorOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="overflow-hidden"
          >
            <FacetEditor
              text={caption.text}
              selection={selection}
              hints={hints}
              canCreate={canAdd}
              onApply={onApply}
              onClose={() => setEditorOpen(false)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
        <div className="min-w-0" aria-live="polite">
          {result.status === 'idle' && <p className="label-mono text-quiet">Not analysed yet</p>}
          {result.status === 'loading' && (
            <div className="pt-2">
              <p className="label-mono mb-2 text-quiet">Scoring…</p>
              <IndeterminateBar />
            </div>
          )}
          {(result.status === 'unavailable' || result.status === 'error') && (
            <p className={cn('text-[13px] leading-snug', result.status === 'error' ? 'text-vermilion-ink' : 'text-quiet')}>
              {result.message}
            </p>
          )}
          {result.status === 'done' && <CaptionScores result={result} />}
          {stale && (
            <p className="label-mono mt-2 text-vermilion-ink">Edited since this result · analyse again</p>
          )}
        </div>
        <button
          type="button"
          onClick={onAnalyze}
          disabled={result.status === 'loading'}
          className="label-mono inline-flex h-9 items-center gap-2 justify-self-start rounded-xs border border-ink/80 px-3 transition-colors hover:bg-ink hover:text-paper disabled:opacity-40"
        >
          <Play aria-hidden className="size-3" /> Analyse {letter}
        </button>
      </div>
    </motion.article>
  )
}

function CaptionScores({ result }: { result: Extract<PlaygroundCaption['result'], { status: 'done' }> }) {
  const r = result.outcome.response
  const { neural, baseline } = splitModels(r.models, r.primary_model)
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <DecisionTag prediction={r.prediction} size="sm" />
        <ProvenanceTag kind={result.outcome.provenance === 'live' ? 'live' : 'fixture'} />
      </div>
      {neural && (
        <div>
          <p className="label-mono mb-0.5 text-quiet">{modelName(neural.name, neural.display_name)} · logit</p>
          <ScoreScale size="sm" score={neural.score} threshold={neural.threshold} scoreType={neural.score_type} prediction={neural.prediction} domain={[-3.5, 3.5]} />
        </div>
      )}
      {baseline && (
        <div>
          <p className="label-mono mb-0.5 text-quiet">Baseline · −cos</p>
          <ScoreScale
            size="sm"
            score={baseline.score}
            threshold={baseline.threshold}
            scoreType={baseline.score_type}
            prediction={baseline.prediction}
            domain={[baseline.threshold - 0.09, baseline.threshold + 0.09]}
          />
        </div>
      )}
    </div>
  )
}
