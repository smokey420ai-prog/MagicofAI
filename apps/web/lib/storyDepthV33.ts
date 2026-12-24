/* Story Depth (v33, Dec 24, 2026 — James direction: "increase
 * stories, make stories longer, increase little stories for side
 * quests… every planet has a different story line").
 *
 * Deterministic seeded LONGER story package for every planet:
 *  - Main storyline: 8 chapters (prologue → setup → rising trouble
 *    → midpoint twist → the choice → climax → resolution →
 *    epilogue), each chapter two composed sentences, class-flavored
 *    (cartoon episode arc, horror chapters, epic game zones, movie
 *    scenes, TV season, app task arc).
 *  - Side quest little story: 5 beats, parallel citizen chapter
 *    with dialogue, choice and consequence.
 *  - Citizen mini-quest stories: 3 sampled citizens, 4 beats each
 *    (home/family/job → trouble → your help → chapter-two hook).
 *  - Emergent encounter + rival/villain arc (diplomacy rewarded).
 *  - HD fine-detail lines (materials, lighting, texture, micro-props)
 *    for the scene, seeded per planet.
 * Every planet's combination is fingerprinted; sampled audits in
 * the v33/v34 delta prove uniqueness and consecutive difference.
 * Generated seeded story combinations + handcrafted flagships —
 * never claimed hand-authored per planet. Reading the story
 * preview is free; playing quests/mini-quests/talking costs
 * credits shown first, charged only on success, owner James 0. */
import type { PlanetVisualInput } from "@/lib/planetVisuals";

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed: string) {
  let a = hash(seed) || 1;
  return () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return ((a >>> 0) % 100000) / 100000; };
}
const pick = <T,>(r: () => number, arr: readonly T[]): T =>
  arr[Math.floor(r() * arr.length) % arr.length];

export interface StoryChapter { title: string; body: string }
export interface StoryDepth {
  arcLabel: string;
  mainChapters: StoryChapter[];
  sideStory: { title: string; beats: string[] };
  citizenStories: { citizen: string; beats: string[] }[];
  emergent: string;
  rivalArc: string[];
  moonEcho: string;
  hdDetail: string[];
  fingerprint: string;
  signature: string;
  creditsNote: string;
}

const PLACES = ["Lantern Market", "the observatory steps", "Canal Row", "the festival green",
  "Portal Dock", "the whispering library", "Sky-Tram Ribbon", "the keeper's garden",
  "Mirror Harbor", "the old clock tower", "Ember Alley", "the crystal arcade",
  "Moonberry Terrace", "the shipwright yard", "Story Tree Plaza", "the night bazaar"] as const;
const KEEPERS = ["the Lantern Keeper", "an old mapmaker", "the festival caller", "a retired sky-captain",
  "the garden warden", "a clockmaker with thirteen clocks", "the harbor bell-ringer",
  "a story-tree pruner", "the portal registrar", "a moonberry grower", "the archive moth-keeper",
  "a one-eyed telescope polisher", "the parade route planner", "a whisper librarian"] as const;
const OBJECTS = ["a brass key that fits no lock here", "a letter sealed with moon-wax",
  "a clock that chimes thirteen", "a map with one extra street", "a festival mask that hums",
  "a jar of bottled dawn", "a compass that points at kindness", "a seed from the first story tree",
  "a ticket stamped for yesterday", "a mirror that shows the room behind the room",
  "a bell with no clapper that still rings", "a recipe written in constellation ink",
  "a tiny door set into a garden wall", "a song nobody remembers learning"] as const;
const TROUBLES = ["the celebration will fail without one missing piece",
  "two guilds claim the same treasure and both are half right",
  "the old law and the kind choice disagree in public",
  "a shadow echo has started copying everyone's mistakes",
  "the beacon went dark the night the storm turned toward home",
  "every clue points to a different citizen, and every citizen is telling the truth",
  "the planet's core has begun dreaming out loud through the wells",
  "the tide brought back something lost years ago, changed",
  "the festival route was redrawn by a hand nobody recognizes",
  "a beloved custom quietly stopped working and nobody said so",
  "the rival everyone blames is frightened, not evil",
  "the prize changes whoever holds it, slowly and kindly and wrong",
  "a whole district woke up remembering a day that never happened",
  "the keeper of the custom vanished, leaving only a warm teapot"] as const;
