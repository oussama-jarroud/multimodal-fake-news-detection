import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'motion/react'
import { useRef } from 'react'
import { getPhoto } from '@/data/photos'
import ProvenanceTag from '../ui/ProvenanceTag'
import { FadeIn } from '../ui/Reveal'
import SectionLabel from '../ui/SectionLabel'
import FixedImageStory from './FixedImageStory'
import ToneShift from './ToneShift'

const QUESTION = 'What if the image is real, the caption is real, but together they tell the wrong story?'

function Word({
  children,
  progress,
  range,
  className,
}: {
  children: string
  progress: MotionValue<number>
  range: [number, number]
  className?: string
}) {
  const opacity = useTransform(progress, range, [0.16, 1])
  return (
    <>
      <motion.span style={{ opacity }} className={className}>
        {children}
      </motion.span>{' '}
    </>
  )
}

/** The question lights up word by word as it scrolls through the viewport. */
function ScrollLitQuestion() {
  const ref = useRef<HTMLHeadingElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.85', 'end 0.4'] })
  const words = QUESTION.split(' ')
  const accent = (w: string, i: number) =>
    w.startsWith('real')
      ? 'italic'
      : i >= words.length - 2
        ? 'italic text-vermilion'
        : undefined
  return (
    <h2
      ref={ref}
      id="problem-title"
      className="mt-10 max-w-[17ch] font-serif text-[clamp(2.6rem,6.6vw,6.4rem)] leading-[0.98] tracking-[-0.022em]"
    >
      {words.map((word, i) =>
        reduce ? (
          <span key={i} className={accent(word, i)}>
            {word}{' '}
          </span>
        ) : (
          <Word key={i} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]} className={accent(word, i)}>
            {word}
          </Word>
        ),
      )}
    </h2>
  )
}

export default function ProblemChapter() {
  const reservoir = getPhoto('dry-reservoir')
  const misleadingCaption = 'The reservoir is drained for scheduled maintenance work on the dam.'

  const panels = [
    {
      n: '01',
      title: 'Authentic image',
      text: 'The photograph is unaltered. Nothing in its pixels is edited, generated or staged. Image forensics finds nothing wrong.',
      offset: '',
      visual: reservoir && (
        <div className="relative aspect-[4/5] overflow-hidden bg-graphite">
          <img src={reservoir.srcSm} alt={reservoir.alt} className="size-full object-cover" loading="lazy" />
          <span className="absolute left-2.5 top-2.5">
            <ProvenanceTag kind="synthetic" tone="dark" detail="stand-in" className="bg-ink/55" />
          </span>
        </div>
      ),
    },
    {
      n: '02',
      title: 'Authentic caption',
      text: 'The caption was written by a newsroom about a real event. Every word in it can be accurate.',
      offset: 'lg:mt-28',
      visual: (
        <blockquote className="flex aspect-[4/5] flex-col justify-between border border-white/15 p-6">
          <span className="label-mono text-ash">Caption · from another story</span>
          <p className="font-serif text-[clamp(1.6rem,2.4vw,2.2rem)] italic leading-[1.12]">“{misleadingCaption}”</p>
          <span className="label-mono text-ash">Illustrative fixture</span>
        </blockquote>
      ),
    },
    {
      n: '03',
      title: 'Misleading combination',
      text: 'Paired together, they claim that this photograph shows that event. Neither part is false. The association is.',
      offset: 'lg:mt-56',
      visual: reservoir && (
        <div className="relative aspect-[4/5] overflow-hidden bg-graphite">
          <img src={reservoir.srcSm} alt="" className="size-full object-cover opacity-80" loading="lazy" />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink via-ink/85 to-transparent p-5 pt-16">
            <p className="label-mono mb-2 flex items-center gap-2 text-vermilion">
              <span aria-hidden className="h-px w-6 bg-vermilion" /> Out of context
            </p>
            <p className="font-serif text-[19px] italic leading-snug text-paper">“{misleadingCaption}”</p>
          </div>
        </div>
      ),
    },
  ]

  return (
    <ToneShift from={['#F5F3EE', '#171717']} to={['#171717', '#F5F3EE']} dark labelledBy="problem-title" className="relative">
      <div className="shell pb-10 pt-28 lg:pt-40">
        <SectionLabel index="03" tone="dark">
          The research problem
        </SectionLabel>
        <ScrollLitQuestion />
        <p className="mt-10 max-w-xl text-[16px] leading-relaxed text-ash">
          Out-of-context misinformation needs no fake pixels. It reuses a genuine photograph with a genuine caption from
          somewhere else. Detecting it means judging the relationship between image and text, not either one alone.
        </p>

        <div className="grid-editorial mt-20 gap-y-16 lg:mt-28">
          {panels.map((panel, i) => (
            <FadeIn key={panel.n} delay={i * 0.08} className={`col-span-4 md:col-span-4 lg:col-span-4 ${panel.offset}`}>
              <article>
                <div className="flex items-baseline gap-4 border-t border-white/25 pt-4">
                  <span className="font-serif text-[44px] leading-none text-paper/90">{panel.n}</span>
                  <h3 className="text-[19px] font-semibold tracking-[-0.02em]">{panel.title}</h3>
                </div>
                <p className="mt-3 max-w-sm text-[14.5px] leading-relaxed text-ash">{panel.text}</p>
                <div className="mt-6">{panel.visual}</div>
              </article>
            </FadeIn>
          ))}
        </div>
      </div>
      <FixedImageStory />
    </ToneShift>
  )
}
