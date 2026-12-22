/**
 * Inference service. Presentation components never talk to the API directly.
 * Demo mode replays explicit fixtures for demonstration examples only; live
 * mode always calls the model server and never falls back to fixtures.
 */
import { photoUrl } from '@/data/photos'
import type { AnalysisOutcome } from '@/types/domain'
import { ApiError, api } from './api'
import { MAX_CAPTION_LENGTH, getSettings } from './config'
import { findFixture, withRequestId } from './fixtures'

export type ImageInput = { kind: 'upload'; file: File } | { kind: 'fixture'; photoId: string }

export interface CaptionOutcome {
  index: number
  caption: string
  outcome: AnalysisOutcome | null
  /** Set when demo mode has no fixture for this caption. */
  unavailable: string | null
}

const DEMO_UPLOAD_MESSAGE =
  'Demo mode cannot analyse your own photograph, because no model is running. Connect the model server, or choose a demonstration example.'
const DEMO_CAPTION_MESSAGE =
  'Demo mode only replays predictions recorded for the demonstration captions. Connect the model server to analyse an edited or new caption.'

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new ApiError('aborted', 'The request was cancelled.'))
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        reject(new ApiError('aborted', 'The request was cancelled.'))
      },
      { once: true },
    )
  })
}

function validateCaption(caption: string): string {
  const text = caption.trim()
  if (!text) throw new ApiError('validation', 'Write a caption before running the analysis.')
  if (text.length > MAX_CAPTION_LENGTH) {
    throw new ApiError('validation', `Captions are limited to ${MAX_CAPTION_LENGTH} characters.`)
  }
  return text
}

export async function imageToFile(image: ImageInput): Promise<File> {
  if (image.kind === 'upload') return image.file
  const url = photoUrl(image.photoId, 'lg')
  if (!url) throw new ApiError('validation', 'Unknown demonstration photograph.')
  const res = await fetch(url)
  if (!res.ok) throw new ApiError('network', 'The demonstration photograph could not be loaded.')
  const blob = await res.blob()
  return new File([blob], `${image.photoId}.jpg`, { type: blob.type || 'image/jpeg' })
}

export function isDemoMode(): boolean {
  return getSettings().mode === 'demo'
}

export async function analyzePair(input: {
  image: ImageInput
  caption: string
  signal?: AbortSignal
}): Promise<AnalysisOutcome> {
  const caption = validateCaption(input.caption)

  if (isDemoMode()) {
    if (input.image.kind !== 'fixture') throw new ApiError('demo_unavailable', DEMO_UPLOAD_MESSAGE)
    const fixture = findFixture(input.image.photoId, caption)
    if (!fixture) throw new ApiError('demo_unavailable', DEMO_CAPTION_MESSAGE)
    await wait(650, input.signal)
    return {
      response: withRequestId(fixture, input.image.photoId, caption),
      provenance: 'fixture',
      receivedAt: Date.now(),
      roundTripMs: null,
    }
  }

  const file = await imageToFile(input.image)
  const started = performance.now()
  const response = await api.analyze(file, caption, { signal: input.signal })
  return { response, provenance: 'live', receivedAt: Date.now(), roundTripMs: Math.round(performance.now() - started) }
}

export async function compareCaptions(input: {
  image: ImageInput
  captions: string[]
  signal?: AbortSignal
}): Promise<CaptionOutcome[]> {
  const captions = input.captions.map(validateCaption)

  if (isDemoMode()) {
    if (input.image.kind !== 'fixture') throw new ApiError('demo_unavailable', DEMO_UPLOAD_MESSAGE)
    const photoId = input.image.photoId
    await wait(700, input.signal)
    return captions.map((caption, index) => {
      const fixture = findFixture(photoId, caption)
      return {
        index,
        caption,
        outcome: fixture
          ? { response: withRequestId(fixture, photoId, caption), provenance: 'fixture', receivedAt: Date.now(), roundTripMs: null }
          : null,
        unavailable: fixture ? null : DEMO_CAPTION_MESSAGE,
      }
    })
  }

  const file = await imageToFile(input.image)
  const started = performance.now()
  const response = await api.compareCaptions(file, captions, { signal: input.signal })
  if (response.results.length !== captions.length) {
    throw new ApiError(
      'invalid_response',
      `The model server returned ${response.results.length} results for ${captions.length} captions.`,
    )
  }
  const roundTripMs = Math.round(performance.now() - started)
  return response.results.map((result, index) => ({
    index,
    caption: captions[index],
    outcome: {
      response: { ...result, processing_time_ms: result.processing_time_ms ?? response.processing_time_ms },
      provenance: 'live',
      receivedAt: Date.now(),
      roundTripMs,
    },
    unavailable: null,
  }))
}

export { DEMO_CAPTION_MESSAGE, DEMO_UPLOAD_MESSAGE }
