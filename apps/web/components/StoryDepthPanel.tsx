"use client";
/* StoryDepthPanel (v33, Dec 24, 2026): longer main storyline
 * (8 chapters), longer side-quest little story (5 beats), richer
 * citizen mini-quest stories (4 beats each), emergent encounter,
 * rival arc, Three Hidden Moons echo and HD fine-detail lines for
 * every planet. Story preview free; playing/talking costs credits
 * shown first, success-only, owner James always 0. Generated
 * seeded story combinations + handcrafted flagships. */
import { useMemo } from "react";
import Card from "@/components/Card";
import { storyDepth } from "@/lib/storyDepthV33";
import type { PlanetVisualInput } from "@/lib/planetVisuals";

export default function StoryDepthPanel({ planet }: { planet: PlanetVisualInput }) {
  const s = useMemo(() => storyDepth(planet), [planet]);
  return (
    <div className="space-y-5">
      <Card title="📚 The longer story of this planet"
        sub={`${s.arcLabel}. Eight chapters, a five-beat side story and citizen mini-quest stories — this planet's own storyline, different from the last planet, feeding the Three Hidden Moons main arc.`}>
        <ol className="space-y-3">
          {s.mainChapters.map((c, i) => (
            <li key={c.title} className="flex gap-3 text-sm text-slate-200">
              <span aria-hidden
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 font-bold text-white">
                {i + 1}
              </span>
              <span><b className="text-white">{c.title}.</b> {c.body}</span>
            </li>
          ))}
        </ol>
        <p className="mt-3 rounded-2xl border border-indigo-300/25 bg-indigo-500/10 p-3 text-sm text-indigo-50">
          🌑 <b>Three Hidden Moons echo:</b> {s.moonEcho}
        </p>
        <p className="mt-2 text-xs text-slate-400">
          Story fingerprint {s.fingerprint} · {s.signature}
        </p>
      </Card>

      <details className="glass rounded-3xl p-4">
        <summary className="min-h-[44px] cursor-pointer font-bold text-white">
          🧵 Side quest little story — {s.sideStory.title} (5 beats)
        </summary>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-200">
          {s.sideStory.beats.map((b) => <li key={b}>{b}.</li>)}
        </ol>
        <p className="mt-3 text-sm text-slate-200">
          <b className="text-white">Emergent encounter:</b> {s.emergent}.
        </p>
        <h3 className="mt-4 font-bold text-white">Rival / villain arc</h3>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-slate-200">
          {s.rivalArc.map((b) => <li key={b}>{b}.</li>)}
        </ol>
      </details>

      <details className="glass rounded-3xl p-4">
        <summary className="min-h-[44px] cursor-pointer font-bold text-white">
          🏠 Citizen mini-quest stories — every citizen has their own
        </summary>
        <ul className="mt-3 space-y-3">
          {s.citizenStories.map((c) => (
            <li key={c.citizen}
              className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-200">
              <b className="text-white">{c.citizen}</b>
              <ol className="mt-1.5 list-decimal space-y-1 pl-5">
                {c.beats.map((b) => <li key={b}>{b}</li>)}
              </ol>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-slate-400">
          Sampled from this planet's citizens; every citizen seed carries
          their own mini-quest story, brain, home, family, job and mood,
          instantiated when you meet them.
        </p>
      </details>

      <details className="glass rounded-3xl p-4">
        <summary className="min-h-[44px] cursor-pointer font-bold text-white">
          ✨ High-definition fine detail on this planet
        </summary>
        <ul className="mt-3 space-y-2 text-sm text-slate-200">
          {s.hdDetail.map((d) => (
            <li key={d} className="rounded-2xl border border-white/10 bg-white/5 p-3">{d}</li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-slate-400">{s.creditsNote}</p>
      </details>
    </div>
  );
}
