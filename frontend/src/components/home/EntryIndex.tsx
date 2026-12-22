import { AnimatePresence, motion, useMotionValue, useSpring } from 'motion/react'
import { ArrowUpRight } from 'lucide-react'
import { useRef, useState, type PointerEvent } from 'react'
import { Link } from 'react-router'
import { getPhoto } from '@/data/photos'
import { useCanHover } from '@/hooks/useMediaQuery'
import { MaskedLines } from '../ui/Reveal'
import SectionLabel from '../ui/SectionLabel'

const ENTRIES = [
  { n: '01', to: '/investigate', title: 'Investigate', kicker: 'Workspace', text: 'Upload a photograph and its caption. Read an editorial report of the assessment.', photo: 'press-pack' },
  { n: '02', to: '/playground', title: 'Playground', kicker: 'Change the words', text: 'Hold the image still while you rewrite its place, time, people and events.', photo: 'square-gathering' },
  { n: '03', to: '/challenge', title: 'Challenge', kicker: 'Human vs machine', text: 'Spot the mismatch, then compare your judgement with the models.', photo: 'stadium-stand' },
  { n: '04', to: '/research', title: 'Research', kicker: 'Beyond Shortcuts', text: 'Datasets, baselines, ablations and the shortcuts models learn.', photo: 'dry-reservoir' },
]

export default function EntryIndex() {
  const canHover = useCanHover()
  const listRef = useRef<HTMLUListElement>(null)
  const [hovered, setHovered] = useState<string | null>(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const sx = useSpring(x, { stiffness: 300, damping: 32, mass: 0.6 })
  const sy = useSpring(y, { stiffness: 300, damping: 32, mass: 0.6 })

  const onPointerMove = (event: PointerEvent<HTMLUListElement>) => {
    const rect = listRef.current?.getBoundingClientRect()
    if (!rect) return
    x.set(event.clientX - rect.left)
    y.set(event.clientY - rect.top)
  }

  const hoveredPhoto = getPhoto(ENTRIES.find((e) => e.to === hovered)?.photo)

  return (
    <section aria-labelledby="entry-title" className="border-t border-line py-24 lg:py-32">
      <div className="shell">
        <div className="grid-editorial items-end gap-y-8">
          <div className="col-span-4 md:col-span-8 lg:col-span-2 lg:self-start lg:pt-3">
            <SectionLabel index="05">Enter</SectionLabel>
          </div>
          <Link to="/investigate" id="entry-title" className="group col-span-4 md:col-span-8 lg:col-span-10" aria-label="Open the workspace">
            <MaskedLines
              lines={[
                <span key="a" className="display-sans text-[clamp(2.8rem,7.4vw,7.2rem)]">
                  Open the
                </span>,
                <span key="b" className="display-serif inline-flex items-center gap-[0.15em] text-[clamp(3rem,8vw,7.8rem)]">
                  workspace
                  <span className="not-italic text-vermilion">.</span>
                  <ArrowUpRight
                    aria-hidden
                    className="size-[0.55em] translate-y-[0.06em] text-ink transition-transform duration-500 group-hover:-translate-y-[0.04em] group-hover:translate-x-[0.1em]"
                    strokeWidth={1.2}
                  />
                </span>,
              ]}
            />
          </Link>
        </div>

        <ul
          ref={listRef}
          onPointerMove={canHover ? onPointerMove : undefined}
          onPointerLeave={() => setHovered(null)}
          className="relative mt-16 border-t border-ink/80 lg:mt-20"
        >
          {canHover && (
            <motion.div
              aria-hidden
              className="pointer-events-none absolute left-0 top-0 z-10 aspect-[4/3] w-[300px] -translate-x-1/2 -translate-y-1/2 overflow-hidden"
              style={{ x: sx, y: sy }}
            >
              <AnimatePresence>
                {hoveredPhoto && (
                  <motion.img
                    key={hoveredPhoto.id}
                    src={hoveredPhoto.srcSm}
                    alt=""
                    className="absolute inset-0 size-full object-cover"
                    initial={{ clipPath: 'inset(50% 50% 50% 50%)' }}
                    animate={{ clipPath: 'inset(0% 0% 0% 0%)' }}
                    exit={{ opacity: 0, transition: { duration: 0.2 } }}
                    transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  />
                )}
              </AnimatePresence>
            </motion.div>
          )}
          {ENTRIES.map((entry) => {
            const photo = getPhoto(entry.photo)
            return (
              <li key={entry.to} className="border-b border-line">
                <Link
                  to={entry.to}
                  onPointerEnter={() => setHovered(entry.to)}
                  onFocus={() => setHovered(entry.to)}
                  onBlur={() => setHovered(null)}
                  className="group grid grid-cols-[2.5rem_1fr_auto] items-center gap-4 py-6 md:grid-cols-[4rem_1.1fr_1fr_auto] md:py-8"
                >
                  <span className="label-mono text-vermilion-ink">{entry.n}</span>
                  <span className="flex items-center gap-4">
                    {!canHover && photo && (
                      <img src={photo.srcSm} alt="" className="hidden h-14 w-20 object-cover sm:block" loading="lazy" />
                    )}
                    <span>
                      <span className="label-mono block text-quiet">{entry.kicker}</span>
                      <span className="mt-1 block text-[clamp(1.9rem,3.6vw,3.3rem)] font-semibold leading-none tracking-[-0.045em] transition-transform duration-500 group-hover:translate-x-2">
                        {entry.title}
                      </span>
                    </span>
                  </span>
                  <span className="col-span-3 col-start-2 max-w-md text-[14.5px] leading-relaxed text-quiet md:col-span-1 md:col-start-auto">
                    {entry.text}
                  </span>
                  <ArrowUpRight
                    aria-hidden
                    className="row-start-1 col-start-3 size-6 text-ink transition-transform duration-300 group-hover:-translate-y-1 group-hover:translate-x-1 md:col-start-auto md:row-start-auto"
                    strokeWidth={1.4}
                  />
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
