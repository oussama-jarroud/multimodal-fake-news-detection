import previewJson from '@/data/researchPreview.json'
import verifiedJson from '@/data/researchResults.json'
import type { ResearchBundle } from '@/types/research'
import { api, type RequestOptions } from './api'
import { parseResearchBundle } from './validators'

/**
 * Official test results are sealed in local files: they are only displayed
 * when served by the backend.
 */
function sealTestSplit(bundle: ResearchBundle): ResearchBundle {
  const hidden =
    bundle.results.filter((r) => r.split === 'test').length +
    bundle.confusion.filter((c) => c.split === 'test').length +
    bundle.bootstrap.filter((b) => b.split === 'test').length
  return {
    ...bundle,
    meta: { ...bundle.meta, hiddenTestResults: hidden },
    results: bundle.results.filter((r) => r.split !== 'test'),
    confusion: bundle.confusion.filter((c) => c.split !== 'test'),
    bootstrap: bundle.bootstrap.filter((b) => b.split !== 'test'),
    robustness: bundle.robustness.filter((r) => r.split !== 'test'),
    examples: bundle.examples.filter((e) => e.split !== 'test'),
  }
}

export function loadLocalResearch(): ResearchBundle {
  return sealTestSplit(parseResearchBundle(verifiedJson, 'local', 'verified'))
}

export function loadPreviewResearch(): ResearchBundle {
  const bundle = parseResearchBundle(previewJson, 'local', 'illustrative')
  return sealTestSplit({ ...bundle, meta: { ...bundle.meta, provenance: 'illustrative' } })
}

export async function fetchResearch(options: RequestOptions = {}): Promise<{ bundle: ResearchBundle; warnings: string[] }> {
  const bundle = await api.researchResults(options)
  const warnings: string[] = []
  if (bundle.training_history.length === 0) {
    try {
      bundle.training_history = await api.trainingHistory(options)
    } catch (error) {
      warnings.push(`Training history unavailable: ${error instanceof Error ? error.message : 'unknown error'}`)
    }
  }
  if (bundle.examples.length === 0) {
    try {
      bundle.examples = await api.researchExamples(options)
    } catch (error) {
      warnings.push(`Prediction examples unavailable: ${error instanceof Error ? error.message : 'unknown error'}`)
    }
  }
  return { bundle, warnings }
}
