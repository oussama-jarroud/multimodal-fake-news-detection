/**
 * Runtime validation for every payload that crosses the API boundary or is
 * loaded from a replaceable JSON file. Invalid data raises ContractError with
 * the path of the offending field.
 */
import type {
  AnalyzeResponse,
  Binary,
  CompareCaptionsResponse,
  HealthResponse,
  ModelInfo,
  ModelResult,
  ModelsResponse,
} from '@/types/api'
import type { ChallengeItem, ChallengePrediction, ChallengeSet } from '@/types/domain'
import type {
  AblationData,
  BaselineDiagnostic,
  BootstrapDiff,
  ConfusionEntry,
  DatasetInfo,
  EvaluationProtocol,
  MetricKey,
  MetricSet,
  ModelEntry,
  ModelResultRow,
  PredictionExample,
  ResearchBundle,
  ResearchProvenance,
  ResearchSource,
  RobustnessCell,
  SplitId,
  TrainingRun,
} from '@/types/research'
import { scoreInfo } from '@/utils/scores'

export class ContractError extends Error {
  readonly path: string
  constructor(path: string, message: string) {
    super(`${path}: ${message}`)
    this.name = 'ContractError'
    this.path = path
  }
}

type Obj = Record<string, unknown>

export function asObj(v: unknown, path: string): Obj {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new ContractError(path, 'expected an object')
  return v as Obj
}

export function asArr(v: unknown, path: string): unknown[] {
  if (!Array.isArray(v)) throw new ContractError(path, 'expected an array')
  return v
}

export function asNum(v: unknown, path: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new ContractError(path, 'expected a finite number')
  return v
}

export function asNumOrNull(v: unknown, path: string): number | null {
  return v === null || v === undefined ? null : asNum(v, path)
}

export function asStr(v: unknown, path: string): string {
  if (typeof v !== 'string') throw new ContractError(path, 'expected a string')
  return v
}

export function asStrOrNull(v: unknown, path: string): string | null {
  return v === null || v === undefined ? null : asStr(v, path)
}

export function asBin(v: unknown, path: string): Binary {
  if (v === 0 || v === 1) return v
  if (v === true) return 1
  if (v === false) return 0
  throw new ContractError(path, 'expected 0 or 1')
}

function asBinOrNull(v: unknown, path: string): Binary | null {
  return v === null || v === undefined ? null : asBin(v, path)
}

function asBoolOrNull(v: unknown, path: string): boolean | null {
  if (v === null || v === undefined) return null
  if (typeof v !== 'boolean') throw new ContractError(path, 'expected a boolean')
  return v
}

function list<T>(v: unknown, path: string, parse: (item: unknown, path: string) => T): T[] {
  if (v === null || v === undefined) return []
  return asArr(v, path).map((item, i) => parse(item, `${path}[${i}]`))
}

// ---------------------------------------------------------------------------
// Inference contract

export function parseModelResult(v: unknown, path: string): ModelResult {
  const o = asObj(v, path)
  const calibrated = asNumOrNull(o.calibrated_probability, `${path}.calibrated_probability`)
  if (calibrated !== null && (calibrated < 0 || calibrated > 1)) {
    throw new ContractError(`${path}.calibrated_probability`, 'expected a value between 0 and 1')
  }
  return {
    name: asStr(o.name, `${path}.name`),
    score: asNum(o.score, `${path}.score`),
    threshold: asNum(o.threshold, `${path}.threshold`),
    prediction: asBin(o.prediction, `${path}.prediction`),
    score_type: asStr(o.score_type, `${path}.score_type`),
    calibrated_probability: calibrated,
    display_name: asStrOrNull(o.display_name, `${path}.display_name`),
  }
}

function impliedPrediction(score: number, threshold: number, scoreType: string): Binary | null {
  if (score === threshold) return null
  const above = score > threshold
  return (scoreInfo(scoreType).mismatchAbove ? above : !above) ? 1 : 0
}

function consistencyWarnings(res: AnalyzeResponse): string[] {
  const warnings: string[] = []
  const expected = res.prediction === 1 ? 'potential_mismatch' : 'no_mismatch'
  if (res.decision !== expected) {
    warnings.push(`The decision “${res.decision}” does not match prediction ${res.prediction}.`)
  }
  const implied = impliedPrediction(res.score, res.threshold, res.score_type)
  if (implied !== null && implied !== res.prediction) {
    warnings.push(
      `The primary prediction (${res.prediction}) does not follow from score ${res.score} and threshold ${res.threshold}.`,
    )
  }
  for (const m of res.models) {
    const mi = impliedPrediction(m.score, m.threshold, m.score_type)
    if (mi !== null && mi !== m.prediction) {
      warnings.push(`Model “${m.name}” reports prediction ${m.prediction}, but its score and threshold imply ${mi}.`)
    }
  }
  if (!res.models.some((m) => m.name === res.primary_model)) {
    warnings.push(`The primary model “${res.primary_model}” is not listed in models.`)
  }
  return warnings
}

