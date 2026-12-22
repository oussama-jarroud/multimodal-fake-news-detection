import { useState } from "react";
import { useNavigate } from "react-router";
import { useInvestigations } from "@/hooks/useInvestigations";
import { useWorkspace } from "@/context/WorkspaceContext";
export default function History() {
  const { records, remove, clear, error } = useInvestigations(),
    { restore } = useWorkspace(),
    go = useNavigate();
  const [query, set] = useState("");
  const filtered = records.filter((r) => r.caption.toLowerCase().includes(query.toLowerCase()));
  return (
    <section className="shell py-14 space-y-8">
      <h1 className="text-6xl tracking-tight">
        Saved <i className="font-serif">investigations</i>
      </h1>
      <p>Saved on this browser only. Open a case to review or export its report.</p>
      <input
        className="border-b w-full py-4"
        type="search"
        aria-label="Search captions"
        placeholder="Search captions"
        value={query}
        onChange={(e) => set(e.target.value)}
      />
      {error ||
        (!filtered.length && (
          <p>
            {records.length
              ? "No matching cases."
              : "Save an analysis in Investigate to see it here."}
          </p>
        ))}
      {filtered.map((r) => (
        <article className="flex flex-wrap gap-5 border-b border-line pb-5 items-center" key={r.id}>
          <div className="flex-1 min-w-48">
            <small>
              {new Date(r.savedAt).toLocaleString()} · {r.mode}
            </small>
            <h2 className="text-xl break-words">{r.caption}</h2>
            {r.outcome.response.prediction ? "Potential mismatch" : "No mismatch detected"}
          </div>
          <button
            className="action"
            onClick={() => {
              restore(r);
              go("/investigate");
            }}
          >
            Open
          </button>
          <button onClick={() => confirm("Delete this case?") && void remove(r.id)}>Delete</button>
        </article>
      ))}
      {!!records.length && (
        <button
          className="underline"
          onClick={() => confirm("Delete all saved cases?") && void clear()}
        >
          Clear history
        </button>
      )}
    </section>
  );
}
