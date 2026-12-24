/* HD + 4K Detail Every Planet (v38, Dec 24, 2026 1:35 AM EST —
 * James: "And make each planet HD and 4K detailed as well every
 * planet that way").
 *
 * Every base planet (exact 1,000,153) + flagship/home/Theater gets
 * a deterministic HD/4K detail package: planet hero/orb/surface
 * continents/cities/lights, walkable-scene districts/buildings/
 * props with foreground-midground-background parallax, sky moons/
 * suns/stars/constellations/nebula/comets, characters/citizens
 * species anatomy/faces/clothing/emblems, avatar/companion/ship,
 * story/quest/game/loot/checkpoint visuals, materials/textures/
 * lighting/weather/particles/signage, and fine-detail text.
 *
 * Honest resolution rules (enforced in labels + tests):
 *  - In-page art is resolution-independent SVG/vector detail, sharp
 *    at any zoom — NOT a native 4K raster, and a phone screen is
 *    never claimed to be 4K.
 *  - Canvas renders/exports are measured pixels: adaptive
 *    480/720/1080 by device cores/memory/screen/data-saver/battery
 *    (phones default HD, never forced 2160), user tier picker, and
 *    explicit 3840×2160 export labelled "rendered-2160".
 *  - "Native 4K" is ONLY a verified full 2160p source/render/stream
 *    (Theater badge rule; e.g. Sintel). Enhanced/upscaled and HD
 *    are labelled separately, never dressed as native 4K.
 *  - Detail density scales by tier (micro-props, window lights,
 *    terrain texture, outfit trim/embroidery, emblem glyphs,
 *    celestial craters/rings/starfield, game boards/HUD health-
 *    mana, story chapter art); far crowds/scenes are LOD summaries,
 *    lazy/collapsible, payload-budgeted, reduced-motion/contrast/
 *    captions/text fallback respected.
 *
 * Credits: viewing adaptive HD detail is a free preview/
 * accessibility exception; 4K poster/scene/portrait/ship/Theater/
 * game export or generate/customize costs 1 credit shown first,
 * charged only after a successful measured render, owner James
 * 0/unlimited; Credit Pack Store on every planet. Keyless/CPU
 * only, no new keys, no spending, no GPU requirement. Generated
 * seeded detail + handcrafted flagships — never claimed as a
 * million hand-painted 4K assets. */
import type { PlanetVisualInput } from "./planetVisuals";
import { RENDER_TIERS, resolutionLabel, verifyDimensions,
         type RenderTier } from "./hdDetail";

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i); h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rng(seed: string) {
  let a = hash(seed) || 1;
  return () => {
    a ^= a << 13; a ^= a >>> 17; a ^= a << 5;
    return ((a >>> 0) % 100000) / 100000;
  };
}
const pick = <T,>(r: () => number, arr: readonly T[]): T =>
  arr[Math.floor(r() * arr.length) % arr.length];

const MATERIALS = ["brushed crystal and warm brass",
  "story-tree timber with moon-wax polish",
  "prism glass, ribbon banners and lantern iron",
  "coral stone, tide glass and woven kelp silk",
  "obsidian brick with ember-glow mortar (horror-safe, no gore)",
  "paper-diorama layers with hand-cut edges (cartoon worlds)",
  "aurora enamel, sky-whale bone-white ceramic and copper",
  "mushroom-cap thatch, glowcap glass and rootwood"] as const;
const WEATHER = ["petal drift", "fine crystal rain", "ember motes",
  "aurora shimmer", "moonberry blossom snow", "comet-tail sparkles",
  "gentle fog ribbons", "golden dust haze"] as const;
const SIGNAGE = ["hand-painted district signs in three scripts",
  "glowing portal-ring waymarkers with pictograms",
  "festival banners naming every street's kindness law",
  "constellation-inlaid pavement arrows to the checkpoint shrine",
  "emblem-carved door plaques for every guild and family",
  "hologram ribbons (labelled in-world tech) over the market"] as const;

