import { AnimatePresence } from 'motion/react'
import { Download, Play, Plus, RotateCcw, Square } from 'lucide-react'
import { useMemo, useState } from 'react'
import CaptionCard from '@/components/playground/CaptionCard'
import type { FacetHints } from '@/components/playground/FacetEditor'
import PhotoPanel from '@/components/playground/PhotoPanel'
import ScoreComparison, { comparisonRows } from '@/components/playground/ScoreComparison'
import { CONNECTION_LABEL, ConnectionDot } from '@/components/layout/StatusIndicator'
import { Button } from '@/components/ui/Button'
import Popover from '@/components/ui/Popover'
import ProvenanceTag from '@/components/ui/ProvenanceTag'
import { MaskedLines } from '@/components/ui/Reveal'
import { useSystem } from '@/context/SystemContext'
import { useUI } from '@/context/UIContext'
import { getPhoto } from '@/data/photos'
import { MAX_CAPTIONS, MIN_CAPTIONS, usePlayground } from '@/hooks/usePlayground'
import { playgroundSetFor } from '@/services/fixtures'
import type { Facet } from '@/types/domain'
import { downloadCsv, downloadJson } from '@/utils/download'
import { DISCLAIMER_TEXT } from '@/components/ui/Disclaimer'

const FACET_KEYS: Facet[] = ['person', 'action', 'location', 'date', 'event']

