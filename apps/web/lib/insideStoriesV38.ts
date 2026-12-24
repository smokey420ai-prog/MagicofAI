/* Inside Stories Everywhere (v38, Dec 24, 2026 1:33 AM EST — James:
 * "Keep making stories and plots for the planets until you get to
 * all the planets and full details and side quests and different
 * inside stories as well for different characters and citizens.
 * and mini quests").
 *
 * Deterministic seeded INSIDE-STORY genome layered on the v37
 * 12-chapter main storyline for every one of the exact 1,000,153
 * base planets (+ James-published additions, flagships, homeworlds):
 *  - Full-detail main plot acts + 3 side-quest arcs.
 *  - 5 featured-character inside stories (keeper, rival/villain,
 *    citizen teacher, companion guide, faction voice), each with
 *    backstory, secret, motivation, flaw, growth, family/
 *    relationship, 3-step personal quest chain, twist, ending,
 *    speech-to-speech dialogue opener and living-face emotion.
 *  - 6 sampled-citizen inside stories, each with job/family/home,
 *    personal mini-quest chain and a chapter-two hook. Every
 *    citizen seed can instantiate the same package when met; the
 *    panel samples six so payload stays small (LOD honest).
 *  - Faction/guild inside plot, villain/rival inside story,
 *    keeper + companion arcs, planet history/mystery lore with a
 *    5-entry timeline, interconnected clues, choices and
 *    consequences, journal/timeline and spoiler controls.
 *
 * HONEST: generated seeded story combinations + handcrafted
 * flagship arcs — never claimed hand-authored per planet, never a
 * million stored manuscripts. The formula is keyed by planet id/
 * class/genre/cartoon/horror so it reaches every base ID range;
 * sampled + boundary audits prove coverage. Preview/logline free;
 * playing chapters/quests/mini-quests/talking costs credits shown
 * first, charged only on success; earned loot/checkpoint resume
 * included; owner James always 0/unlimited; Credit Pack Store on
 * every planet; packs never raise allowance; no refunds. Original
 * names/plots/characters — similar only at broad genre level, no
 * copied plots, scenes, dialogue or franchise storylines. */
import type { PlanetVisualInput } from "./planetVisuals";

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
function pickDistinct<T>(r: () => number, arr: readonly T[], n: number): T[] {
  const idx = arr.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1)) % (i + 1);
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx.slice(0, Math.min(n, arr.length)).map((i) => arr[i]);
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const FIRST = ["Astra", "Briar", "Cosmo", "Della", "Ember", "Fable",
  "Glimmer", "Halo", "Ivo", "Juniper", "Koda", "Luma", "Mica", "Nova",
  "Ondine", "Pippa", "Quill", "Runa", "Solace", "Tillo", "Uma",
  "Vesper", "Wren", "Yara", "Zephyr", "Alder", "Bramble", "Cinder",
  "Dune", "Echo", "Fenwick", "Garnet", "Harbor", "Iris", "Jasper",
  "Kestrel", "Lark", "Marigold", "Nimbus", "Opal", "Perrin"] as const;
const LAST = ["Starwhistle", "Moonberry", "Galewind", "Petalforge",
  "Comettail", "Lanternwick", "Nebulane", "Orbitelle", "Crystalpine",
  "Dreamharbor", "Sparklemere", "Tidewalker", "Emberlyn", "Willowshade",
  "Prismvale", "Bellkeeper", "Ribbonhart", "Stormgarden", "Quillfeather",
  "Aurorawick", "Maplehollow", "Cometshade", "Lanternmere", "Velvetide"] as const;
const JOBS = ["lantern tender", "sky-tram conductor", "moonberry baker",
  "archive moth-keeper", "harbor bell ringer", "story-tree pruner",
  "portal registrar", "kite repairer", "recipe keeper",
  "companion-creature groomer", "mapmaker's apprentice",
  "festival route marshal", "well-echo listener", "tide gardener",
  "emblem stitcher", "shipwright's runner", "constellation cartographer",
  "second-chance stallholder", "aurora picnic host", "clock polisher"] as const;
const HOMES = ["a crooked tower flat above the market",
  "a canal houseboat with a garden roof",
  "a treehouse in the oldest story tree",
  "a crystal arcade apartment that hums at dawn",
  "a cottage behind the keeper's garden",
  "a sky-dock bunk shared with three cousins",
  "a mushroom-cap cottage at the district edge",
  "a lighthouse room nobody officially rents",
  "a parade-route townhouse painted festival colors",
  "a quiet dome near the observatory steps"] as const;
