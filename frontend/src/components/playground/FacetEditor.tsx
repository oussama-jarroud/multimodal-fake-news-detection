import { useEffect, useState, type FormEvent } from 'react'
import type { Facet, FacetChange } from '@/types/domain'
import { cn } from '@/utils/cn'
import { Button } from '../ui/Button'

export const FACETS: { id: Facet; label: string }[] = [
  { id: 'location', label: 'Location' },
  { id: 'date', label: 'Date' },
  { id: 'person', label: 'Person' },
  { id: 'action', label: 'Action' },
  { id: 'event', label: 'Event' },
]

export interface FacetHints {
  spans: Partial<Record<Facet, string>>
  suggestions: Partial<Record<Facet, string[]>>
}

export default function FacetEditor({
  text,
  selection,
  hints,
  canCreate,
  onApply,
  onClose,
}: {
  text: string
  selection: string
  hints: FacetHints | null
  canCreate: boolean
  onApply: (newText: string, change: FacetChange, mode: 'replace' | 'variant') => void
  onClose: () => void
}) {
  const [facet, setFacet] = useState<Facet>('location')
  const [find, setFind] = useState('')
  const [replace, setReplace] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const span = hints?.spans[facet]
    setFind(span && text.includes(span) ? span : selection)
    setReplace('')
    setError(null)
    // Only re-seed when the facet changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facet])

  const suggestions = (hints?.suggestions[facet] ?? []).filter((s) => s !== find)

  const submit = (mode: 'replace' | 'variant') => (event?: FormEvent) => {
    event?.preventDefault()
    const from = find.trim()
    const to = replace.trim()
    if (!from) return setError('Select or type the phrase to change.')
    if (!text.includes(from)) return setError('That phrase does not appear in this caption.')
    if (!to) return setError('Enter the replacement wording.')
    if (to === from) return setError('The replacement is identical to the original phrase.')
    onApply(text.replace(from, to), { facet, from, to }, mode)
    onClose()
  }

  return (
    <form onSubmit={submit('replace')} className="mt-4 border border-ink/15 bg-paper-2/60 p-4" aria-label="Change one fact">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="label-mono text-ink">Change one fact</p>
        <button type="button" onClick={onClose} className="label-mono text-quiet hover:text-ink">
          Close
        </button>
      </div>
      <div role="radiogroup" aria-label="Fact to change" className="mt-3 flex flex-wrap gap-1.5">
        {FACETS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="radio"
            aria-checked={facet === f.id}
            onClick={() => setFacet(f.id)}
            className={cn(
              'label-mono rounded-xs border px-2.5 py-1.5 transition-colors',
              facet === f.id ? 'border-ink bg-ink text-paper' : 'border-ink/20 hover:border-ink/60',
            )}
          >
            {f.label}
          </button>
        ))}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="label-mono text-quiet">Phrase in caption</span>
          <input
            value={find}
            onChange={(e) => setFind(e.target.value)}
            placeholder="Select text in the caption or type it"
            className="mt-1 h-9 w-full rounded-xs border border-line bg-paper px-2.5 font-serif text-[16px] outline-none focus-visible:border-ink"
          />
        </label>
        <label className="block">
          <span className="label-mono text-quiet">Replace with</span>
          <input
            value={replace}
            onChange={(e) => setReplace(e.target.value)}
            placeholder={`New ${facet}`}
            className="mt-1 h-9 w-full rounded-xs border border-line bg-paper px-2.5 font-serif text-[16px] outline-none focus-visible:border-ink"
          />
        </label>
      </div>
      {suggestions.length > 0 && (
        <div className="mt-3">
          <p className="label-mono text-quiet">Recorded variations</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setReplace(s)}
                className={cn(
                  'rounded-xs border px-2 py-1 font-serif text-[14.5px] transition-colors',
                  replace === s ? 'border-vermilion bg-vermilion/10' : 'border-ink/15 hover:border-ink/50',
                )}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}
      {error && <p className="mt-3 text-[12.5px] text-vermilion-ink">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="submit" size="sm">
          Apply to this caption
        </Button>
        <Button type="button" size="sm" variant="secondary" onClick={() => submit('variant')()} disabled={!canCreate}>
          Create as new variant
        </Button>
      </div>
    </form>
  )
}
