/* Starquest Nexus engines (Dec 23, 2026 — James: 1,200+ quest/
 * mini-game catalog, 50,000+ real quests, 100,000 mini-games,
 * 10,000+ characters with own brains/voices/personalities, center
 * galaxy game with movie/CGI system).
 * HONEST SCALE: deterministic procedural engines. Quests/mini-games/
 * characters are seed-addressable generated entries from validated
 * templates — every generated quest is completable (objective,
 * steps, challenge, reward), every mini-game variant maps to a
 * real playable engine, every character is a persona brain on
 * shared AI lanes activated on demand (not 10,000 separate models
 * or simultaneous calls). All names/worlds/copy original. */

export const QUEST_TEMPLATES = [
  "Recover the {item} from {place}", "Escort the {npc} through {place}",
  "Light the {count} beacons of {place}", "Deliver dream mail across {place}",
  "Repair the {machine} in {place}", "Find the hidden stars of {place}",
  "Win the {contest} at {place}", "Gather {count} {item} for the {npc}",
  "Decode the star map of {place}", "Befriend the guardian of {place}",
  "Race the comet trail of {place}", "Restore the song of {place}",
  "Catalog the creatures of {place}", "Build a bridge over {place}",
  "Solve the riddle gates of {place}", "Plant a glow garden in {place}",
  "Chart the unmapped moons of {place}", "Rescue the lost {npc} in {place}",
  "Master the rhythm trial of {place}", "Trade fairly at the {place} market",
  "Photograph the wonders of {place}", "Teach the {npc} a new skill in {place}",
  "Defend the festival lights of {place} (kindness shields)",
  "Explore the crystal caves of {place}", "Sail the aurora river of {place}",
  "Assemble the {machine} parts in {place}", "Win a memory duel in {place}",
  "Decorate the plaza of {place}", "Translate the old signs of {place}",
  "Guide baby comets home over {place}", "Unlock the story vault of {place}",
  "Train with the champions of {place}", "Map the maze beneath {place}",
  "Collect recipes from {place} bakers", "Tune the great instrument of {place}",
  "Sort the star archive of {place}", "Paint the mural wall of {place}",
  "Calm the storm sprites of {place}", "Find the {npc}'s lost {item} in {place}",
  "Complete the kindness chain of {place}", "Survey the floating islands of {place}",
  "Rehearse the galaxy play in {place}", "Craft a gift for the {npc} of {place}",
  "Navigate the nebula currents of {place}", "Wake the sleeping library of {place}",
  "Earn the trust badge of {place}", "Host a welcome party in {place}",
  "Discover the secret workshop of {place}",
] as const;

export const GAME_PLANETS = [
  "Nexus Hub Prime", "Racing Nebula", "Arcade Crystal", "Library Planet",
  "Music Arena", "Creator Workshop", "Companion Grove", "Marketplace Plaza",
  "Aurora Falls", "Crystal Caves", "Comet Harbor", "Moonberry Meadows",
  "Ember Forge", "Tide Pearl Reef", "Cloud Shepherd Isles", "Brass Clockworks",
  "Paper Crane Valley", "Voxel Peaks", "Candy Nebula", "Forest Spirit Deep",
  "Ocean Pearl Deep", "Retro Cartoon Bay", "Steampunk Yards", "Watercolor Shores",
  "Neon Circuit City", "Starlight Observatory", "Dream Mail Depot", "Puzzle Lock Temple",
  "Rhythm Reef", "Story Vault", "Kindness Springs", "Explorer's Rest",
  "Guardian Watch", "Merchant Moon", "Tutor Tower", "Maker's Yard",
  "Songbird Hollow", "Mirror Lake", "Gravity Gardens", "Portal Crossroads",
  "Hidden Star Hollow", "Festival Ring", "Archive Asteroid", "Companion Nursery",
  "Challenge Colosseum", "Trailer Studio Planet", "Photo Mode Peaks", "Guild Hall World",
  "Riddle Ruins", "Memory Constellation Field", "Hover Canyon", "Lantern Festival Town",
  "Wizard's Library Moon", "Pet Paradise", "Builder's Sandbox", "Science Lab Orbit",
  "Language Lighthouse", "Accessibility Haven", "Family Storybook World", "Simulation Sphere",
  "Data Comet Observatory", "Brand Nebula Studios", "Research Raven Roost", "Questforge Arena",
] as const; // 64 internal game planets

