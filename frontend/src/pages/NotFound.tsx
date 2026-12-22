import { ArrowLeft } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import GridLines from '@/components/ui/GridLines'

export default function NotFound() {
  return (
    <section className="relative overflow-hidden pb-32 pt-36">
      <title>Not found — CONTEXT.</title>
      <GridLines />
      <div className="shell relative">
        <p className="label-mono text-quiet">404 · Page not found</p>
        <h1 className="mt-6 font-serif text-[clamp(3.5rem,11vw,10rem)] leading-[0.88] tracking-[-0.025em]">
          Out of <em>context</em>
          <span className="text-vermilion">.</span>
        </h1>
        <p className="mt-6 max-w-md text-[16px] text-graphite">This address does not point to any page in the platform.</p>
        <ButtonLink to="/" size="lg" className="mt-10">
          <ArrowLeft aria-hidden className="size-4" /> Back to overview
        </ButtonLink>
      </div>
    </section>
  )
}
