"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AvatarPreview from "@/components/AvatarPreview";
import { effectById, listCharacters, type CharacterItem } from "@/lib/characters";

/**
 * Avatar Universe gallery — every character with its signature effect,
 * in one grid. Creator plan: up to 21 characters; Starter: up to 5.
 * Effects render live on every card via AvatarPreview.
 */
export default function CharacterGallery() {
  const [items, setItems] = useState<CharacterItem[]>([]);
  const [live, setLive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");

  useEffect(() => {
    listCharacters().then(({ items: list, live: isLive }) => {
      setItems(list);
      setLive(isLive);
      setLoading(false);
    });
  }, []);

  const effectIds = useMemo(() => Array.from(new Set(items.map((c) => c.appearance?.effect?.id ?? "cosmic"))), [items]);
  const shown = filter === "all" ? items : items.filter((c) => (c.appearance?.effect?.id ?? "cosmic") === filter);

  if (loading) return <p className="text-sm text-slate-400">Loading the Avatar Universe…</p>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-400">
          {items.length} character{items.length === 1 ? "" : "s"} in the Universe ·{" "}
          {live ? <span className="text-cyan-300">live — saved on the backend</span> : <span className="text-amber-300">demo store — backend not connected yet</span>}
        </p>
        <Link href="/characters/new" className="btn-primary">+ Forge a character</Link>
      </div>

      {effectIds.length > 1 && (
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setFilter("all")} className={`rounded-full border px-3 py-1.5 text-xs font-medium ${filter === "all" ? "border-fuchsia-500/60 bg-fuchsia-500/15 text-white" : "border-white/15 bg-white/5 text-slate-300"}`}>
            All effects
          </button>
          {effectIds.map((id) => (
            <button
              key={id}
              onClick={() => setFilter(id)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium ${filter === id ? "border-fuchsia-500/60 bg-fuchsia-500/15 text-white" : "border-white/15 bg-white/5 text-slate-300"}`}
            >
              ✦ {effectById(id).name}
            </button>
          ))}
        </div>
      )}

      {shown.length === 0 ? (
        <div className="glass p-8 text-center">
          <p className="text-lg font-semibold text-white">The Universe is empty</p>
          <p className="mt-1 text-sm text-slate-400">Forge your first character — pick its signature effect and watch the gallery light up.</p>
          <Link href="/characters/new" className="btn-primary mt-4 inline-flex">Forge your first character</Link>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {shown.map((c) => {
            const fx = effectById(c.appearance?.effect?.id);
            return (
              <article key={c.id} className="glass overflow-hidden">
                <AvatarPreview appearance={c.appearance} label={c.name} className="aspect-[3/4] rounded-none border-0" />
                <div className="p-4">
                  <h2 className="font-bold text-white">{c.name}</h2>
                  <p className="mt-0.5 text-xs text-slate-400">{c.role ?? "No role yet"}</p>
                  <p className="mt-2 flex items-center gap-1.5 text-xs font-medium" style={{ color: fx.colors.primary }}>
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: fx.colors.aura }} />
                    ✦ {fx.name} effect
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link href={`/characters/${c.id}/sheet`} className="btn-ghost btn-sm">Sheet</Link>
                    <Link href={`/characters/${c.id}`} className="btn-ghost btn-sm">Edit</Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      <p className="text-center text-xs text-slate-500">
        Avatar Universe — Starter: up to 5 characters · Creator ($10/mo): up to 21, full 14-effect library · Owner: everything free.
      </p>
    </div>
  );
}
