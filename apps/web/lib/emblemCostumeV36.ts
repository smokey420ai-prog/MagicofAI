/* Original Logos/Emblems + Uniforms/Costumes (v36, Dec 24, 2026 —
 * James: "Make our own logos for the superheroes and make our own
 * uniforms and costumes for the superheroes and characters. As the
 * superheroes same way with the story books planets.").
 *
 * Every hero, villain, team, guild, district, royal house and
 * citizen gets a seeded ORIGINAL emblem (geometric / cosmic /
 * animal / object / rune shapes, own palette, negative space) and
 * an original uniform/costume fitted to role, genre and species
 * anatomy (wings, tails, horns, fins, extra arms). No copied
 * superhero logos, chest symbols, masks, capes, color schemes,
 * team insignia, royal crests or trade dress — archetypes only,
 * transformed. Resolution-independent SVG; PNG export measured.
 * Preview/browse free; generate/customize/save/publish cost
 * credits shown first, success-only, owner James always 0. */

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed: number) {
  let a = seed || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T,>(r: () => number, arr: readonly T[]) => arr[Math.floor(r() * arr.length)];

export const EMBLEM_SHAPES = [
  "round shield", "banner shield", "ring seal", "diamond crest",
  "crescent seal", "starburst medallion", "leaf crest", "wave seal",
  "gear medallion", "lantern seal", "comet crest", "paw medallion",
  "mountain crest", "key seal", "book crest", "anchor medallion",
] as const;
export const EMBLEM_GLYPHS = [
  "orbit rings", "rising comet", "open book", "lantern flame",
  "twin moons", "lightning fern", "crystal shard", "wave spiral",
  "winged key", "story quill", "gear flower", "paw star",
  "mountain dawn", "anchor comet", "heart lantern", "rune spiral",
] as const;
const EMBLEM_WORDS_A = ["Ember", "Moon", "Star", "Thorn", "Tide", "Gale",
  "Crystal", "Lantern", "Comet", "Willow", "Storm", "Honey", "Prism",
  "Harbor", "Velvet", "Cinder"];
const EMBLEM_WORDS_B = ["shield", "banner", "crest", "seal", "sigil",
  "standard", "mark", "emblem"];

export interface Emblem {
  name: string; shape: string; glyph: string;
  hue: number; accentHue: number; deepHue: number;
  points: number;          // starburst/polygon points 5–12
  ringStyle: "solid" | "dashed" | "double" | "notched";
  negativeSpace: string;
  fingerprint: string;
}

export function emblemFor(seedKey: string, baseHue?: number): Emblem {
  const r = rng(hash(`emblem|${seedKey}`));
  const hue = baseHue !== undefined
    ? (baseHue + Math.floor(r() * 60) - 30 + 360) % 360
    : Math.floor(r() * 360);
  const shape = pick(r, EMBLEM_SHAPES);
  const glyph = pick(r, EMBLEM_GLYPHS);
  const name = `${pick(r, EMBLEM_WORDS_A)}${pick(r, EMBLEM_WORDS_B)} of the ${glyph.replace(/^\w/, (c) => c.toUpperCase())}`;
  return {
    name, shape, glyph, hue,
    accentHue: (hue + 110 + Math.floor(r() * 90)) % 360,
    deepHue: (hue + 200 + Math.floor(r() * 60)) % 360,
    points: 5 + Math.floor(r() * 8),
    ringStyle: pick(r, ["solid", "dashed", "double", "notched"] as const),
    negativeSpace: pick(r, [
      "a doorway of light cut through the center",
      "two facing crescents leaving a star-shaped gap",
      "a winding path of empty space to the glyph",
      "concentric breaks that read as orbiting moons",
      "a keyhole of sky at the heart of the mark",
    ]),
    fingerprint: hash(`emblem|${seedKey}|${shape}|${glyph}|${hue}`).toString(36),
  };
}

const CAPES = ["split star-cloak", "short festival cape", "hooded travel cloak",
  "banner cape with district colors", "no cape — wing harness instead",
  "no cape — scarf of office", "petal-layered cloak", "rain-slick guardian coat"];
const MASKS = ["half-mask with emblem brow", "clear visor with HUD runes",
  "hood with lantern trim", "no mask — face paint sigil",
  "goggle crown", "veil of starlight mesh", "helm with crest fin"];
const MATERIALS = ["enamel-bright layered armor", "woven star-thread fabric",
  "crystal-scale mail", "brass-and-leather craft gear", "plush storybook velvet",
  "neon-trim tech suit", "bark-and-vine living cloth", "pearl tide-silk"];
const TRIMS = ["gold braid trim", "glowing rune stitching", "embroidered district flowers",
  "crystal rivets", "feather edging", "constellation embroidery",
  "checker festival ribbon", "etched wave patterns"];
const BOOTS = ["spring-sole hero boots", "soft storybook slippers with bells",
  "armored greaves", "barefoot with ankle rings", "hover skates",
  "mud-proof festival boots", "silent scout wraps"];
const BELTS = ["utility belt with story-scroll tube", "sash of office with seal",
  "tool belt with tiny lantern", "rope belt with quest tokens",
  "crystal buckle belt", "pouch belt of many snacks"];
const PLACEMENTS = ["center chest", "left shoulder pauldron", "cloak clasp",
  "belt buckle", "banner sash", "forehead circlet", "back standard"];
export const COSTUME_VARIANTS = [
  "hero battle", "civilian day", "stealth night", "formal ceremony",
  "festival celebration", "work shift", "rain patrol", "storybook ball",
] as const;

export interface Costume {
  title: string; variant: string; cape: string; mask: string;
  top: string; bottom: string; hat: string; gloves: string;
  jewelry: string; pattern: string; clothingFingerprint: string;
  material: string; trim: string; boots: string; belt: string;
  emblemPlacement: string; speciesFit: string; effect: string;
  hue: number; accentHue: number; fingerprint: string;
  wardrobe: string[];
}

export function costumeFor(
  seedKey: string,
  opts: { role?: string; genre?: string; features?: string[]; baseHue?: number } = {},
): Costume {
  const r = rng(hash(`costume|${seedKey}|${opts.role ?? ""}`));
  const hero = /hero|champion|guardian|knight|captain|detective|queen|princess/i
    .test(`${opts.role ?? ""} ${opts.genre ?? ""}`);
  const storybook = /storybook|musical|creature|heartfelt|family|kingdom|vale|isles/i
    .test(opts.genre ?? "");
  const variant = hero && !storybook
    ? pick(r, ["hero battle", "stealth night", "formal ceremony"] as const)
    : storybook
      ? pick(r, ["storybook ball", "festival celebration", "civilian day"] as const)
      : pick(r, COSTUME_VARIANTS);
  const f = new Set(opts.features ?? []);
  const fit: string[] = [];
  if (f.has("wings") || f.has("wings-bat")) fit.push("wing slits and harness rings");
  if (f.has("tail") || f.has("tail-fin")) fit.push("tailored tail opening with ribbon tie");
  if (f.has("horns")) fit.push("horn-polished circlet rests");
  if (f.has("fins") || f.has("gills")) fit.push("water-flow fin panels, gill vents");
  if (f.has("antennae")) fit.push("antennae light caps");
  if (f.has("hooves")) fit.push("hoof guards with festival bells");
  if (f.has("claws")) fit.push("claw-friendly glove tips");
  if (f.has("crystal")) fit.push("crystal facet windows");
  if (f.has("mushroom")) fit.push("cap rain-hood that never squashes the cap");
  if (!fit.length) fit.push("adjustable fit for any body plan");
  const hue = opts.baseHue !== undefined
    ? (opts.baseHue + Math.floor(r() * 50) - 25 + 360) % 360
    : Math.floor(r() * 360);
  const material = pick(r, MATERIALS);
  const top = pick(r, ["embroidered tunic", "layered robe coat", "techwear jacket",
    "festival blouse/shirt", "armor vest over quilted gambeson", "storybook dress coat",
    "creature-folk wrap top", "hero suit torso with emblem panel"]);
  const bottom = pick(r, ["tailored trousers", "flowing layered skirt", "armored leggings",
    "patchwork shorts", "robe train", "cargo breeches", "scale-mail chausses"]);
  const hat = pick(r, ["pointed storybook hat", "circlet crown", "hood with lantern trim",
    "festival flower crown", "mech visor helm", "pirate captain hat", "mushroom-cap rain hat",
    "no hat — crest/horn jewelry instead"]);
  const gloves = pick(r, ["fingerless craft gloves", "armored gauntlets", "velvet formal gloves",
    "claw-tip scout gloves", "glowing rune gloves", "bare hands with ring sigils"]);
  const jewelry = pick(r, ["crystal pendant", "story-token necklace", "ear cuffs with tiny bells",
    "signet ring of office", "pearl tide bracelet", "comet hair pins", "luck clover charm"]);
  const pattern = pick(r, ["constellation embroidery", "checker festival checks",
    "wave-and-leaf print", "halftone cartoon dots", "rune-stripe bands",
    "patchwork quilt panels", "scale-gradient weave", "star-and-moon brocade"]);
  return {
    top, bottom, hat, gloves, jewelry, pattern,
    clothingFingerprint: hash(`clothing|${seedKey}|${top}|${bottom}|${hat}|${pattern}|${hue}`).toString(36),
    title: `${variant.replace(/^\w/, (c) => c.toUpperCase())} uniform — ${material}`,
    variant,
    cape: pick(r, CAPES), mask: pick(r, MASKS), material,
    trim: pick(r, TRIMS), boots: pick(r, BOOTS), belt: pick(r, BELTS),
    emblemPlacement: pick(r, PLACEMENTS),
    speciesFit: fit.join(", "),
    effect: pick(r, ["sparkle trail", "soft glow aura", "petal drift",
      "ember motes", "frost sparkles", "shadow wisps", "starlight shimmer"]),
    hue, accentHue: (hue + 120 + Math.floor(r() * 80)) % 360,
    fingerprint: hash(`costume|${seedKey}|${variant}|${material}|${hue}`).toString(36),
    wardrobe: [...COSTUME_VARIANTS],
  };
}

export const EMBLEM_COSTUME_CREDITS_NOTE =
  "Previewing emblems and costumes is free. Generating, customizing, " +
  "saving or publishing a design costs credits shown first, charged " +
  "only on success; owner James always free. One-of-one marketplace " +
  "designs follow creator 90% / James 10% when monetized; no refunds.";
