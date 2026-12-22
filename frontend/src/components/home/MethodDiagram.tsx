import { motion, useInView, useReducedMotion } from 'motion/react'
import { useRef, useState } from 'react'
import { cn } from '@/utils/cn'
import { MaskedLines } from '../ui/Reveal'
import SectionLabel from '../ui/SectionLabel'
import ToneShift from './ToneShift'

const W = 1100
const H = 420

interface Node {
  id: string
  x: number
  y: number
  w: number
  h: number
  label: string
  sub: string
  kind: 'input' | 'frozen' | 'vector' | 'head' | 'decision'
  detail: string
}

const NODES: Node[] = [
  { id: 'photo', x: 0, y: 50, w: 170, h: 100, label: 'Photograph', sub: 'JPG · PNG · WEBP', kind: 'input', detail: 'Any photograph. CONTEXT assumes the image itself may be authentic and asks whether the caption fits it.' },
  { id: 'caption', x: 0, y: 270, w: 170, h: 100, label: 'Caption', sub: 'Natural language', kind: 'input', detail: "The words published with the image. CLIP's text encoder reads at most 77 tokens, so very long captions are truncated." },
  { id: 'img-enc', x: 230, y: 50, w: 190, h: 100, label: 'CLIP image encoder', sub: 'Frozen weights', kind: 'frozen', detail: 'A pretrained CLIP vision encoder. Its weights stay frozen and are never fine-tuned on the dataset.' },
  { id: 'txt-enc', x: 230, y: 270, w: 190, h: 100, label: 'CLIP text encoder', sub: 'Frozen weights', kind: 'frozen', detail: 'The matching CLIP text encoder, also frozen. Both encoders map into one shared embedding space.' },
  { id: 'v', x: 480, y: 70, w: 130, h: 60, label: 'v ∈ ℝ⁵¹²', sub: 'Image embedding', kind: 'vector', detail: 'A 512-dimensional image embedding.' },
  { id: 't', x: 480, y: 290, w: 130, h: 60, label: 't ∈ ℝ⁵¹²', sub: 'Text embedding', kind: 'vector', detail: 'A 512-dimensional text embedding.' },
  { id: 'cosine', x: 680, y: 20, w: 180, h: 100, label: 'Cosine similarity', sub: 'Baseline · no training', kind: 'head', detail: 'The baseline score is the negative cosine similarity between v and t, compared with a threshold. It has no trainable weights.' },
  { id: 'mlp', x: 680, y: 300, w: 180, h: 100, label: 'Neural classifier', sub: 'Trained MLP head', kind: 'head', detail: 'A trained classifier over the embedding pair. It returns a raw logit: higher means greater predicted inconsistency. A logit is not a probability.' },
  { id: 'decision', x: 930, y: 160, w: 170, h: 100, label: 'Score vs τ', sub: 'Consistency estimate', kind: 'decision', detail: 'Each score is compared with its own decision threshold τ. The result estimates image–caption consistency. It is not a verdict on truth.' },
]

const byId = Object.fromEntries(NODES.map((n) => [n.id, n]))
const right = (n: Node) => [n.x + n.w, n.y + n.h / 2] as const
const left = (n: Node) => [n.x, n.y + n.h / 2] as const

function curve(from: Node, to: Node) {
  const [x1, y1] = right(from)
  const [x2, y2] = left(to)
  const mx = (x1 + x2) / 2
  return `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`
}

const EDGES: [string, string][] = [
  ['photo', 'img-enc'],
  ['caption', 'txt-enc'],
  ['img-enc', 'v'],
  ['txt-enc', 't'],
  ['v', 'cosine'],
  ['t', 'cosine'],
  ['v', 'mlp'],
  ['t', 'mlp'],
  ['cosine', 'decision'],
  ['mlp', 'decision'],
]

