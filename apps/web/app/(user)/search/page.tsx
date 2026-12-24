"use client";

/*
 * Full-text search — TF-IDF ranked search across your projects,
 * characters, stories, marketplace assets and ingested docs.
 * Local and free; Starter sees the top 5, Creator up to 20.
 */

import { useEffect, useState } from "react";
import {
  aiSearchModes,
  aiWebSearch,
  fullTextSearch,
  getRecommendations,
  searchCounts,
  type Recommendation,
  type SearchHit,
  type WebSearchResult,
} from "@/lib/nonai";
import { stalenessLabel } from "@/lib/god";
import ProviderHealthPanel from "@/components/ProviderHealthPanel";

const TYPES = ["project", "character", "story", "product", "document"] as const;

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [type, setType] = useState<string>("");
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [recommendations, setRecommendations] = useState<Recommendation[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [webQuery, setWebQuery] = useState("");
  const [web, setWeb] = useState<WebSearchResult | null>(null);
  const [webSearching, setWebSearching] = useState(false);
  const [webMode, setWebMode] = useState("web");
  const [webModes, setWebModes] = useState<string[]>(["web", "news"]);
  const [webDegraded, setWebDegraded] = useState(false);
  const [webHistory, setWebHistory] = useState<{ q: string }[]>([]);
  async function runWebSearch(e?: React.FormEvent, modeOverride?: string) {
    e?.preventDefault();
    if (!webQuery.trim()) return;
    const mode = modeOverride ?? webMode;
    setWebSearching(true); setError(null);
    const r = await aiWebSearch(webQuery.trim(), mode, webHistory);
    setWebSearching(false);
    if (!r.live || !r.data) { setError("AI internet search is not connected right now — you were not charged."); return; }
    setWeb(r.data);
    if (r.data.available_modes?.length) setWebModes(r.data.available_modes);
    setWebDegraded(Boolean(r.data.degraded));
    setWebHistory((h) => [...h.slice(-4), { q: webQuery.trim() }]);
  }
  const [backendDown, setBackendDown] = useState(false);

  useEffect(() => {
    aiSearchModes().then((r) => {
      if (r.live && r.data) { setWebModes(r.data.modes); setWebDegraded(r.data.degraded); }
    });
    const deepQ = new URLSearchParams(window.location.search).get("q");
    if (deepQ) setWebQuery(deepQ);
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
        <p className="page-sub">🌐 AI internet search — search anything on the internet with cited sources, or search everything you have made — projects, characters, stories, marketplace assets and your notes. Ranked by relevance. Browsing previews is free; internet search costs 1 credit when real sources return, charged only on success (owner free).</p>
      </div>

      {backendDown && (
        <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-sm text-amber-200">
          The backend is not connected right now — search needs it to read your data.
        </p>
      )}

      <form onSubmit={runWebSearch} className="galaxy-panel space-y-3 p-5">
        <label className="text-sm font-semibold text-white">🌐 AI Internet Search</label>
        <div className="flex gap-2">
          <input className="input flex-1" placeholder="Search the internet for anything…" value={webQuery}
            onChange={(e) => setWebQuery(e.target.value)} aria-label="AI internet search query" />
          <button type="submit" className="btn-primary shrink-0" disabled={!webQuery.trim() || webSearching}>
            {webSearching ? "Searching…" : "Search the web"}
          </button>
        </div>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Search mode">
          {webModes.map((m) => (
            <button key={m} type="button" role="tab" aria-selected={webMode === m}
              onClick={() => { setWebMode(m); if (webQuery.trim()) void runWebSearch(undefined, m); }}
              className={`badge ${webMode === m ? "badge-violet" : ""}`}>{m}</button>
          ))}
          {webHistory.length > 0 && (
            <button type="button" className="badge" onClick={() => { setWebHistory([]); setWeb(null); }}>new topic</button>
          )}
        </div>
        <p className="text-xs text-slate-400">Real search engine: every AI in Magic of AI Multiverse searches through this same free multi-provider chain with cited sources. 1 credit on success (owner free); no results = no charge.{webHistory.length > 0 ? " Follow-ups keep the topic context." : ""}{webDegraded ? " Keyless mode right now (Wikipedia/DuckDuckGo/Hacker News) until the verified free search keys are pasted into Vercel." : ""}</p>
        {web && (
          <div className="space-y-3 text-sm">
            <p className="text-slate-300">{web.answer || web.note}</p>
            {web.findings.map((f, i) => (
              <p key={i} className="text-slate-300">{f.text} <a className="text-violet-300 underline" href={f.source} target="_blank" rel="noreferrer">{f.citation || "source"}</a></p>
            ))}
            <div className="space-y-3">
              {web.sources.map((src, i) => (
                <div key={i} className="flex gap-3">
                  {src.thumbnail ? <img src={src.thumbnail} alt="" className="h-16 w-24 shrink-0 rounded-lg object-cover" loading="lazy" /> : null}
                  <div>
                    <a className="text-cyan-300 underline" href={src.url} target="_blank" rel="noreferrer">{src.title || src.url}</a>
                    <span className="text-xs text-slate-500"> · {src.provider || "web"}{src.read ? " · page read" : ""}</span>
                    {(src.snippet || src.excerpt) && <p className="text-xs text-slate-400">{(src.excerpt || src.snippet || "").slice(0, 280)}</p>}
                  </div>
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-500">{web.note} Confidence {web.confidence}/100 · credits charged {web.credits_charged}</p>
          </div>
        )}
      </form>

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

      <ProviderHealthPanel />
    </div>
  );
}
