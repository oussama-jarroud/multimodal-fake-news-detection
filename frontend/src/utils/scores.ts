import type { ModelResult, ScoreType } from '@/types/api'

export interface ScoreTypeInfo {
  label: string
  axis: string
  /** Default half-width of the visual domain around the threshold. */
  half: number
  /** True when larger values indicate greater inconsistency. */
  mismatchAbove: boolean
  digits: number
  note: string
}

const INFO: Record<string, ScoreTypeInfo> = {
  logit: {
    label: 'Logit',
    axis: 'Raw logit · uncalibrated',
    half: 4,
    mismatchAbove: true,
    digits: 2,
    note: 'A raw classifier logit. Higher means greater predicted inconsistency. It is not a probability.',
  },
  negative_cosine: {
    label: 'Negative cosine',
    axis: '−cos(image, caption)',
    half: 0.1,
    mismatchAbove: true,
    digits: 3,
    note: 'Negative CLIP cosine similarity. Higher means the image and caption embeddings are less similar. It is not a probability.',
  },
  cosine: {
    label: 'Cosine similarity',
    axis: 'cos(image, caption)',
    half: 0.1,
    mismatchAbove: false,
    digits: 3,
    note: 'CLIP cosine similarity. Lower means the embeddings are less similar. It is not a probability.',
  },
  probability: {
    label: 'Calibrated probability',
    axis: 'Calibrated probability of mismatch',
    half: 0.5,
    mismatchAbove: true,
    digits: 3,
    note: 'A calibrated probability supplied and validated by the backend.',
  },
}

export function scoreInfo(type: ScoreType | null | undefined): ScoreTypeInfo {
  if (type && INFO[type]) return INFO[type]
  return {
    label: type ?? 'Score',
    axis: type ?? 'Score',
    half: 1,
    mismatchAbove: true,
    digits: 3,
    note: 'Unrecognised score type. Interpreted with higher values meaning greater inconsistency.',
  }
}

export function scaleDomain(score: number, threshold: number, type: ScoreType): [number, number] {
  if (type === 'probability') return [0, 1]
  const info = scoreInfo(type)
  const half = Math.max(info.half, Math.abs(score - threshold) * 1.3)
  return [threshold - half, threshold + half]
}

/** Evenly spaced "nice" tick values covering [min, max]. */
export function niceTicks(min: number, max: number, target = 5): number[] {
  const span = max - min
  if (!(span > 0)) return [min]
  const raw = span / target
  const mag = 10 ** Math.floor(Math.log10(raw))
  const norm = raw / mag
  const step = (norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1 ? 2 : 1) * mag
  const start = Math.ceil(min / step) * step
  const ticks: number[] = []
  for (let v = start; v <= max + step * 1e-6; v += step) ticks.push(Number(v.toFixed(10)))
  return ticks
}

export function isBaseline(model: Pick<ModelResult, 'name' | 'score_type'>): boolean {
  return model.name === 'cosine' || /cosine/.test(String(model.score_type))
}

/** Splits model results into the primary model, the neural classifier and the cosine baseline. */
export function splitModels(models: ModelResult[], primary: string) {
  const baseline = models.find((m) => isBaseline(m)) ?? null
  const primaryModel = models.find((m) => m.name === primary) ?? null
  const neural =
    (primaryModel && !isBaseline(primaryModel) ? primaryModel : null) ?? models.find((m) => !isBaseline(m)) ?? null
  const others = models.filter((m) => m !== baseline && m !== neural)
  return { primary: primaryModel, neural, baseline, others }
}

export const DECISION_LABEL = {
  no_mismatch: 'No mismatch detected',
  potential_mismatch: 'Potential mismatch detected',
} as const

export function decisionOf(prediction: 0 | 1) {
  return prediction === 1 ? ('potential_mismatch' as const) : ('no_mismatch' as const)
}

export function predictionPhrase(prediction: 0 | 1): string {
  return prediction === 1 ? 'flags a potential mismatch' : 'finds no mismatch'
}