export interface HdTierDensity {
  tierId: RenderTier["id"]; width: number; height: number;
  label: string; microProps: number; windowLights: number;
  terrainSpeckle: number; outfitTrim: number; emblemGlyphs: number;
  celestialCraters: number; stars: number; particles: number;
  resolutionKind: string;
}

export interface HdPlanetDetail {
  planetId: string; title: string; fingerprint: string;
  layers: { name: string; detail: string }[];
  tiers: HdTierDensity[];
  exports: { kind: string; label: string; creditNote: string }[];
  fineDetailLines: string[];
  honesty: string; creditsNote: string; accessibility: string;
}

export function hdTierDensity(tier: RenderTier): HdTierDensity {
  const s = tier.detailScale;
  return {
    tierId: tier.id, width: tier.width, height: tier.height,
    label: tier.label,
    microProps: Math.round(28 * s),
    windowLights: Math.round(180 * s),
    terrainSpeckle: Math.round(900 * s),
    outfitTrim: Math.round(24 * s),
    emblemGlyphs: Math.round(16 * s),
    celestialCraters: Math.round(60 * s),
    stars: Math.round(420 * s),
    particles: Math.round(90 * s),
    resolutionKind: tier.id === "2160"
      ? resolutionLabel("rendered-2160", tier.width, tier.height)
      : resolutionLabel("hd", tier.width, tier.height),
  };
}