const FAMILY = ["a grandmother who still wins every argument kindly",
  "twin siblings who finish each other's sentences and quests",
  "a found family of sky-couriers who adopted them mid-storm",
  "a parent who left a map instead of a goodbye",
  "a companion creature who chose them, not the other way round",
  "an estranged sibling in the rival district",
  "a child who asks the questions adults stopped asking",
  "a whole street that treats them as everyone's cousin"] as const;
const SECRETS = ["they have been quietly fixing the custom everyone thinks works by itself",
  "the keepsake they guard is a copy; the original was given away to save someone",
  "they wrote the anonymous clue notes the district argues about",
  "they once failed the planet's big test and the keeper covered for them",
  "their family name is carved on the wall of helpers under a different spelling",
  "they can hear the planet's core dreaming, and it has been asking for help",
  "the rival they feud with in public is their secret best friend",
  "they keep a second journal: the honest one, meant for whoever comes next"] as const;
const MOTIVATIONS = ["to keep a promise made to a grandmother",
  "to prove the district wrong, kindly",
  "to earn a name on the wall of helpers",
  "to protect a secret that protects everyone",
  "to finish the map their parent started",
  "to be forgiven by one specific citizen",
  "to make the festival belong to everybody again",
  "to hear the planet's oldest song completed once"] as const;
const FLAWS = ["helps everyone except themselves, then resents it quietly",
  "tells the truth like a dropped drum — right, but loud",
  "collects second chances and spends none",
  "would rather be mysterious than understood",
  "keeps score in kindness and hates that they do",
  "runs toward storms and away from apologies",
  "trusts maps more than people, including their own heart",
  "jokes exactly when the moment needs honesty"] as const;
const GROWTH = ["learns to ask for help before the lantern goes out",
  "discovers the kind lie and the brave truth can be told in the right order",
  "spends their saved second chance on a rival",
  "lets the smallest citizen lead the parade — and follows, gladly",
  "burns the scorecard and keeps the friendships",
  "apologizes first, in public, with the whole district watching",
  "redraws the map with the people who live on it",
  "tells the joke, then tells the truth right after"] as const;
const TWISTS = ["the person they have been protecting has been protecting them back, longer",
  "the family story is true — but the hero and villain in it are swapped",
  "the keepsake works only when given away, and they finally know to whom",
  "their secret journal has a new page in handwriting they almost recognize",
  "the rival's big scheme was a rescue plan wearing a villain costume",
  "the custom they broke was invented by their own ancestor — to be broken kindly",
  "the planet has been answering their questions through other citizens all along",
  "the ending they rehearsed is wrong; the real one needs them to stay, not leave"] as const;
const ENDINGS = ["a name added to the wall of helpers, spelled their way at last",
  "a shared table where both districts finally sit down together",
  "the lantern relit by many hands, theirs among them, no longer alone",
  "a new custom written together and read aloud at the festival",
  "forgiveness delivered at moonrise, awkward and real and enough",
  "the map finished — with a blank edge labelled 'for whoever comes next'",
  "a song completed by the whole street, verse by verse",
  "a door that appears once a season, opened together, on purpose"] as const;
const EMOTIONS = ["hopeful", "mischievous", "tender", "determined",
  "wonder-struck", "sheepish", "brave", "joyful", "thoughtful",
  "relieved"] as const;
const PLACES = ["Lantern Market", "the observatory steps", "Canal Row",
  "the festival green", "Portal Dock", "the whispering library",
  "Sky-Tram Ribbon", "the keeper's garden", "Mirror Harbor",
  "the old clock tower", "Ember Alley", "the crystal arcade",
  "Moonberry Terrace", "the shipwright yard", "Story Tree Plaza",
  "the night bazaar", "Kite Hill", "Bell Chorus Steps",
  "the recipe archive", "Aurora Picnic Field"] as const;
const OBJECTS = ["a brass key that fits no lock here",
  "a letter sealed with moon-wax", "a clock that chimes thirteen",
  "a map with one extra street", "a festival mask that hums",
  "a jar of bottled dawn", "a compass that points at kindness",
  "a seed from the first story tree", "a ticket stamped for yesterday",
  "a mirror that shows the room behind the room",
  "a bell with no clapper that still rings",
  "a recipe written in constellation ink"] as const;