export default function MethodDiagram() {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '0px 0px -15% 0px' })
  const reduce = useReducedMotion()
  const [selected, setSelected] = useState('mlp')
  const current = byId[selected]

  return (
    <ToneShift from={['#171717', '#F5F3EE']} to={['#F5F3EE', '#171717']} labelledBy="method-title" className="relative py-24 lg:py-36">
      <div className="shell">
        <div className="grid-editorial items-end gap-y-8">
          <div className="col-span-4 md:col-span-8 lg:col-span-2 lg:self-start lg:pt-3">
            <SectionLabel index="04">Method</SectionLabel>
          </div>
          <MaskedLines
            as="h2"
            label="How CONTEXT reads a pairing."
            className="col-span-4 md:col-span-8 lg:col-span-6"
            lines={[
              <span key="a" className="display-sans text-[clamp(2.6rem,5.6vw,5.4rem)]">
                How it reads
              </span>,
              <span key="b" className="display-serif text-[clamp(2.8rem,6vw,5.8rem)]">
                a pairing.
              </span>,
            ]}
          />
          <p className="col-span-4 text-[15px] leading-relaxed text-graphite md:col-span-6 lg:col-span-4 lg:pb-3">
            Image and caption are encoded separately by a frozen CLIP model. A baseline and a trained classifier compare the two
            embeddings. Each produces a score on its own scale, judged against its own threshold.
          </p>
        </div>

        <div ref={ref} className="mt-16 hidden lg:block">
          <div className="relative" style={{ aspectRatio: `${W} / ${H}` }}>
            <svg aria-hidden viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full overflow-visible">
              {EDGES.map(([a, b], i) => (
                <motion.path
                  key={`${a}-${b}`}
                  d={curve(byId[a], byId[b])}
                  fill="none"
                  stroke={b === 'decision' || a === 'mlp' || b === 'mlp' ? '#171717' : '#77756F'}
                  strokeWidth={1.2}
                  strokeDasharray={a === 'v' && b === 'cosine' ? undefined : undefined}
                  initial={reduce ? false : { pathLength: 0 }}
                  animate={inView || reduce ? { pathLength: 1 } : { pathLength: 0 }}
                  transition={{ duration: 0.9, delay: 0.1 + i * 0.08, ease: [0.22, 1, 0.36, 1] }}
                />
              ))}
            </svg>
            {NODES.map((node, i) => {
              const active = node.id === selected
              return (
                <motion.button
                  key={node.id}
                  type="button"
                  onClick={() => setSelected(node.id)}
                  onMouseEnter={() => setSelected(node.id)}
                  onFocus={() => setSelected(node.id)}
                  aria-pressed={active}
                  initial={reduce ? false : { opacity: 0, y: 10 }}
                  animate={inView || reduce ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
                  transition={{ duration: 0.5, delay: 0.05 + i * 0.06 }}
                  className={cn(
                    'absolute flex flex-col justify-between rounded-xs border p-3 text-left transition-colors duration-200',
                    node.kind === 'frozen' && 'hatch border-ink/40 text-ink',
                    node.kind === 'vector' && 'border-ink/25 bg-paper font-mono',
                    node.kind === 'input' && 'border-ink/25 bg-paper',
                    node.kind === 'head' && 'border-ink bg-paper',
                    node.kind === 'decision' && 'border-ink bg-ink text-paper',
                    active && node.kind !== 'decision' && 'border-vermilion bg-white',
                    active && node.kind === 'decision' && 'ring-2 ring-vermilion ring-offset-2 ring-offset-paper',
                  )}
                  style={{
                    left: `${(node.x / W) * 100}%`,
                    top: `${(node.y / H) * 100}%`,
                    width: `${(node.w / W) * 100}%`,
                    height: `${(node.h / H) * 100}%`,
                  }}
                >
                  <span className="text-[14px] font-semibold leading-tight tracking-[-0.01em]">{node.label}</span>
                  <span className={cn('label-mono text-[10px]', node.kind === 'decision' ? 'text-paper/70' : 'text-quiet')}>
                    {node.sub}
                  </span>
                </motion.button>
              )
            })}
          </div>
          <div className="mt-10 grid grid-cols-12 gap-6 border-t border-ink/80 pt-5" aria-live="polite">
            <p className="label-mono col-span-2 text-quiet">Selected</p>
            <p className="col-span-3 font-serif text-[30px] leading-none">{current.label}</p>
            <p className="col-span-7 max-w-2xl text-[15px] leading-relaxed text-graphite">{current.detail}</p>
          </div>
        </div>

        <ol className="mt-12 space-y-0 border-t border-ink/80 lg:hidden">
          {NODES.map((node, i) => (
            <li key={node.id} className="grid grid-cols-[2.5rem_1fr] gap-3 border-b border-line py-4">
              <span className="label-mono pt-1 text-quiet">{String(i + 1).padStart(2, '0')}</span>
              <div>
                <p className="text-[16px] font-semibold tracking-[-0.01em]">
                  {node.label} <span className="label-mono ml-1 text-quiet">{node.sub}</span>
                </p>
                <p className="mt-1 text-[13.5px] leading-relaxed text-quiet">{node.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </ToneShift>
  )
}
