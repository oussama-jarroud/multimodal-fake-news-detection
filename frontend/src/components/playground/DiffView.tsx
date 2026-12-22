import { Fragment, useMemo } from 'react'
import { cn } from '@/utils/cn'
import { diffWords, spaceBefore, type DiffToken } from '@/utils/diff'

function Token({ token, tone }: { token: DiffToken; tone: 'light' | 'dark' }) {
  const dark = tone === 'dark'
  switch (token.kind) {
    case 'equal':
      return <span>{token.text}</span>
    case 'insert':
      return (
        <ins
          className={cn(
            'rounded-[2px] px-[0.12em] no-underline',
            dark ? 'bg-forest/45 text-[#cfeadc]' : 'bg-forest/[0.13] text-forest',
          )}
        >
          <span className="sr-only">inserted: </span>
          {token.text}
        </ins>
      )
    case 'delete':
    case 'from':
      return (
        <del
          className={cn(
            'decoration-vermilion decoration-[1.5px]',
            dark ? 'text-paper/45' : 'text-ink/45',
          )}
        >
          <span className="sr-only">{token.kind === 'from' ? 'replaced: ' : 'removed: '}</span>
          {token.text}
        </del>
      )
    case 'to':
      return (
        <mark
          className={cn(
            'border-b-2 border-vermilion bg-transparent px-[0.04em]',
            dark ? 'text-paper' : 'text-ink',
          )}
        >
          <span className="sr-only">with: </span>
          {token.text}
        </mark>
      )
  }
}

/** Renders an edited caption with word-level changes against a reference. */
export default function DiffView({
  reference,
  text,
  tone = 'light',
  className,
}: {
  reference: string
  text: string
  tone?: 'light' | 'dark'
  className?: string
}) {
  const { tokens } = useMemo(() => diffWords(reference, text), [reference, text])
  return (
    <p className={cn('font-serif', className)}>
      {tokens.map((token, i) => (
        <Fragment key={i}>
          {spaceBefore(token.text, tokens[i - 1]?.text) ? ' ' : ''}
          <Token token={token} tone={tone} />
        </Fragment>
      ))}
    </p>
  )
}

export function DiffLegend({ tone = 'light', className }: { tone?: 'light' | 'dark'; className?: string }) {
  const dark = tone === 'dark'
  return (
    <ul className={cn('label-mono flex flex-wrap items-center gap-x-4 gap-y-2', dark ? 'text-ash' : 'text-quiet', className)}>
      <li className="flex items-center gap-1.5">
        <span aria-hidden className={cn('h-3 w-4 rounded-[2px]', dark ? 'bg-forest/60' : 'bg-forest/25')} /> Inserted
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="relative h-3 w-4">
          <span className="absolute inset-x-0 top-1/2 h-[1.5px] bg-vermilion" />
        </span>
        Removed
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="h-3 w-4 border-b-2 border-vermilion" /> Changed
      </li>
    </ul>
  )
}