const FACTIONS = ["the Lantern Guild", "the Festival Route Council",
  "the Archive Moth-Keepers", "the Sky-Lane Couriers",
  "the Garden Wardens", "the Night Bazaar Compact",
  "the Portal Registrars", "the Story-Tree Pruners",
  "the Harbor Bell Ringers", "the Clockmakers' Circle",
  "the Companion Creature Society", "the Recipe Keepers"] as const;
const QUEST_VERBS = ["rescue", "escort", "investigate", "repair",
  "deliver", "teach", "race", "defend", "negotiate", "craft",
  "catalog", "reunite"] as const;

export interface InsideArc {
  role: string; name: string; job: string; home: string;
  backstory: string; secret: string; motivation: string; flaw: string;
  growth: string; family: string; relationship: string;
  personalQuest: string[]; twist: string; ending: string;
  dialogueOpener: string; emotion: string; chapterTwoHook: string;
}
export interface InsideStories {
  planetId: string; title: string; logline: string;
  mainPlot: { acts: string[]; note: string };
  sideQuests: { title: string; giver: string; beats: string[];
                reward: string }[];
  featuredInside: InsideArc[];
  citizenInside: InsideArc[];
  factionPlot: { faction: string; inside: string; quest: string;
                 twist: string };
  villainInside: InsideArc;
  keeperArc: InsideArc;
  companionArc: InsideArc;
  historyLore: { founding: string; mystery: string;
                 timeline: string[]; clues: string[];
                 choices: string[]; consequences: string[] };
  journal: string[]; timeline: string[]; spoilerNote: string;
  coverage: { formula: string; arcs: number; citizenSamples: number;
              miniQuestChains: number };
  wordCount: number; fingerprint: string; signature: string;
  creditsNote: string;
}

function personName(r: () => number): string {
  return `${pick(r, FIRST)} ${pick(r, LAST)}`;
}

function makeArc(r: () => number, role: string, planet: string,
                 place: string, object: string): InsideArc {
  const name = personName(r);
  const job = pick(r, JOBS);
  const home = pick(r, HOMES);
  const family = pick(r, FAMILY);
  const secret = pick(r, SECRETS);
  const verb = pick(r, QUEST_VERBS);
  const place2 = pick(r, PLACES);
  return {
    role, name, job, home,
    backstory: `${name}, ${job} of ${planet}, lives in ${home}. ` +
      `Years ago at ${place} they made a choice the district still ` +
      `talks about in two different versions — and both versions ` +
      `leave out the part where ${object} changed hands. Their ` +
      `inside story is the one the main plot keeps walking past.`,
    secret: cap(secret) + ".",
    motivation: cap(pick(r, MOTIVATIONS)) + ".",
    flaw: cap(pick(r, FLAWS)) + ".",
    growth: cap(pick(r, GROWTH)) + ".",
    family: cap(family) + ".",
    relationship: `Tied to the keeper, the rival and one citizen ` +
      `teacher by debts of kindness nobody will write down; your ` +
      `choices in their personal quest change who trusts you at ` +
      `${place2} before the climax.`,
    personalQuest: [
      `Chapter one — ${verb} at ${place}: ${name} asks for help ` +
        `they would never ask for in public (quest objective + ` +
        `checkpoint shrine + story clue).`,
      `Chapter two — the secret surfaces at ${place2}; choose who ` +
        `hears it first, because the order changes the ending.`,
      `Chapter three — face the consequence together before the ` +
        `festival; reward is a keepsake, a skill lesson or a ` +
        `companion trick, never pay-to-win power.`,
    ],
    twist: cap(pick(r, TWISTS)) + ".",
    ending: cap(pick(r, ENDINGS)) + ".",
    dialogueOpener: `"You came back to ${place}. Good. Then you ` +
      `already know the story everyone tells is missing a person. ` +
      `Sit — talk with me speech-to-speech, and I will tell you ` +
      `the inside of it."`,
    emotion: pick(r, EMOTIONS),
    chapterTwoHook: `After their mini-quest, ${name} leaves a note ` +
      `pinned at ${place2}: "Chapter two starts when the moons ` +
      `agree. Bring ${object} — and bring a friend if you like."`,
  };
}

