"use client";

/*
 * Magic of AI Multiverse memory — local RAG search over your projects and canon.
 * Retrieval is free and local (hashed TF-IDF, no external calls); every
 * hit carries a citation (source + snippet). Uses only the shared Galaxy
 * theme tokens (glass, galaxy-panel, btn-primary, input, badges).
 */

import { useEffect, useState } from "react";
import ShaderBackground from "@/components/ShaderBackground";
import {
  canonConsistency,
  ragDocuments,
  ragIngest,
  ragSearch,
  type CanonConflict,
  type RagDocument,
  type RagHit,
} from "@/lib/intelligence";
import { stalenessLabel } from "@/lib/god";

export default function RagPage() {
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<RagHit[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [docs, setDocs] = useState<RagDocument[] | null>(null);
  const [ingestText, setIngestText] = useState("");
  const [ingestTitle, setIngestTitle] = useState("");
  const [ingestSource, setIngestSource] = useState("project");
  const [consistency, setConsistency] = useState<{ checked_facts: number; conflicts: CanonConflict[]; consistent: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [backendDown, setBackendDown] = useState(false);

  async function refresh() {
    const [d, c] = await Promise.all([ragDocuments(), canonConsistency()]);
    if (d.live) setDocs(d.data ?? []);
    else setBackendDown(true);
    if (c.live && c.data) setConsistency(c.data);
  }

  useEffect(() => {
    refresh();
  }, []);

  async function search() {
    if (!query.trim()) return;
    setSearching(true);
    setError(null);
    const r = await ragSearch(query.trim());
    setSearching(false);
    if (!r.live) {
      setError("Search backend is not connected right now.");
      return;
    }
    setHits(r.data ?? []);
  }

  async function ingest() {
    if (!ingestText.trim()) return;
    setError(null);
    const r = await ragIngest(ingestText.trim(), ingestSource, ingestTitle.trim() || undefined);
    if (!r.live) {
      setError("Ingest backend is not connected right now.");
      return;
    }
    setIngestText("");
    setIngestTitle("");
    refresh();
  }

  return (
    <div className="relative mx-auto max-w-4xl px-4 py-8">
      <ShaderBackground variant="studio" className="rounded-3xl" />
      <div className="relative">
        <h1 className="page-title">
          Memory <span className="galaxy-heading">search your universe</span>
        </h1>
        <p className="page-sub">
          Magic of AI Multiverse remembers your projects and canon. Browsing your own library is free; memory search costs 1 credit on success (owner free) —
          every result cites its source document and snippet.
        </p>
        {backendDown && (
          <p className="badge badge-amber mt-4">
            Backend not connected — this page shows live results only when the API is reachable.
          </p>
        )}

        <div className="glass-strong mt-6 p-5">
          <label className="label" htmlFor="rag-query">Ask your memory</label>
          <div className="flex flex-wrap gap-3">
            <input
              id="rag-query"
              className="input flex-1"
              placeholder="e.g. lighthouse keeper on Mars"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") search();
              }}
            />
            <button className="btn-primary" onClick={search} disabled={searching || !query.trim()}>
              {searching ? "Searching…" : "Search"}
            </button>
          </div>
          {error && <p className="badge badge-red mt-3">{error}</p>}
          {hits && (
            <div className="mt-4 space-y-3">
              {hits.length === 0 && <p className="text-sm text-slate-400">No matches in your memory yet — ingest a document below.</p>}
              {hits.map((h) => (
                <div key={h.document_id} className="glass p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <b className="text-slate-100">{h.title || "Untitled"}</b>
                    <span className="badge badge-violet">{h.source || "memory"}</span>
                    <span className="text-xs text-slate-400">score {h.score.toFixed(3)}</span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">{h.snippet}</p>
                  {stalenessLabel(h.created_at) && (
                    <p className="mt-1 text-xs text-amber-300">⚠️ {stalenessLabel(h.created_at)}</p>
                  )}
                  <p className="mt-1 text-xs text-slate-500">Citation: {h.source || "memory"}{h.title ? ` — ${h.title}` : ""}{h.created_at ? ` · retrieved ${new Date(h.created_at).toLocaleDateString()}` : " · no retrieval date recorded"}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass mt-6 p-5">
          <h2 className="text-lg font-bold text-white">Add to memory</h2>
          <div className="mt-3 space-y-3">
            <input
              className="input"
              placeholder="Title (optional)"
              value={ingestTitle}
              onChange={(e) => setIngestTitle(e.target.value)}
            />
            <textarea
              className="input min-h-24"
              placeholder="Paste story text, world notes, a character sheet…"
              value={ingestText}
              onChange={(e) => setIngestText(e.target.value)}
            />
            <div className="flex flex-wrap gap-3">
              <select className="input max-w-48" value={ingestSource} onChange={(e) => setIngestSource(e.target.value)}>
                <option value="project">project</option>
                <option value="story">story</option>
                <option value="note">note</option>
                <option value="upload">upload</option>
              </select>
              <button className="btn-primary" onClick={ingest} disabled={!ingestText.trim()}>
                Ingest document
              </button>
            </div>
          </div>
        </div>

        {consistency && (
          <div className="glass mt-6 p-5">
            <h2 className="text-lg font-bold text-white">Canon consistency</h2>
            <p className="mt-1 text-sm text-slate-400">
              {consistency.checked_facts} facts checked ·{" "}
              {consistency.consistent ? (
                <span className="badge badge-green">consistent — no contradictions</span>
              ) : (
                <span className="badge badge-red">{consistency.conflicts.length} contradiction(s)</span>
              )}
            </p>
            {consistency.conflicts.map((c) => (
              <div key={`${c.about}:${c.attribute}`} className="mt-3 rounded-xl border border-red-400/20 bg-red-400/5 p-3">
                <p className="text-sm font-semibold text-red-200">
                  {c.about} · {c.attribute}
                </p>
                <ul className="mt-1 text-sm text-slate-300">
                  {c.values.map((v) => (
                    <li key={v.value}>
                      “{v.value}” — {v.facts.join(", ")}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {docs && docs.length > 0 && (
          <div className="mt-8">
            <h2 className="text-lg font-bold text-white">Your documents</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {docs.map((d) => (
                <div key={d.document_id} className="glass p-4">
                  <p className="font-semibold text-white">{d.title || "Untitled"}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    {d.source} · {d.chars} chars · {d.created_at?.slice(0, 10)}
                  </p>
                  {stalenessLabel(d.created_at) && (
                    <p className="mt-1 text-xs text-amber-300">⚠️ {stalenessLabel(d.created_at)}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
