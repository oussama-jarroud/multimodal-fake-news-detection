import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll } from 'motion/react'
import { useMemo, useRef, useState } from 'react'
import { getPhoto } from '@/data/photos'
import { playgroundSetFor } from '@/services/fixtures'
import type { Facet } from '@/types/domain'
import type { FixtureResponse } from '@/types/api'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/utils/cn'
import { pad2 } from '@/utils/format'
import ScoreScale from '../charts/ScoreScale'
import DiffView from '../playground/DiffView'
import ProvenanceTag from '../ui/ProvenanceTag'
import { EASE_EDITORIAL } from '../ui/Reveal'

interface Step {
  label: string
  text: string
  fixture: FixtureResponse
}

const STEP_FACETS: [Facet, string][] = [
  ['location', 'Change the location'],
  ['date', 'Change the date'],
  ['event', 'Change the event'],
]

const STEP_VH = 80

/**
 * Scroll-driven story: the photograph is held completely still while the
 * caption beneath it changes one fact at a time.
 */
export default function FixedImageStory() {
  const set = playgroundSetFor('square-gathering')
  const photo = getPhoto('square-gathering')
  const desktop = useMediaQuery('(min-width: 48rem)')
  const reduce = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)

  const steps = useMemo<Step[]>(() => {
    if (!set) return []
    const list: Step[] = [{ label: 'Reference caption', text: set.reference.text, fixture: set.reference.fixture }]
    for (const [facet, label] of STEP_FACETS) {
      const target = set.suggestions[facet]?.[0]
      const variant = set.variants.find((v) => v.change.facet === facet && v.change.to === target)
      if (variant) list.push({ label, text: variant.text, fixture: variant.fixture })
    }
    return list
  }, [set])

  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  useMotionValueEvent(scrollYProgress, 'change', (p) => {
    if (!desktop || steps.length === 0) return
    setActive(Math.min(steps.length - 1, Math.max(0, Math.floor(p * steps.length * 0.999))))
  })

  const domain = useMemo<[number, number]>(() => {
    const scores = steps.map((s) => s.fixture.score)
    const t = steps[0]?.fixture.threshold ?? 0
    const half = Math.max(2, ...scores.map((s) => Math.abs(s - t) * 1.35))
    return [t - half, t + half]
  }, [steps])

  if (!set || !photo || steps.length === 0) return null
  const step = steps[active]

  const goTo = (i: number) => {
    if (!desktop || !ref.current) {
      setActive(i)
      return
    }
    const top = ref.current.getBoundingClientRect().top + window.scrollY
    const span = ref.current.offsetHeight - window.innerHeight
    window.scrollTo({ top: top + (span * (i + 0.5)) / steps.length, behavior: reduce ? 'auto' : 'smooth' })
  }

  return (
    <div ref={ref} className="relative" style={desktop ? { height: `${steps.length * STEP_VH + 20}vh` } : undefined}>
      <div className={cn('flex items-center', desktop ? 'sticky top-0 h-[100svh] overflow-hidden' : 'py-16')}>
        <div className="shell grid-editorial w-full items-center gap-y-8">
          <div className="order-2 col-span-4 md:col-span-3 lg:order-1 lg:col-span-3">
            <p className="label-mono text-ash">
              Image <span className="text-paper">fixed</span> · Caption <span className="text-paper">variable</span>
            </p>
            <ol className="mt-6 space-y-1" aria-label="Caption variations">
              {steps.map((s, i) => (
                <li key={s.label}>
                  <button
                    type="button"
                    onClick={() => goTo(i)}
                    aria-current={i === active ? 'step' : undefined}
                    className={cn(
                      'flex w-full items-center gap-3 border-l py-2.5 pl-4 text-left text-[14px] transition-colors duration-300',
                      i === active ? 'border-vermilion text-paper' : 'border-white/15 text-paper/45 hover:text-paper/80',
                    )}
                  >
                    <span className="label-mono w-6">{pad2(i + 1)}</span>
                    {s.label}
                  </button>
                </li>
              ))}
            </ol>
            <p className="mt-8 max-w-xs text-[13px] leading-relaxed text-ash">
              Each step alters one fact in the caption. The pixels never move. Only the claim about them changes.
            </p>
          </div>

          <div className="order-1 col-span-4 md:col-span-5 lg:order-2 lg:col-span-8 lg:col-start-5">
            <div className="relative aspect-[16/10] overflow-hidden bg-graphite lg:aspect-[16/9]">
              <img src={photo.src} alt={photo.alt} className="size-full object-cover" />
              <div className="absolute left-3 top-3 flex gap-2">
                <span className="label-mono rounded-xs bg-ink/60 px-2 py-1 text-paper">Exhibit 02 · fixed frame</span>
                <ProvenanceTag kind="synthetic" tone="dark" className="hidden bg-ink/55 sm:inline-flex" />
              </div>
            </div>
            <div className="mt-5 min-h-[6.5rem] md:min-h-[7.5rem]" aria-live="polite">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={active}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.32, ease: EASE_EDITORIAL }}
                >
                  <p className="label-mono mb-2 text-ash">
                    {pad2(active + 1)} — {step.label}
                  </p>
                  <DiffView
                    reference={steps[0].text}
                    text={step.text}
                    tone="dark"
                    className="text-[clamp(1.25rem,2.3vw,2rem)] leading-[1.22]"
                  />
                </motion.div>
              </AnimatePresence>
            </div>
            <div className="mt-4 grid items-end gap-4 md:grid-cols-[1fr_auto]">
              <ScoreScale
                tone="dark"
                size="md"
                label="Neural classifier · logit"
                score={step.fixture.score}
                threshold={step.fixture.threshold}
                scoreType={step.fixture.score_type}
                prediction={step.fixture.prediction}
                domain={domain}
              />
              <ProvenanceTag kind="fixture" tone="dark" detail="not a model output" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
