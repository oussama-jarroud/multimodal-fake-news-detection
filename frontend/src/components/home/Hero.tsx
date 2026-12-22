import { motion, useReducedMotion } from 'motion/react'
import { ArrowRight, Asterisk } from 'lucide-react'
import { getPhoto } from '@/data/photos'
import { exampleForPhoto } from '@/services/fixtures'
import { ButtonLink } from '../ui/Button'
import GridLines from '../ui/GridLines'
import Kbd, { MOD_KEY } from '../ui/Kbd'
import ProvenanceTag from '../ui/ProvenanceTag'
import { EASE_CINEMATIC } from '../ui/Reveal'

export default function Hero() {
  const reduce = useReducedMotion()
  const hero = getPhoto('flood-street')
  const chip = getPhoto('square-gathering')
  const example = exampleForPhoto('flood-street')
  const caption = example?.captions.find((c) => c.relation === 'original')
  const lineTransition = (delay: number) => ({ duration: 1.05, ease: EASE_CINEMATIC, delay })
  const scrollToExhibit = () =>
    document.getElementById('three-stories')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })

  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden pb-20 pt-24 lg:pb-24 lg:pt-28">
      <GridLines />
      <div className="shell relative">
        <motion.div
          className="grid-editorial label-mono gap-y-3 text-quiet"
          initial={reduce ? false : { opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.1 }}
        >
          <p className="col-span-2 md:col-span-3">
            Research platform
            <br />
            Out-of-context misinformation
          </p>
          <p className="col-span-2 md:col-span-3 lg:col-start-5">
            Frozen CLIP embeddings
            <br />
            512-d image · 512-d text
          </p>
          <p className="hidden text-right lg:col-span-3 lg:col-start-10 lg:block">
            Beyond Shortcuts
            <br />
            Master's research · Deep learning
          </p>
        </motion.div>

        <h1 id="hero-title" aria-label="A real image. A different story." className="mt-10 lg:mt-14">
          <span aria-hidden className="block overflow-hidden pb-[0.06em]">
            <motion.span
              className="display-sans flex flex-wrap items-center gap-x-[0.2em] text-[clamp(3.3rem,10vw,9.4rem)] text-ink"
              initial={reduce ? false : { y: '105%' }}
              animate={{ y: '0%' }}
              transition={lineTransition(0.15)}
            >
              <span>A real</span>
              {chip && (
                <motion.span
                  className="relative inline-block h-[0.64em] w-[1.02em] overflow-hidden rounded-[3px] bg-paper-2"
                  initial={reduce ? false : { clipPath: 'inset(0 100% 0 0)' }}
                  animate={{ clipPath: 'inset(0 0% 0 0)' }}
                  transition={{ duration: 0.9, ease: EASE_CINEMATIC, delay: 0.75 }}
                >
                  <img src={chip.srcSm} alt="" className="size-full object-cover" />
                </motion.span>
              )}
              <span>
                image<span className="text-vermilion">.</span>
              </span>
            </motion.span>
          </span>
          <span aria-hidden className="block overflow-hidden pb-[0.14em] pl-[6%] md:pl-[16.6%]">
            <motion.span
              className="display-serif block text-[clamp(3.5rem,10.6vw,10rem)] text-ink"
              initial={reduce ? false : { y: '105%' }}
              animate={{ y: '0%' }}
              transition={lineTransition(0.28)}
            >
              A different story<span className="not-italic text-vermilion">.</span>
            </motion.span>
          </span>
        </h1>

        <div className="grid-editorial mt-12 gap-y-14 lg:mt-14">
          <motion.div
            className="col-span-4 flex flex-col md:col-span-4 lg:col-span-4 lg:pt-10"
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.7, ease: EASE_CINEMATIC }}
          >
            <p className="max-w-[25rem] text-[17px] leading-[1.48] text-graphite">
              An interactive research platform exploring how authentic photographs become misleading when paired with the wrong
              words.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink to="/investigate" size="lg">
                Start an investigation <ArrowRight aria-hidden className="size-4" />
              </ButtonLink>
              <ButtonLink to="/challenge" size="lg" variant="secondary">
                Take the challenge
              </ButtonLink>
            </div>
            <p className="label-mono mt-7 flex items-center gap-2 text-quiet">
              <Kbd>{MOD_KEY}</Kbd>
              <Kbd>K</Kbd>
              <span>Commands & examples</span>
            </p>
            <p className="label-mono mt-auto hidden items-center gap-3 pt-16 text-quiet lg:flex">
              <span aria-hidden className="h-px w-10 bg-ink/40" /> Scroll
            </p>
          </motion.div>

          {hero && (
            <figure className="relative col-span-4 md:col-span-4 lg:col-span-7 lg:col-start-6">
              <motion.div
                className="label-mono flex items-center justify-between text-quiet"
                initial={reduce ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1.1, duration: 0.6 }}
              >
                <span className="text-ink">Exhibit 01</span>
                <span>Image / Caption</span>
              </motion.div>
              <div className="crop-marks mt-3 text-ink">
                <motion.div
                  className="relative aspect-[3/2] overflow-hidden bg-paper-2"
                  initial={reduce ? false : { clipPath: 'inset(100% 0 0 0)' }}
                  animate={{ clipPath: 'inset(0% 0 0 0)' }}
                  transition={{ duration: 1.3, ease: EASE_CINEMATIC, delay: 0.35 }}
                >
                  <motion.img
                    src={hero.src}
                    alt={hero.alt}
                    className="size-full object-cover"
                    initial={reduce ? false : { scale: 1.16 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 1.9, ease: EASE_CINEMATIC, delay: 0.35 }}
                  />
                  <span className="absolute left-3 top-3">
                    <ProvenanceTag kind="synthetic" tone="dark" className="bg-ink/55 backdrop-blur-sm" />
                  </span>
                  <span className="label-mono absolute bottom-3 right-3 text-paper/85">
                    {hero.width} × {hero.height} px
                  </span>
                </motion.div>
                <p
                  aria-hidden
                  className="label-mono absolute -right-7 top-0 hidden h-full text-quiet [writing-mode:vertical-rl] lg:block"
                >
                  Contextual consistency
                </p>
                <button
                  type="button"
                  onClick={scrollToExhibit}
                  aria-label="Scroll to the interactive exhibit"
                  className="group absolute -bottom-7 -left-3 flex size-[68px] items-center justify-center rounded-full bg-vermilion text-ink shadow-[0_10px_30px_-12px_rgba(229,75,50,0.8)] transition-transform duration-300 hover:scale-[1.06] lg:-left-9"
                >
                  <Asterisk aria-hidden className="size-8 transition-transform duration-500 group-hover:rotate-90" strokeWidth={2.2} />
                </button>
              </div>
              {caption && (
                <motion.figcaption
                  className="mt-6 grid grid-cols-[4.5rem_1fr] gap-x-4 gap-y-1.5 pl-10 lg:pl-0"
                  initial={reduce ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 1.3, duration: 0.7 }}
                >
                  <span className="label-mono pt-[7px] text-quiet">Caption {caption.label}</span>
                  <p className="font-serif text-[21px] italic leading-snug">“{caption.text}”</p>
                  <span aria-hidden />
                  <p className="label-mono text-quiet">One photograph · one of three possible stories · illustrative fixture</p>
                </motion.figcaption>
              )}
            </figure>
          )}
        </div>
      </div>
    </section>
  )
}