export function parseAnalyzeResponse(v: unknown, path = 'response'): AnalyzeResponse {
  const o = asObj(v, path)
  const prediction = asBin(o.prediction, `${path}.prediction`)
  const decision = o.decision === undefined ? (prediction ? 'potential_mismatch' : 'no_mismatch') : o.decision
  if (decision !== 'no_mismatch' && decision !== 'potential_mismatch') {
    throw new ContractError(`${path}.decision`, 'expected "no_mismatch" or "potential_mismatch"')
  }
  const calibrated = asNumOrNull(o.calibrated_probability, `${path}.calibrated_probability`)
  if (calibrated !== null && (calibrated < 0 || calibrated > 1)) {
    throw new ContractError(`${path}.calibrated_probability`, 'expected a value between 0 and 1')
  }
  const res: AnalyzeResponse = {
    request_id: asStr(o.request_id, `${path}.request_id`),
    primary_model: asStr(o.primary_model, `${path}.primary_model`),
    prediction,
    decision,
    score: asNum(o.score, `${path}.score`),
    threshold: asNum(o.threshold, `${path}.threshold`),
    score_type: asStr(o.score_type, `${path}.score_type`),
    calibrated_probability: calibrated,
    models: asArr(o.models, `${path}.models`).map((m, i) => parseModelResult(m, `${path}.models[${i}]`)),
    model_version: o.model_version == null ? 'unspecified' : asStr(o.model_version, `${path}.model_version`),
    processing_time_ms: asNumOrNull(o.processing_time_ms, `${path}.processing_time_ms`),
  }
  const warnings = consistencyWarnings(res)
  if (warnings.length) res.contract_warnings = warnings
  return res
}

export function parseCompareResponse(v: unknown): CompareCaptionsResponse {
  const o = asObj(v, 'response')
  const request_id = asStr(o.request_id, 'response.request_id')
  const primary_model = asStr(o.primary_model, 'response.primary_model')
  const model_version = o.model_version == null ? 'unspecified' : asStr(o.model_version, 'response.model_version')
  const processing_time_ms = asNumOrNull(o.processing_time_ms, 'response.processing_time_ms')
  const results = asArr(o.results, 'response.results').map((r, i) => {
    const ro = asObj(r, `response.results[${i}]`)
    return parseAnalyzeResponse(
      { request_id: `${request_id}#${i + 1}`, primary_model, model_version, processing_time_ms: null, ...ro },
      `response.results[${i}]`,
    )
  })
  return { request_id, primary_model, model_version, processing_time_ms, results }
}

export function parseHealth(v: unknown): HealthResponse {
  const o = asObj(v, 'health')
  return {
    status: asStr(o.status, 'health.status'),
    model_loaded: asBoolOrNull(o.model_loaded, 'health.model_loaded'),
    version: asStrOrNull(o.version, 'health.version'),
    device: asStrOrNull(o.device, 'health.device'),
  }
}

function parseModelInfo(v: unknown, path: string): ModelInfo {
  const o = asObj(v, path)
  return {
    name: asStr(o.name, `${path}.name`),
    display_name: asStrOrNull(o.display_name, `${path}.display_name`),
    version: asStrOrNull(o.version, `${path}.version`),
    score_type: asStrOrNull(o.score_type, `${path}.score_type`),
    threshold: asNumOrNull(o.threshold, `${path}.threshold`),
    is_primary: asBoolOrNull(o.is_primary, `${path}.is_primary`) ?? false,
    description: asStrOrNull(o.description, `${path}.description`),
  }
}

export function parseModels(v: unknown): ModelsResponse {
  if (Array.isArray(v)) {
    const models = v.map((m, i) => parseModelInfo(m, `models[${i}]`))
    return { primary_model: models.find((m) => m.is_primary)?.name ?? null, models }
  }
  const o = asObj(v, 'models')
  const models = list(o.models, 'models.models', parseModelInfo)
  return {
    primary_model: asStrOrNull(o.primary_model, 'models.primary_model') ?? models.find((m) => m.is_primary)?.name ?? null,
    models,
  }
}

// ---------------------------------------------------------------------------
// Challenge data

