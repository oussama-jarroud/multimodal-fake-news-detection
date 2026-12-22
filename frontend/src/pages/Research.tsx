import { useResearchData } from "@/hooks/useResearchData";
export default function Research() {
  const { bundle: b, error, loadLocal } = useResearchData();
  if (!b)
    return (
      <section className="shell py-16">
        {error ? (
          <button className="action" onClick={loadLocal}>
            Load local validation results
          </button>
        ) : (
          "Loading results…"
        )}
      </section>
    );
  return (
    <section className="shell py-14 space-y-10">
      <h1 className="text-6xl md:text-8xl tracking-tight">
        Beyond <i className="font-serif">Shortcuts.</i>
      </h1>
      {b.dataset && (
        <div className="bg-ink text-paper p-8">
          <p>
            {b.dataset.name} · {b.dataset.variant}
          </p>
          <div className="grid grid-cols-3 mt-6">
            {Object.entries(b.dataset.splits).map(([k, v]) => (
              <div key={k}>
                <div className="font-serif text-3xl md:text-6xl">{v.toLocaleString()}</div>
                {k}
              </div>
            ))}
          </div>
        </div>
      )}
      <div>
        <h2 className="font-serif text-5xl mb-6">Validation diagnostics</h2>
        {b.baselines.map((r) => (
          <div key={r.id} className="grid md:grid-cols-2 gap-3 border-t border-line py-5">
            <div>
              {r.label} · {r.metric}
              <p className="text-quiet text-sm">{r.note}</p>
            </div>
            <div className="flex gap-5 items-center">
              <div className="flex-1 bg-line">
                <div className="bg-vermilion h-2" style={{ width: r.value * 100 + "%" }} />
              </div>
              <strong className="font-mono">{r.value.toFixed(4)}</strong>
            </div>
          </div>
        ))}
      </div>
      <h2 className="font-serif text-5xl">Model comparison</h2>
      {!b.results.length && (
        <p>
          Neural results are pending. The publisher diagnostic measures a possible shortcut and is
          excluded from model selection.
        </p>
      )}
      {b.results.map((r) => (
        <details key={r.model + r.split}>
          <summary>
            {r.model} · {r.split}
          </summary>
          {Object.entries(r.metrics).map(([k, v]) => (
            <p key={k}>
              {k} — {String(v ?? "Unavailable")}
            </p>
          ))}
        </details>
      ))}
    </section>
  );
}
