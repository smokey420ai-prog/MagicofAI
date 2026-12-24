"use client";
/* GenreFlagshipClient (v36, Dec 24, 2026). Shared renderer for
 * the five original genre flagship planets: epic HD hero, core
 * creator studio first, walkable movement scene with species
 * citizens, planet-fit species panel, original cast with detailed
 * portraits + living faces, longer story chapters, side/citizen
 * quests, mini-game, villain with kind ending, Three Hidden
 * Moons clue, Theater tie-in. Broad genre feeling only — every
 * name, look, power, emblem, place and plot is original.
 * Credits shown first, success-only, owner James free; Credit
 * Pack Store is mounted by each route page. Flagship slots inside
 * the exact 1,000,153 base count. */
import Link from "next/link";
import { useMemo } from "react";
import Card from "@/components/Card";
import AvatarMovementStage from "@/components/AvatarMovementStage";
import SpeciesPanel from "@/components/SpeciesPanel";
import SpeciesPortrait from "@/components/SpeciesPortrait";
import EmblemBadge from "@/components/EmblemBadge";
import EmblemCostumeForge from "@/components/EmblemCostumeForge";
import StoryLootPanel from "@/components/StoryLootPanel";
import StoryProgressPanel from "@/components/StoryProgressPanel";
import StoryEverywherePanel from "@/components/StoryEverywherePanel";
import CelestialPanel from "@/components/CelestialPanel";
import InsideStoriesPanel from "@/components/InsideStoriesPanel";
import PlayableMiniGamesPanel from "@/components/PlayableMiniGamesPanel";
import HdPlanetPanel from "@/components/HdPlanetPanel";
import PlanetCoopPanel from "@/components/PlanetCoopPanel";
import { costumeFor, emblemFor } from "@/lib/emblemCostumeV36";
import LivingFace from "@/components/LivingFace";
import type { Expression } from "@/lib/livingFace";
import { planetScene } from "@/lib/planetScene";
import { citizenSpecies, type SpeciesPlanetInput } from "@/lib/speciesV36";
import type { GenreFlagship } from "@/lib/genreFlagshipsV36";