export default function Playground() {
  const pg = usePlayground('square-gathering')
  const { state } = pg
  const { connection } = useSystem()
  const { setStatusOpen } = useUI()
  const [hovered, setHovered] = useState<string | null>(null)
  const [exportOpen, setExportOpen] = useState(false)
  const set = playgroundSetFor(state.photoId)
  const photo = getPhoto(state.photoId)
  const reference = state.captions.find((c) => c.id === state.referenceId) ?? state.captions[0]

  const hintsFor = useMemo(() => {
    if (!set) return () => null
    return (text: string): FacetHints => {
      const spans: FacetHints['spans'] = {}
      for (const facet of FACET_KEYS) {
        const candidates = [set.facets[facet], ...(set.suggestions[facet] ?? [])]
        const match = candidates.find((c) => c && text.includes(c))
        if (match) spans[facet] = match
      }
      return { spans, suggestions: set.suggestions }
    }
  }, [set])

  const focusCard = (id: string) => {
    document.getElementById(`caption-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setHovered(id)
  }

  const exportRows = () => {
    const rows = comparisonRows(state.captions, state.referenceId)
    const ref = rows.find((r) => r.isReference)
    return state.captions.map((c, i) => ({
      caption: rows[i].letter,
      is_reference: rows[i].isReference,
      text: c.text,
      changes: c.changes.map((ch) => `${ch.facet}: ${ch.from} -> ${ch.to}`).join('; '),
      provenance: c.result.status === 'done' ? c.result.outcome.provenance : c.result.status,
      primary_model: c.result.status === 'done' ? c.result.outcome.response.primary_model : '',
      neural_logit: rows[i].neural,
      neural_threshold: rows[i].neuralThreshold,
      neural_prediction: rows[i].neuralPrediction,
      cosine_score: rows[i].cosine,
      cosine_threshold: rows[i].cosineThreshold,
      cosine_prediction: rows[i].cosinePrediction,
      delta_logit_vs_reference:
        rows[i].neural !== null && ref?.neural != null && !rows[i].isReference ? Number((rows[i].neural! - ref.neural).toFixed(4)) : null,
    }))
  }

  const image = state.upload ? state.upload.name : (photo?.id ?? 'image')
  const anyLoading = state.captions.some((c) => c.result.status === 'loading')

  return (
    <>
      <title>Playground — CONTEXT.</title>
      <header className="shell pb-10 pt-24 lg:pb-14 lg:pt-28">
        <div className="grid-editorial items-end gap-y-8">
          <div className="col-span-4 md:col-span-8 lg:col-span-7">
            <p className="label-mono text-quiet">Context playground · signature experiment</p>
            <MaskedLines
              as="h1"
              trigger="mount"
              label="Change the words. Keep the image."
              className="mt-5"
              lines={[
                <span key="a" className="display-sans text-[clamp(2.8rem,6.6vw,6.4rem)]">
                  Change the words<span className="text-vermilion">.</span>
                </span>,
                <span key="b" className="display-serif text-[clamp(3rem,7vw,6.8rem)]">
                  Keep the image.
                </span>,
              ]}
            />
          </div>
          <div className="col-span-4 space-y-4 md:col-span-6 lg:col-span-5">
            <p className="text-[15px] leading-relaxed text-graphite">
              Hold one photograph still and rewrite its caption: move it in place or time, swap the people, the action or the
              event. Then compare how the models react to each version.
            </p>
            <button type="button" onClick={() => setStatusOpen(true)} className="label-mono flex items-center gap-2 text-quiet hover:text-ink">
              <ConnectionDot state={connection} /> {CONNECTION_LABEL[connection]}
              {connection === 'demo' && ' · recorded variations only'}
            </button>
          </div>
        </div>
      </header>

      <div className="border-t border-ink/80 lg:grid lg:grid-cols-2">
        <PhotoPanel
          photoId={state.photoId}
          upload={state.upload}
          uploadError={state.uploadError}
          onSelectPhoto={pg.selectPhoto}
          onUpload={(file) => void pg.uploadFile(file)}
        />

        <div className="min-w-0 px-5 pb-24 pt-6 md:px-8 lg:px-10 xl:px-14">
          <div className="sticky top-[var(--nav-offset,64px)] z-20 -mx-5 flex flex-wrap items-center justify-between gap-3 border-b border-line bg-paper/92 px-5 py-3 backdrop-blur-[6px] transition-[top] duration-300 md:-mx-8 md:px-8 lg:-mx-10 lg:px-10 xl:-mx-14 xl:px-14">
            <p className="label-mono text-quiet">
              {state.captions.length} / {MAX_CAPTIONS} captions
            </p>
            <div className="flex flex-wrap gap-2">
              {state.analyzingAll ? (
                <Button size="sm" variant="secondary" onClick={pg.cancelAll}>
                  <Square aria-hidden className="size-3" /> Cancel
                </Button>
              ) : (
                <Button size="sm" onClick={() => void pg.analyzeAll()} disabled={anyLoading}>
                  <Play aria-hidden className="size-3.5" /> Analyse all
                </Button>
              )}
              <Button size="sm" variant="secondary" onClick={pg.add} disabled={state.captions.length >= MAX_CAPTIONS}>
                <Plus aria-hidden className="size-3.5" /> Add caption
              </Button>
              <Button size="sm" variant="ghost" onClick={pg.reset}>
                <RotateCcw aria-hidden className="size-3.5" /> Reset
              </Button>
              <div className="relative">
                <Button size="sm" variant="ghost" onClick={() => setExportOpen((o) => !o)} aria-expanded={exportOpen} aria-haspopup="dialog">
                  <Download aria-hidden className="size-3.5" /> Export
                </Button>
                <Popover open={exportOpen} onClose={() => setExportOpen(false)} label="Export comparison" className="w-60 p-1.5">
                  <button
                    type="button"
                    className="block w-full rounded-xs px-3 py-2.5 text-left text-[13.5px] hover:bg-ink/[0.05]"
                    onClick={() => {
                      downloadCsv(exportRows(), `context-comparison-${image}.csv`)
                      setExportOpen(false)
                    }}
                  >
                    Comparison table (CSV)
                  </button>
                  <button
                    type="button"
                    className="block w-full rounded-xs px-3 py-2.5 text-left text-[13.5px] hover:bg-ink/[0.05]"
                    onClick={() => {
                      downloadJson(
                        {
                          generated_at: new Date().toISOString(),
                          image: state.upload ? { name: state.upload.name, source: 'upload' } : { id: state.photoId, source: 'demonstration' },
                          reference: reference?.text,
                          captions: exportRows(),
                          note: 'Variations in model scores do not prove that individual words caused a prediction.',
                          disclaimer: DISCLAIMER_TEXT,
                        },
                        `context-comparison-${image}.json`,
                      )
                      setExportOpen(false)
                    }}
                  >
                    Full comparison (JSON)
                  </button>
                </Popover>
              </div>
            </div>
          </div>

          {state.batchError && (
            <p role="alert" className="mt-4 border-l-2 border-vermilion pl-3 text-[13.5px] text-graphite">
              {state.batchError} No demonstration values were substituted.
            </p>
          )}
          {state.upload && connection === 'demo' && (
            <p className="mt-4 border border-ink/15 bg-paper-2/70 p-4 text-[13.5px] leading-relaxed text-graphite">
              Demo mode cannot score your own photograph. You can still edit captions and compare their wording.{' '}
              <button type="button" onClick={() => setStatusOpen(true)} className="underline underline-offset-4">
                Connect the model server
              </button>{' '}
              to analyse them.
            </p>
          )}
          {!state.upload && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <ProvenanceTag kind="fixture" detail={set ? 'recorded facet variations' : 'three recorded captions'} />
            </div>
          )}

          <div className="mt-2">
            <AnimatePresence initial={false}>
              {state.captions.map((caption, i) => (
                <CaptionCard
                  key={caption.id}
                  caption={caption}
                  letter={String.fromCharCode(65 + i)}
                  isReference={caption.id === state.referenceId}
                  referenceText={reference?.text ?? ''}
                  hints={hintsFor(caption.text)}
                  canRemove={state.captions.length > MIN_CAPTIONS}
                  canAdd={state.captions.length < MAX_CAPTIONS}
                  highlighted={hovered === caption.id}
                  onHover={(on) => setHovered(on ? caption.id : null)}
                  onText={(text) => pg.setText(caption.id, text)}
                  onApply={(text, change, mode) =>
                    mode === 'replace' ? pg.applyChange(caption.id, text, change) : pg.createVariant(caption.id, text, change)
                  }
                  onDuplicate={() => pg.duplicate(caption.id)}
                  onRemove={() => pg.remove(caption.id)}
                  onSetReference={() => pg.setReference(caption.id)}
                  onAnalyze={() => void pg.analyzeOne(caption.id)}
                />
              ))}
            </AnimatePresence>
          </div>

          <div className="mt-12">
            <ScoreComparison
              captions={state.captions}
              referenceId={state.referenceId}
              hoveredId={hovered}
              onHover={setHovered}
              onSelect={focusCard}
            />
          </div>
        </div>
      </div>
    </>
  )
}
