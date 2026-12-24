"use client";
/* PlanetDetailPlusPanel (v28 Detail + Graphics, Dec 23, 2026).
 * One integration point for planet detail pages: generated
 * visual hero, arrival + sensory portrait, ecology web, district
 * postcards, story chapters, speech-to-speech story characters
 * with original portraits, difficulty ladder, and a Three Hidden
 * Moons clue echo. Detail/preview free; talking/actions inside
 * cost credits shown first on success; owner James always 0.
 * Generated detail combinations + handcrafted flagships. */
import { useMemo } from "react";
import dynamic from "next/dynamic";
import Card from "@/components/Card";
import PlanetVisualHero from "@/components/PlanetVisualHero";
import CharacterPortraitPlus from "@/components/CharacterPortraitPlus";
import LivingFace from "@/components/LivingFace";
import type { Expression } from "@/lib/livingFace";
import { planetDetailPlus } from "@/lib/planetDetailPlus";
import type { PlanetVisualInput } from "@/lib/planetVisuals";

/* v39 Reliability Core — lazy-split: hero, arrival portrait, mini
 * storyline and story cast stay in the first load; the heavy
 * below-fold panels load as separate chunks after first paint with
 * labelled placeholders (interactive client panels, ssr:false). */
function panelPlaceholder(label: string) {
  return function PanelPlaceholder() {
    return (
      <div role="status" aria-label={`Loading ${label}`}
        className="glass grid min-h-[220px] place-items-center rounded-3xl p-6 text-sm text-slate-300">
        ✨ Summoning {label}…
      </div>
    );
  };
}
const StoryEverywherePanel = dynamic(
  () => import("@/components/StoryEverywherePanel"),
  { ssr: false, loading: panelPlaceholder("the full storyline") });
const CelestialPanel = dynamic(() => import("@/components/CelestialPanel"),
  { ssr: false, loading: panelPlaceholder("moons, suns & stars") });
const KeylessAiPanel = dynamic(() => import("@/components/KeylessAiPanel"),
  { ssr: false, loading: panelPlaceholder("keyless planet AI") });
const SpeciesPanel = dynamic(() => import("@/components/SpeciesPanel"),
  { ssr: false, loading: panelPlaceholder("who lives here") });
const StoryLootPanel = dynamic(() => import("@/components/StoryLootPanel"),
  { ssr: false, loading: panelPlaceholder("story loot") });
const StoryProgressPanel = dynamic(
  () => import("@/components/StoryProgressPanel"),
  { ssr: false, loading: panelPlaceholder("checkpoints, health & mana") });

const FIRST = ["Astra", "Briar", "Cosmo", "Della", "Ember", "Fable", "Glimmer",
  "Halo", "Ivo", "Juniper", "Koda", "Luma", "Mica", "Nova", "Ondine", "Pippa",
  "Quill", "Runa", "Solace", "Tillo", "Uma", "Vesper", "Wren", "Yara", "Zephyr"];