export const QUEST_TWISTS = [
  "before the festival lights fade", "with a companion at your side",
  "using only kindness and cleverness", "while the aurora sings",
  "without waking the storm sprites", "by helping three strangers first",
  "following the hidden-star trail", "in friendly rivalry with a ghost racer",
  "teaching a new player the way", "collecting photo memories as you go",
  "under the twin moons", "as the market bells ring",
] as const;
export const DIFFICULTIES = ["Story", "Explorer", "Adventurer", "Champion", "Legend"] as const;
const ITEMS = ["Glow Lantern", "Star Compass", "Dream Key", "Crystal Seed", "Song Stone", "Portal Pearl"];
const NPCS = ["lantern keeper", "moon fox courier", "archive owl", "festival baker", "comet racer", "garden sprite"];
const MACHINES = ["aurora organ", "portal loom", "star chart engine", "memory fountain", "hover dock", "story projector"];
const CONTESTS = ["Memory Cup", "Rhythm Crown", "Hover Grand Prix", "Riddle Relay", "Builder Showcase", "Kindness Marathon"];

export const QUEST_SEED_SPACE =
  QUEST_TEMPLATES.length * GAME_PLANETS.length * QUEST_TWISTS.length * DIFFICULTIES.length;
// 48 × 64 × 12 × 5 = 184,320 addressable completable quests (≥50,000)

export interface GeneratedQuest {
  seed: number; title: string; planet: string; difficulty: string;
  steps: string[]; rewardStars: number; rewardXp: number; challenge: string;
}
export function questForSeed(seed: number): GeneratedQuest {
  const s = Math.abs(Math.floor(seed)) % QUEST_SEED_SPACE;
  const diff = DIFFICULTIES[s % DIFFICULTIES.length];
  const twist = QUEST_TWISTS[Math.floor(s / 5) % QUEST_TWISTS.length];
  const planet = GAME_PLANETS[Math.floor(s / 60) % GAME_PLANETS.length];
  const tpl = QUEST_TEMPLATES[Math.floor(s / (60 * GAME_PLANETS.length)) % QUEST_TEMPLATES.length];
  const title = tpl
    .replace("{item}", ITEMS[s % ITEMS.length])
    .replace("{npc}", NPCS[Math.floor(s / 3) % NPCS.length])
    .replace("{machine}", MACHINES[Math.floor(s / 7) % MACHINES.length])
    .replace("{contest}", CONTESTS[Math.floor(s / 11) % CONTESTS.length])
    .replace("{count}", String(3 + (s % 5)))
    .replace("{place}", planet) + ` — ${twist}`;
  const tier = DIFFICULTIES.indexOf(diff);
  return {
    seed: s, title, planet, difficulty: diff,
    steps: [
      `Travel to ${planet} through the Nexus portal ring`,
      `Meet the quest giver and hear the story (${diff} difficulty)`,
      "Complete the challenge: mini-game, kindness choice, riddle or build task",
      "Return, claim stars/XP and add the relic to your inventory",
    ],
    rewardStars: 10 + tier * 10 + (s % 7), rewardXp: 20 + tier * 25,
    challenge: ["hover race", "memory constellation", "riddle", "rhythm tap", "kindness choices", "build/decorate", "hidden stars", "star shooter"][s % 8],
  };
}
/** Curated catalog view: first N seeds are the visible quest catalog. */
export const QUEST_CATALOG_SIZE = 1250;

export const MINIGAME_ENGINES = [
  "Hover Race", "Star Shooter", "Memory Constellation", "Rhythm Tap",
  "Maze Labyrinth", "Reaction Star", "Word Unscramble", "Number Sorting",
  "Trivia Riddle", "Hidden Stars Hunt", "Puzzle Lock", "Build & Decorate",
  "Companion Care", "Story Choices",
] as const; // 14 core playable engines (8 directly playable slices + quest-linked)
export const MINIGAME_THEMES = [
  "Nebula", "Crystal", "Aurora", "Moonberry", "Ember", "Tide Pearl", "Cloud",
  "Brass", "Paper Crane", "Voxel", "Candy", "Forest Spirit", "Ocean", "Retro",
  "Steampunk", "Watercolor", "Neon", "Starlight", "Dream Mail", "Puzzle",
  "Rhythm Reef", "Story Vault", "Kindness", "Explorer", "Guardian", "Merchant",
  "Tutor", "Maker", "Songbird", "Mirror Lake", "Gravity", "Portal",
  "Hidden Star", "Festival", "Archive", "Companion", "Colosseum", "Trailer",
  "Photo", "Guild Hall",
] as const; // 40 themes
export const MINIGAME_MODIFIERS = [
  "Classic", "Speed Run", "Perfect Streak", "Ghost Rival", "Team Kindness",
  "Hidden Stars", "Daily Challenge", "Legend Mode",
] as const;
export const MINIGAME_LEVELS = 25;
export const MINIGAME_VARIANT_SPACE =
  MINIGAME_ENGINES.length * MINIGAME_THEMES.length * MINIGAME_LEVELS * MINIGAME_MODIFIERS.length;
