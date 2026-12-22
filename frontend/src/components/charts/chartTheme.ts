export const COLORS = {
  ink: '#171717',
  graphite: '#202020',
  vermilion: '#E54B32',
  forest: '#27634D',
  muted: '#77756F',
  quiet: '#63615B',
  ash: '#A6A39C',
  line: '#DAD8D2',
  paper: '#F5F3EE',
  paper2: '#ECEAE4',
}

const MODEL_COLORS: Record<string, string> = {
  cosine: COLORS.muted,
  image_only: COLORS.ash,
  concat04: '#55524c',
  compact: COLORS.forest,
  relation: COLORS.ink,
  compact_rank: COLORS.vermilion,
}

const FALLBACK = [COLORS.ink, COLORS.vermilion, COLORS.forest, COLORS.muted, '#55524c', COLORS.ash]

export function modelColor(id: string, index = 0): string {
  return MODEL_COLORS[id] ?? FALLBACK[index % FALLBACK.length]
}

export const AXIS_TICK = { fontFamily: 'IBM Plex Mono, monospace', fontSize: 10, fill: COLORS.quiet }
export const AXIS_LINE = { stroke: COLORS.line }
