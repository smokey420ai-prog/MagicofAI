"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AvatarPreview from "@/components/AvatarPreview";
import { deleteCharacter, listCharacters, type CharacterItem } from "@/lib/characters";

/** Character Forge index: every character, its live preview, edit + sheet links. */
export default function CharacterList() {
  const [items, setItems] = useState<CharacterItem[]>([]);
  const [live, setLive] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const { items: list, live: isLive } = await listCharacters();
    setItems(list);
    setLive(isLive);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const remove = async (id: string, name: string) => {
    if (!window.confirm(`Delete ${name}? This cannot be undone.`)) return;
    await deleteCharacter(id);
    load();
  };

  if (loading) return <p className="text-sm text-slate-400">Loading your characters…</p>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-400">
          {items.length} character{items.length === 1 ? "" : "s"} ·{" "}
          {live ? <span className="text-cyan-300">live — saved on the backend</span> : <span className="text-amber-300">demo store — backend not connected yet, saved in this browser</span>}
        </p>
        <Link href="/characters/new" className="btn-primary">+ New character</Link>
        <Link href="/characters/gallery" className="btn-ghost">Avatar Universe →</Link>
      </div>

      {items.length === 0 ? (
        <div className="glass p-8 text-center">
          <p className="text-lg font-semibold text-white">No characters yet</p>
          <p className="mt-1 text-sm text-slate-400">Forge your first original character — outfit, hair, shoes, voice, face, body, colors and more.</p>
          <Link href="/characters/new" className="btn-primary mt-4 inline-flex">Forge your first character</Link>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((c) => (
            <article key={c.id} className="glass overflow-hidden">
              <AvatarPreview appearance={c.appearance} label={c.name} className="aspect-[3/4] rounded-none border-0" />
              <div className="p-4">
                <h2 className="font-bold text-white">{c.name}</h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  {c.role ?? "No role yet"} · {c.appearance?.voice.preset ?? "no voice"} · {c.style_preset}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link href={`/characters/${c.id}`} className="btn-ghost btn-sm">Forge / Edit</Link>
                  <Link href={`/characters/${c.id}/sheet`} className="btn-ghost btn-sm">Character sheet</Link>
                  <button onClick={() => remove(c.id, c.name)} className="btn-ghost btn-sm !border-red-500/30 !text-red-300">Delete</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