const TWISTS = ["the missing piece was hidden by the person who reported it missing, to protect it",
  "the extra street on the map exists, but only for people carrying somebody else's burden",
  "the shadow echo is a young citizen practicing courage in secret",
  "the old law was written for a storm that already passed, and the keeper knew",
  "the treasure is worthless until it is given away in front of witnesses",
  "the villain's bargain is fair — the price is a memory you were going to lose anyway",
  "the beacon is not broken; it is listening for a voice that has not arrived yet",
  "the festival mask chose its wearer, and it chose the shyest citizen on the planet",
  "the lost thing came back carrying a message from the far side of the district",
  "the dream leaking from the core is a warning, and also an invitation",
  "the two guilds were founded by the same grandmother, who left a tie-breaker riddle",
  "the door in the garden wall opens onto the same garden, one kinder season later",
  "the song nobody remembers learning is the planet's first lullaby, and the core hums it back",
  "the citizen everyone suspected has been quietly fixing the problem every night"] as const;
const CHOICES = ["tell the truth in the plaza and take the weather that follows",
  "protect the keeper's secret and carry the cost yourself",
  "share the prize with your rivals before anyone wins it",
  "trade a memory for the key, choosing which memory carefully",
  "let the smallest citizen decide, and abide by it in public",
  "build a new custom together instead of restoring the old one",
  "forgive the rival first and see what changes",
  "race the storm along the sky-lanes with the beacon crew",
  "sing the old song wrong on purpose so a new verse can exist",
  "open the door together, every district's hand on the handle",
  "wait for moonrise and let the planet answer in its own time",
  "give the treasure to the museum and the story to everyone",
  "ask the shadow echo its name before you judge it",
  "let the festival reroute itself and follow where it leads"] as const;
const CLIMAXES = ["a sparkle duel on the festival green, judged by grandmothers",
  "a chase across rooftops and portal lanes with the whole district shouting directions",
  "a riddle answered by the crowd one word at a time",
  "a mini-game played for the planet's heart, with citizens as living pieces",
  "a storm-night rescue lit by a thousand small ship lights",
  "a trial where kindness is entered as evidence and the echo testifies",
  "a dance-off with the shadow echo that ends in a duet",
  "a quiet conversation on the observatory steps that changes everything",
  "a constellation connected star by star from five district rooftops",
  "a door opening onto a dark room, and a friend holding the lantern",
  "a parade that reroutes itself home through every district that helped",
  "a beacon relit by citizens each bringing one small true thing",
  "a harbor-wide bell chorus answering the bell with no clapper",
  "the story tree blooming out of season while the core stops dreaming and listens"] as const;
const RESOLUTIONS = ["the custom is rewritten kinder, with the exception written in gold",
  "the rival becomes the new keeper, and the old keeper finally rests",
  "the treasure becomes a public garden where the extra street used to be",
  "the shadow echo gets a name, a job, and a very small hat",
  "the festival gains a new first song, and the shy citizen leads it",
  "the lost citizen comes home changed and is loved anyway",
  "the law learns an exception for mercy and the plaza applauds the footnote",
  "the beacon now answers to citizens, one voice at a time",
  "the mask becomes a museum piece with the wearer's name spelled right",
  "the map loses its extra street and gains a garden instead",
  "the core wakes up humming the lullaby, and the wells run clear",
  "everyone keeps one small piece of the prize, and together it still works",
  "the two guilds merge their banners and argue happily ever after",
  "the tiny door stays, and now there is a bench beside it for waiting friends"] as const;