function parseChallengePrediction(v: unknown, path: string): ChallengePrediction | null {
  if (v === null || v === undefined) return null
  const o = asObj(v, path)
  return {
    model: asStr(o.model, `${path}.model`),
    prediction: asBin(o.prediction, `${path}.prediction`),
    score: asNum(o.score, `${path}.score`),
    threshold: asNum(o.threshold, `${path}.threshold`),
    score_type: asStr(o.score_type, `${path}.score_type`),
  }
}

function parseChallengeItem(v: unknown, path: string): ChallengeItem {
  const o = asObj(v, path)
  const photo = asStrOrNull(o.photo, `${path}.photo`)
  const image_url = asStrOrNull(o.image_url, `${path}.image_url`)
  if (!photo && !image_url) throw new ContractError(path, 'expected either "photo" or "image_url"')
  const predictions = o.predictions == null ? {} : asObj(o.predictions, `${path}.predictions`)
  return {
    id: asStr(o.id, `${path}.id`),
    photo,
    image_url,
    alt: asStrOrNull(o.alt, `${path}.alt`) ?? '',
    caption: asStr(o.caption, `${path}.caption`),
    label: asBinOrNull(o.label, `${path}.label`),
    label_source: asStrOrNull(o.label_source, `${path}.label_source`),
    original_caption: asStrOrNull(o.original_caption, `${path}.original_caption`),
    context: asStrOrNull(o.context, `${path}.context`),
    explanation: asStrOrNull(o.explanation, `${path}.explanation`),
    predictions: {
      neural: parseChallengePrediction(predictions.neural, `${path}.predictions.neural`),
      cosine: parseChallengePrediction(predictions.cosine, `${path}.predictions.cosine`),
    },
    provenance: asStrOrNull(o.provenance, `${path}.provenance`) ?? 'unspecified',
  }
}

export function parseChallengeSet(v: unknown, source: 'local' | 'api'): ChallengeSet {
  const root = Array.isArray(v) ? { items: v } : asObj(v, 'challenge')
  const meta = root.meta == null ? {} : asObj(root.meta, 'challenge.meta')
  const items = list(root.items, 'challenge.items', parseChallengeItem)
  return {
    meta: {
      provenance: asStrOrNull(meta.provenance, 'challenge.meta.provenance') ?? (source === 'api' ? 'live' : 'unspecified'),
      description: asStrOrNull(meta.description, 'challenge.meta.description'),
      notes: asStrOrNull(meta.notes, 'challenge.meta.notes'),
    },
    items,
    source,
  }
}

// ---------------------------------------------------------------------------
// Research data

export const METRIC_KEYS: MetricKey[] = [
  'accuracy',
  'macro_f1',
  'precision',
  'recall',
  'roc_auc',
  'average_precision',
  'paired_ranking_accuracy',
]
const SPLITS: SplitId[] = ['validation', 'test', 'external']
const PROTOCOLS: EvaluationProtocol[] = [
  'standard',
  'same_publisher',
  'duplicate_excluded',
  'heldout_strategy',
  'strategy_subset',
]

function asSplit(v: unknown, path: string): SplitId {
  const s = v === undefined || v === null ? 'validation' : asStr(v, path)
  if (!SPLITS.includes(s as SplitId)) throw new ContractError(path, `expected one of ${SPLITS.join(', ')}`)
  return s as SplitId
}

function asMetric(v: unknown, path: string): MetricKey {
  const s = asStr(v, path)
  if (!METRIC_KEYS.includes(s as MetricKey)) throw new ContractError(path, `unknown metric “${s}”`)
  return s as MetricKey
}

function parseMetricSet(v: unknown, path: string): MetricSet {
  const o = asObj(v, path)
  const out: MetricSet = {}
  for (const key of METRIC_KEYS) {
    if (key in o) out[key] = asNumOrNull(o[key], `${path}.${key}`)
  }
  return out
}

function parseDataset(v: unknown, path: string): DatasetInfo {
  const o = asObj(v, path)
  const splits = asObj(o.splits, `${path}.splits`)
  return {
    name: asStr(o.name, `${path}.name`),
    variant: asStrOrNull(o.variant, `${path}.variant`) ?? '',
    total: asNum(o.total, `${path}.total`),
    splits: {
      train: asNum(splits.train, `${path}.splits.train`),
      validation: asNum(splits.validation, `${path}.splits.validation`),
      test: asNum(splits.test, `${path}.splits.test`),
    },
    caption_groups: asNum(o.caption_groups, `${path}.caption_groups`),
    text_embedding_dim: asNum(o.text_embedding_dim, `${path}.text_embedding_dim`),
    image_embedding_dim: asNum(o.image_embedding_dim, `${path}.image_embedding_dim`),
    encoder: asStrOrNull(o.encoder, `${path}.encoder`) ?? 'CLIP',
    labels: list(o.labels, `${path}.labels`, (l, p) => {
      const lo = asObj(l, p)
      return { value: asNum(lo.value, `${p}.value`), name: asStr(lo.name, `${p}.name`) }
    }),
  }
}