// 14 × 40 × 25 × 8 = 112,000 playable variants (≥100,000)

export interface MinigameVariant {
  seed: number; engine: string; theme: string; level: number; modifier: string; name: string;
}
export function minigameForSeed(seed: number): MinigameVariant {
  const s = Math.abs(Math.floor(seed)) % MINIGAME_VARIANT_SPACE;
  const modifier = MINIGAME_MODIFIERS[s % MINIGAME_MODIFIERS.length];
  const level = 1 + (Math.floor(s / 8) % MINIGAME_LEVELS);
  const theme = MINIGAME_THEMES[Math.floor(s / 200) % MINIGAME_THEMES.length];
  const engine = MINIGAME_ENGINES[Math.floor(s / 8000) % MINIGAME_ENGINES.length];
  return { seed: s, engine, theme, level, modifier, name: `${theme} ${engine} · Lv${level} · ${modifier}` };
}

/* ---- 10,000+ characters: unique name pairs 80 × 128 = 10,240 ---- */
const FIRST = [
  "Astra","Briar","Cosmo","Della","Ember","Fable","Glimmer","Halo","Ivo","Juniper",
  "Koda","Luma","Mica","Nova","Ondine","Pippa","Quill","Runa","Solace","Tillo",
  "Uma","Vesper","Wren","Xan","Yara","Zephyr","Alto","Bibi","Clover","Dario",
  "Elowen","Fenwick","Galena","Hollis","Isolde","Jasper","Kaia","Lark","Maren","Nixie",
  "Orin","Paloma","Quasar","Rhea","Sorrel","Tamsin","Ulysses","Veda","Willow","Xenia",
  "Yorick","Zelda","Amara","Bodhi","Celeste","Dorian","Esme","Florian","Gaia","Haven",
  "Iris","Juno","Kai","Lyra","Milo","Nadia","Opal","Percy","Quest","Raven",
  "Sable","Thorne","Ursa","Vale","Winter","Xander","Yuki","Zane","Aurora","Beacon",
];
const LAST_ROOT = [
  "Star","Moon","Gale","Petal","Comet","Lantern","Nebula","Orbit","Crystal","Dream",
  "Sparkle","Tide","Ember","Quasar","Willow","Prism","Cloud","Meadow","Void","Aurora",
  "Harbor","Forge","Whistle","Berry","Wind","Tail","Wick","Lane","Pine","Vale",
  "Mere","Walker","Lyn","Ill","Shade","Singer","Dustle","Lark","Bloom","Song",
  "Rider","Keeper","Maker","Guard","Scout","Tutor","Baker","Sailor","Painter","Dancer",
  "Fisher","Miner","Herder","Weaver","Smith","Caller","Watcher","Runner","Climber","Diver",
  "Scribe","Bard","Ranger","Warden","Seeker","Finder","Helper","Friend","Guide","Host",
];
const LAST_SUFFIX = ["whistle","berry","wind","forge","tail","wick","lane","telle","pine","harbor",
  "mere","walker","lyn","ill","shade","vale","singer","dustle","lark","bloom",
  "song","rider","keeper","maker","guard","scout","tutor","baker","sailor","painter",
  "dancer","fisher","miner","herder","weaver","smith","caller","watcher","runner","climber",
  "diver","scribe","bard","ranger","warden","seeker","finder","helper","friend","guide",
  "host","star","moon","gale","petal","comet","lantern","nebula","orbit","crystal",
  "dream","sparkle","tide","ember","quasar","willow","prism","cloud","meadow","void",
  "aurora","harbor","forge","whistle","berry","wind","tail","wick","lane","telle"];
export const CHARACTER_COUNT = FIRST.length * 128; // 10,240 unique name pairs
export const CHARACTER_ROLES = [
  "Guide & Host", "Quest Giver", "Racer", "Librarian", "Musician", "Creator",
  "Explorer", "Merchant", "Tutor", "Guardian", "Companion", "Shopkeeper",
  "Guild Leader", "Storyteller", "Engineer", "Healer of Hearts",
] as const;
const SPECIES = ["star sprite","moon fox","comet cat","nebula owl","crystal deer","cloud shepherd",
  "brass robot","forest sprite","ocean pearl spirit","paper crane keeper","voxel knight",
  "candy nebula baker","aurora moth","tide turtle","ember dragonling","mushroom sage"];
const STYLES = ["Soft Cinematic Storybook","Clay-Sculpted Tale","Watercolor Tale","Neon Cosmic",
  "Crystal Prism","Retro Cartoon","Steampunk Brass","Forest Spirit","Ocean Pearl",
  "Candy Nebula","Paper-Cut Collage","Voxel Quest"];
const TRAITS = ["warm","curious","brave","gentle","witty","patient","bold","dreamy",
  "precise","playful","wise","cheerful","loyal","inventive","calm","mischievous"];
