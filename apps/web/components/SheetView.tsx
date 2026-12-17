"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import CharacterSheet from "@/components/CharacterSheet";
import { getCharacter, type CharacterItem } from "@/lib/characters";

/** /characters/[id]/sheet — the full character sheet page. */
export default function SheetView({ id }: { id: string }) {
  const [item, setItem] = useState<CharacterItem | null>(null);
  const [live, setLive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [renderNote, setRenderNote] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);

  useEffect(() => {
    getCharacter(id).then(({ item: found, live: isLive }) => {
      setItem(found);
      setLive(isLive);
      setLoading(false);
    });
  }, [id]);

  const requestRender = async () => {
    setRendering(true);
    setRenderNote(null);
    try {
      const base = process.env.NEXT_PUBLIC_API_URL || "";
      if (!base) {
        setRenderNote("Backend not connected — renders need the FastAPI backend plus an image provider key (fal.ai). Placeholder art is shown until then.");
      } else {
        const res = await fetch(`${base}/characters/${encodeURIComponent(id)}/sheet/render`, { method: "POST" });
        const data = await res.json();
        setRenderNote(data?.gateway?.stub ? "Render requested — gateway returned stub art (no image provider key connected yet). Placeholder art stays until a provider is connected." : "Render requested.");
      }
    } catch {
      setRenderNote("Render request failed — is the backend running?");
    } finally {
      setRendering(false);
    }
  };

  if (loading) return <p className="text-sm text-slate-400">Loading character sheet…</p>;
  if (!item) {
    return (
      <div className="glass p-8 text-center">
        <p className="font-semibold text-white">Character not found</p>
        <Link href="/characters" className="btn-primary mt-4 inline-flex">Back to Character Forge</Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link href={`/characters/${item.id}`} className="btn-ghost btn-sm">← Edit in the Forge</Link>
        <Link href="/characters" className="btn-ghost btn-sm">All characters</Link>
        <button onClick={requestRender} disabled={rendering} className="btn-primary btn-sm disabled:opacity-50">
          {rendering ? "Requesting…" : "Request real renders"}
        </button>
        {!live && <span className="text-xs text-amber-300">Demo store — connect the backend to persist &amp; render</span>}
      </div>
      {renderNote && <p className="rounded-xl border border-cyan-400/30 bg-cyan-400/10 px-4 py-2.5 text-sm text-cyan-100">{renderNote}</p>}
      <CharacterSheet character={item} />
    </div>
  );
}