const EPILOGUES = ["Your journal keeps this planet's chapter; citizens greet you by the choice you made",
  "A chapter-two citizen mini-quest unlocks at the place where it ended",
  "The district you helped first sends a postcard to your ship every festival",
  "Somewhere in the archive, a margin note in your handwriting appears before you write it",
  "The keeper's teapot is warm again, and there is a cup with your name on it",
  "Children reenact the climax at recess, and you are always played by the tallest kid",
  "The parade route now passes your landing dock on purpose",
  "A new verse joins the planet's song, and travelers carry it to neighboring worlds",
  "The rival leaves a gift at your door each season, never signed, always useful",
  "Your companion is given a tiny honorary title and takes it very seriously",
  "The story tree grows one new branch shaped exactly like your ship",
  "Citizens who were strangers now share a table at the night bazaar because of that day",
  "The beacon blinks your name in light when your ship crosses the sky-lanes",
  "And in a dark place, inside a dark room, inside a dark place, something hidden turns in its sleep"] as const;
const SIDE_TITLES = ["The Citizen Who Counted Lanterns", "A Small Debt at the Night Bazaar",
  "The Apprentice's First Solo Flight", "Grandmother's Unfinished Map", "The Rival's Day Off",
  "A Letter Delivered Fifty Years Late", "The Garden Behind the Arcade", "Two Siblings, One Telescope",
  "The Baker Who Fed the Storm Crew", "A Secret Kept for the Festival", "The Moth-Keeper's Holiday",
  "The Smallest Citizen's Big Errand"] as const;
const SIDE_BEATS = [
  "It starts the same morning as your main quest, three streets away, with somebody nobody watches",
  "A small promise made years ago comes due at the worst possible hour",
  "They ask for your help with the part they cannot say out loud",
  "You choose between the fast way and the kind way, and the district notices which",
  "What they give you afterward is not payment — it is the missing context for the main story",
  "By festival night their little story and yours are the same story told from two balconies",
  "They confess the real reason over tea, and it reframes the rival entirely",
  "The errand takes you through a district the main quest never visits",
  "A keepsake changes hands twice and ends up exactly where it belongs",
  "Their family gathers, argues, laughs, and decides together because you stayed",
  "The last beat is quiet: a name added to a wall of helpers, spelled carefully",
  "Next season, they will be the one who helps a stranger the same way"] as const;
const CITIZEN_JOBS = ["lantern lighter", "sky-tram conductor", "moonberry baker", "archive moth-keeper",
  "portal registrar", "garden warden", "shipwright's apprentice", "festival drummer",
  "canal ferryman", "story-tree pruner", "telescope polisher", "night-bazaar cook",
  "clockmaker's runner", "harbor bell-ringer"] as const;
const CITIZEN_TROUBLES = ["lost the tool their whole job depends on, the morning of the festival",
  "promised their grandmother a finished map and the last street will not sit still",
  "has been covering a coworker's shifts and is too proud to ask for rest",
  "found a door in their own home that was not there yesterday",
  "needs to apologize to a sibling before the parade, and keeps rehearsing wrong",
  "is training a shy companion creature for its first public performance",
  "keeps a secret kindness going for a neighbor who must never know",
  "wants to learn the skill this planet is famous for but fears looking foolish",
  "must deliver a fragile gift across five districts before moonrise",
  "heard the core dreaming through their well and wants a witness",
  "is deciding whether to leave for the sky-lanes or stay and inherit the shop",
  "found your name written in the archive margin, dated next year"] as const;
const CITIZEN_HELPS = ["You walk the route with them, and the district helps because you asked kindly",
  "A mini-game, a borrowed tool, and one honest conversation later, it is done",
  "Your companion fetches what pride would not let them request",
  "You teach the first step; they teach you the planet's skill in return",
  "The solution was in their family story all along — you just held the lantern",
  "Citizens you helped earlier show up unasked, and the errand becomes a parade",
  "You choose the slower, kinder path and the journal marks it in gold",
  "A riddle, a recipe, and a rooftop shortcut — in that order — save the day"] as const;
