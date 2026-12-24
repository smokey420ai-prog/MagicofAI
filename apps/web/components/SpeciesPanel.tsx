"use client";
/* SpeciesPanel (v36, Dec 24, 2026). Who lives on this planet:
 * seeded species mix fitted to genre/biome/class — monsters,
 * aliens, vampires, angels, demons, ghouls, northern god-kind and 49 original families, mixed-ancestry
 * citizens, detailed portraits, anatomy, culture, greeting,
 * ability, gait, voice and quest hook per citizen. Ambient
 * species life free to watch; talking/quests/creating cost
 * credits shown first, success-only, owner James free. */
import { useMemo } from "react";
import Card from "@/components/Card";
import SpeciesPortrait from "@/components/SpeciesPortrait";
import EmblemBadge from "@/components/EmblemBadge";
import { costumeFor, emblemFor } from "@/lib/emblemCostumeV36";
import {
  citizenSpecies, planetRealms, planetSpeciesMix, planetTheme,
  SPECIES_CREDITS_NOTE, type SpeciesPlanetInput,
} from "@/lib/speciesV36";

const FIRST = ["Astra", "Briar", "Cosmo", "Della", "Ember", "Fable", "Glimmer",
  "Halo", "Ivo", "Juniper", "Koda", "Luma", "Mica", "Nova", "Ondine", "Pippa",
  "Quill", "Runa", "Solace", "Tillo", "Uma", "Vesper", "Wren", "Yara"];
const LAST = ["Starwhistle", "Moonberry", "Galewind", "Petalforge", "Comettail",
  "Lanternwick", "Nebulane", "Orbitelle", "Crystalpine", "Dreamharbor",
  "Sparklemere", "Tidewalker", "Emberlyn", "Willowshade", "Prismvale"];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/* v41 festival clothing variant: seeded per citizen from the same
 * planet+name seed as their everyday clothing, so the festival look
 * is stable every visit and continuous with species/emblem. Viewing
 * is free (ambient species life); creating/customizing an outfit
 * keeps existing credit rules shown first, owner James 0. */
const FESTIVAL_TRIMS = ["lantern-gold sash over the everyday top",
  "comet-ribbon hat band with tiny bell charms",
  "moonberry-dyed festival cloak, emblem re-stitched in bright thread",
  "aurora-gradient scarf knotted in the district style",
  "story-tree leaf garland worn over one shoulder",
  "harbor-bell chime bracelet that rings softly while dancing",
  "kite-tail ribbons braided into hair, horns, fins or antennae as fitting",
  "second-chance patchwork festival vest, one patch per helped neighbor"] as const;
const FESTIVAL_ACCENTS = ["warm gold", "aurora teal", "moonberry violet",
  "comet rose", "lantern amber", "starlight silver"] as const;
function festivalVariant(planetId: string, name: string, hue: number) {
  const h = hash(`${planetId}|${name}|festival-outfit-v41`);
  return {
    trim: FESTIVAL_TRIMS[h % FESTIVAL_TRIMS.length],
    accent: FESTIVAL_ACCENTS[(h >> 4) % FESTIVAL_ACCENTS.length],
    accentHue: (hue + 40 + (h % 80)) % 360,
  };
}