export function insideStories(p: PlanetVisualInput): InsideStories {
  const planet = p.name ?? "this planet";
  const genre = p.genre ?? "wonder";
  const r = rng(`${p.id}|inside-stories-v38`);
  const place = pick(r, PLACES);
  const object = pick(r, OBJECTS);
  const faction = pick(r, FACTIONS);
  const flavor = p.cartoon_family
    ? "bright cartoon chaos where every gag is secretly a clue"
    : p.horror_family
      ? "fog-thick, whisper-quiet dread, scary by atmosphere, never gore"
      : p.cls === "game"
        ? "zone-by-zone epic questing with guardian gates and shortcuts"
        : p.cls === "movie"
          ? "scene-by-scene, as if the planet itself is being filmed"
          : p.cls === "tv"
            ? "episode-by-episode, a season mystery under the weekly story"
            : "task-by-task creation, remix and publish, with a story around the tool";
  const roles = ["Keeper", "Rival / Villain", "Citizen Teacher",
    "Companion Guide", "Faction Voice"];
  const featuredInside = roles.map((role) =>
    makeArc(r, role, planet, place, object));
  const citizenInside = Array.from({ length: 6 }, (_, i) =>
    makeArc(r, `Citizen ${i + 1}`, planet, pick(r, PLACES),
            pick(r, OBJECTS)));
  const sideQuests = pickDistinct(r, QUEST_VERBS, 3).map((verb, i) => ({
    title: `${cap(verb)} at ${pick(r, PLACES)}`,
    giver: featuredInside[i % featuredInside.length].name,
    beats: [
      `A small trouble at ${pick(r, PLACES)} turns out to be one ` +
        `thread of ${planet}'s main mystery (${genre}, ${flavor}).`,
      `Help a citizen whose inside story you can unlock by ` +
        `listening first; the fast solution and the kind solution ` +
        `are different, and both are remembered.`,
      `A twist reframes the trouble: ${pick(r, TWISTS)}.`,
      `Finish at a checkpoint shrine; the district changes one ` +
        `small visible thing because you were here.`,
    ],
    reward: ["story clue + keepsake loot", "skill lesson + emblem spark",
             "companion gear + journal page"][i % 3],
  }));
  const historyLore = {
    founding: `${planet} was founded around ${place} when the first ` +
      `citizens agreed on one kindness law and wrote it where ` +
      `everyone could argue with it. ${cap(faction)} still keeps ` +
      `the original draft — with crossings-out.`,
    mystery: `Nobody agrees why ${object} exists, why one street ` +
      `appears on old maps, or who rings the bell on the night ` +
      `nobody admits to. The inside stories each hold one true ` +
      `piece; together they change the main plot's ending.`,
    timeline: [
      `Founding: the kindness law is carved at ${place}.`,
      `First festival: ${faction} and its rivals share one parade route.`,
      `The quiet year: a custom stops working and nobody says so.`,
      `The keeper's bargain: a secret is traded for the planet's safety.`,
      `Now: you arrive, and every inside story starts moving again.`,
    ],
    clues: [
      `Clue in the keeper's journal margins (chapter 2 setup).`,
      `Clue in a citizen's keepsake inscription (side-quest payoff).`,
      `Clue in the faction archive's second page (midpoint turn).`,
      `Three Hidden Moons echo: a constellation riddle, never a location.`,
    ],
    choices: [
      "Tell the truth in the plaza and take the weather that follows.",
      "Protect one citizen's secret and carry the cost yourself.",
      "Share the prize with rivals before anyone wins it.",
      "Build a new custom together instead of restoring the old one.",
    ],
    consequences: [
      "Districts remember: prices, greetings and quest givers shift.",
      "Companion and keeper trust changes which endings unlock.",
      "Journal/timeline entries record your version as canon here.",
      "No choice locks the core app/tool — story never gates the tool.",
    ],
  };
  const mainPlot = {
    acts: [
      `Act I — Arrival at ${place}: the core of ${planet} works, ` +
        `but something beloved has quietly stopped working (${genre}; ${flavor}).`,
      `Act II — Inside stories: keeper, rival, teacher, companion ` +
        `guide, faction voice and citizens each reveal one true ` +
        `piece; side quests and mini-games route into their chains.`,
      `Act III — Twists and turns: secrets surface in an order you ` +
        `choose; the villain's inside story reframes the conflict; ` +
        `checkpoint shrines hold your place.`,
      `Act IV — Choice, climax quest and resolution: a kind ending ` +
        `is always reachable; epilogue + sequel hook + Three ` +
        `Hidden Moons echo (clue only, locations never revealed).`,
    ],
    note: "12-chapter main storyline (v37) + these inside arcs: " +
      "every featured character and sampled citizen has their own " +
      "backstory, secret, personal quest chain, twist and ending.",
  };
  const factionPlot = {
    faction,
    inside: `${cap(faction)} looks united in public and is quietly ` +
      `split over ${object}: the old guard wants the custom kept, ` +
      `the young guard wants it understood. Their inside plot ` +
      `runs under every district quest on ${planet}.`,
    quest: `Faction quest: carry messages between both guards ` +
      `without carrying lies; diplomacy, crafting or a mini-game ` +
      `duel can settle the vote (party co-op friendly).`,
    twist: cap(pick(r, TWISTS)) + ".",
  };
  const journal = [
    `Journal: arrived on ${planet}; ${place} is where stories start.`,
    `Journal: ${featuredInside[0].name} (keeper) is hiding kindness, not treasure.`,
    `Journal: ${featuredInside[1].name} (rival) frightened, not evil — verify.`,
    `Journal: citizens' chapter-two hooks pinned at ${pick(r, PLACES)}.`,
    `Journal: Three Hidden Moons echo noted. Locations stay hidden.`,
  ];
  const timeline = [
    "Prologue → inciting incident → first quest",
    "Inside stories open (featured + citizens)",
    "Midpoint twist → betrayal/alliance turn",
    "Darkest moment → choice/consequence",
    "Climax quest → resolution → epilogue/sequel hook",
  ];
  const body = JSON.stringify({ mainPlot, sideQuests, featuredInside,
    citizenInside, factionPlot, historyLore, journal });
  const wordCount = body.split(/\s+/).length;
  const fingerprint = hash(`${p.id}|${body}`).toString(16).padStart(8, "0");
  return {
    planetId: p.id,
    title: `Inside ${planet}: the stories under the story`,
    logline: `On ${planet} (${genre}), the main quest is only the ` +
      `surface — keeper, rival, citizens and ${faction} each carry ` +
      `an inside story, and ${object} connects them all.`,
    mainPlot, sideQuests, featuredInside, citizenInside, factionPlot,
    villainInside: featuredInside[1],
    keeperArc: featuredInside[0],
    companionArc: featuredInside[3],
    historyLore, journal, timeline,
    spoilerNote: "Spoiler control: secrets/twists/endings stay " +
      "hidden until you tap reveal; journal shows only what you " +
      "have earned. Reading previews is free.",
    coverage: {
      formula: "Seeded by planet id/class/genre/cartoon/horror — " +
        "reaches every base ID range (app-tool/movie/game/tv), " +
        "flagships and homeworlds; generated combinations + " +
        "handcrafted flagships, not hand-authored millions.",
      arcs: featuredInside.length + citizenInside.length + 1,
      citizenSamples: citizenInside.length,
      miniQuestChains: citizenInside.length + sideQuests.length,
    },
    wordCount,
    fingerprint,
    signature: `inside-v38-${fingerprint}-${hash(p.id).toString(16)}`,
    creditsNote: "Preview/logline/journal free; playing chapters, " +
      "side/mini quests, personal quest chains and talking " +
      "speech-to-speech costs credits shown first, charged only " +
      "on success; earned loot/checkpoint resume included; owner " +
      "James always 0/unlimited; Credit Pack Store on every " +
      "planet; packs never raise allowance; no refunds.",
  };
}

export const INSIDE_STORIES_COUNTS = {
  basePlanets: 1000153,
  featuredArcsPerPlanet: 5,
  citizenSamplesPerPlanet: 6,
  sideQuestArcsPerPlanet: 3,
  miniQuestChainsPerPlanet: 9,
  mainChaptersWithV37: 12,
  note: "Formula coverage across every class/range/genre/cartoon/" +
    "horror/flagship/homeworld; sampled + boundary audit; seeded " +
    "generated + handcrafted flagships, exact 1,000,153 base.",
} as const;