const CITIZEN_HOOKS = ["Chapter two: they invite you to the family table, and a new story starts",
  "Chapter two: the gift they give you hums near one particular district",
  "Chapter two: they are now teaching another citizen what you taught them",
  "Chapter two: the archive margin note gains a second line",
  "Chapter two: their sibling wants to meet the stranger from the story",
  "Chapter two: the tool you recovered has started pointing somewhere new",
  "Chapter two: a postcard arrives at your ship, postmarked from this street",
  "Chapter two: the shy creature performs, and looks for you in the crowd"] as const;
const FIRST = ["Astra", "Briar", "Cosmo", "Della", "Ember", "Fable", "Glimmer", "Halo",
  "Ivo", "Juniper", "Koda", "Luma", "Mica", "Nova", "Ondine", "Pippa", "Quill", "Runa",
  "Solace", "Tillo", "Uma", "Vesper", "Wren", "Yara", "Zephyr", "Alder", "Sable"] as const;
const LAST = ["Starwhistle", "Moonberry", "Galewind", "Petalforge", "Comettail", "Lanternwick",
  "Nebulane", "Orbitelle", "Crystalpine", "Dreamharbor", "Sparklemere", "Tidewalker",
  "Emberlyn", "Willowshade", "Prismvale", "Quillfeather"] as const;
const EMERGENT = ["A traveling merchant's sky-cart breaks down in the plaza; helping restocks a district shop",
  "Weather turns mid-quest and citizens improvise a lantern-lit detour you can join",
  "A lost companion creature follows your avatar until its citizen is found",
  "Two street performers challenge your companion to a friendly rhythm duel",
  "A sudden aurora stops the whole district; citizens share one wish each, aloud",
  "A delivery drone drops a parcel addressed to 'the kind stranger' — it is yours to route",
  "The night bazaar extends one extra hour because your party is still dancing",
  "A young citizen is live-drawing your quest as a comic and asks how it ends"] as const;
const RIVAL_ARCS = [
  ["They begin as the obstacle everyone warns you about", "Midway, you learn what they are protecting and why it frightens them", "Diplomacy, trickery, or a sparkle duel all work — kindness changes the epilogue most"],
  ["Their first scene steals the festival spotlight on purpose", "A citizen mini-quest reveals the debt they have been quietly repaying", "In the climax they must choose between winning and belonging"],
  ["They keep arriving one step before you, leaving polite notes", "The notes turn out to be warnings, not taunts", "Together you open what neither of you could open alone"],
  ["Everyone calls them the villain; their own citizens call them tired", "You find the room where they keep every apology they never sent", "The resolution gives them a job, a name-day, and a second chance"],
] as const;
const MOON_ECHOES = ["a constellation riddle copied into a festival program margin",
  "a citizen rumor that changes one word every retelling",
  "an echo fragment heard only inside the archive stairwell",
  "a memory shard the keeper lends but never gives",
  "a whisper at the harbor bell, timed between chimes",
  "a festival lyric with a verse nobody sings in public",
  "a ship-log entry dated before the planet was charted",
  "a dream image three citizens describe identically",
  "a carved token that is warm only in moonlight",
  "a map annotation in handwriting older than the map"] as const;
const HD_MATERIALS = ["brushed star-brass and frosted crystal", "warm cedar inlaid with comet glass",
  "matte ceramic tiles in deep nebula blue", "woven glow-fiber banners with hand-stitched constellations",
  "polished obsidian steps worn soft by generations", "copper pipework patinated teal at the joints",
  "translucent resin lanterns with visible filament stars", "carved moonstone with silver vein inlay",
  "layered paper-diorama facades with real shadow gaps", "iridescent shell mosaic that shifts with the hour"] as const;
const HD_LIGHTING = ["golden-hour rim light on every rooftop edge", "soft volumetric god-rays through portal mist",
  "cool moonlight fill against warm window practicals", "aurora wash rippling across wet stone",
  "lantern bounce light pooling under each arch", "crisp starlight with gentle nebula ambient occlusion",
  "festival string-light bokeh behind the plaza", "dawn gradient sky with a visible terminator on the ring"] as const;
