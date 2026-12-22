import research from './researchResults.json'

const STATIC_NAMES: Record<string, string> = Object.fromEntries(
  (research.models as { id: string; name: string }[]).map((m) => [m.id, m.name]),
)

const dynamicNames = new Map<string, string>()

/** Registers display names supplied by GET /api/models. */
export function registerModelNames(models: { name: string; display_name: string | null }[]): void {
  models.forEach((m) => {
    if (m.display_name) dynamicNames.set(m.name, m.display_name)
  })
}

export function modelName(id: string, displayName?: string | null): string {
  if (displayName) return displayName
  const known = dynamicNames.get(id) ?? STATIC_NAMES[id]
  if (known) return id === 'cosine' ? 'CLIP cosine baseline' : known
  return id.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}
