import { modelName } from '@/data/models'
import type { AnalyzeResponse, ModelResult } from '@/types/api'
import { cn } from '@/utils/cn'
import { formatScore } from '@/utils/format'
import { isBaseline, predictionPhrase, scoreInfo, splitModels } from '@/utils/scores'
import ScoreScale from '../charts/ScoreScale'
import DecisionTag from '../ui/DecisionTag'

function roleOf(model: ModelResult, primary: string): string {
  if (isBaseline(model)) return 'CLIP cosine baseline'
  return model.name === primary ? 'Neural classifier · primary' : 'Neural classifier'
}

export function agreementSentence(response: AnalyzeResponse): { agree: boolean; text: string } | null {
  const { neural, baseline } = splitModels(response.models, response.primary_model)
  if (!neural || !baseline) return null
  const agree = neural.prediction === baseline.prediction
  return {
    agree,
    text: agree
      ? `Both the ${modelName(neural.name, neural.display_name)} and the CLIP cosine baseline ${predictionPhrase(neural.prediction).replace('flags', 'flag').replace('finds', 'find')}.`
      : `The ${modelName(neural.name, neural.display_name)} ${predictionPhrase(neural.prediction)}, while the CLIP cosine baseline ${predictionPhrase(baseline.prediction)}.`,
  }
}

export default function ModelBreakdown({ response, tone = 'light' }: { response: AnalyzeResponse; tone?: 'light' | 'dark' }) {
  const { neural, baseline, others } = splitModels(response.models, response.primary_model)
  const rows = [neural, baseline, ...others].filter((m): m is ModelResult => m !== null)
  const agreement = agreementSentence(response)
  const dark = tone === 'dark'

  return (
    <div>
      {agreement && (
        <div className={cn('border-l-2 pl-4', agreement.agree ? 'border-forest' : 'border-vermilion')}>
          <p className="font-serif text-[26px] leading-none">{agreement.agree ? 'The models agree.' : 'The models disagree.'}</p>
          <p className={cn('mt-2 text-[14px] leading-relaxed', dark ? 'text-ash' : 'text-graphite')}>{agreement.text}</p>
        </div>
      )}
      {!baseline && (
        <p className={cn('text-[13px]', dark ? 'text-ash' : 'text-quiet')}>The response did not include a CLIP cosine baseline result.</p>
      )}
      <ul className="mt-7 space-y-8">
        {rows.map((model) => {
          const info = scoreInfo(model.score_type)
          return (
            <li key={model.name} className={cn('border-t pt-4', dark ? 'border-white/10' : 'border-line')}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[15px] font-semibold tracking-[-0.01em]">{modelName(model.name, model.display_name)}</p>
                  <p className={cn('label-mono mt-0.5', dark ? 'text-ash' : 'text-quiet')}>
                    {roleOf(model, response.primary_model)} · <span className="normal-case">{model.name}</span>
                  </p>
                </div>
                <DecisionTag prediction={model.prediction} tone={tone} size="sm" />
              </div>
              <ScoreScale
                size="md"
                tone={tone}
                label={info.label}
                score={model.score}
                threshold={model.threshold}
                scoreType={model.score_type}
                prediction={model.prediction}
              />
              {model.calibrated_probability != null && (
                <p className="mt-2 font-mono text-[12px]">
                  Calibrated probability: {model.calibrated_probability.toFixed(3)}
                </p>
              )}
              <p className={cn('mt-2 text-[12px]', dark ? 'text-ash' : 'text-quiet')}>
                {info.axis} · score {formatScore(model.score, info.digits)} vs threshold {formatScore(model.threshold, info.digits)}
              </p>
            </li>
          )
        })}
      </ul>
      <p className={cn('mt-7 text-[12.5px] leading-relaxed', dark ? 'text-ash' : 'text-quiet')}>
        Each model is drawn on its own scale with its own threshold. Logits and cosine scores are not comparable with each other,
        and neither is a probability.
      </p>
    </div>
  )
}
