/**
 * Strict interfaces for the FastAPI contract. See docs/API.md.
 * All scores follow one convention: a higher score means greater predicted
 * inconsistency, unless the score type says otherwise (e.g. `cosine`).
 */

export type Binary = 0 | 1

export type ScoreType = 'logit' | 'negative_cosine' | 'cosine' | 'probability' | (string & {})

export type Decision = 'no_mismatch' | 'potential_mismatch'

export interface ModelResult {
  name: string
  score: number
  threshold: number
  prediction: Binary
  score_type: ScoreType
  calibrated_probability?: number | null
  display_name?: string | null
}

export interface AnalyzeResponse {
  request_id: string
  primary_model: string
  prediction: Binary
  decision: Decision
  score: number
  threshold: number
  score_type: ScoreType
  /** Only present when the backend provides a validated, calibrated probability. */
  calibrated_probability: number | null
  models: ModelResult[]
  model_version: string
  processing_time_ms: number | null
  /** Set by the client when prediction, decision and score disagree. */
  contract_warnings?: string[]
}

export type FixtureResponse = Omit<AnalyzeResponse, 'request_id'>

export interface CompareCaptionsResponse {
  request_id: string
  primary_model: string
  model_version: string
  processing_time_ms: number | null
  /** One result per submitted caption, in submission order. */
  results: AnalyzeResponse[]
}

export interface HealthResponse {
  status: string
  model_loaded: boolean | null
  version: string | null
  device: string | null
}

export interface ModelInfo {
  name: string
  display_name: string | null
  version: string | null
  score_type: ScoreType | null
  threshold: number | null
  is_primary: boolean
  description: string | null
}

export interface ModelsResponse {
  primary_model: string | null
  models: ModelInfo[]
}
