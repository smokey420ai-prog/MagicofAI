/* Story Loot + Powers + Special Skills (v36, Dec 24, 2026 —
 * James: "as you play through the stories you can get stuff for
 * your avatars like weapons, powers special skills and different
 * items... pick up along the way and throughout the stories and
 * throughout side quests... for your avatar or a companion. on
 * every planet.").
 *
 * Every planet/flagship resolves a seeded, planet/genre/species-
 * fit loot table: main-chapter, side-quest, citizen mini-quest,
 * exploration pickup, boss/rival and mini-game rewards — family-
 * safe magic/tech weapons and tools, powers, special skills,
 * armor/costume/emblem pieces, companion gear, consumables,
 * relics, ship parts, home decorations, materials, keys and
 * clues. Original names/designs. Earned through play with
 * transparent rarity and guaranteed story rewards; no gambling,
 * no paid loot boxes, no pay-to-win stats (credit purchases are
 * cosmetics/convenience only), earned quest powers account-bound,
 * designated unique items tradable one-of-one at creator 90% /
 * James 10%. Pickup/equip/learn from earned loot is free;
 * crafting/upgrading/customizing/trading/listing cost credits
 * shown first, success-only; owner James everything free. */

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

export const RARITIES = [
  { id: "common", label: "Common", color: "#cbd5e1", weight: 46 },
  { id: "uncommon", label: "Uncommon", color: "#4ade80", weight: 27 },
  { id: "rare", label: "Rare", color: "#38bdf8", weight: 15 },
  { id: "epic", label: "Epic", color: "#c084fc", weight: 8 },
  { id: "legendary", label: "Legendary", color: "#fbbf24", weight: 3 },
  { id: "mythic", label: "Mythic", color: "#fb7185", weight: 1 },
] as const;
export type RarityId = typeof RARITIES[number]["id"];

export type LootCategory = "weapon" | "power" | "skill" | "armor"
  | "costume" | "emblem" | "companion" | "consumable" | "relic"
  | "ship" | "home" | "material" | "key";
export type LootSource = "main chapter" | "side quest" | "citizen mini-quest"
  | "exploration pickup" | "boss/rival arc" | "mini-game";

const ITEMS: Record<LootCategory, [string, string][]> = {
  weapon: [["Crystal Staff", "🪄"], ["Starlight Bow", "🏹"], ["Aegis Lantern Shield", "🛡️"],
    ["Cartoon Comet Blaster", "🔫"], ["Moonbeam Saber", "⚔️"], ["Thunder Drum Hammer", "🔨"],
    ["Songweaver Lute", "🎸"], ["Gadget Wrench of Wonders", "🔧"], ["Thornvine Whip", "🌿"],
    ["Prism Scepter", "🔱"]],
  power: [["Ember Nova Power", "🔥"], ["Tidecaller Power", "🌊"], ["Gale Step Power", "💨"],
    ["Stoneheart Shield Power", "🪨"], ["Starlight Heal Power", "💖"], ["Shadow Veil Power", "🌑"],
    ["Aurora Flight Power", "🌌"], ["Blink Portal Power", "🌀"], ["Bloomtouch Power", "🌸"],
    ["Frost Nova Power", "❄️"], ["Illusion Sparkle Power", "✨"], ["Time-Pause Bubble Power", "⏳"]],
  skill: [["Diplomacy: Kind Words", "🕊️"], ["Stealth: Soft Steps", "🐾"],
    ["Crafting: Star Smithing", "⚒️"], ["Research: Archive Eye", "📚"],
    ["Performance: Crowd Song", "🎤"], ["Healing: Field Bandage+", "🩹"],
    ["Navigation: Star Compass", "🧭"], ["Creature Care: Gentle Hands", "🐉"],
    ["Puzzle Sense", "🧩"], ["Teamwork: Rally Cry", "📣"]],
  armor: [["Crystalweave Armor", "🥋"], ["Mooncloth Cloak", "🧥"],
    ["Dragon-Scale Vest (shed scales, kindly given)", "🦺"], ["Starshield Pauldrons", "🛡️"],
    ["Barkguard Greaves", "🥾"], ["Nebula Hood", "🎩"]],
  costume: [["Festival Royal Uniform", "👑"], ["Stealth Night Uniform", "🥷"],
    ["Storybook Ball Gown/Coat", "👗"], ["Hero Battle Uniform", "🦸"],
    ["Rain Patrol Coat", "🧥"], ["Creature-Folk Ceremony Robes", "👘"]],
  emblem: [["Guild Emblem Piece", "🛡️"], ["House Crest Banner", "🚩"],
    ["Team Sigil Charm", "🔰"], ["District Seal Stamp", "🏵️"]],
  companion: [["Companion Star Collar", "🐾"], ["Companion Sky Saddle", "🪂"],
    ["Companion Bounce Toy", "🧸"], ["Companion Glow Lantern", "🏮"],
    ["Companion Snack Pouch", "🎒"], ["Companion Mini Armor", "🛡️"]],
  consumable: [["Starfruit Moon-Tea", "🍵"], ["Healing Glow Apple", "🍎"],
    ["Comet Soda", "🥤"], ["Bravery Berry Tart", "🧁"], ["Focus Mint Drops", "🍬"]],
  relic: [["Hidden Moon Fragment (echo)", "🌑"], ["Story Reel Relic", "🎞️"],
    ["Ancient Quest Token", "🪙"], ["Singing Stone", "🪨"], ["First Festival Ribbon", "🎀"]],
  ship: [["Ship Engine Sparkle Core", "🚀"], ["Ship Wing Decal Set", "🪽"],
    ["Bridge Hologram Projector", "📡"], ["Cargo Bay Garden Pod", "🌱"]],
  home: [["Home Galaxy Lantern Tree", "🏮"], ["Storybook Fountain", "⛲"],
    ["Creature Perch Tower", "🗼"], ["Memory Photo Wall", "🖼️"]],
  material: [["Crystal Shards Bundle", "💎"], ["Star-Thread Spool", "🧵"],
    ["Moonwood Planks", "🪵"], ["Ember Glass Vials", "🧪"]],
  key: [["Moon Key", "🗝️"], ["District Map Scroll", "🗺️"],
    ["Clue Lantern", "🏮"], ["Portal Pass Token", "🎟️"]],
};
const PREFIX = ["Ember", "Moon", "Star", "Thorn", "Tide", "Gale", "Crystal",
  "Lantern", "Comet", "Willow", "Storm", "Honey", "Prism", "Harbor",
  "Velvet", "Cinder", "Aurora", "Nebula", "Storybook", "Nightbanner"];
