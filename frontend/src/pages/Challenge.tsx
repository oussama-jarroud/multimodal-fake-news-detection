import { useState } from "react";
import { useChallengeData } from "@/hooks/useChallengeData";
import { drawSession } from "@/services/challenge";
import { photoUrl } from "@/data/photos";
import type { ChallengeItem } from "@/types/domain";
export default function Challenge() {
  const { data, error, loadLocal } = useChallengeData();
  const [items, set] = useState<ChallengeItem[]>([]);
  const [answers, answer] = useState<number[]>([]);
  const [i, next] = useState(0);
  const q = items[i],
    pool = data?.items.filter((x) => x.label !== null) ?? [];
  function reset() {
    set([]);
    answer([]);
    next(0);
  }
  const labels = ["Original pairing", "Misleading pairing"];
  return (
    <section className="shell py-14 space-y-8">
      <h1 className="text-5xl md:text-8xl tracking-tight">
        Can you spot <i className="font-serif">the mismatch?</i>
      </h1>
      <p className="font-mono text-xs">
        {data?.meta.provenance} · Demo scores are illustrative. Some captions require evidence
        outside the photograph.
      </p>
      {error ? (
        <button className="action" onClick={loadLocal}>
          Use demo examples
        </button>
      ) : !items.length ? (
        <div className="flex flex-wrap gap-4">
          {[5, 10].map((n) => (
            <button
              key={n}
              className="action"
              disabled={pool.length < n}
              onClick={() => set(drawSession(pool, n, Date.now()))}
            >
              Start {n} questions
            </button>
          ))}
        </div>
      ) : q ? (
        <div className="grid md:grid-cols-2 gap-8">
          <img
            className="w-full max-h-[58vh] object-contain bg-paper-2"
            alt="Challenge photograph"
            src={q.image_url || photoUrl(q.photo) || undefined}
          />
          <div className="space-y-6">
            <progress
              className="accent-vermilion w-full"
              value={answers.length}
              max={items.length}
            />
            <p>
              Question {i + 1} of {items.length}
            </p>
            <h2 className="font-serif text-4xl">{q.caption}</h2>
            {answers.length === i ? (
              <div className="flex gap-2 flex-wrap">
                {labels.map((l, j) => (
                  <button key={l} className="action" onClick={() => answer([...answers, j])}>
                    {l}
                  </button>
                ))}
              </div>
            ) : (
              <>
                <strong>
                  {answers[i] === q.label ? "Correct" : "Incorrect"} · {labels[q.label!]}
                </strong>
                <p>{q.explanation}</p>
                <p>{q.original_caption}</p>
                {Object.entries(q.predictions).map(
                  ([k, p]) =>
                    p && (
                      <p key={k}>
                        {k} — {labels[p.prediction]}
                      </p>
                    ),
                )}
                <button className="action" onClick={() => next(i + 1)}>
                  {i + 1 === items.length ? "See results" : "Next question"}
                </button>
              </>
            )}
          </div>
        </div>
      ) : (
        <>
          <h2 className="font-serif text-6xl">
            You scored {items.filter((x, j) => answers[j] === x.label).length}/{items.length}
          </h2>
          {(["neural", "cosine"] as const).map((k) => {
            const rows = items.filter((x) => x.predictions[k]);
            return (
              rows.length > 0 && (
                <p key={k}>
                  {k} · {rows.filter((x) => x.predictions[k]?.prediction === x.label).length}/
                  {rows.length}
                </p>
              )
            );
          })}
          <button className="action" onClick={reset}>
            Play again
          </button>
        </>
      )}
    </section>
  );
}