export function hdPlanetDetail(p: PlanetVisualInput): HdPlanetDetail {
  const planet = p.name ?? "this planet";
  const r = rng(`${p.id}|hd-4k-detail-v38`);
  const material = pick(r, MATERIALS);
  const weather = pick(r, WEATHER);
  const signage = pick(r, SIGNAGE);
  const hue = p.hue ?? (hash(p.id) % 360);
  const mood = p.cartoon_family ? "bold-outline cartoon halftone"
    : p.horror_family ? "desaturated fog palette, intensity-labelled"
    : "cinematic magical-dreamy soft light";
  const layers = [
    { name: "Planet hero / orb / surface",
      detail: `Seeded continents, terminator shading, atmosphere ` +
        `rim, city-light speckle on the night side, ring front/back, ` +
        `portal ring and ship lanes in ${mood}; hue ${hue} family, ` +
        `different from the last planet.` },
    { name: "Walkable scene parallax",
      detail: `Foreground micro-props, midground lit-window ` +
        `buildings, background parallax ridges and district ` +
        `postcards; ${signage}; ground pattern + path style seeded.` },
    { name: "Sky — moons/suns/stars",
      detail: `0–5 named moons (craters/rings/surfaces/cities), ` +
        `1–3 suns (binary/trinary sunsets), named constellations, ` +
        `nebula, comet, meteor showers, asteroid/ring detail — ` +
        `celestial catalog layered on exact 1,000,153, never ` +
        `inflating the planet count; Three Hidden Moons stay hidden.` },
    { name: "Characters / citizens",
      detail: `Species anatomy, living faces (expressions/blink/` +
        `breathe/gaze/viseme), layered clothing with outfit trim/` +
        `embroidery, original emblems/uniforms, signature effects; ` +
        `near citizens full detail, far crowds LOD summaries.` },
    { name: "Avatar / companion / ship",
      detail: `Avatar + companion forms/outfits/effects and ship ` +
        `hull panels/seams/rivets/windows/cockpit/bridge/crew ` +
        `stations in the same seeded palette; Starphone HUD, map ` +
        `pins and party health/mana bars share the detail language.` },
    { name: "Story / quest / game / loot / checkpoint visuals",
      detail: `Chapter art panels, quest markers, mini-game boards/` +
        `HUD (score/timer/lives/health-mana), loot rarity frames ` +
        `Common→Mythic, checkpoint shrines glowing at moonrise/` +
        `eclipse; spoiler-safe thumbnails.` },
    { name: "Materials / textures / lighting / weather / particles",
      detail: `${cap(material)}; ${weather} drifting through ` +
        `layered light; texture speckle and particle density scale ` +
        `by render tier; reduced-motion freezes particles.` },
    { name: "Fine-detail text (accessibility)",
      detail: `Every visual layer has a text description for ` +
        `screen readers, captions and data-saver mode; detail is ` +
        `never image-only information.` },
  ];
  const tiers = RENDER_TIERS.map(hdTierDensity);
  const exportsList = [
    "planet poster", "walkable scene", "character portrait",
    "spaceship", "Theater frame", "mini-game board",
  ].map((kind) => ({
    kind,
    label: `${cap(kind)} export — measured pixels, labelled ` +
      `rendered-2160 only at verified 3840×2160, otherwise HD/` +
      `enhanced/resolution-independent exactly as rendered`,
    creditNote: "1 credit shown first, charged only after a " +
      "successful measured render; owner James 0; failed/cancelled " +
      "renders never charged; no refunds on completed exports.",
  }));
  const fingerprint = hash(`${p.id}|${material}|${weather}|${signage}`)
    .toString(16).padStart(8, "0") +
    hash(`${signage}|${p.id}|hd-v38`).toString(16).padStart(8, "0");
  return {
    planetId: p.id,
    title: `HD + 4K detail — ${planet}`,
    fingerprint,
    layers, tiers, exports: exportsList,
    fineDetailLines: [
      `Material & light: ${material}, ${mood}, ${weather}.`,
      `Signage & wayfinding: ${signage}.`,
      `Density scales 480→720→1080→2160 (micro-props ` +
        `${tiers[0].microProps}→${tiers[3].microProps}, window ` +
        `lights ${tiers[0].windowLights}→${tiers[3].windowLights}, ` +
        `stars ${tiers[0].stars}→${tiers[3].stars}); phones default ` +
        `adaptive HD, 2160 is an explicit export choice.`,
      `Visual fingerprint ${fingerprint} — this exact world, ` +
        `different from the last planet.`,
    ],
    honesty: "Resolution-independent SVG detail in-page (sharp at " +
      "any zoom; your screen shows it at its own resolution — no " +
      "phone-screen-4K claim). Rendered 3840×2160 exports are " +
      "measured on-device CPU renders, labelled rendered-2160. " +
      "Native 4K only for verified full 2160p source/render/stream " +
      "(Theater badge rule). Enhanced/upscaled/HD labelled " +
      "separately. Generated seeded detail + handcrafted " +
      "flagships; far crowds/scenes are LOD summaries.",
    creditsNote: "Viewing adaptive HD detail free (preview/" +
      "accessibility); export/generate/customize 1 credit shown " +
      "first, success-only, idempotent; owner James 0/unlimited; " +
      "Credit Pack Store on every planet; packs never raise " +
      "allowance; no refunds.",
    accessibility: "Reduced-motion static mode, data-saver tier, " +
      "contrast-safe labels, captions/text fallback, pause motion, " +
      "no autoplay audio, no flashing; lazy/collapsible panels " +
      "keep shared JS and mobile payload budgeted.",
  };
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Dimension proof helper for audit/UI: a 4K claim is true only at
 * measured >=3840×2160; 1080 is HD, never 4K. */
export function hdDimensionProof(): { tier: string; width: number;
                                      height: number; is4k: boolean;
                                      label: string }[] {
  return RENDER_TIERS.map((tier) => ({
    tier: tier.id, width: tier.width, height: tier.height,
    is4k: verifyDimensions(tier.width, tier.height, "4k"),
    label: hdTierDensity(tier).resolutionKind,
  }));
}

export const HD_4K_COUNTS = {
  basePlanets: 1000153,
  layersPerPlanet: 8,
  tiers: RENDER_TIERS.map((t) => `${t.width}x${t.height}`),
  exportKinds: 6,
  note: "HD/4K detail package every planet/flagship/home/Theater; " +
    "resolution-independent SVG + adaptive 480/720/1080 + measured " +
    "3840x2160 rendered exports; native-4K only verified 2160p " +
    "source/stream; viewing free, export 1 credit success-only, " +
    "owner James 0; exact 1,000,153 base; CPU/keyless only.",
} as const;
