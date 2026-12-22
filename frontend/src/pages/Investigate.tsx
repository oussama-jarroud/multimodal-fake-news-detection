import { AnimatePresence, useReducedMotion } from 'motion/react'
import { Images, Plus, TriangleAlert } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { AnalysisError, AnalysisProgress, DemoNotice, EmptyReport } from '@/components/investigation/AnalysisStatus'
import CaptionInput from '@/components/investigation/CaptionInput'
import ExamplePicker from '@/components/investigation/ExamplePicker'
import ImageInput from '@/components/investigation/ImageInput'
import { reportJson, type PrintJob } from '@/components/investigation/PrintReport'
import ReportActions from '@/components/investigation/ReportActions'
import ReportView from '@/components/investigation/ReportView'
import { CONNECTION_LABEL, ConnectionDot } from '@/components/layout/StatusIndicator'
import { Button } from '@/components/ui/Button'
import Disclaimer from '@/components/ui/Disclaimer'
import Kbd, { MOD_KEY } from '@/components/ui/Kbd'
import ProvenanceTag from '@/components/ui/ProvenanceTag'
import { usePrint } from '@/context/PrintContext'
import { useSystem } from '@/context/SystemContext'
import { useToast } from '@/context/ToastContext'
import { useUI } from '@/context/UIContext'
import { useWorkspace } from '@/context/WorkspaceContext'
import { getPhoto } from '@/data/photos'
import { useClipboardImage } from '@/hooks/useClipboardImage'
import { exampleForPhoto, hasFixture, normalizeCaption } from '@/services/fixtures'
import { cn } from '@/utils/cn'
import { downloadJson } from '@/utils/download'

