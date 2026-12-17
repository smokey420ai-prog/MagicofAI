"use client";

/*
 * Full-text search — TF-IDF ranked search across your projects,
 * characters, stories, marketplace assets and ingested docs.
 * Local and free; Starter sees the top 5, Creator up to 20.
 */

import { useEffect, useState } from "react";
import {
  fullTextSearch,
  getRecommendations,
  searchCounts,
  type Recommendation,
  type SearchHit,
} from "@/lib/nonai";
import { stalenessLabel } from "@/lib/god";

const TYPES = ["project", "character", "story", "product", "document"] as const;

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [type, setType] = useState<string>("");
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [recommendations, setRecommendations] = useState<Recommendation[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [backendDown, setBackendDown] = useState(false);

  useEffect(() => {
    searchCounts().then((r) => {
      if (r.live) setCounts(r.data);
      else setBackendDown(true);
    });
    getRecommendations({ limit: 5 }).then((r) => {
      if (r.live) setRecommendations(r.data ?? []);
    });
  }, []);

  async function runSearch(e?: React.FormEvent) {
    e?.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setError(null);
    const r = await fullTextSearch(query.trim(), type || undefined);
    setSearching(false);
    if (!r.live) {
      setError("Search backend is not connected right now.");
      return;
    }
    setHits(r.data ?? []);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="page-title">Search</h1>
        <p className="page-sub">Search everything you have made — projects, characters, stories, marketplace assets and your notes. Ranked by relevance, local and free.</p>
      </div>

      {backendDown && (
        <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-sm text-amber-200">
          The backend is not connected right now — search needs it to read your data.
        </p>
      )}

      <form onSubmit={runSearch} className="galaxy-panel space-y-3 p-5">
        <div className="flex gap-2">
          <input
            className="input flex-1"
            placeholder="Search your universe…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search query"
          />
          <button type="submit" className="btn-primary shrink-0" disabled={!query.trim() || searching}>
            {searching ? "Searching…" : "Search"}
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setType("")} className={`badge ${type === "" ? "badge-violet" : ""}`}>All types</button>
          {TYPES.map((t) => (
            <button key={t} type="button" onClick={() => setType(t)} className={`badge ${type === t ? "badge-violet" : ""}`}>
              {t}
            </button>
          ))}
        </div>
      </form>

      {counts && (
        <p className="text-xs text-slate-400">
          {counts.total ?? 0} searchable items — {TYPES.map((t) => `${counts[t] ?? 0} ${t}s`).join(" · ")}
        </p>
      )}

      {error && <p className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-2.5 text-sm text-red-200">{error}</p>}

      {hits !== null && (
        <section>
          <h2 className="mb-3 text-lg font-bold text-white">{hits.length} result{hits.length === 1 ? "" : "s"}</h2>
          {hits.length === 0 && (
            <div className="galaxy-panel p-5 text-sm text-slate-400">Nothing matched — try different words, or a broader type filter.</div>
          )}
          <div className="space-y-3">
            {hits.map((h) => (
              <article key={`${h.type}-${h.id}`} className="galaxy-panel p-4">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-semibold text-white">{h.title}</p>
                  <span className="badge badge-violet shrink-0">{h.type}</span>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-slate-300">{h.snippet}</p>
                <p className="mt-2 text-xs text-slate-500">
                  relevance {h.score.toFixed(3)}
                  {h.kind ? ` · ${h.kind}` : ""}
                  {h.created_at ? ` · ${new Date(h.created_at).toLocaleDateString()}` : ""}
                </p>
                {stalenessLabel(h.created_at) && (
                  <p className="mt-1 text-xs text-amber-300">⚠️ {stalenessLabel(h.created_at)}</p>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {recommendations !== null && recommendations.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold text-white">Recommended for you</h2>
          <p className="mb-3 text-sm text-slate-400">Because you made things — try these next. Content-based, no AI involved.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {recommendations.map((r) => (
              <div key={`${r.type}-${r.id}`} className="galaxy-panel p-4">
                <span className="badge badge-violet">{r.type}</span>
                <p className="mt-2 font-semibold text-white">{r.title}</p>
                <p className="mt-1 text-sm text-slate-400">{r.reason}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
