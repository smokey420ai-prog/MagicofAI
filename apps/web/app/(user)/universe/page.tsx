"use client";

/* Universe Library (V11 §23, Dec 19, 2026 re-audit): one searchable
   index of the member's own characters, worlds, stories, projects,
   creations, wallpapers and posts. Real API data only; errors are
   shown verbatim, never replaced with fake assets. */

import { useCallback, useEffect, useState } from "react";
import Card from "@/components/Card";
import {
  duplicateUniverseItem, getUniverse, type UniverseItem,
} from "@/lib/v11";

export default function UniversePage() {
  const [items, setItems] = useState<UniverseItem[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [q, setQ] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState("");

  const load = useCallback(async (query: string) => {
    setLoading(true);
    const result = await getUniverse(query);
    if (result.live && result.data) {
      setItems(result.data.items);
      setCounts(result.data.counts);
      setNote(result.data.note);
      setError(null);
    } else {
      setError(result.error || "Could not load your Universe Library.");
    }
    setLoading(false);
  }, []);

  useEffect(() => { void load(""); }, [load]);

  async function duplicate(item: UniverseItem) {
    const result = await duplicateUniverseItem(item.kind, item.id);
    if (result.live) {
      void load(q);
    } else {
      setError(result.error || "Duplicate failed.");
    }
  }

  return (
    <div className="relative space-y-8">
      <section className="text-center">
        <p className="hud-chip">Galaxy AI · Universe Library</p>
        <h1 className="mx-auto mt-4 max-w-2xl text-4xl font-black uppercase leading-none tracking-tight sm:text-5xl">
          <span className="galaxy-heading">Universe Library</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-slate-400">
          Everything you have made in one place — characters, worlds,
          stories, projects, creations, wallpapers and posts.
        </p>
      </section>

      <div className="mx-auto flex max-w-2xl gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") void load(q); }}
          placeholder="Search your universe…"
          className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-slate-100 outline-none focus:border-fuchsia-400/60"
        />
        <button onClick={() => void load(q)} className="btn-primary btn-sm">
          Search
        </button>
      </div>

      {Object.keys(counts).length > 0 && (
        <p className="text-center text-xs text-slate-400">
          {Object.entries(counts)
            .map(([kind, n]) => `${n} ${kind}${n === 1 ? "" : "s"}`)
            .join(" · ")}
        </p>
      )}
      {error && (
        <p className="mx-auto max-w-2xl rounded-xl border border-red-400/30 bg-red-500/10 p-4 text-sm text-red-200">
          {error}
        </p>
      )}
      {loading ? (
        <p className="text-center text-sm text-slate-400">
          Summoning your universe…
        </p>
      ) : items.length === 0 && !error ? (
        <p className="text-center text-sm text-slate-400">
          Nothing here yet — create a character, world, story or maker
          creation and it will appear in your Universe Library.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <Card key={`${item.kind}-${item.id}`} className="space-y-2 p-4">
              <p className="text-[11px] font-bold uppercase tracking-widest text-fuchsia-300">
                {item.kind}
              </p>
              <h2 className="line-clamp-2 text-base font-bold text-slate-100">
                {item.title}
              </h2>
              {item.subtitle && (
                <p className="line-clamp-2 text-sm text-slate-400">
                  {item.subtitle}
                </p>
              )}
              <p className="text-xs text-slate-500">
                {item.created_at
                  ? new Date(item.created_at).toLocaleDateString()
                  : ""}
                {" · "}{item.visibility}
              </p>
              {(item.kind === "creation" || item.kind === "project") && (
                <button
                  onClick={() => void duplicate(item)}
                  className="btn-ghost btn-sm"
                >
                  Duplicate
                </button>
              )}
            </Card>
          ))}
        </div>
      )}
      {note && <p className="text-center text-xs text-slate-500">{note}</p>}
    </div>
  );
}