export default function Investigate() {
  const ws = useWorkspace()
  const { state } = ws
  const { settings, connection } = useSystem()
  const { setStatusOpen } = useUI()
  const { notify } = useToast()
  const { printReport } = usePrint()
  const navigate = useNavigate()
  const reduce = useReducedMotion()
  const behavior: ScrollBehavior = reduce ? 'auto' : 'smooth'
  const [pickerOpen, setPickerOpen] = useState(false)
  const [compareOpen, setCompareOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const captionRef = useRef<HTMLTextAreaElement>(null)
  const reportRef = useRef<HTMLDivElement>(null)
  const previousStatus = useRef(state.status)

  const { loadFile, analyze, setImageError } = ws
  const onFile = useCallback((file: File) => void loadFile(file), [loadFile])
  const { readClipboard, clipboardSupported } = useClipboardImage(onFile)

  const paste = async () => {
    const result = await readClipboard()
    if (!result.ok) setImageError(result.message)
  }

  useEffect(() => {
    const prevent = (event: DragEvent) => {
      if (Array.from(event.dataTransfer?.types ?? []).includes('Files')) event.preventDefault()
    }
    window.addEventListener('dragover', prevent)
    window.addEventListener('drop', prevent)
    return () => {
      window.removeEventListener('dragover', prevent)
      window.removeEventListener('drop', prevent)
    }
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return
      if ((event.target as HTMLElement | null)?.closest('textarea')) return
      event.preventDefault()
      void analyze()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [analyze])

  useEffect(() => {
    const was = previousStatus.current
    previousStatus.current = state.status
    if (was === 'loading' && (state.status === 'success' || (state.status === 'error' && state.error?.kind !== 'validation'))) {
      window.setTimeout(() => reportRef.current?.scrollIntoView({ behavior, block: 'start' }), 80)
    }
  }, [state.status, state.error, behavior])

  const image = state.image
  const photo = image?.source === 'fixture' ? getPhoto(image.photoId) : null
  const example = exampleForPhoto(photo?.id)
  const demo = settings.mode === 'demo'
  const trimmed = state.caption.trim()
  const captionHasFixture = !!photo && !!trimmed && hasFixture(photo.id, trimmed)
  const demoReason: 'upload' | 'caption' | null =
    demo && image ? (image.source === 'upload' ? 'upload' : trimmed && !captionHasFixture ? 'caption' : null) : null
  const stale = state.status === 'success' && !!state.analyzed && normalizeCaption(state.analyzed.caption) !== normalizeCaption(trimmed)
  const validationError = state.status === 'error' && state.error?.kind === 'validation' ? state.error : null
  const imageAlt = photo?.alt ?? (image ? `Uploaded photograph: ${image.name}` : '')

  const job = (): PrintJob | null => {
    if (!state.outcome || !image || !state.analyzed) return null
    return {
      caseNumber: state.caseNumber,
      imageUrl: state.analyzed.imageUrl,
      imageAlt,
      image: { name: image.name, width: image.width, height: image.height, size: image.size, type: image.type, source: image.source },
      caption: state.analyzed.caption,
      outcome: state.outcome,
    }
  }

  const tryAnother = () => {
    ws.clearResult()
    setCompareOpen(false)
    window.requestAnimationFrame(() => {
      captionRef.current?.focus()
      captionRef.current?.select()
      captionRef.current?.scrollIntoView({ behavior, block: 'center' })
    })
  }

  const compare = () => {
    setCompareOpen(true)
    window.setTimeout(() => document.getElementById('report-compare')?.scrollIntoView({ behavior, block: 'start' }), 80)
  }

  const save = async () => {
    setSaving(true)
    try {
      await ws.save()
      notify('Investigation saved in this browser.', {
        tone: 'success',
        action: { label: 'View history', onClick: () => navigate('/history') },
      })
    } catch (error) {
      notify(error instanceof Error ? error.message : 'The investigation could not be saved.', { tone: 'error' })
    } finally {
      setSaving(false)
    }
  }

  const newInvestigation = () => {
    ws.reset()
    setCompareOpen(false)
    window.scrollTo({ top: 0, behavior })
  }

  const modeLine =
    connection === 'demo'
      ? 'Demo mode · only demonstration examples can be analysed · their predictions are illustrative fixtures'
      : connection === 'connected'
        ? `Live · ${settings.apiBaseUrl}`
        : connection === 'checking'
          ? `Live · connecting to ${settings.apiBaseUrl}`
          : `Live · ${settings.apiBaseUrl} is not responding — analyses will fail until it does`

  return (
    <>
      <title>Investigate — CONTEXT.</title>
      <div className="shell pt-24 lg:pt-28">
        <header className="grid-editorial gap-y-6 border-b border-ink/80 pb-6">
          <div className="col-span-4 md:col-span-8 lg:col-span-8">
            <p className="label-mono flex flex-wrap gap-x-2 text-quiet">
              <span>Workspace</span>
              <span aria-hidden>/</span>
              <span>
                Case <span className="text-ink">{state.caseNumber}</span>
              </span>
              <span aria-hidden>/</span>
              <span>{state.savedRecordId ? 'Saved' : 'Draft'}</span>
            </p>
            <h1 className="mt-4 font-serif text-[clamp(2.8rem,5.8vw,5.4rem)] leading-[0.92] tracking-[-0.02em]">
              Investigate a <em>pairing</em>
              <span className="text-vermilion">.</span>
            </h1>
          </div>
          <div className="col-span-4 flex flex-wrap items-end gap-2 md:col-span-8 lg:col-span-4 lg:justify-end">
            <Button variant="secondary" onClick={() => setPickerOpen(true)}>
              <Images aria-hidden className="size-4" /> Examples
            </Button>
            <Button variant="ghost" onClick={newInvestigation}>
              <Plus aria-hidden className="size-4" /> New investigation
            </Button>
          </div>
          <button
            type="button"
            onClick={() => setStatusOpen(true)}
            className={cn(
              'label-mono col-span-4 flex items-center gap-2 text-left md:col-span-8 lg:col-span-12',
              connection === 'unavailable' ? 'text-vermilion-ink' : 'text-quiet',
            )}
          >
            <ConnectionDot state={connection} />
            <span className="sr-only">{CONNECTION_LABEL[connection]}: </span>
            <span className="underline-offset-4 hover:underline">{modeLine}</span>
          </button>
        </header>

        <div className="grid-editorial mt-10 gap-y-12">
          <section aria-labelledby="photo-heading" className="col-span-4 md:col-span-8 lg:col-span-7">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="photo-heading" className="label-mono">
                01 — Photograph
              </h2>
              {photo && <ProvenanceTag kind="synthetic" detail="demonstration" />}
            </div>
            <ImageInput
              image={image}
              alt={imageAlt}
              error={state.imageError}
              onFile={onFile}
              onClear={ws.clearImage}
              onPaste={clipboardSupported ? paste : undefined}
              clipboardSupported={clipboardSupported}
              caption={trimmed || undefined}
            />
          </section>

          <section aria-labelledby="caption-heading" className="col-span-4 md:col-span-8 lg:col-span-5">
            <h2 id="caption-heading" className="sr-only">
              Caption and analysis
            </h2>
            <CaptionInput
              textareaRef={captionRef}
              value={state.caption}
              onChange={ws.setCaption}
              onSubmit={() => void ws.analyze()}
            />

            {example && (
              <div className="mt-5">
                <p className="label-mono text-quiet">Demonstration captions for this photograph</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {example.captions.map((caption) => {
                    const active = normalizeCaption(caption.text) === normalizeCaption(state.caption)
                    return (
                      <button
                        key={caption.id}
                        type="button"
                        onClick={() => ws.setCaption(caption.text)}
                        aria-pressed={active}
                        title={caption.text}
                        className={cn(
                          'label-mono rounded-xs border px-2.5 py-1.5 transition-colors',
                          active ? 'border-ink bg-ink text-paper' : 'border-ink/20 hover:border-ink/60',
                        )}
                      >
                        Caption {caption.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            <div className="mt-9">
              <p className="label-mono">03 — Assessment</p>
              <Button
                size="lg"
                className="mt-3 w-full justify-between"
                onClick={() => void ws.analyze()}
                disabled={state.status === 'loading'}
              >
                <span>{state.status === 'loading' ? 'Analysing…' : 'Analyse pairing'}</span>
                <span className="flex items-center gap-1 text-paper/70">
                  <Kbd>{MOD_KEY}</Kbd>
                  <Kbd>↵</Kbd>
                </span>
              </Button>
              {validationError && (
                <p role="alert" className="mt-3 flex items-start gap-2 text-[13px] text-vermilion-ink">
                  <TriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" /> {validationError.message}
                </p>
              )}
              {demoReason && (
                <DemoNotice reason={demoReason} onOpenStatus={() => setStatusOpen(true)} onPickExample={() => setPickerOpen(true)} />
              )}
              <Disclaimer className="mt-6" />
            </div>
          </section>
        </div>

        <div ref={reportRef} className="mt-16 scroll-mt-24 pb-24 lg:mt-20">
          <AnimatePresence mode="wait" initial={false}>
            {state.status === 'loading' ? (
              <AnalysisProgress key="loading" startedAt={state.startedAt} onCancel={ws.cancel} live={settings.mode === 'live'} />
            ) : state.status === 'error' && state.error && state.error.kind !== 'validation' ? (
              <AnalysisError
                key="error"
                error={state.error}
                onRetry={() => void ws.analyze()}
                onOpenStatus={() => setStatusOpen(true)}
                onPickExample={() => setPickerOpen(true)}
              />
            ) : state.outcome && image && state.analyzed ? (
              <ReportView
                key={state.outcome.response.request_id + state.outcome.receivedAt}
                caseNumber={state.caseNumber}
                imageUrl={state.analyzed.imageUrl}
                imageAlt={imageAlt}
                image={{ name: image.name, width: image.width, height: image.height, size: image.size, type: image.type, source: image.source }}
                caption={state.analyzed.caption}
                outcome={state.outcome}
                compareOpen={compareOpen}
                onCompareOpenChange={setCompareOpen}
                stale={stale}
                actions={
                  <ReportActions
                    onTryAnother={tryAnother}
                    onCompare={compare}
                    onSave={() => void save()}
                    saved={!!state.savedRecordId}
                    saving={saving}
                    onPrint={() => {
                      const j = job()
                      if (j) printReport(j)
                    }}
                    onDownloadJson={() => {
                      const j = job()
                      if (j) downloadJson(reportJson(j), `${state.caseNumber.toLowerCase()}-report.json`)
                    }}
                    onNew={newInvestigation}
                  />
                }
              />
            ) : (
              <EmptyReport key="empty" />
            )}
          </AnimatePresence>
        </div>
      </div>

      <ExamplePicker open={pickerOpen} onClose={() => setPickerOpen(false)} onSelect={(photoId, caption) => ws.loadFixture(photoId, caption)} />
    </>
  )
}
