import type { AnalyzeResponse, Binary, FixtureResponse, ScoreType } from './api'

export type AppMode = 'demo' | 'live'
export type ResultProvenance = 'live' | 'fixture'

export interface PhotoMeta {
  id: string
  title: string
  subject: string
  alt: string
  width: number
  height: number
  provenance: 'synthetic_illustrative' | 'verified' | (string & {})
  credit: string
  construction_note: string
}

export interface ExampleCaption {
  id: string
  label: string
  text: string
  relation: 'original' | 'misleading'
  note: string
  fixture: FixtureResponse
}

export interface DemoExample {
  id: string
  photo: string
  featured: boolean
  context: string
  captions: ExampleCaption[]
}

export type Facet = 'person' | 'action' | 'location' | 'date' | 'event'

export interface FacetChange {
  facet: Facet
  from: string
  to: string
}

export interface PlaygroundSet {
  photo: string
  reference: { text: string; fixture: FixtureResponse }
  facets: Record<Facet, string>
  suggestions: Partial<Record<Facet, string[]>>
  initial: string[]
  variants: { text: string; change: FacetChange; fixture: FixtureResponse }[]
}

export interface DemoData {
  meta: { provenance: string; fixture_model_version: string; description: string; notes: string }
  photos: PhotoMeta[]
  examples: DemoExample[]
  playground: PlaygroundSet[]
}

export interface ChallengePrediction {
  model: string
  prediction: Binary
  score: number
  threshold: number
  score_type: ScoreType
}

export interface ChallengeItem {
  id: string
  photo: string | null
  image_url: string | null
  alt: string
  caption: string
  label: Binary | null
  label_source: string | null
  original_caption: string | null
  context: string | null
  explanation: string | null
  predictions: { neural: ChallengePrediction | null; cosine: ChallengePrediction | null }
  provenance: string
}

export interface ChallengeSet {
  meta: { provenance: string; description: string | null; notes: string | null }
  items: ChallengeItem[]
  source: 'local' | 'api'
}

export interface AnalysisOutcome {
  response: AnalyzeResponse
  provenance: ResultProvenance
  receivedAt: number
  /** Client-measured round trip in milliseconds; null for fixtures. */
  roundTripMs: number | null
}

export interface StoredImage {
  name: string
  type: string
  size: number | null
  width: number | null
  height: number | null
  source: 'upload' | 'fixture'
  photoId: string | null
  /** Only present for uploads the user explicitly saved. */
  blob: Blob | null
}

export interface InvestigationRecord {
  id: string
  caseNumber: string
  createdAt: number
  savedAt: number
  caption: string
  image: StoredImage
  outcome: AnalysisOutcome
  mode: AppMode
}
