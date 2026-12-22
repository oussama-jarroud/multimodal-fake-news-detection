import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowRight, Check, RotateCcw, X } from 'lucide-react'
import { useState } from 'react'
import { getPhoto } from '@/data/photos'
import { modelName } from '@/data/models'
import { featuredExamples } from '@/services/fixtures'
import type { ExampleCaption } from '@/types/domain'
import { cn } from '@/utils/cn'
import { pad2 } from '@/utils/format'
import { splitModels } from '@/utils/scores'
import ScoreScale from '../charts/ScoreScale'
import { Button } from '../ui/Button'
import ProvenanceTag from '../ui/ProvenanceTag'
import { EASE_EDITORIAL, MaskedLines } from '../ui/Reveal'
import SectionLabel from '../ui/SectionLabel'

function CaptionOption({
  caption,
  selected,
  revealed,
  highlighted,
  onChoose,
  onPreview,
}: {
  caption: ExampleCaption
  selected: boolean
  revealed: boolean
  highlighted: boolean
  onChoose: () => void
  onPreview: (on: boolean) => void
}) {
  const original = caption.relation === 'original'
  const { neural } = splitModels(caption.fixture.models, caption.fixture.primary_model)
  return (
    <li className="relative border-b border-line">
      <motion.span
        aria-hidden
        className={cn('absolute inset-y-0 left-0 w-[3px] origin-top', original ? 'bg-forest' : 'bg-vermilion')}
        initial={false}
        animate={{ scaleY: revealed && (selected || original) ? 1 : 0 }}
        transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
      />
      <button
        type="button"
        aria-pressed={selected}
        onClick={onChoose}
        onMouseEnter={() => onPreview(true)}
        onMouseLeave={() => onPreview(false)}
        onFocus={() => onPreview(true)}
        onBlur={() => onPreview(false)}
        className={cn(
          'group grid w-full grid-cols-[2.5rem_1fr_auto] items-start gap-3 py-5 pl-3 pr-1 text-left transition-colors duration-200',
          !revealed && 'hover:bg-ink/[0.03]',
          highlighted && 'bg-ink/[0.035]',
        )}
      >
        <span className="label-mono pt-[7px] text-quiet">{caption.label}</span>
        <motion.span
          className="font-serif text-[21px] leading-[1.2] md:text-[23px]"
          animate={{ x: selected ? 6 : 0 }}
          transition={{ duration: 0.35, ease: EASE_EDITORIAL }}
        >
          {caption.text}
        </motion.span>
        <span className="pt-1.5">
          {revealed ? (
            original ? (
              <Check aria-hidden className="size-4 text-forest" />
            ) : (
              <X aria-hidden className="size-4 text-vermilion-ink" />
            )
          ) : (
            <ArrowRight aria-hidden className="size-4 -translate-x-1 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-60" />
          )}
        </span>
      </button>
      <AnimatePresence initial={false}>
        {revealed && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.4, ease: EASE_EDITORIAL }}
            className="overflow-hidden"
          >
            <div className="grid gap-3 pb-5 pl-[3.25rem] pr-1">
              <p className="label-mono flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className={original ? 'text-forest' : 'text-vermilion-ink'}>
                  {original ? 'Original pairing' : 'Written for another situation'}
                </span>
                {selected && <span className="text-ink">· Your answer</span>}
              </p>
              <p className="text-[13px] leading-relaxed text-quiet">{caption.note}</p>
              {neural && (
                <div className="max-w-sm">
                  <p className="label-mono mb-1 text-quiet">{modelName(neural.name)} · logit</p>
                  <ScoreScale
                    size="sm"
                    score={neural.score}
                    threshold={neural.threshold}
                    scoreType={neural.score_type}
                    prediction={neural.prediction}
                    domain={[-3.5, 3.5]}
                  />
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  )
}

export default function ThreeStories() {
  const reduce = useReducedMotion()
  const examples = featuredExamples()
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const example = examples[index]
  const photo = example ? getPhoto(example.photo) : null
  if (!example || !photo) return null

  const revealed = selected !== null
  const original = example.captions.find((c) => c.relation === 'original') ?? example.captions[0]
  const chosen = example.captions.find((c) => c.id === selected) ?? null
  const shown = example.captions.find((c) => c.id === (revealed ? (preview ?? selected) : preview)) ?? null
  const correct = chosen?.relation === 'original'

  const next = () => {
    setSelected(null)
    setPreview(null)
    setIndex((i) => (i + 1) % examples.length)
  }
  const reset = () => {
    setSelected(null)
    setPreview(null)
  }

  return (
    <section id="three-stories" aria-labelledby="stories-title" className="scroll-mt-16 border-t border-line py-24 lg:py-32">
      <div className="shell">
        <div className="grid-editorial items-end gap-y-8">
          <div className="col-span-4 md:col-span-8 lg:col-span-2 lg:self-start lg:pt-3">
            <SectionLabel index="02">Exhibit</SectionLabel>
          </div>
          <MaskedLines
            as="h2"
            label="One image. Three stories."
            className="col-span-4 md:col-span-8 lg:col-span-6"
            lines={[
              <span key="a" className="display-sans text-[clamp(2.9rem,6.6vw,6.4rem)]">
                One image<span className="text-vermilion">.</span>
              </span>,
              <span key="b" className="display-serif text-[clamp(3rem,7vw,6.8rem)]">
                Three stories.
              </span>,
            ]}
          />
          <div className="col-span-4 space-y-4 md:col-span-6 lg:col-span-4 lg:pb-3">
            <p className="text-[15px] leading-relaxed text-graphite">
              Each caption is plausible. Only one was written for this photograph. Choose the story you believe, then compare it
              with the others.
            </p>
            <ProvenanceTag kind="fixture" detail="labels by construction" />
          </div>
        </div>

        <div className="grid-editorial mt-14 gap-y-10 lg:mt-20">
          <figure className="col-span-4 md:col-span-8 lg:col-span-7">
            <div className="relative aspect-[3/2] overflow-hidden bg-ink">
              <AnimatePresence initial={false}>
                <motion.img
                  key={photo.id}
                  src={photo.src}
                  alt={photo.alt}
                  className="absolute inset-0 size-full object-cover"
                  initial={reduce ? { opacity: 0 } : { clipPath: 'inset(0 0 0 100%)' }}
                  animate={reduce ? { opacity: 1 } : { clipPath: 'inset(0 0 0 0%)' }}
                  exit={{ opacity: 1 }}
                  transition={{ duration: 0.95, ease: [0.76, 0, 0.24, 1] }}
                />
              </AnimatePresence>
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/90 via-ink/45 to-transparent px-5 pb-5 pt-20 text-paper md:px-7">
                <AnimatePresence mode="wait" initial={false}>
                  {shown ? (
                    <motion.div
                      key={shown.id}
                      initial={{ y: 16, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: -10, opacity: 0 }}
                      transition={{ duration: 0.3, ease: EASE_EDITORIAL }}
                    >
                      <p className="label-mono mb-2 text-paper/70">
                        Caption {shown.label}
                        {revealed && (shown.relation === 'original' ? ' · original' : ' · another story')}
                      </p>
                      <p className="max-w-[40ch] font-serif text-[clamp(1.15rem,2.1vw,1.75rem)] leading-[1.2]">“{shown.text}”</p>
                    </motion.div>
                  ) : (
                    <motion.p
                      key="pending"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="label-mono text-paper/70"
                    >
                      Caption pending — hover a story to try it on the image
                    </motion.p>
                  )}
                </AnimatePresence>
              </div>
              <div className="absolute left-3 top-3 flex flex-wrap gap-2">
                <span className="label-mono rounded-xs bg-ink/60 px-2 py-1 text-paper backdrop-blur-sm">
                  Exhibit {pad2(index + 1)} / {pad2(examples.length)}
                </span>
                <ProvenanceTag kind="synthetic" tone="dark" className="bg-ink/55 backdrop-blur-sm" />
              </div>
            </div>
            <figcaption className="label-mono mt-3 flex justify-between text-quiet">
              <span>{photo.subject}</span>
              <span>{photo.title}</span>
            </figcaption>
          </figure>

          <div className="col-span-4 md:col-span-8 lg:col-span-5">
            <p className="label-mono text-quiet">Which caption belongs to this photograph?</p>
            <ul className="mt-4 border-t border-ink/80">
              {example.captions.map((caption) => (
                <CaptionOption
                  key={caption.id}
                  caption={caption}
                  selected={selected === caption.id}
                  revealed={revealed}
                  highlighted={revealed && preview === caption.id}
                  onChoose={() => (revealed ? setPreview(caption.id) : setSelected(caption.id))}
                  onPreview={(on) => setPreview(on ? caption.id : null)}
                />
              ))}
            </ul>

            <div aria-live="polite">
              <AnimatePresence initial={false}>
                {revealed && chosen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.4, ease: EASE_EDITORIAL }}
                    className="mt-6 border border-ink/15 bg-paper-2/60 p-5"
                  >
                    <p className="font-serif text-[30px] leading-none">
                      {correct ? 'You found the original.' : `The original is caption ${original.label}.`}
                    </p>
                    <p className="mt-3 text-[13.5px] leading-relaxed text-quiet">{example.context}</p>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <ProvenanceTag kind="fixture" detail="scores are not model outputs" />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button onClick={next}>
                Next example <ArrowRight aria-hidden className="size-4" />
              </Button>
              <Button variant="secondary" onClick={reset} disabled={!revealed}>
                <RotateCcw aria-hidden className="size-3.5" /> Reset
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