function parseBaseline(v: unknown, path: string): BaselineDiagnostic {
  const o = asObj(v, path)
  const kind = asStr(o.kind, `${path}.kind`)
  if (kind !== 'baseline' && kind !== 'diagnostic_shortcut' && kind !== 'strategy') {
    throw new ContractError(`${path}.kind`, 'expected baseline, diagnostic_shortcut or strategy')
  }
  return {
    id: asStr(o.id, `${path}.id`),
    label: asStr(o.label, `${path}.label`),
    metric: asMetric(o.metric, `${path}.metric`),
    value: asNum(o.value, `${path}.value`),
    split: asSplit(o.split, `${path}.split`),
    kind,
    strategy: asNumOrNull(o.strategy, `${path}.strategy`),
    note: asStrOrNull(o.note, `${path}.note`),
  }
}

function parseModelEntry(v: unknown, path: string): ModelEntry {
  const o = asObj(v, path)
  const name = asStr(o.name, `${path}.name`)
  return {
    id: asStr(o.id, `${path}.id`),
    name,
    short: asStrOrNull(o.short, `${path}.short`) ?? name,
    family: asStrOrNull(o.family, `${path}.family`) ?? 'mlp',
    role: asStrOrNull(o.role, `${path}.role`) ?? 'candidate',
    trainable_parameters: asNumOrNull(o.trainable_parameters, `${path}.trainable_parameters`),
    description: asStrOrNull(o.description, `${path}.description`),
  }
}

function parseResultRow(v: unknown, path: string): ModelResultRow {
  const o = asObj(v, path)
  return {
    model: asStr(o.model, `${path}.model`),
    split: asSplit(o.split, `${path}.split`),
    metrics: parseMetricSet(o.metrics, `${path}.metrics`),
    std: o.std == null ? null : parseMetricSet(o.std, `${path}.std`),
    seeds: asNumOrNull(o.seeds, `${path}.seeds`),
  }
}

export function parseTrainingRun(v: unknown, path: string): TrainingRun {
  const o = asObj(v, path)
  return {
    model: asStr(o.model, `${path}.model`),
    seed: asNum(o.seed, `${path}.seed`),
    best_epoch: asNumOrNull(o.best_epoch, `${path}.best_epoch`),
    epochs: list(o.epochs, `${path}.epochs`, (e, p) => {
      const eo = asObj(e, p)
      return {
        epoch: asNum(eo.epoch, `${p}.epoch`),
        train_bce: asNumOrNull(eo.train_bce, `${p}.train_bce`),
        val_bce: asNumOrNull(eo.val_bce, `${p}.val_bce`),
        val_macro_f1: asNumOrNull(eo.val_macro_f1, `${p}.val_macro_f1`),
        train_accuracy: asNumOrNull(eo.train_accuracy, `${p}.train_accuracy`),
      }
    }),
  }
}

function parseAblation(v: unknown, path: string): AblationData {
  const o = asObj(v, path)
  return {
    reference: asStr(o.reference, `${path}.reference`),
    variant: asStr(o.variant, `${path}.variant`),
    split: asSplit(o.split, `${path}.split`),
    metrics: list(o.metrics, `${path}.metrics`, (m, p) => {
      const mo = asObj(m, p)
      return {
        metric: asMetric(mo.metric, `${p}.metric`),
        reference: asNumOrNull(mo.reference, `${p}.reference`),
        variant: asNumOrNull(mo.variant, `${p}.variant`),
      }
    }),
  }
}

function parseRobustness(v: unknown, path: string): RobustnessCell {
  const o = asObj(v, path)
  const evaluation = asStr(o.evaluation, `${path}.evaluation`)
  if (!PROTOCOLS.includes(evaluation as EvaluationProtocol)) {
    throw new ContractError(`${path}.evaluation`, `expected one of ${PROTOCOLS.join(', ')}`)
  }
  return {
    model: asStr(o.model, `${path}.model`),
    evaluation: evaluation as EvaluationProtocol,
    strategy: asNumOrNull(o.strategy, `${path}.strategy`),
    metric: o.metric == null ? 'accuracy' : asMetric(o.metric, `${path}.metric`),
    value: asNumOrNull(o.value, `${path}.value`),
    split: asSplit(o.split, `${path}.split`),
  }
}

