"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import CharacterForgeEditor from "@/components/CharacterForgeEditor";
import { getCharacter, updateCharacter, type CharacterItem } from "@/lib/characters";

/** /characters/[id] — edit an existing character's identity + appearance. */
export default function ForgeEdit({ id }: { id: string }) {
  const router = useRouter();
  const [item, setItem] = useState<CharacterItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  useEffect(() => {
    getCharacter(id).then(({ item: found }) => {
      setItem(found);
      setLoading(false);
    });
  }, [id]);

  if (loading) return <p className="text-sm text-slate-400">Loading character…</p>;
  if (!item) {
    return (
      <div className="glass p-8 text-center">
        <p className="font-semibold text-white">Character not found</p>
        <Link href="/characters" className="btn-primary mt-4 inline-flex">Back to Character Forge</Link>
      </div>
    );
  }

  const save = async (payload: Partial<CharacterItem> & { name: string }) => {
    setSaving(true);
    const { item: next } = await updateCharacter(id, payload);
    setSaving(false);
    if (next) {
      setItem(next);
      setSavedAt(new Date().toLocaleTimeString());
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link href={`/characters/${id}/sheet`} className="btn-ghost btn-sm">View character sheet →</Link>
        {savedAt && <span className="text-xs text-emerald-300">Saved at {savedAt}</span>}
      </div>
      <CharacterForgeEditor initial={item} onSave={save} saving={saving} saveLabel="Save changes" />
      <button onClick={() => router.push("/characters")} className="btn-ghost btn-sm">← Back to all characters</button>
    </div>
  );
}
