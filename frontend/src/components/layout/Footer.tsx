import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router'
import { useSystem } from '@/context/SystemContext'
import { MOD_KEY } from '../ui/Kbd'
import { NAV_LINKS } from './navLinks'
import { CONNECTION_LABEL, ConnectionDot } from './StatusIndicator'

export default function Footer() {
  const { connection } = useSystem()
  return (
    <footer className="relative overflow-hidden border-t border-ink/80 bg-paper text-ink">
      <div className="shell grid-editorial gap-y-10 pb-12 pt-14">
        <div className="col-span-4 md:col-span-8 lg:col-span-4">
          <p className="label-mono text-quiet">The project</p>
          <p className="mt-3 font-serif text-[30px] leading-[1.02] tracking-[-0.01em]">
            Beyond Shortcuts —{' '}
            <em className="text-ink/80">Deep Learning for Out-of-Context Multimodal Misinformation Detection.</em>
          </p>
          <p className="mt-4 max-w-sm text-[13px] text-quiet">A Master's degree research project in deep learning.</p>
        </div>
        <div className="col-span-2 md:col-span-4 lg:col-span-3 lg:col-start-6">
          <p className="label-mono text-quiet">Research scope</p>
          <p className="mt-3 text-[13.5px] leading-relaxed">
            Estimates whether an authentic photograph and an authentic caption are contextually consistent. It does not verify
            facts, authenticity or intent.
          </p>
        </div>
        <div className="col-span-2 md:col-span-4 lg:col-span-2">
          <p className="label-mono text-quiet">Method & stack</p>
          <ul className="mt-3 space-y-1 text-[13.5px]">
            <li>Frozen CLIP · 512-d embeddings</li>
            <li>Neural classifier heads</li>
            <li>React · TypeScript · Vite</li>
            <li>Tailwind · Motion · Recharts · KaTeX</li>
            <li>FastAPI contract</li>
          </ul>
        </div>
        <div className="col-span-4 md:col-span-8 lg:col-span-2">
          <p className="label-mono text-quiet">Explore</p>
          <ul className="mt-3 grid grid-cols-2 gap-1 text-[13.5px] lg:grid-cols-1">
            {NAV_LINKS.map((l) => (
              <li key={l.to}>
                <Link to={l.to} className="hover:underline hover:underline-offset-4">
                  {l.label}
                </Link>
              </li>
            ))}
            <li>
              <Link to="/history" className="hover:underline hover:underline-offset-4">
                History
              </Link>
            </li>
          </ul>
          <Link
            to="/research#methodology"
            className="mt-4 inline-flex items-center gap-1.5 text-[13.5px] font-medium underline decoration-ink/30 underline-offset-4 hover:decoration-ink"
          >
            Read the methodology <ArrowUpRight aria-hidden className="size-3.5" />
          </Link>
        </div>
      </div>

      <div className="shell" aria-hidden>
        <p className="select-none whitespace-nowrap font-sans text-[clamp(4.5rem,20.5vw,19.5rem)] font-[800] uppercase leading-[0.74] tracking-[-0.07em] text-ink">
          Context<span className="text-vermilion">.</span>
        </p>
      </div>

      <div className="shell flex flex-col gap-3 border-t border-line py-5 text-[12px] text-quiet md:flex-row md:items-center md:justify-between">
        <p>Look beyond what you see. Illustrative photographs are synthetic and depict no documented events.</p>
        <p className="label-mono flex items-center gap-4">
          <span className="inline-flex items-center gap-2">
            <ConnectionDot state={connection} /> {CONNECTION_LABEL[connection]}
          </span>
          <span>{MOD_KEY} K · Commands</span>
        </p>
      </div>
    </footer>
  )
}
