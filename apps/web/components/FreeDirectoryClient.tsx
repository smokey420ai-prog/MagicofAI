"use client";

/** Free AI tools directory (Dec 23, 2026): 5,000+ verified external
 * free tools. Launching opens the official site externally and costs
 * no credits; each card also links the closest in-app equivalent.
 * Server-side search/filter/pagination via /tools/directory. */
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { godGet } from "@/lib/god";
import { DIRECTORY_FREE_TOOLS } from "@/lib/toolCatalog";

interface DirTool {
  name: string; url: string; category: string; free_basis: string;
  source: string; signal: number; description: string; equivalent: string;
}
interface Meta {
  directory_total: number;
  categories: { id: string; label: string; count: number }[];
  free_basis_labels: Record<string, string>;
  source_labels: Record<string, string>;
}

export default function FreeDirectoryClient() {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [tools, setTools] = useState<DirTool[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [basis, setBasis] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async (p: number, query: string, cat: string, b: string) => {
    setBusy(true); setError("");
    const params = new URLSearchParams({ page: String(p), page_size: "24" });
    if (query.trim()) params.set("q", query.trim());
    if (cat) params.set("category", cat);
    if (b) params.set("free_basis", b);
    const r = await godGet<{ tools: DirTool[]; total: number; pages: number }>(
      `tools/directory?${params.toString()}`, true);
    setBusy(false);
    if (r.live && r.data) {
      setTools(r.data.tools); setTotal(r.data.total);
      setPages(r.data.pages); setPage(p);
    } else {
      setError("Directory not reachable — sign in and retry. Nothing was faked.");
    }
  }, []);

  useEffect(() => {
    void (async () => {
      const r = await godGet<Meta>("tools/directory/meta", true);
      if (r.live && r.data) setMeta(r.data);
    })();
    void load(1, "", "", "");
  }, [load]);

  function onSearch(v: string) {
    setQ(v);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void load(1, v, category, basis), 350);
  }

  const count = meta?.directory_total ?? DIRECTORY_FREE_TOOLS;
  return (
    <section className="galaxy-panel p-5">
      <h2 className="font-bold text-white">
        🌐 Free AI tools directory — {count.toLocaleString("en-US")} verified free tools
      </h2>
      <p className="mt-0.5 text-xs text-slate-400">
        Real free tools checked Dec 23, 2026: free hosted apps, open-source
        projects and free APIs. <span className="text-slate-200">Launch</span> opens
        the official site externally and costs no credits — these run outside
        Magic of AI. Prefer staying in-app? Use the equivalent link on each card.
        Paid-only and dead tools were removed, never padded.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <input className="input min-w-[200px] flex-1" value={q}
          placeholder="Search verified free AI tools… (e.g. image upscale, voice clone, logo)"
          aria-label="Search free AI tools directory"
          onChange={(e) => onSearch(e.target.value)} />
        <select className="input" value={category} aria-label="Category"
          onChange={(e) => { setCategory(e.target.value); void load(1, q, e.target.value, basis); }}>
          <option value="">All categories</option>
          {(meta?.categories ?? []).map((c) => (
            <option key={c.id} value={c.id}>{c.label} ({c.count.toLocaleString("en-US")})</option>))}
        </select>
        <select className="input" value={basis} aria-label="Free basis"
          onChange={(e) => { setBasis(e.target.value); void load(1, q, category, e.target.value); }}>
          <option value="">All free types</option>
          {Object.entries(meta?.free_basis_labels ?? {}).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>))}
        </select>
      </div>
      <p className="mt-2 text-xs text-slate-500" aria-live="polite">
        {busy ? "Searching…" : `${total.toLocaleString("en-US")} matching free tools · page ${page} of ${Math.max(pages, 1)}`}
      </p>
      {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
      {!busy && tools.length === 0 && !error && (
        <p className="mt-3 text-sm text-slate-400">No verified free tool matches that yet — try fewer words.</p>)}
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {tools.map((t) => (
          <li key={t.url} className="rounded-xl border border-white/10 bg-black/30 p-3">
            <div className="flex items-start justify-between gap-2">
              <span className="font-semibold text-white">{t.name}</span>
              <span className="badge badge-violet shrink-0">
                {meta?.free_basis_labels[t.free_basis] ?? t.free_basis}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">{t.description}</p>
            <p className="mt-1 text-[11px] text-slate-500">
              Source: {meta?.source_labels[t.source] ?? t.source} · External free tool
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <a className="btn-primary btn-sm" href={t.url} target="_blank" rel="noopener noreferrer">
                Launch free ↗
              </a>
              <Link className="btn-ghost btn-sm" href={t.equivalent}>
                Or do it in Magic of AI
              </Link>
            </div>
          </li>))}
      </ul>
      {pages > 1 && (
        <div className="mt-4 flex items-center gap-2">
          <button className="btn-ghost btn-sm" disabled={busy || page <= 1}
            onClick={() => void load(page - 1, q, category, basis)}>← Prev</button>
          <span className="text-xs text-slate-400">Page {page} / {pages.toLocaleString("en-US")}</span>
          <button className="btn-ghost btn-sm" disabled={busy || page >= pages}
            onClick={() => void load(page + 1, q, category, basis)}>Next →</button>
        </div>)}
    </section>
  );
}