const EFFECTS = ["fire","ice","lightning","nature","shadow","gold","water","earth","cosmic","starlight"];
const VALUES = ["kindness first","curiosity always","finish what you start","share the spotlight",
  "protect new players","craft with care","tell true stories","leave places brighter"];
const QUIRKS = ["collects tiny maps","hums before answering","names every comet","keeps a pocket lantern",
  "trades in jokes","writes postcards to moons","counts hidden stars","befriends robots first"];

export interface GameCharacter {
  index: number; name: string; role: string; planet: string; species: string;
  style: string; traits: string[]; effect: string; value: string; quirk: string;
  greeting: string; voice: { pitch: number; rate: number; label: string };
  brain: string; featured: boolean;
}
export function characterForIndex(index: number): GameCharacter {
  const i = ((Math.floor(index) % CHARACTER_COUNT) + CHARACTER_COUNT) % CHARACTER_COUNT;
  const first = FIRST[i % FIRST.length];
  const lastIdx = Math.floor(i / FIRST.length) % 128;
  const last = LAST_ROOT[lastIdx % LAST_ROOT.length] + LAST_SUFFIX[(Math.floor(lastIdx / LAST_ROOT.length) * 37 + (lastIdx % LAST_ROOT.length)) % LAST_SUFFIX.length];
  const planet = GAME_PLANETS[i % GAME_PLANETS.length];
  const role = CHARACTER_ROLES[Math.floor(i / 64) % CHARACTER_ROLES.length];
  const traits = [TRAITS[i % 16], TRAITS[Math.floor(i / 16) % 16], TRAITS[Math.floor(i / 256) % 16]];
  const pitch = 0.7 + ((i * 37) % 70) / 100;
  const rate = 0.85 + ((i * 53) % 40) / 100;
  return {
    index: i, name: `${first} ${last}`, role, planet,
    species: SPECIES[i % SPECIES.length], style: STYLES[i % STYLES.length],
    traits, effect: EFFECTS[i % EFFECTS.length], value: VALUES[i % VALUES.length],
    quirk: QUIRKS[Math.floor(i / 8) % QUIRKS.length],
    greeting: `Welcome to ${planet}! I'm ${first}, your ${role.toLowerCase()}. Ask me for a quest, a hint, or a story.`,
    voice: { pitch, rate, label: `${pitch < 0.9 ? "deep warm" : pitch > 1.15 ? "bright sparkly" : "clear friendly"} · ${rate < 0.95 ? "unhurried" : "lively"} pace` },
    brain: `Persona brain: ${traits.join(", ")} ${role.toLowerCase()} of ${planet}; values ${VALUES[i % VALUES.length]}; knowledge scope = ${planet}, quests, mini-games and Magic studio portals; remembers met/befriended/quest history with your controls.`,
    featured: i < 64,
  };
}
export function characterReply(c: GameCharacter, userText: string, met: boolean): string {
  const t = userText.toLowerCase();
  if (/quest|mission|task/.test(t)) {
    const q = questForSeed(c.index * 131 + 7);
    return `${met ? "Good to see you again! " : ""}I have a quest for you: “${q.title}” (${q.difficulty}, reward ${q.rewardStars} stars). Challenge type: ${q.challenge}. Accept it in the Quest Catalog and I'll cheer you on.`;
  }
  if (/game|play|race/.test(t)) {
    const g = minigameForSeed(c.index * 977 + 3);
    return `Try my favorite: ${g.name}. It's one of ${MINIGAME_VARIANT_SPACE.toLocaleString()} playable variants here. Beat the ghost target and tell me your score!`;
  }
  if (/who|your name|about you/.test(t)) {
    return `I'm ${c.name}, a ${c.species} and ${c.role.toLowerCase()} of ${c.planet}. People say I'm ${c.traits.join(", ")}. I believe in: ${c.value}. Oh — and I ${c.quirk}.`;
  }
  if (/help|hint|how/.test(t)) {
    return `Here's my ${c.planet} hint: start with the daily quest, collect hidden stars in each zone, and portal to Magic studios when a quest asks you to create. Your Star Keys open the Wonder Gate.`;
  }
  if (/sad|lonely|bad day|tired/.test(t)) {
    return `I'm glad you told me. Rest here in ${c.planet} a while — no quest is more important than you. Want a gentle story, a calm mini-game, or shall I walk you to Heartlight Haven for a companion chat? If you ever feel unsafe, please reach out to someone you trust right away.`;
  }
  return `${c.greeting} You said: “${userText.slice(0, 80)}”. As a ${c.traits[0]} ${c.role.toLowerCase()}, I'd say: follow the hidden stars, be kind to new players, and ask me for a quest when you're ready.`;
}
