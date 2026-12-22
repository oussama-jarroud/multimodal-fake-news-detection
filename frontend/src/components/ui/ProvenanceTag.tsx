import { cn } from '@/utils/cn'

export type ProvenanceKind = 'verified' | 'fixture' | 'live' | 'illustrative' | 'unavailable' | 'synthetic' | 'sealed'

const META: Record<ProvenanceKind, { label: string; title: string }> = {
  verified: { label: 'Verified result', title: 'A result supplied and verified by the research team.' },
  fixture: {
    label: 'Illustrative fixture',
    title: 'An explicit demonstration value written for this example. It is not the output of a model.',
  },
  live: { label: 'Live model output', title: 'Returned by the connected model server for this request.' },
  illustrative: {
    label: 'Illustrative data',
    title: 'Synthetic values used to preview a layout. They are not research results.',
  },
  unavailable: { label: 'Not supplied', title: 'This value has not been provided by the data source.' },
  synthetic: {
    label: 'Synthetic image',
    title: 'Generated for this demonstration. It depicts no documented event, place or person.',
  },
  sealed: { label: 'Sealed', title: 'Official test results are only shown when supplied by the backend.' },
}

function Marker({ kind }: { kind: ProvenanceKind }) {
  if (kind === 'verified') return <span aria-hidden className="size-[7px] bg-current" />
  if (kind === 'live') return <span aria-hidden className="size-[7px] rounded-full bg-forest" />
  if (kind === 'unavailable' || kind === 'sealed') return <span aria-hidden className="size-[7px] border border-current" />
  return <span aria-hidden className="hatch size-[8px] border border-current" />
}

export default function ProvenanceTag({
  kind,
  detail,
  tone = 'light',
  className,
}: {
  kind: ProvenanceKind
  detail?: string
  tone?: 'light' | 'dark'
  className?: string
}) {
  const meta = META[kind]
  return (
    <span
      title={meta.title}
      className={cn(
        'label-mono inline-flex max-w-full items-center gap-1.5 rounded-xs border px-1.5 py-[3px] text-[10px] leading-none',
        tone === 'dark' ? 'border-paper/35 text-paper/85' : 'border-ink/30 text-ink/80',
        className,
      )}
    >
      <Marker kind={kind} />
      <span className="truncate">
        {meta.label}
        {detail ? <span className="opacity-70"> · {detail}</span> : null}
      </span>
    </span>
  )
}
