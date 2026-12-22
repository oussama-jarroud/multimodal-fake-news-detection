/**
 * Registry of explicit fixture predictions used in demo mode. A fixture can
 * only be replayed for the exact demonstration photograph and caption it was
 * written for. Arbitrary uploads and edited captions never receive one.
 */
import challengeJson from '@/data/challengeExamples.json'
import demoJson from '@/data/demoExamples.json'
import type { AnalyzeResponse, FixtureResponse } from '@/types/api'
import type { ChallengePrediction, DemoData, DemoExample, PlaygroundSet } from '@/types/domain'
import { hashString } from '@/utils/id'
import { parseChallengeSet } from './validators'

export const DEMO = demoJson as unknown as DemoData

export function normalizeCaption(text: string): string {
  return text.normalize('NFKC').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase()
}

const keyOf = (photoId: string, text: string) => `${photoId}::${normalizeCaption(text)}`
const REGISTRY = new Map<string, FixtureResponse>()

for (const example of DEMO.examples) {
  for (const caption of example.captions) REGISTRY.set(keyOf(example.photo, caption.text), caption.fixture)
}
for (const set of DEMO.playground) {
  REGISTRY.set(keyOf(set.photo, set.reference.text), set.reference.fixture)
  for (const variant of set.variants) REGISTRY.set(keyOf(set.photo, variant.text), variant.fixture)
}

export function fixtureFromPredictions(
  neural: ChallengePrediction | null,
  cosine: ChallengePrediction | null,
  version: string,
): FixtureResponse | null {
  const primary = neural ?? cosine
  if (!primary) return null
  const models = [cosine, neural]
    .filter((p): p is ChallengePrediction => p !== null)
    .map((p) => ({
      name: p.model,
      score: p.score,
      threshold: p.threshold,
      prediction: p.prediction,
      score_type: p.score_type,
    }))
  return {
    primary_model: primary.model,
    prediction: primary.prediction,
    decision: primary.prediction === 1 ? 'potential_mismatch' : 'no_mismatch',
    score: primary.score,
    threshold: primary.threshold,
    score_type: primary.score_type,
    calibrated_probability: null,
    models,
    model_version: version,
    processing_time_ms: null,
  }
}

const localChallenge = parseChallengeSet(challengeJson, 'local')
for (const item of localChallenge.items) {
  if (!item.photo) continue
  const key = keyOf(item.photo, item.caption)
  if (REGISTRY.has(key)) continue
  const fixture = fixtureFromPredictions(item.predictions.neural, item.predictions.cosine, DEMO.meta.fixture_model_version)
  if (fixture) REGISTRY.set(key, fixture)
}

export function findFixture(photoId: string, caption: string): FixtureResponse | null {
  return REGISTRY.get(keyOf(photoId, caption)) ?? null
}

export function hasFixture(photoId: string | null | undefined, caption: string): boolean {
  return !!photoId && REGISTRY.has(keyOf(photoId, caption))
}

export function withRequestId(fixture: FixtureResponse, photoId: string, caption: string): AnalyzeResponse {
  return { ...fixture, request_id: `fixture-${hashString(keyOf(photoId, caption))}` }
}

export function allExamples(): DemoExample[] {
  return DEMO.examples
}

export function featuredExamples(): DemoExample[] {
  return DEMO.examples.filter((e) => e.featured)
}

export function exampleForPhoto(photoId: string | null | undefined): DemoExample | null {
  return DEMO.examples.find((e) => e.photo === photoId) ?? null
}

export function playgroundSetFor(photoId: string | null | undefined): PlaygroundSet | null {
  return DEMO.playground.find((s) => s.photo === photoId) ?? null
}

export const FIXTURE_NOTE = DEMO.meta.notes
