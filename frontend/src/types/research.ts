export type ResearchProvenance = 'verified' | 'illustrative'
export type ResearchSource = 'local' | 'api'
export type SplitId = 'validation' | 'test' | 'external'

export type MetricKey =
  | 'accuracy'
  | 'macro_f1'
  | 'precision'
  | 'recall'
  | 'roc_auc'
  | 'average_precision'
  | 'paired_ranking_accuracy'

export type MetricSet = Partial<Record<MetricKey, number | null>>

export interface DatasetInfo {
  name: string
  variant: string
  total: number
  splits: { train: number; validation: number; test: number }
  caption_groups: number
  text_embedding_dim: number
  image_embedding_dim: number
  encoder: string
  labels: { value: number; name: string }[]
}

export interface BaselineDiagnostic {
  id: string
  label: string
  metric: MetricKey
  value: number
  split: SplitId
  kind: 'baseline' | 'diagnostic_shortcut' | 'strategy'
  strategy?: number | null
  note?: string | null
}

export interface ModelEntry {
  id: string
  name: string
  short: string
  family: 'baseline' | 'mlp' | 'ranking' | 'future' | (string & {})
  role: 'baseline' | 'control' | 'candidate' | (string & {})
  trainable_parameters: number | null
  description: string | null
}

export interface ModelResultRow {
  model: string
  split: SplitId
  metrics: MetricSet
  std: MetricSet | null
  seeds: number | null
}

export interface EpochRecord {
  epoch: number
  train_bce: number | null
  val_bce: number | null
  val_macro_f1: number | null
  train_accuracy: number | null
}

export interface TrainingRun {
  model: string
  seed: number
  best_epoch: number | null
  epochs: EpochRecord[]
}

export interface AblationData {
  reference: string
  variant: string
  split: SplitId
  metrics: { metric: MetricKey; reference: number | null; variant: number | null }[]
}

export type EvaluationProtocol =
  | 'standard'
  | 'same_publisher'
  | 'duplicate_excluded'
  | 'heldout_strategy'
  | 'strategy_subset'

export interface RobustnessCell {
  model: string
  evaluation: EvaluationProtocol
  strategy: number | null
  metric: MetricKey
  value: number | null
  split: SplitId
}

export interface BootstrapDiff {
  a: string
  b: string
  metric: MetricKey
  delta: number
  ci_low: number
  ci_high: number
  n_boot: number | null
  split: SplitId
}

export interface ConfusionEntry {
  model: string
  split: SplitId
  tn: number
  fp: number
  fn: number
  tp: number
}

export interface PredictionExample {
  id: string
  caption: string
  image: string | null
  image_url: string | null
  label: 0 | 1 | null
  split: SplitId
  predictions: Record<string, { prediction: 0 | 1; score: number | null }>
}

export interface ResearchBundle {
  meta: {
    title: string
    provenance: ResearchProvenance
    version: string | null
    updated: string | null
    notes: string | null
    source: ResearchSource
    hiddenTestResults: number
  }
  dataset: DatasetInfo | null
  baselines: BaselineDiagnostic[]
  strategies: { id: number; label: string | null }[]
  models: ModelEntry[]
  results: ModelResultRow[]
  training_history: TrainingRun[]
  ablation: AblationData | null
  robustness: RobustnessCell[]
  bootstrap: BootstrapDiff[]
  confusion: ConfusionEntry[]
  examples: PredictionExample[]
}
