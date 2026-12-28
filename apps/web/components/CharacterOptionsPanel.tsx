"use client";

/** Character / Companion / Avatar options (Cycle 5): poses, outfits,
 * expressions, personalities, traits, voices, forms, dimensions and
 * memory styles from GET /characters/options. Gody stays realistic,
 * never 3D; other characters may be realistic/cartoon/anime/2D/3D. */
import { useEffect, useState } from "react";
import { godGet } from "@/lib/god";

interface Options {
  poses: string[]; outfits: string[]; expressions: string[];
  personalities: string[]; traits: string[]; voices: string[];
  forms: string[]; dimensions: string[]; memory_styles: string[];
  voice_note: string; gody_note: string;
}

const GROUPS: { key: keyof Options; label: string }[] = [
  { key: "dimensions", label: "Looks (realistic / cartoon / anime / 2D / 3D)" },
  { key: "poses", label: "Poses" },
  { key: "outfits", label: "Outfits" },
  { key: "expressions", label: "Expressions" },
  { key: "personalities", label: "Personalities" },
  { key: "traits", label: "Traits (pick up to 5)" },
  { key: "voices", label: "Voice presets" },
  { key: "forms", label: "Companion forms" },
  { key: "memory_styles", label: "Memory styles" },
];

export default function CharacterOptionsPanel() {
  const [options, setOptions] = useState<Options | null>(null);
  useEffect(() => {
    void (async () => {
      const r = await godGet<{ options: Options }>(
        "characters/options", true);
      if (r.live && r.data) setOptions(r.data.options);
    })();
  }, []);
  if (!options) return null;
  return (
    <section className="galaxy-panel p-5">
      <h2 className="font-bold text-white">🎭 Character & companion options</h2>
      <p className="mt-0.5 text-xs text-slate-400">
        New in Cycle 5 — use these in Character Forge, Companion Maker
        and Avatar Maker; they save with your character and shape its
        art, chat personality and memory. {options.gody_note.replace(/\bGody\b/g, "your avatar assistant")}{" "}
        {options.voice_note.replace(/\bGody\b/g, "your avatar assistant")}
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {GROUPS.map((g) => (
          <div key={g.key}>
            <p className="text-xs font-semibold text-slate-200">{g.label}</p>
            <p className="mt-1 text-xs text-slate-400">
              {(options[g.key] as string[]).join(" · ")}
            </p>
          </div>))}
      </div>
    </section>
  );
}