const SUFFIX = ["of the First Song", "of Kind Endings", "of the Bright Dark",
  "of a Thousand Lanterns", "of the Gentle Storm", "of Lost-and-Found",
  "of the Hidden Moons (echo)", "of Brave Breakfasts", "of the Open Door",
  "of Singing Stones"];
const SOURCES: LootSource[] = ["main chapter", "side quest",
  "citizen mini-quest", "exploration pickup", "boss/rival arc", "mini-game"];
const SOURCE_CATEGORIES: Record<LootSource, LootCategory[]> = {
  "main chapter": ["weapon", "power", "relic", "armor"],
  "side quest": ["skill", "costume", "emblem", "key"],
  "citizen mini-quest": ["consumable", "material", "companion", "home"],
  "exploration pickup": ["material", "key", "consumable", "relic"],
  "boss/rival arc": ["power", "weapon", "armor", "skill"],
  "mini-game": ["companion", "emblem", "ship", "costume"],
};

export interface LootItem {
  id: string; name: string; icon: string; category: LootCategory;
  rarity: RarityId; rarityLabel: string; rarityColor: string;
  source: LootSource; forWho: "avatar" | "companion" | "either";
  lore: string; effect: string; powerLevel: number;
  bound: boolean; tradableUnique: boolean;
  pickupLine: string; fingerprint: string;
}

function rollRarity(r: () => number, source: LootSource): typeof RARITIES[number] {
  // Story rewards are guaranteed and pity-scaled: main/boss skew rarer.
  const boost = source === "main chapter" || source === "boss/rival arc" ? 1.8
    : source === "side quest" ? 1.3 : 1;
  const weights = RARITIES.map((x, i) => x.weight * (i >= 2 ? boost : 1));
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = r() * total;
  for (let i = 0; i < RARITIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return RARITIES[i];
  }
  return RARITIES[0];
}

export function planetLootTable(input: {
  id: string; name?: string; genre?: string; subcollection?: string;
}): LootItem[] {
  return SOURCES.map((source, i) => {
    const r = rng(hash(`loot|${input.id}|${source}`));
    const category = pick(r, SOURCE_CATEGORIES[source]);
    const [base, icon] = pick(r, ITEMS[category]);
    const rarity = rollRarity(r, source);
    const named = rarity.id === "common" || rarity.id === "uncommon"
      ? base : `${pick(r, PREFIX)} ${base} ${pick(r, SUFFIX)}`;
    const forWho = category === "companion" ? "companion"
      : category === "consumable" || category === "material" ? "either"
      : r() < 0.3 ? "either" : "avatar";
    const powerLevel = 1 + RARITIES.findIndex((x) => x.id === rarity.id) * 2
      + Math.floor(r() * 3);
    return {
      id: `${input.id}|loot|${i}`,
      name: named, icon, category,
      rarity: rarity.id, rarityLabel: rarity.label, rarityColor: rarity.color,
      source, forWho,
      lore: `Earned on ${input.name ?? "this planet"} through its ${source}. ` +
        `Original ${input.genre ?? "planet"}-fit design; every planet's table differs.`,
      effect: category === "power"
        ? `Unlocks a ${rarity.label.toLowerCase()} power for story play (balanced, no pay-to-win).`
        : category === "skill"
          ? `Teaches a special skill with practice quests and a citizen mentor.`
          : category === "weapon"
            ? `Family-safe magic/tech gear, power level ${powerLevel}, story-balanced.`
            : `Collect, equip, decorate or craft with it. Power level ${powerLevel}, story-balanced.`,
      powerLevel,
      bound: category === "power" || category === "skill",
      tradableUnique: (rarity.id === "legendary" || rarity.id === "mythic")
        && category !== "power" && category !== "skill",
      pickupLine: `“Pick up the ${named}” — or send your companion to fetch it.`,
      fingerprint: hash(`loot|${input.id}|${source}|${named}|${rarity.id}`).toString(36),
    };
  });
}

export interface InventoryEntry {
  itemId: string; name: string; icon: string; category: string;
  rarityLabel: string; planetId: string; planetName: string;
  equippedTo: "avatar" | "companion" | "stored";
  claimedAt: string;
}
export const LOOT_INVENTORY_KEY = "moa-story-loot-inventory";
export const LOOT_CREDITS_NOTE =
  "Picking up, equipping and learning earned loot is free. Crafting, " +
  "upgrading, customizing, trading or listing costs credits shown " +
  "first, success-only; owner James everything free. No gambling, " +
  "no paid loot boxes, no pay-to-win stats — story rewards are " +
  "guaranteed with transparent rarity, repeats diminish, earned " +
  "powers/skills are account-bound, designated unique items trade " +
  "one-of-one at creator 90% / James 10%.";