const HD_MICRO = ["tiny painted shop signs, each one different", "window boxes with species-true flora per district",
  "puddle reflections of the portal ring after rain", "handwritten chalk menus that change with the day seed",
  "rooftop gardens, laundry lines, and one telescope per street", "engraved district crests on every drain cover",
  "companion-creature paw prints in the path dust", "mural layers where old festivals show through new paint",
  "clock faces all set to slightly different local times", "market stalls with stacked, labeled, countable goods"] as const;
const HD_TEXTURE = ["fine grain stone with moss only on the north faces", "brushed metal hull panels with rivet rows and stenciled registry marks",
  "soft fabric weave visible on banners at close zoom", "water with layered ripple normals and foam at the canal gates",
  "cloud decks with silver linings and shadowed bellies", "crystal facets refracting district colors",
  "wood grain following the curve of each beam", "sand and star-dust sparkle in the path aggregate"] as const;

function arcLabel(p: PlanetVisualInput): string {
  if (p.cartoon_family) return "Cartoon episode arc — pilot, gags with heart, season finale";
  if (p.horror_family) return "Horror chapters — opt-in intensity, reduced-scares and instant exit always";
  switch (p.cls) {
    case "game": return "Epic game arc — zones, boss gates, companion squad, no pay-to-win";
    case "movie": return "Movie scene arc — opening shot to final parade";
    case "tv": return "TV season arc — pilot, episodes, finale";
    default: return "App task arc — first result, remix, publish, and the story around it";
  }
}