export default function GenreFlagshipClient({ flagship }: { flagship: GenreFlagship }) {
  const f = flagship;
  const planet: SpeciesPlanetInput = useMemo(() => ({
    id: f.slug, name: f.name, cls: "movie", genre: f.genre,
    setting: f.setting, districts: f.districts,
  } as SpeciesPlanetInput), [f]);
  const scene = useMemo(() => planetScene({
    id: f.slug, name: f.name, cls: "movie", genre: f.genre,
    hue: f.hue, districts: f.districts,
  }), [f]);
  const cast = useMemo(() => f.cast.map((c) => ({
    ...c,
    citizen: citizenSpecies(planet, `flagship-cast|${c.name}`, c.familyId, c.heritageId),
  })), [f, planet]);
  const villain = useMemo(
    () => citizenSpecies(planet, `flagship-villain|${f.villain.name}`, f.villain.familyId),
    [f, planet]);

  return (
    <div className="space-y-5">
      <section className="overflow-hidden rounded-3xl border border-white/10 p-6"
        style={{ background: `linear-gradient(135deg,hsl(${f.hue} 72% 20%),hsl(${(f.hue + 60) % 360} 68% 30%) 55%,hsl(${(f.hue + 140) % 360} 55% 18%))` }}>
        <p className="text-xs font-bold uppercase tracking-widest text-white/70">
          {f.icon} Original genre flagship planet · inside the exact 1,000,153
        </p>
        <h1 className="mt-2 text-3xl font-black text-white sm:text-4xl">{f.name}</h1>
        <p className="mt-2 max-w-3xl text-slate-100">{f.tagline}</p>
        <p className="mt-2 text-sm text-white/80">
          {f.genre} · {f.setting}. {f.contentLabel} Original names, cast,
          looks, powers and places — broad genre feeling only, never copied.
        </p>
        <div className="mt-4 flex items-center gap-3">
          <EmblemBadge emblem={emblemFor(`${f.slug}|team-city`, f.hue)} size={72}
            label={`Original team and city emblem of ${f.name}: ${emblemFor(`${f.slug}|team-city`, f.hue).name}`} />
          <p className="text-sm text-white/90">
            <b>Our own logo:</b> {emblemFor(`${f.slug}|team-city`, f.hue).name} —{" "}
            {emblemFor(`${f.slug}|team-city`, f.hue).shape} with{" "}
            {emblemFor(`${f.slug}|team-city`, f.hue).glyph},{" "}
            {emblemFor(`${f.slug}|team-city`, f.hue).negativeSpace}.
            Every hero, villain, guild and district wears its own original
            emblem and uniform — no copied logos, chest symbols, masks,
            capes, crests or color schemes.
          </p>
        </div>
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Districts">
          {f.districts.map((d) => (
            <li key={d} className="rounded-full bg-white/12 px-3 py-1 text-xs font-semibold text-white ring-1 ring-white/25">
              {d}
            </li>
          ))}
        </ul>
      </section>

      <Card title={`🎨 Core first — ${f.core.name}`}
        sub="The usable creator studio is never quest-gated. Actions cost credits shown first, charged only on success; owner James always free.">
        <p className="text-sm text-slate-200">{f.core.desc}</p>
        <Link href={f.core.href}
          className="btn-primary mt-3 inline-flex min-h-[44px] items-center px-5 py-2.5">
          {f.core.cta} →
        </Link>
      </Card>

      <AvatarMovementStage scene={scene} />

      <SpeciesPanel planet={planet} />

      <Card title="🎭 Original cast — talk speech-to-speech"
        sub="Species and mixed-ancestry heroes fitted to this planet, detailed portraits, living faces that blink, breathe and lip-sync. 1 credit per message shown first, success-only, owner free.">
        <ul className="grid gap-3 sm:grid-cols-2">
          {cast.map((c, i) => (
            <li key={c.name}
              className="flex gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
              <div className="flex shrink-0 flex-col items-center gap-1">
                <SpeciesPortrait citizen={c.citizen} name={c.name} size={96} />
                <EmblemBadge size={44}
                  emblem={emblemFor(`${f.slug}|${c.name}`, c.citizen.hue)}
                  label={`Original emblem of ${c.name}: ${emblemFor(`${f.slug}|${c.name}`, c.citizen.hue).name}`} />
                <LivingFace seed={`${f.slug}|${c.name}`} name={c.name} size={52}
                  expression={(["curious", "happy", "determined", "playful"] as Expression[])[i % 4]}
                  talkingText={c.line} />
              </div>
              <div className="min-w-0 text-sm text-slate-200">
                <p className="font-bold text-white">{c.citizen.family.icon} {c.name}</p>
                <p className="text-xs font-semibold text-fuchsia-200">
                  {c.role} · {c.citizen.label}
                </p>
                <p className="mt-1 italic">“{c.line}”</p>
                <p className="mt-1 text-xs text-slate-400">
                  {c.citizen.anatomy}. Ability: {c.citizen.ability}.
                  Ask about: {c.topic}. Distinct voice, personality and
                  memory; no owner/finance access, ever.
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  🛡️ Own emblem: {emblemFor(`${f.slug}|${c.name}`, c.citizen.hue).name}.
                  Uniform: {costumeFor(`${f.slug}|${c.name}`, { role: c.role, genre: f.genre, features: c.citizen.features, baseHue: c.citizen.hue }).title},
                  {" "}{costumeFor(`${f.slug}|${c.name}`, { role: c.role, genre: f.genre, features: c.citizen.features, baseHue: c.citizen.hue }).cape},
                  {" "}{costumeFor(`${f.slug}|${c.name}`, { role: c.role, genre: f.genre, features: c.citizen.features, baseHue: c.citizen.hue }).mask},
                  emblem on {costumeFor(`${f.slug}|${c.name}`, { role: c.role, genre: f.genre, features: c.citizen.features, baseHue: c.citizen.hue }).emblemPlacement};
                  species fit: {costumeFor(`${f.slug}|${c.name}`, { role: c.role, genre: f.genre, features: c.citizen.features, baseHue: c.citizen.hue }).speciesFit}.
                  Wardrobe: {costumeFor(`${f.slug}|${c.name}`, { role: c.role, genre: f.genre, features: c.citizen.features, baseHue: c.citizen.hue }).wardrobe.join(" · ")}.
                </p>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex gap-3 rounded-2xl border border-rose-300/25 bg-rose-500/10 p-3">
          <div className="flex shrink-0 flex-col items-center gap-1">
            <SpeciesPortrait citizen={villain} name={f.villain.name} size={84} />
            <EmblemBadge size={40}
              emblem={emblemFor(`${f.slug}|${f.villain.name}`, villain.hue)}
              label={`Original emblem of ${f.villain.name}: ${emblemFor(`${f.slug}|${f.villain.name}`, villain.hue).name}`} />
          </div>
          <div className="min-w-0 text-sm text-slate-200">
            <p className="font-bold text-white">🌑 Villain — {f.villain.name} · {villain.label}</p>
            <p className="mt-1">{f.villain.plan}</p>
            <p className="mt-1 text-xs text-rose-100">
              Kind ending: {f.villain.kindEnding} Diplomacy, trickery and
              kindness paths always rewarded; no gore, family-safe.
            </p>
          </div>
        </div>
      </Card>

      <StoryLootPanel planet={planet} />

      <StoryProgressPanel planet={planet} />

      <EmblemCostumeForge context={`${f.name} hero`} baseHue={f.hue} />

      <Card title="📖 This planet's storyline"
        sub="Main chapters, side story and citizen mini-quests tell one coherent local story feeding the Three Hidden Moons main arc. Playing costs credits shown first, success-only, owner free.">
        <ol className="space-y-2">
          {f.chapters.map((c, i) => (
            <li key={c.title} className="flex gap-3 text-sm text-slate-200">
              <span aria-hidden
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-fuchsia-600 font-bold text-white">
                {i + 1}
              </span>
              <span><b className="text-white">{c.title}.</b> {c.beat}</span>
            </li>
          ))}
        </ol>
        <ul className="mt-3 space-y-1.5 text-sm text-slate-200">
          <li>🧭 {f.sideQuest}</li>
          <li>🏘️ {f.citizenMini}</li>
          <li>🎮 {f.miniGame}</li>
          <li>🎬 {f.theaterTie}</li>
        </ul>
        <p className="mt-3 rounded-2xl border border-indigo-300/25 bg-indigo-500/10 p-3 text-sm text-indigo-50">
          🌑 <b>Three Hidden Moons clue:</b> {f.moonClue} Free progressive
          hints and accessibility alternatives; no pay-to-win.
        </p>
      </Card>

      <StoryEverywherePanel planet={planet} />

      <CelestialPanel planet={planet} />

      {/* v38 integration: inside stories, 4 playable full-detail
          mini-games, HD/4K detail package, same-planet co-op party
          on every flagship (Heaven/Hell/Northern Gods included). */}
      <InsideStoriesPanel planet={{ ...planet, hue: f.hue }} />
      <PlayableMiniGamesPanel planet={{ ...planet, hue: f.hue }} />
      <HdPlanetPanel planet={{ ...planet, hue: f.hue }} />
      <PlanetCoopPanel planetId={f.slug} planetName={f.name} />
    </div>
  );
}