const LAST = ["Starwhistle", "Moonberry", "Galewind", "Petalforge", "Comettail",
  "Lanternwick", "Nebulane", "Orbitelle", "Crystalpine", "Dreamharbor",
  "Sparklemere", "Tidewalker", "Emberlyn", "Willowshade", "Prismvale"];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export default function PlanetDetailPlusPanel({
  planet,
}: {
  planet: PlanetVisualInput;
}) {
  const d = useMemo(() => planetDetailPlus(planet), [planet]);
  const cast = useMemo(() => d.dialogueOpeners.map((o, i) => {
    const h = hash(`${planet.id}|story-cast|${o.role}|${i}`);
    return {
      ...o,
      name: `${FIRST[h % FIRST.length]} ${LAST[(h >> 5) % LAST.length]}`,
      seed: `${planet.id}|${o.role}|${i}`,
    };
  }), [d, planet.id]);

  return (
    <div className="space-y-5">
      <PlanetVisualHero planet={planet} />

      <Card title="🌠 Arrival · sensory portrait · living ecology"
        sub="Generated detail for this exact planet — same world every visit, different from the last planet.">
        <p className="text-sm text-slate-200">{d.arrival}</p>
        <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <dt className="font-bold text-white">👁️ Sky</dt>
            <dd className="text-slate-300">{d.sensory.sky}</dd>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <dt className="font-bold text-white">👂 Soundscape</dt>
            <dd className="text-slate-300">{d.sensory.sound}</dd>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <dt className="font-bold text-white">🌸 Scent</dt>
            <dd className="text-slate-300">{d.sensory.scent}</dd>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <dt className="font-bold text-white">👣 Ground feel</dt>
            <dd className="text-slate-300">{d.sensory.ground}</dd>
          </div>
        </dl>
        <ul className="mt-3 space-y-1.5 text-sm text-slate-200">
          <li>🌿 <b className="text-white">Stewardship:</b> {d.ecology.stewardship}.</li>
          <li>🦋 <b className="text-white">Migration:</b> {d.ecology.migration}.</li>
          <li>🛠️ <b className="text-white">Conservation mini-quest:</b>{" "}
            {d.ecology.conservationQuest} (cost shown first, success-only, owner free).</li>
        </ul>
        <h3 className="mt-4 font-bold text-white">District postcards</h3>
        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
          {d.visual.districtScenes.map((s) => (
            <li key={s.district}
              className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-200">
              <b className="text-white">{s.district}</b> — {s.scene} near the{" "}
              {s.landmark}, lit in {s.light}.
            </li>
          ))}
        </ul>
      </Card>

      <Card title="📖 This planet's mini storyline"
        sub="Main, side, emergent and citizen mini-quests tell one coherent local story feeding the Three Hidden Moons main arc.">
        <ol className="space-y-2">
          {d.chapters.map((c, i) => (
            <li key={c.title} className="flex gap-3 text-sm text-slate-200">
              <span aria-hidden
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-fuchsia-600 font-bold text-white">
                {i + 1}
              </span>
              <span><b className="text-white">{c.title}.</b> {c.beat}</span>
            </li>
          ))}
        </ol>
        <p className="mt-3 rounded-2xl border border-indigo-300/25 bg-indigo-500/10 p-3 text-sm text-indigo-50">
          🌑 <b>Three Hidden Moons echo:</b> {d.moonEcho} Free progressive hints
          and accessibility alternatives; no pay-to-win.
        </p>
      </Card>

      <StoryEverywherePanel planet={planet} />

      <CelestialPanel planet={planet} />

      <KeylessAiPanel planetName={planet.name ?? "this planet"}
        text={[d.arrival, d.sensory.sky, d.sensory.sound, d.ecology.stewardship,
          d.ecology.conservationQuest, d.moonEcho,
          ...d.chapters.map((c) => `${c.title}. ${c.beat}`)].join(" ")} />

      <SpeciesPanel planet={planet} />

      <StoryLootPanel planet={planet} />

      <StoryProgressPanel planet={planet} />

      <Card title="🎙️ Story characters — talk speech-to-speech"
        sub="Original cast fitted to this planet's storyline. Mic in, spoken reply out, captions and text fallback always. 1 credit per message shown first, success-only, owner free; browser voice lane labelled, key-pending lanes never faked.">
        <ul className="grid gap-3 sm:grid-cols-2">
          {cast.map((c) => (
            <li key={c.seed}
              className="flex gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
              <div className="flex shrink-0 flex-col items-center gap-1">
                <CharacterPortraitPlus seedKey={c.seed} name={c.name}
                  role={c.role} size={92} />
                <LivingFace seed={c.seed} name={c.name} size={56}
                  expression={(["curious", "happy", "determined", "playful"] as Expression[])[c.name.length % 4]}
                  talkingText={c.line} />
                <span className="text-[10px] text-slate-400">living face · blinks &amp; breathes</span>
              </div>
              <div className="min-w-0 text-sm text-slate-200">
                <p className="font-bold text-white">{c.name} · {c.role}</p>
                <p className="mt-1 italic">“{c.line}”</p>
                <p className="mt-1 text-xs text-slate-400">
                  Ask about: {c.topic}. Distinct voice, personality, memory
                  and quest motivation; no owner/finance access, ever.
                </p>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <details className="glass rounded-3xl p-4">
        <summary className="min-h-[44px] cursor-pointer font-bold text-white">
          ⚔️ Challenge ladder — gentle to Mythic extremely difficult
        </summary>
        <ul className="mt-3 space-y-2 text-sm text-slate-200">
          {d.challengeLadder.map((c) => (
            <li key={c.tier} className="rounded-2xl border border-white/10 bg-white/5 p-3">
              <b className="text-white">{c.tier}:</b> {c.challenge}.{" "}
              <span className="text-slate-400">{c.safeguard}.</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-slate-400">
          {d.graphicsNote} {d.accessibilityNote}
        </p>
      </details>
    </div>
  );
}