export function storyDepth(p: PlanetVisualInput): StoryDepth {
  const name = p.name ?? "this planet";
  const genre = p.genre ?? "wonder";
  const r = rng(`${p.id}|story-depth-v33`);
  const place = pick(r, PLACES), place2 = pick(r, PLACES);
  const keeper = pick(r, KEEPERS), object = pick(r, OBJECTS);
  const trouble = pick(r, TROUBLES), twist = pick(r, TWISTS);
  const choice = pick(r, CHOICES), climax = pick(r, CLIMAXES);
  const resolution = pick(r, RESOLUTIONS), epilogue = pick(r, EPILOGUES);
  const flavor = p.cartoon_family ? "bright, funny, and family-safe, with a joke that turns into the clue"
    : p.horror_family ? "fog-thick and whisper-quiet, scary by atmosphere, never gore"
    : p.cls === "game" ? "zone by zone, each district a level with its own boss gate and shortcut"
    : p.cls === "movie" ? "scene by scene, as if the planet itself is being filmed"
    : p.cls === "tv" ? "episode by episode, with a season mystery under the weekly story"
    : "task by task, the core tool first and the story woven around real results";

  const mainChapters: StoryChapter[] = [
    { title: "Prologue — The Planet Before You",
      body: `Long before your ship crossed the portal ring, ${name} had a custom everyone trusted and a ${genre} heart everyone could hear at ${place}. ${keeper[0].toUpperCase() + keeper.slice(1)} kept the custom the way grandparents keep recipes — by memory, by love, and by one rule nobody wrote down.` },
    { title: "Chapter 1 — Arrival and the Object",
      body: `You arrive to find ${object} waiting where no one admits to leaving it. Citizens pretend not to stare; your companion does not pretend at all, and ${keeper} asks the question the whole story hangs on: "Did it choose you, or did you choose it?"` },
    { title: "Chapter 2 — Rising Trouble",
      body: `By the second bell it is plain: ${trouble}. Districts take sides at ${place2}, the quest board fills with citizen mini-quests that all rhyme with the same problem, and the core of this planet — its tool, its craft, its stage — becomes the way you investigate.` },
    { title: "Chapter 3 — What the Citizens Knew",
      body: `Every citizen you help adds one true sentence to the story, and no two sentences match. A mini-quest here reveals a shortcut; a side story there reveals a motive; together they redraw the map of who to trust, told ${flavor}.` },
    { title: "Chapter 4 — The Midpoint Twist",
      body: `Halfway through, the story turns: ${twist}. The rival you have been chasing, the keeper you have been protecting, and the object you have been carrying all change meaning at once, and the journal rewrites its own earlier pages.` },
    { title: "Chapter 5 — The Choice",
      body: `There is no version where nobody pays anything, so you must choose: ${choice}. Choices change reputation, citizen friendships, district routes and the epilogue you will actually get — diplomacy and kindness paths are always rewarded, never taxed.` },
    { title: "Chapter 6 — Climax",
      body: `It comes to a head in ${climax}. Every district you helped sends somebody; every citizen mini-quest you finished becomes a hand on the rope, a voice in the chorus, or a lantern in the line.` },
    { title: "Chapter 7 — Resolution and Epilogue",
      body: `In the end, ${resolution}. ${epilogue} — and threaded through it all, one Three Hidden Moons echo points onward to another planet's story, never to the hiding place itself.` },
  ];

  const sideBeats: string[] = [];
  const usedSide = new Set<number>();
  while (sideBeats.length < 5) {
    const i = Math.floor(r() * SIDE_BEATS.length) % SIDE_BEATS.length;
    if (!usedSide.has(i)) { usedSide.add(i); sideBeats.push(SIDE_BEATS[i]); }
  }
  const citizenStories = [0, 1, 2].map((k) => {
    const cr = rng(`${p.id}|citizen-story-v33|${k}`);
    const citizen = `${pick(cr, FIRST)} ${pick(cr, LAST)}, ${pick(cr, CITIZEN_JOBS)}`;
    return {
      citizen,
      beats: [
        `At home near ${pick(cr, PLACES)}, ${citizen.split(",")[0]} ${pick(cr, CITIZEN_TROUBLES)}.`,
        `They tell you the whole of it only after you notice the small thing everyone else walked past.`,
        `${pick(cr, CITIZEN_HELPS)}.`,
        `${pick(cr, CITIZEN_HOOKS)}.`,
      ],
    };
  });

  const hdDetail = [
    `Materials: ${pick(r, HD_MATERIALS)}, consistent from plaza to rooftop.`,
    `Lighting: ${pick(r, HD_LIGHTING)}; reduced-motion and data-saver keep the same composition, calmer.`,
    `Micro-detail: ${pick(r, HD_MICRO)}.`,
    `Texture: ${pick(r, HD_TEXTURE)}.`,
    `Depth: foreground props, midground lit windows, parallax ridge and sky layers move at different rates; far crowds are summarized, near citizens keep full living faces.`,
    `Characters and citizens: distinct faces, hair, outfits, accessories and signature effects per seed; blink, breathe, gaze and lip-sync while talking.`,
  ];

  const signature = [place, keeper, object, trouble, twist, choice, climax, resolution]
    .map((s) => s.slice(0, 18)).join(" · ");
  const fingerprint = `story-${hash(`${p.id}|${signature}`).toString(16).padStart(8, "0")}`;

  return {
    arcLabel: arcLabel(p),
    mainChapters,
    sideStory: { title: pick(r, SIDE_TITLES), beats: sideBeats },
    citizenStories,
    emergent: pick(r, EMERGENT),
    rivalArc: [...pick(r, RIVAL_ARCS)],
    moonEcho: `This planet's echo is ${pick(r, MOON_ECHOES)} — it points onward to another world's story, never to where a Hidden Moon sleeps. Progressive free hints, accessibility alternatives, no pay-to-win.`,
    hdDetail,
    fingerprint,
    signature,
    creditsNote:
      "Reading this story preview is free. Playing the main quest, side quest, citizen mini-quests, mini-games and talking to characters costs credits — cost shown before each action, charged only on real success, higher tiers pay less (minimum 1), owner James always free. Insufficient credits opens this planet's Credit Pack Store; packs refill credits only and never raise planet allowance. All sales final, no refunds; failed actions are not charged.",
  };
}
