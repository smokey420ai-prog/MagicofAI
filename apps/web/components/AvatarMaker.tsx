"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AvatarPreview from "@/components/AvatarPreview";
import CharacterForgeEditor from "@/components/CharacterForgeEditor";
import TierGate from "@/components/TierGate";
import { getCharacter, listCharacters, updateCharacter, type CharacterItem } from "@/lib/characters";

/**
 * Avatar Maker — pick one of your characters and customize its look
 * (clothing, hair, shoes, voice, face, body, skin, colors, accessories).
 * The same appearance JSON powers the forge preview and the sheet.
 * Advanced rigging/animation stays behind the Creator gate.
 */
export default function AvatarMaker() {
  const [items, setItems] = useState<CharacterItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<CharacterItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  useEffect(() => {
    listCharacters().then(({ items: list }) => {
      setItems(list);
      setLoading(false);
      if (list[0]) {
        setSelectedId(list[0].id);
        setSelected(list[0]);
      }
    });
  }, []);

  const pick = async (id: string) => {
    setSelectedId(id);
    const { item } = await getCharacter(id);
    setSelected(item);
    setSavedAt(null);
  };

  const save = async (payload: Partial<CharacterItem> & { name: string }) => {
    if (!selectedId) return;
    setSaving(true);
    const { item } = await updateCharacter(selectedId, payload);
    setSaving(false);
    if (item) {
      setSelected(item);
      setItems((prev) => prev.map((c) => (c.id === item.id ? item : c)));
      setSavedAt(new Date().toLocaleTimeString());
    }
  };

  if (loading) return <p className="text-sm text-slate-400">Loading your avatars…</p>;

  if (items.length === 0) {
    return (
      <div className="glass p-8 text-center">
        <p className="text-lg font-semibold text-white">No avatar yet</p>
        <p className="mt-1 text-sm text-slate-400">Create a character in the Character Forge first — then customize its look here.</p>
        <Link href="/characters/new" className="btn-primary mt-4 inline-flex">Forge a character</Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <span className="label">Choose an avatar to customize</span>
        <div className="flex gap-3 overflow-x-auto pb-1">
          {items.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => pick(c.id)}
              className={`w-24 shrink-0 overflow-hidden rounded-xl border-2 text-left transition-[border-color,transform] ${
                selectedId === c.id ? "border-fuchsia-500 shadow-glow" : "border-white/10 hover:border-white/40"
              }`}
            >
              <AvatarPreview appearance={c.appearance} label={c.name} className="aspect-[3/4] rounded-none border-0" />
              <span className="block truncate bg-black/60 px-2 py-1 text-[11px] font-medium text-white">{c.name}</span>
            </button>
          ))}
          <Link href="/characters/new" className="flex w-24 shrink-0 items-center justify-center rounded-xl border-2 border-dashed border-white/20 text-2xl text-slate-400 hover:border-fuchsia-500/60 hover:text-white">+</Link>
        </div>
      </div>

      {selected && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <Link href={`/characters/${selected.id}/sheet`} className="btn-ghost btn-sm">View character sheet →</Link>
            {savedAt && <span className="text-xs text-emerald-300">Saved at {savedAt}</span>}
          </div>
          <CharacterForgeEditor key={selected.id} initial={selected} onSave={save} saving={saving} saveLabel="Save avatar" />
        </>
      )}

      <TierGate feature="avatar-rigging" featureName="Advanced avatar rigging & animation">
        <div className="glass p-4">
          <p className="text-sm font-semibold text-white">Advanced rigging &amp; animation — unlocked</p>
          <p className="mt-1 text-sm text-slate-400">
            Your plan includes the Creator rigging set. Toggle rigging and animation clips in the Advanced tab above — the metadata is stored on the character; the 3D rig pipeline itself is a stub in this build.
          </p>
        </div>
      </TierGate>
    </div>
  );
}