function parseBootstrap(v: unknown, path: string): BootstrapDiff {
  const o = asObj(v, path)
  return {
    a: asStr(o.a, `${path}.a`),
    b: asStr(o.b, `${path}.b`),
    metric: asMetric(o.metric, `${path}.metric`),
    delta: asNum(o.delta, `${path}.delta`),
    ci_low: asNum(o.ci_low, `${path}.ci_low`),
    ci_high: asNum(o.ci_high, `${path}.ci_high`),
    n_boot: asNumOrNull(o.n_boot, `${path}.n_boot`),
    split: asSplit(o.split, `${path}.split`),
  }
}

function parseConfusion(v: unknown, path: string): ConfusionEntry {
  const o = asObj(v, path)
  return {
    model: asStr(o.model, `${path}.model`),
    split: asSplit(o.split, `${path}.split`),
    tn: asNum(o.tn, `${path}.tn`),
    fp: asNum(o.fp, `${path}.fp`),
    fn: asNum(o.fn, `${path}.fn`),
    tp: asNum(o.tp, `${path}.tp`),
  }
}

export function parseExample(v: unknown, path: string): PredictionExample {
  const o = asObj(v, path)
  const preds = o.predictions == null ? {} : asObj(o.predictions, `${path}.predictions`)
  const predictions: PredictionExample['predictions'] = {}
  for (const [model, p] of Object.entries(preds)) {
    const po = asObj(p, `${path}.predictions.${model}`)
    predictions[model] = {
      prediction: asBin(po.prediction, `${path}.predictions.${model}.prediction`),
      score: asNumOrNull(po.score, `${path}.predictions.${model}.score`),
    }
  }
  return {
    id: asStr(o.id, `${path}.id`),
    caption: asStr(o.caption, `${path}.caption`),
    image: asStrOrNull(o.image, `${path}.image`),
    image_url: asStrOrNull(o.image_url, `${path}.image_url`),
    label: asBinOrNull(o.label, `${path}.label`),
    split: asSplit(o.split, `${path}.split`),
    predictions,
  }
}

export function parseTrainingHistory(v: unknown): TrainingRun[] {
  if (Array.isArray(v)) return v.map((r, i) => parseTrainingRun(r, `training_history[${i}]`))
  const o = asObj(v, 'training_history')
  return list(o.runs ?? o.training_history, 'training_history.runs', parseTrainingRun)
}

export function parseExamples(v: unknown): PredictionExample[] {
  if (Array.isArray(v)) return v.map((e, i) => parseExample(e, `examples[${i}]`))
  const o = asObj(v, 'examples')
  return list(o.examples, 'examples.examples', parseExample)
}

export function parseResearchBundle(
  v: unknown,
  source: ResearchSource,
  fallbackProvenance: ResearchProvenance,
): ResearchBundle {
  const o = asObj(v, 'research')
  const meta = o.meta == null ? {} : asObj(o.meta, 'research.meta')
  const provenance: ResearchProvenance =
    meta.provenance === 'illustrative' ? 'illustrative' : meta.provenance === 'verified' ? 'verified' : fallbackProvenance
  return {
    meta: {
      title: asStrOrNull(meta.title, 'research.meta.title') ?? 'Research results',
      provenance,
      version: asStrOrNull(meta.version, 'research.meta.version'),
      updated: asStrOrNull(meta.updated, 'research.meta.updated'),
      notes: asStrOrNull(meta.notes, 'research.meta.notes'),
      source,
      hiddenTestResults: 0,
    },
    dataset: o.dataset == null ? null : parseDataset(o.dataset, 'research.dataset'),
    baselines: list(o.baselines, 'research.baselines', parseBaseline),
    strategies: list(o.strategies, 'research.strategies', (s, p) => {
      const so = asObj(s, p)
      return { id: asNum(so.id, `${p}.id`), label: asStrOrNull(so.label, `${p}.label`) }
    }),
    models: list(o.models, 'research.models', parseModelEntry),
    results: list(o.results, 'research.results', parseResultRow),
    training_history: list(o.training_history, 'research.training_history', parseTrainingRun),
    ablation: o.ablation == null ? null : parseAblation(o.ablation, 'research.ablation'),
    robustness: list(o.robustness, 'research.robustness', parseRobustness),
    bootstrap: list(o.bootstrap, 'research.bootstrap', parseBootstrap),
    confusion: list(o.confusion, 'research.confusion', parseConfusion),
    examples: list(o.examples, 'research.examples', parseExample),
  }
}