export default function SpeciesPanel({ planet }: { planet: SpeciesPlanetInput }) {
  const mix = useMemo(() => planetSpeciesMix(planet), [planet]);
  const realms = useMemo(() => planetRealms(planet), [planet]);
  const citizens = useMemo(() => Array.from({ length: 6 }, (_, i) => {
    const h = hash(`${planet.id}|species-citizen|${i}`);
    const name = `${FIRST[h % FIRST.length]} ${LAST[(h >> 5) % LAST.length]}`;
    return { name, c: citizenSpecies(planet, `species-citizen|${i}|${name}`) };
  }), [planet]);
  const theme = useMemo(() => planetTheme(planet), [planet]);
  const nonHuman = citizens.filter(({ c }) => !c.isHuman).length;
  const hybrids = citizens.filter(({ c }) => c.isHybrid).length;

  return (
    <Card title={`👽🐉🧛 Who lives here — species of ${planet.name ?? "this planet"}`}
      sub={`Planet-fit peoples for a ${realms.join(" + ")} world: monsters, aliens, vampires, angels, demons and 49 original families — not just humans. ${nonHuman}/6 featured citizens non-human, ${hybrids} mixed-ancestry. Same world every visit, different from the last planet.`}>
      <p className="mb-3 rounded-2xl border border-fuchsia-300/25 bg-fuchsia-500/10 p-3 text-sm text-fuchsia-50">
        <b>{theme.homeworldLabel}</b><br />
        🎨 Planet theme: <b>{theme.themeName}</b> — {theme.motif}; {theme.paletteNote}.
        Theme runs through citizens, clothing, emblems, architecture, props,
        story, loot and checkpoint shrines, while every individual varies inside it.
      </p>
      <ul className="space-y-1.5" aria-label="Species mix of this planet">
        {mix.map(({ family, share }) => (
          <li key={family.id} className="flex items-center gap-2 text-sm text-slate-200">
            <span aria-hidden>{family.icon}</span>
            <span className="min-w-0 flex-1 truncate">
              <b className="text-white">{family.name}</b>{" "}
              <span className="text-slate-400">· {family.kind} · {family.scare}</span>
            </span>
            <span className="h-2.5 w-24 shrink-0 overflow-hidden rounded-full bg-white/10"
              role="img" aria-label={`${share} percent of citizens`}>
              <span className="block h-full rounded-full"
                style={{ width: `${share}%`, background: `hsl(${family.hue} 85% 60%)` }} />
            </span>
            <span className="w-10 shrink-0 text-right font-semibold text-white">{share}%</span>
          </li>
        ))}
      </ul>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {citizens.map(({ name, c }) => (
          <li key={c.fingerprint}
            className="flex gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
            <div className="flex shrink-0 flex-col items-center gap-1">
              <div className="relative rounded-full p-1"
                style={{ boxShadow: `0 0 0 2px hsl(${festivalVariant(planet.id, name, c.hue).accentHue} 85% 65%), 0 0 14px hsl(${festivalVariant(planet.id, name, c.hue).accentHue} 85% 60% / 0.55)` }}
                role="img"
                aria-label={`Festival portrait accent for ${name}: ${festivalVariant(planet.id, name, c.hue).accent} trim ring`}>
                <SpeciesPortrait citizen={c} name={name} size={96} />
                <span aria-hidden
                  className="absolute -right-1 -top-1 rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-black">
                  🎉
                </span>
              </div>
              <EmblemBadge size={44}
                emblem={emblemFor(`${planet.id}|${name}`, c.hue)}
                label={`Original emblem of ${name}: ${emblemFor(`${planet.id}|${name}`, c.hue).name}`} />
            </div>
            <div className="min-w-0 text-sm text-slate-200">
              <p className="font-bold text-white">
                {c.family.icon} {name} · {c.job}
              </p>
              <p className="text-xs font-semibold text-fuchsia-200">
                {c.label} · {c.scare}
                {c.isHybrid ? " · mixed ancestry" : ""}
              </p>
              <p className="mt-1 text-xs text-slate-300">{c.anatomy}.</p>
              <p className="mt-1 text-xs text-slate-400">
                {c.personality}; {c.gait}; voice {c.voice}. Culture: {c.culture}.
              </p>
              <p className="mt-1 text-xs italic text-slate-300">{c.greeting}</p>
              <p className="mt-1 text-xs text-slate-400">
                Ability: {c.ability} (balanced, no pay-to-win). {c.questHook}
              </p>
              <p className="mt-1 text-xs text-amber-200/90">
                🎭 Character archetype (researched genre grammar, transformed
                original): <b>{c.archetype.name}</b> — {c.archetype.genre};{" "}
                {c.archetype.role}. Silhouette: {c.archetype.silhouette};
                face/hair: {c.archetype.faceHair}; outfit grammar:{" "}
                {c.archetype.outfitGrammar}; palette {c.archetype.palette};
                voice {c.archetype.voiceStyle}; story role:{" "}
                {c.archetype.storyFunction}. Similar only at broad genre
                level — own name, look, emblem and powers.
              </p>
              <p className="mt-1 text-xs text-slate-400">
                🛡️ Own emblem: {emblemFor(`${planet.id}|${name}`, c.hue).name}.
                Uniform: {costumeFor(`${planet.id}|${name}`, { role: c.job, features: c.features, baseHue: c.hue }).title},
                {" "}{costumeFor(`${planet.id}|${name}`, { role: c.job, features: c.features, baseHue: c.hue }).cape},
                emblem on {costumeFor(`${planet.id}|${name}`, { role: c.job, features: c.features, baseHue: c.hue }).emblemPlacement};
                species fit: {costumeFor(`${planet.id}|${name}`, { role: c.job, features: c.features, baseHue: c.hue }).speciesFit}.
              </p>
              <p className="mt-1 text-xs text-slate-400">
                👕 Clothing (unique to {name.split(" ")[0]}): {costumeFor(`${planet.id}|${name}`, { role: c.job, features: c.features, baseHue: c.hue }).top},
                {" "}{costumeFor(`${planet.id}|${name}`, { role: c.job, features: c.features, baseHue: c.hue }).bottom},
                {" "}{costumeFor(`${planet.id}|${name}`, { role: c.job, features: c.features, baseHue: c.hue }).hat},
                {" "}{costumeFor(`${planet.id}|${name}`, { role: c.job, features: c.features, baseHue: c.hue }).gloves},
                {" "}{costumeFor(`${planet.id}|${name}`, { role: c.job, features: c.features, baseHue: c.hue }).jewelry};
                pattern: {costumeFor(`${planet.id}|${name}`, { role: c.job, features: c.features, baseHue: c.hue }).pattern};
                clothing fingerprint {costumeFor(`${planet.id}|${name}`, { role: c.job, features: c.features, baseHue: c.hue }).clothingFingerprint}.
              </p>
              <p className="mt-1 text-xs text-amber-100/90">
                🎉 Festival outfit variant: {festivalVariant(planet.id, name, c.hue).trim};
                portrait accent ring in {festivalVariant(planet.id, name, c.hue).accent} —
                same species, emblem and clothing fingerprint underneath,
                dressed for this planet&apos;s festival. Viewing free;
                creating/customizing your own festival outfit costs
                credits shown first, success-only, owner James 0.
              </p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-slate-400">
        Original coined species transformed from broad folklore and genre
        archetypes — no copied franchise characters or looks. Scary kinds
        are intensity-labelled; reduced-scares and instant exit stay in the
        planet package. Portraits are resolution-independent SVG detail;
        near citizens show full living faces, far crowds are summarized
        for phone performance. {SPECIES_CREDITS_NOTE}
      </p>
    </Card>
  );
}
