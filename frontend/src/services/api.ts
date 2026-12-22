/**
 * Low-level HTTP client for the FastAPI backend. Every response is validated
 * against the contract before it reaches the interface.
 */
import type { AnalyzeResponse, CompareCaptionsResponse, HealthResponse, ModelsResponse } from '@/types/api'
import type { ChallengeSet } from '@/types/domain'
import type { PredictionExample, ResearchBundle, TrainingRun } from '@/types/research'
import { ENV, getSettings } from './config'
import {
  ContractError,
  parseAnalyzeResponse,
  parseChallengeSet,
  parseCompareResponse,
  parseExamples,
  parseHealth,
  parseModels,
  parseResearchBundle,
  parseTrainingHistory,
} from './validators'

export type ApiErrorKind =
  | 'timeout'
  | 'network'
  | 'http'
  | 'invalid_response'
  | 'aborted'
  | 'demo_unavailable'
  | 'validation'

export class ApiError extends Error {
  readonly kind: ApiErrorKind
  readonly status: number | null
  readonly detail: string | null

  constructor(kind: ApiErrorKind, message: string, options: { status?: number; detail?: string | null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.kind = kind
    this.status = options.status ?? null
    this.detail = options.detail ?? null
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  if (error instanceof ContractError) {
    return new ApiError('invalid_response', `The data does not match the expected contract (${error.message}).`, {
      detail: error.message,
    })
  }
  return new ApiError('network', error instanceof Error ? error.message : 'An unexpected error occurred.')
}

export interface RequestOptions {
  signal?: AbortSignal
  timeoutMs?: number
  baseUrl?: string
}

function extractDetail(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null
  const detail = (data as { detail?: unknown }).detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    return detail
      .map((d) => (d && typeof d === 'object' && 'msg' in d ? String((d as { msg: unknown }).msg) : String(d)))
      .join('; ')
  }
  return null
}

function httpMessage(status: number, detail: string | null): string {
  if (status === 413) return 'The image exceeds the upload limit configured on the model server.'
  if (status === 415) return detail ?? 'The model server does not accept this file type.'
  if (status === 422 || status === 400) return `The model server rejected the request${detail ? `: ${detail}` : '.'}`
  if (status === 404) return 'This endpoint does not exist on the model server. Check the API version.'
  if (status === 503) return 'The model server is starting or temporarily unavailable.'
  if (status >= 500) return `The model server reported an internal error (HTTP ${status}).`
  return `The model server responded with HTTP ${status}${detail ? `: ${detail}` : '.'}`
}

async function request<T>(
  path: string,
  parse: (data: unknown) => T,
  init: { method?: 'GET' | 'POST'; body?: BodyInit } = {},
  options: RequestOptions = {},
): Promise<T> {
  const base = (options.baseUrl ?? getSettings().apiBaseUrl).replace(/\/+$/, '')
  const timeoutMs = options.timeoutMs ?? ENV.timeoutMs
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)
  const onAbort = () => controller.abort()
  if (options.signal?.aborted) controller.abort()
  options.signal?.addEventListener('abort', onAbort, { once: true })

  try {
    const res = await fetch(`${base}${path}`, {
      method: init.method ?? 'GET',
      body: init.body,
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
    const text = await res.text()
    let data: unknown = null
    if (text) {
      try {
        data = JSON.parse(text)
      } catch {
        if (res.ok) throw new ApiError('invalid_response', 'The model server returned a response that is not valid JSON.')
      }
    }
    if (!res.ok) {
      const detail = extractDetail(data)
      throw new ApiError('http', httpMessage(res.status, detail), { status: res.status, detail })
    }
    try {
      return parse(data)
    } catch (error) {
      if (error instanceof ContractError) {
        throw new ApiError(
          'invalid_response',
          `The model server response does not match the API contract (${error.message}).`,
          { detail: error.message },
        )
      }
      throw error
    }
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (timedOut) {
      throw new ApiError('timeout', `The model server did not respond within ${Math.round(timeoutMs / 1000)} seconds.`)
    }
    if (options.signal?.aborted) throw new ApiError('aborted', 'The request was cancelled.')
    throw new ApiError(
      'network',
      `Could not reach the model server at ${base}. Check that it is running and that CORS allows this origin.`,
    )
  } finally {
    clearTimeout(timer)
    options.signal?.removeEventListener('abort', onAbort)
  }
}

function fileName(image: Blob): string {
  if (image instanceof File && image.name) return image.name
  const ext = image.type === 'image/png' ? 'png' : image.type === 'image/webp' ? 'webp' : 'jpg'
  return `image.${ext}`
}

export const api = {
  health: (options?: RequestOptions): Promise<HealthResponse> =>
    request('/api/health', parseHealth, {}, { timeoutMs: 6000, ...options }),

  models: (options?: RequestOptions): Promise<ModelsResponse> =>
    request('/api/models', parseModels, {}, { timeoutMs: 8000, ...options }),

  analyze: (image: Blob, caption: string, options?: RequestOptions): Promise<AnalyzeResponse> => {
    const body = new FormData()
    body.append('image', image, fileName(image))
    body.append('caption', caption)
    return request('/api/analyze', (d) => parseAnalyzeResponse(d), { method: 'POST', body }, options)
  },

  compareCaptions: (image: Blob, captions: string[], options?: RequestOptions): Promise<CompareCaptionsResponse> => {
    const body = new FormData()
    body.append('image', image, fileName(image))
    captions.forEach((caption) => body.append('captions', caption))
    return request('/api/compare-captions', parseCompareResponse, { method: 'POST', body }, options)
  },

  researchResults: (options?: RequestOptions): Promise<ResearchBundle> =>
    request('/api/research/results', (d) => parseResearchBundle(d, 'api', 'verified'), {}, options),

  trainingHistory: (options?: RequestOptions): Promise<TrainingRun[]> =>
    request('/api/research/training-history', parseTrainingHistory, {}, options),

  researchExamples: (options?: RequestOptions): Promise<PredictionExample[]> =>
    request('/api/research/examples', parseExamples, {}, options),

  challengeExamples: (options?: RequestOptions): Promise<ChallengeSet> =>
    request('/api/challenge/examples', (d) => parseChallengeSet(d, 'api'), {}, options),
}
