/* Stories Everywhere (v37, Dec 24, 2026 — James: "Keep adding
 * stories to every planet and improving the characters and
 * storylines on every single planet make sure every planet has
 * their own special story and different story on each planet and
 * themes. and make sure every story has their own twist and turns
 * and quest along the way. and many games along the way they can
 * do too. and many quest. they can do also.").
 *
 * Deterministic seeded STORY GENOME for every one of the exact
 * 1,000,153 base planets (+ James-published additions):
 *  - Unique special story + theme per planet: motif, tone, secret,
 *    faction, festival, object, keeper, rival — fitted to class,
 *    genre, cartoon/horror family, species homeworld/mix and the
 *    coined planet theme from v36. Title + logline + premise.
 *  - 12-chapter main storyline (prologue → inciting incident →
 *    first quest → rising complications → character revelation →
 *    midpoint twist → betrayal/alliance turn → darkest moment →
 *    choice/consequence branch → climax quest → resolution →
 *    epilogue + sequel hook / Three Hidden Moons echo), deeper
 *    than the v34 8-chapter arc, each chapter with its own quest
 *    objective, checkpoint and reward note.
 *  - FOUR twists/turns per planet from 14 seeded twist types
 *    (identity reveal, object truth, ally secret, villain motive,
 *    time/portal, swapped roles, false prophecy, hidden district,
 *    family connection, moral choice, comic reversal, horror
 *    revelation, cartoon gag payoff, keeper's bargain), each with
 *    a setup clue planted early and a payoff — coherent, auditable.
 *  - MANY quests along the way: 12 main-chain objectives, 3
 *    side-quest story arcs (4 beats each), 3 citizen mini-quest
 *    chains with chapter-two hooks, faction/guild quest,
 *    exploration/collectible quest, daily + weekly event quests —
 *    objective types span rescue, escort, mystery, puzzle, race,
 *    defense, diplomacy, crafting, teaching, creature care,
 *    research, festival, tournament, boss and more.
 *  - MANY games along the way: 6 story-integrated mini-games per
 *    planet drawn from a 24-engine catalog (puzzle, race, rhythm,
 *    memory, hidden object, tower-defense lite, card/dice
 *    family-safe with no gambling, platform slice, cartoon
 *    shooter, crafting, cooking, potion, spaceship, sports,
 *    trivia, word, drawing, music, stealth, boss pattern,
 *    fishing, gardening, building, dance), Gentle→Mythic
 *    difficulty, accessibility alternative on every game.
 *  - Character improvement: 5 cast arcs (keeper, rival, citizen
 *    teacher, companion guide, faction voice) with motivation,
 *    flaw, growth, relationship web, dialogue opener for
 *    speech-to-speech, living-face emotion per story beat, and
 *    species/clothing/emblem continuity from v36.
 *  - Story journal/map/timeline entries, chapter replay +
 *    checkpoint resume notes, spoiler control, content labels.
 *
 * HONEST: generated seeded story combinations + handcrafted
 * flagship arcs — never claimed hand-authored per planet. Choice
 * consequences persist on-device with the existing progress store;
 * account sync only where the existing sync bridge already covers
 * it. Preview/logline reading is free; playing chapters, quests,
 * games and talking costs credits shown first, charged only on
 * success; earned loot/checkpoint resume included; owner James
 * always 0/unlimited; Credit Pack Store on every planet; packs
 * never raise allowance; no refunds. Original stories, names and
 * characters — genre archetypes transformed, no copied plots,
 * scenes, dialogue or franchise storylines. */
import type { PlanetVisualInput } from "@/lib/planetVisuals";
import {
  citizenSpecies, planetSpeciesMix, planetTheme,
  type SpeciesPlanetInput,
} from "@/lib/speciesV36";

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
function pickDistinct<T>(r: () => number, arr: readonly T[], n: number): T[] {
  const idx = arr.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1)) % (i + 1);
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx.slice(0, Math.min(n, arr.length)).map((i) => arr[i]);
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------------- genome vocabulary (all original) ---------------- */

const MOTIFS = ["a lantern that must never go out", "a song with a missing verse",
  "a door that appears once a season", "a festival that moves one street every year",
  "a garden planted from a traveler's pockets", "a clock that keeps two kinds of time",
  "a harbor bell rung for ships that have not left yet", "a map redrawn by moonlight",
  "a recipe nobody is allowed to finish alone", "a bridge built from promises",
  "a library where books reshelve themselves by mood", "a parade route older than the city",
  "a well that echoes tomorrow", "a kite festival judged by the wind",
  "a market stall that sells only second chances", "a lighthouse for lost stories",
  "a orchard where each tree remembers one citizen", "a train that stops at feelings, not stations",
  "a museum of almosts", "a fountain that grants small, specific wishes",
  "a wall of helper names carved by hand", "a bakery that rises with the tide",
  "a observatory that watches the planet instead of the sky", "a river that flows uphill on festival days"] as const;
const TONES = ["warm and wonder-struck", "mischievous with a tender core",
  "epic and windswept", "cozy mystery with a heartbeat", "bright cartoon chaos with real feelings",
  "foggy, hushed and brave", "swashbuckling and kind", "dreamy and musical",
  "noir-soft, lamplit and hopeful", "cosmic and awe-filled", "rustic festival joy",
  "gentle spooky, never cruel", "heroic team-up energy", "quiet slice-of-life that turns epic",
  "riddle-box clever", "stormy and redemptive"] as const;
const SECRETS = ["the custom everyone trusts was invented to hide a kindness",
  "the founding hero asked to be forgotten on purpose", "the planet's core is younger than its oldest citizen",
  "two districts were one family until a parade-route argument", "the forbidden district is a nursery, not a prison",
  "the villain's taxes have been quietly funding the orphanage roof", "the prophecy has a second page, used as a bookmark",
  "the festival mask is older than the festival", "the keeper's rulebook has one page in a child's handwriting",
  "the treasure map is a seating chart for a reunion", "the monster in the story is the planet's first citizen",
  "the locked tower holds everybody's lost umbrellas and one real secret",
  "the rival guilds share one grandmother and one recipe", "the beacon answers only to voices that have apologized",
  "the storm everyone fears is carrying seeds home", "the echo in the well is the planet practicing your name"] as const;
const FACTIONS = ["the Lantern Guild", "the Festival Route Council", "the Archive Moth-Keepers",
  "the Sky-Lane Couriers", "the Garden Wardens", "the Night Bazaar Compact",
  "the Portal Registrars", "the Story-Tree Pruners", "the Harbor Bell Ringers",
  "the Clockmakers' Circle", "the Companion Creature Society", "the Recipe Keepers",
  "the Mapmakers' Table", "the Parade Marshals", "the Well-Echo Listeners",
  "the Second-Chance Stallholders"] as const;
const FESTIVALS = ["the Festival of Returning Light", "Moonberry Week", "the Parade of Small Courages",
  "Lantern Drift Night", "the First Song Festival", "Kite-and-Comet Day",
  "the Night Bazaar's Longest Hour", "Story-Tree Blooming", "the Harbor Bell Chorus",
  "Second-Chance Market Day", "the Aurora Picnic", "Recipe Swap Sunday",
  "the Door-Appears Fair", "Well-Echo Listening Night", "the Garden of Names Planting",
  "Clock-Thirteen Eve"] as const;
const OBJECTS = ["a brass key that fits no lock here", "a letter sealed with moon-wax",
  "a clock that chimes thirteen", "a map with one extra street", "a festival mask that hums",
  "a jar of bottled dawn", "a compass that points at kindness", "a seed from the first story tree",
  "a ticket stamped for yesterday", "a mirror that shows the room behind the room",
  "a bell with no clapper that still rings", "a recipe written in constellation ink",
  "a tiny door set into a garden wall", "a song nobody remembers learning",
  "a lantern with two flames, one for the road home", "a ribbon that ties itself to brave wrists",
  "a teapot that is always warm for the right guest", "a kite string tied to a cloud",
  "a library card with tomorrow's date", "a spoon that stirs memories into soup",
  "a umbrella that rains upward, politely", "a pocket watch counting down to a hug",
  "a chalk that draws doors that open once", "a drum whose beat the district walks to"] as const;
const PLACES = ["Lantern Market", "the observatory steps", "Canal Row", "the festival green",
  "Portal Dock", "the whispering library", "Sky-Tram Ribbon", "the keeper's garden",
  "Mirror Harbor", "the old clock tower", "Ember Alley", "the crystal arcade",
  "Moonberry Terrace", "the shipwright yard", "Story Tree Plaza", "the night bazaar",
  "the well-echo court", "Kite Hill", "the second-chance stall", "Bell Chorus Steps",
  "the recipe archive", "Parade Route Corner", "the tide bakery", "Aurora Picnic Field"] as const;
const KEEPER_ROLES = ["the Lantern Keeper", "an old mapmaker", "the festival caller",
  "a retired sky-captain", "the garden warden", "a clockmaker with thirteen clocks",
  "the harbor bell-ringer", "a story-tree pruner", "the portal registrar",
  "a moonberry grower", "the archive moth-keeper", "a one-eyed telescope polisher",
  "the parade route planner", "a whisper librarian", "the well-echo listener",
  "a second-chance stallholder"] as const;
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
  "the keeper of the custom vanished, leaving only a warm teapot",
  "the parade must cross a district that has forgotten how to celebrate",
  "every clock on the planet disagrees by exactly one kindness"] as const;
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
  "let the festival reroute itself and follow where it leads",
  "carry the lantern through the district that fears the dark, slowly",
  "let the rival ring the bell first, and hear what changes"] as const;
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
  "the story tree blooming out of season while the core stops dreaming and listens",
  "a festival held in the rain on purpose, lanterns doubled, nobody leaving",
  "every clock on the planet chiming thirteen at once, and meaning it"] as const;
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
  "the tiny door stays, and now there is a bench beside it for waiting friends",
  "the parade route gains a stop at the rival's door, forever",
  "the clocks agree again, except one that keeps kindness time on purpose"] as const;
const SEQUEL_HOOKS = ["a chapter-two citizen chain unlocks at the place where it ended",
  "a postcard arrives at your ship, postmarked from a street that was not on the map",
  "the keeper's teapot is warm again, and there is a cup with your name on it",
  "children reenact the climax at recess, and you are always played by the tallest kid",
  "the rival leaves a gift at your door each season, never signed, always useful",
  "your companion is given a tiny honorary title and takes it very seriously",
  "the story tree grows one new branch shaped exactly like your ship",
  "the beacon blinks your name in light when your ship crosses the sky-lanes",
  "a new verse joins the planet's song, and travelers carry it to neighboring worlds",
  "the archive margin gains a second line in your handwriting, dated next year",
  "somewhere in a dark place, inside a dark room, inside a dark place, something hidden turns in its sleep",
  "the festival program next year lists a blank page titled with your choice"] as const;
const TITLE_A = ["The Lantern", "The Thirteenth Clock", "The Extra Street", "The Missing Verse",
  "The Warm Teapot", "The Second-Chance Stall", "The Well That Echoed Tomorrow",
  "The Mask That Chose", "The Extra Hour", "The Kindness Compass", "The Bottled Dawn",
  "The Parade That Rerouted", "The Bell With No Clapper", "The Garden Behind the Arcade",
  "The Recipe in Constellation Ink", "The Door in the Garden Wall", "The Shadow's Name",
  "The Festival Route", "The Beacon That Listened", "The Prize Given Away",
  "The Map With One Extra Street", "The Song Nobody Learned", "The Tiny Honorary Title",
  "The Clock That Kept Kindness Time"] as const;
const TITLE_B = ["of {name}", "of the {festival}", "at {place}", "and the {faction}",
  "of {name}'s Longest Night", "of the {majority} Districts", "at the {festival}",
  "of {name}'s Second Chance"] as const;
const TITLE_EPITHETS = ["a tale of small courages", "a story told in lantern light",
  "where the parade reroutes home", "a mystery with a kind ending",
  "the season the custom changed", "a quest for the missing verse",
  "where rivals share a table", "a festival that would not fail",
  "the year the clocks disagreed", "a story the well echoed back",
  "where the smallest citizen decided", "a tale of burdens carried together",
  "the night the beacon listened", "a story with four turns in it",
  "where kindness was entered as evidence", "a quest across five rooftops",
  "the season of second chances", "a tale the archive underlined",
  "where the shadow learned its name", "a story for the wall of helpers",
  "the festival of the extra street", "a mystery solved by helping",
  "where the door opened together", "a tale told by the bell chorus"] as const;

export interface TwistType {
  id: string; label: string; setup: string; turn: string; payoff: string;
}
const TWIST_TYPES: TwistType[] = [
  { id: "identity-reveal", label: "Identity reveal",
    setup: "a stranger keeps knowing district shortcuts nobody taught them",
    turn: "the stranger is the founder's grandchild, home incognito to earn the planet's trust",
    payoff: "their first public act is apologizing to the rival district, and the custom bends" },
  { id: "object-truth", label: "Object truth",
    setup: "the object is warm only near citizens who have kept a promise",
    turn: "the object was never treasure — it is a promise-meter the founders left as a mirror",
    payoff: "carried through every district, it lights the route the parade was meant to take" },
  { id: "ally-secret", label: "Ally secret",
    setup: "your closest ally always leaves before the bell chorus",
    turn: "they have been ringing the forbidden bell alone for years, keeping something asleep",
    payoff: "with help, the bell can finally be rung in daylight, together" },
  { id: "villain-motive", label: "Villain motive",
    setup: "the villain steals only festival ribbons, never anything valuable",
    turn: "each ribbon marks a citizen the old custom failed, and the villain is keeping count",
    payoff: "the count becomes the evidence that rewrites the custom kinder" },
  { id: "time-portal", label: "Time / portal turn",
    setup: "a door shows the same street one kinder season later",
    turn: "stepping through borrows that season's courage — and owes it back with interest",
    payoff: "the debt is paid by planting the garden the future street already enjoys" },
  { id: "swapped-roles", label: "Swapped roles",
    setup: "the keeper and the rival finish each other's sentences",
    turn: "they swapped jobs decades ago after a festival bet, and both are better at the other's",
    payoff: "the planet votes to keep the swap and carve both names on both doors" },
  { id: "false-prophecy", label: "False prophecy",
    setup: "everyone quotes the prophecy's first page from memory",
    turn: "the second page — used as a bookmark — says the prophecy was a weather report",
    payoff: "freed from destiny, citizens choose the kind ending themselves" },
  { id: "hidden-district", label: "Hidden district",
    setup: "the map has one extra street that delivery drones avoid",
    turn: "the street exists for people carrying somebody else's burden, and it is full of helpers",
    payoff: "the street joins the parade route, and burdens get carried in shifts" },
  { id: "family-connection", label: "Family connection",
    setup: "two rival guild banners share one stitch pattern",
    turn: "the guilds were founded by the same grandmother, who left a tie-breaker riddle",
    payoff: "the riddle's answer is a seating chart — the rivals were always one family table" },
  { id: "moral-choice", label: "Moral choice turn",
    setup: "the easy solution is announced to applause in the plaza",
    turn: "the easy solution quietly costs the smallest district everything",
    payoff: "choosing the slower kind way turns the smallest district into the heroes" },
  { id: "comic-reversal", label: "Comic reversal",
    setup: "the dreaded guardian of the gate has a fearsome reputation and a tiny hat",
    turn: "the guardian has been begging travelers for years to just knock politely",
    payoff: "the knock becomes the new custom, with a festival drumbeat named after you" },
  { id: "horror-revelation", label: "Horror revelation",
    setup: "the whispering stops whenever a lantern is raised",
    turn: "the whisper was the house remembering its first family, asking to be thanked",
    payoff: "a thank-you spoken in every room lets the house sleep, and the fog thins" },
  { id: "cartoon-gag-payoff", label: "Cartoon gag payoff",
    setup: "a running gag drops a custard pie on the same citizen every chapter",
    turn: "the pie was aimed by the festival catapult crew as a secret signal all along",
    payoff: "the final pie lands on the villain's plan, literally, and the crowd goes wild" },
  { id: "keepers-bargain", label: "Keeper's bargain",
    setup: "the keeper offers a fair bargain with a strange price",
    turn: "the price is a memory you were going to lose anyway — and they keep it safe for you",
    payoff: "the memory returns at the epilogue, polished, at exactly the right moment" },
];

const QUEST_TYPES = ["rescue", "escort", "mystery", "puzzle", "race", "defense",
  "diplomacy", "crafting", "teaching", "creature care", "research", "festival",
  "tournament", "boss", "exploration", "collectible", "building", "rhythm",
  "stealth", "delivery", "healing", "mapping"] as const;
const QUEST_VERBS: Record<string, string> = {
  rescue: "Rescue", escort: "Escort", mystery: "Solve the mystery of",
  puzzle: "Unlock the puzzle of", race: "Race the sky-lanes to",
  defense: "Defend", diplomacy: "Broker peace at", crafting: "Craft the missing piece for",
  teaching: "Teach the first step at", "creature care": "Care for the companion creatures of",
  research: "Research the truth about", festival: "Save the festival at",
  tournament: "Win the friendly tournament at", boss: "Face the guardian of",
  exploration: "Explore the unmapped corner of", collectible: "Collect the scattered tokens of",
  building: "Rebuild the beloved landmark at", rhythm: "Keep the district drumbeat at",
  stealth: "Sneak the kind message into", delivery: "Deliver the fragile parcel to",
  healing: "Heal the old hurt at", mapping: "Map the street that moves at",
};

export interface MiniGameEngine {
  id: string; name: string; kind: string; how: string; access: string;
}
export const MINI_GAME_ENGINES: MiniGameEngine[] = [
  { id: "puzzle", name: "Constellation Puzzle", kind: "puzzle", how: "Connect star tiles to redraw the district sky", access: "untimed mode + larger tiles" },
  { id: "race", name: "Sky-Lane Ribbon Race", kind: "race", how: "Thread portal ribbons against friendly rival couriers", access: "auto-steer assist + no-fail finish" },
  { id: "rhythm", name: "Festival Drumbeat", kind: "rhythm", how: "Tap the district drum pattern citizens walk to", access: "visual beat rings, no audio needed" },
  { id: "memory", name: "Archive Memory Pairs", kind: "memory", how: "Match moth-keeper cards of citizens and their keepsakes", access: "peek mode + fewer pairs" },
  { id: "hidden-object", name: "Night Bazaar Hidden Objects", kind: "hidden object", how: "Find the listed treasures hidden in the market scene", access: "hint lantern + zoom" },
  { id: "tower-defense", name: "Lantern Line Defense", kind: "tower defense lite", how: "Place lanterns to guide shadow echoes home, kindly", access: "pause-anytime + gentle waves" },
  { id: "cards", name: "Second-Chance Cards", kind: "card game (no gambling)", how: "Family-safe trick-taking with story cards; stars only, never money", access: "open-hand mode + undo" },
  { id: "dice", name: "Festival Dice Stroll", kind: "dice board (no gambling)", how: "Roll and stroll the parade route collecting kindness tokens", access: "fixed-roll mode + no elimination" },
  { id: "platform", name: "Rooftop Ribbon Run", kind: "platform slice", how: "Hop awnings and banners across the district rooftops", access: "checkpoint flags + float mode" },
  { id: "cartoon-shooter", name: "Custard Catapult", kind: "cartoon shooter", how: "Launch custard pies at runaway parade floats — nobody gets hurt", access: "aim assist + slow floats" },
  { id: "crafting", name: "Keepsake Crafting Bench", kind: "crafting", how: "Combine gathered materials into a keepsake for a citizen", access: "recipe hints + free retries" },
  { id: "cooking", name: "Tide Bakery Rush", kind: "cooking", how: "Bake moonberry rolls to the tide's rhythm for the queue", access: "no timer mode + order cards" },
  { id: "potion", name: "Potion of Small Courages", kind: "potion mixing", how: "Mix color, scent and song into a bravery potion", access: "colorblind-safe labels + undo" },
  { id: "spaceship", name: "Portal Dock Pilot", kind: "spaceship", how: "Dock your ship through moving portal rings", access: "auto-dock assist + wide rings" },
  { id: "sports", name: "Comet-Ball Friendly", kind: "sports", how: "Three-a-side comet-ball with citizen teammates", access: "slow ball + bigger goal" },
  { id: "trivia", name: "Archive Trivia Night", kind: "trivia", how: "Answer questions about this planet's own story so far", access: "hints + no countdown" },
  { id: "word", name: "Whisper Library Words", kind: "word game", how: "Build words from floating letter moths", access: "dictionary hints + untimed" },
  { id: "drawing", name: "Draw the District", kind: "drawing", how: "Sketch the landmark citizens describe, your way", access: "stamps + tracing guides" },
  { id: "music", name: "First Song Studio", kind: "music", how: "Layer the planet's instruments into a new festival verse", access: "visual waveform + captions" },
  { id: "stealth", name: "Polite Knock Sneak", kind: "stealth", how: "Deliver the surprise gift without waking the guardian", access: "visible sound rings + retries" },
  { id: "boss-pattern", name: "Guardian Pattern Duel", kind: "boss pattern", how: "Learn the guardian's sparkle pattern; diplomacy always works too", access: "pattern preview + slower phases" },
  { id: "fishing", name: "Mirror Harbor Fishing", kind: "fishing", how: "Catch-and-release glowfish that carry messages", access: "one-button reel + no fail" },
  { id: "gardening", name: "Story-Tree Gardening", kind: "gardening", how: "Plant name-seeds and tend them through the seasons", access: "auto-water + season skip" },
  { id: "dance", name: "Shadow Echo Dance-Off", kind: "dance", how: "Mirror the echo's moves until it becomes a duet", access: "seated mode + visual cues" },
];
const DIFFICULTIES = ["Gentle", "Adventurer", "Heroic", "Elite", "Nightmare", "Mythic"] as const;

const MOTIVATIONS = ["to keep a promise made to a grandmother", "to prove the district wrong, kindly",
  "to earn a name on the wall of helpers", "to protect a secret that protects everyone",
  "to finish the map their parent started", "to be forgiven by one specific citizen",
  "to keep the festival alive one more year", "to learn the skill nobody will teach them",
  "to bring a lost sibling home", "to repay a debt nobody else remembers",
  "to see the extra street with their own eyes", "to sing the first song in public, once"] as const;
const FLAWS = ["too proud to ask for help", "keeps secrets past their kindness date",
  "rushes the last step", "trusts the old law over new evidence", "hides fear behind jokes",
  "carries everyone's burden and calls it rest", "cannot resist a riddle, even a trap",
  "apologizes to furniture but not to people", "plans everything except feelings",
  "gives away their share first and goes hungry quietly"] as const;
const GROWTHS = ["learns to ask for help before the bell, not after",
  "tells the secret at the right moment and is thanked for it",
  "lets the smallest citizen lead and discovers it works",
  "rewrites the rule they once enforced, in gold ink",
  "says the fear out loud and watches it shrink",
  "shares the burden and finds the street that helps carry it",
  "solves the riddle by refusing its terms, kindly",
  "apologizes to the right person, in the plaza, first",
  "leaves one page of the plan blank for feelings",
  "keeps their share and learns receiving is also a kindness"] as const;
const OPENERS = ["You look like somebody the story sent. Sit — the tea is already warm.",
  "Careful where you step; the district is mid-plot. What did the keeper tell you?",
  "I have been rehearsing this conversation for a year. Please ruin my script kindly.",
  "That object chose you? Then we have until the bell chorus to get you ready.",
  "Everyone here will tell you a true sentence. Mine is the one about the extra street.",
  "Help me with the small thing first. The big thing is hiding inside it.",
  "You can ask me anything except the one thing I am about to tell you anyway.",
  "My companion creature trusts you, which makes one of us. Earn the other."] as const;
const EMOTIONS = ["curious", "happy", "determined", "playful", "thoughtful",
  "surprised", "proud", "worried", "excited", "gentle"] as const;
const SIDE_TITLES = ["The Citizen Who Counted Lanterns", "A Small Debt at the Night Bazaar",
  "The Apprentice's First Solo Flight", "Grandmother's Unfinished Map", "The Rival's Day Off",
  "A Letter Delivered Fifty Years Late", "The Garden Behind the Arcade",
  "Two Siblings, One Telescope", "The Baker Who Fed the Storm Crew",
  "A Secret Kept for the Festival", "The Moth-Keeper's Holiday",
  "The Smallest Citizen's Big Errand", "The Guardian's Tiny Hat",
  "A Recipe Swapped at Dawn", "The Kite That Carried a Confession",
  "The Well-Echo Listener's Day Off"] as const;
const DAILY_EVENTS = ["Lantern Drift: relight three district lanterns before dusk",
  "Market Morning: help five stalls open with a smile and a song",
  "Companion Creature Parade: walk the route with a borrowed friend",
  "Archive Hour: reshelve the mood-books before they rearrange you",
  "Sky-Lane Sweep: collect drifting ribbons for the festival crew",
  "Recipe Swap: trade one family recipe with a stranger citizen",
  "Bell Chorus Practice: ring your district's note in the chorus",
  "Garden of Names: plant a seed for somebody who helped you"] as const;
const WEEKLY_EVENTS = ["The Long Parade: walk the full festival route across every district",
  "Guild Summit Week: earn a token from three different factions",
  "Story-Tree Bloom Watch: tend the tree through one full moon cycle",
  "Second-Chance Week: finish a quest you once left unfinished",
  "Citizen Teacher Week: learn one skill from three different citizens",
  "Harbor Lights Week: guide five ships home through the mist",
  "The Extra Street Opens: carry a burden for a stranger, all week",
  "Festival of Small Courages: complete seven brave little quests"] as const;
const REWARDS = ["story loot for avatar or companion (Common→Mythic, transparent)",
  "XP toward your next level and a health/mana stat point choice",
  "a power or special skill unlock, account-bound, no pay-to-win",
  "an emblem or costume piece in this planet's theme",
  "companion gear and a tiny honorary title",
  "crafting materials and a keepsake for your journal",
  "district reputation and a new citizen friendship",
  "a checkpoint shrine blessing: health and mana restored"] as const;

/* ---------------- public shapes ---------------- */

export interface StoryChapterV37 {
  n: number; title: string; body: string;
  quest: { type: string; objective: string };
  checkpoint: string; reward: string; emotion: string;
}
export interface StoryTwist {
  id: string; label: string; setup: string; turn: string; payoff: string;
  setupChapter: number; payoffChapter: number;
}
export interface SideArc { title: string; giver: string; beats: string[]; reward: string }
export interface CitizenChain {
  citizen: string; speciesLabel: string; beats: string[]; chapterTwo: string;
}
export interface StoryGame {
  engineId: string; name: string; kind: string; how: string;
  storyTie: string; difficulty: string; access: string; reward: string;
}
export interface CastArc {
  role: string; name: string; speciesLabel: string;
  motivation: string; flaw: string; growth: string;
  relationship: string; opener: string; emotion: string;
  continuity: string;
}
export interface StoryEverywhere {
  title: string; logline: string; premise: string;
  themeName: string; motif: string; tone: string; secret: string;
  faction: string; festival: string; object: string; place: string;
  majorityLabel: string; arcLabel: string; contentLabel: string;
  chapters: StoryChapterV37[];
  twists: StoryTwist[];
  sideArcs: SideArc[];
  citizenChains: CitizenChain[];
  factionQuest: string; explorationQuest: string;
  dailyEvent: string; weeklyEvent: string;
  games: StoryGame[];
  cast: CastArc[];
  journal: string[];
  /* v41 depth: Chapter 13 epilogue + sequel hook, appended from the
   * same seed fields (festival/object/place/faction/sequel) with its
   * own rng stream so chapters 1–12 never reshuffle. Spoiler-gated
   * in the panel; preview free, playing its quest 1 credit shown
   * first success-only, owner James 0. */
  epilogue: {
    title: string; body: string; sequelHook: string;
    questPreview: string; checkpoint: string;
  };
  moonEcho: string;
  wordCount: number;
  fingerprint: string; signature: string;
  creditsNote: string;
}

function arcLabel(p: PlanetVisualInput): string {
  if (p.cartoon_family) return "Cartoon season arc — pilot, gag-payoff episodes, heartfelt finale";
  if (p.horror_family) return "Horror chapters — opt-in intensity, reduced-scares and instant exit always";
  switch (p.cls) {
    case "game": return "Epic game arc — zones, boss gates, companion squad, no pay-to-win";
    case "movie": return "Movie scene arc — opening shot to final parade";
    case "tv": return "TV season arc — pilot, episodes, mid-season twist, finale";
    default: return "App task arc — first result, remix, publish, and the story around it";
  }
}

export function storyEverywhere(p: PlanetVisualInput): StoryEverywhere {
  const name = p.name ?? "this planet";
  const genre = p.genre ?? "wonder";
  const sp: SpeciesPlanetInput = {
    id: p.id, name: p.name, cls: p.cls, genre: p.genre,
    setting: p.setting, subcollection: p.subcollection,
    genre_tags: p.genre_tags, cartoon_family: p.cartoon_family,
    horror_family: p.horror_family,
  };
  const theme = planetTheme(sp);
  const mix = planetSpeciesMix(sp);
  const majority = mix[0].family;
  const r = rng(`${p.id}|story-everywhere-v37`);
  const motif = pick(r, MOTIFS), tone = pick(r, TONES), secret = pick(r, SECRETS);
  const faction = pick(r, FACTIONS), festival = pick(r, FESTIVALS);
  const object = pick(r, OBJECTS), place = pick(r, PLACES), place2 = pick(r, PLACES);
  const keeper = pick(r, KEEPER_ROLES), trouble = pick(r, TROUBLES);
  const choice = pick(r, CHOICES), climax = pick(r, CLIMAXES);
  const resolution = pick(r, RESOLUTIONS), sequel = pick(r, SEQUEL_HOOKS);
  const title = `${pick(r, TITLE_A)} ${pick(r, TITLE_B)
    .replace("{name}", name).replace("{festival}", festival)
    .replace("{place}", place.replace(/^the /, ""))
    .replace("{faction}", faction.replace(/^the /, ""))
    .replace("{majority}", majority.name)} — ${pick(r, TITLE_EPITHETS)}`;
  const flavor = p.cartoon_family
    ? "bright, funny and family-safe, every gag secretly a clue"
    : p.horror_family
      ? "fog-thick and whisper-quiet, scary by atmosphere, never gore"
      : p.cls === "game" ? "zone by zone, each district a level with its own guardian gate and shortcut"
      : p.cls === "movie" ? "scene by scene, as if the planet itself is being filmed"
      : p.cls === "tv" ? "episode by episode, a season mystery under the weekly story"
      : "task by task, the core tool first and the story woven around real results";
  const logline = `On ${name}, where ${motif} anchors a ${tone} ${genre} world of ${majority.name} citizens and their neighbors, a stranger arrives carrying ${object} — just as ${trouble}.`;
  const premise = `${cap(theme.themeName)}: ${theme.motif}. ${cap(faction)} guard the custom, ${festival} is coming, and underneath it all: ${secret}. Your avatar and companion live the story ${flavor}, with checkpoints, health and mana, loot, powers and skills earned along the way.`;

  /* Four twists, setup planted early, payoff late — coherent. */
  const twistDefs = pickDistinct(r, TWIST_TYPES, 4);
  const setupChapters = [2, 3, 4, 5];
  const payoffChapters = [6, 8, 10, 11];
  const twists: StoryTwist[] = twistDefs.map((t, i) => ({
    id: t.id, label: t.label,
    setup: `Planted in chapter ${setupChapters[i]}: ${t.setup}.`,
    turn: cap(t.turn) + ".",
    payoff: `Pays off in chapter ${payoffChapters[i]}: ${t.payoff}.`,
    setupChapter: setupChapters[i], payoffChapter: payoffChapters[i],
  }));

  const questTypes = pickDistinct(r, QUEST_TYPES, 12);
  const checkpoints = ["Prologue Shrine", "Arrival Portal", "First Quest Camp",
    "Rising Trouble Crossroads", "Revelation Hearth", "Midpoint Twist Gate",
    "Alliance Banner", "Darkest Moment Lantern", "Choice Crossroads",
    "Climax Banner", "Resolution Garden", "Epilogue Shrine"];
  const chapterQuest = (i: number, where: string) => ({
    type: questTypes[i],
    objective: `${QUEST_VERBS[questTypes[i]]} ${where} — ${questTypes[i]} objective, ` +
      `checkpoint saved, reward preview shown, 1 credit on success (owner free)`,
  });
  const bodies: [string, string][] = [
    ["Prologue — The Planet Before You",
      `Long before your ship crossed the portal ring, ${name} kept a custom everyone trusted, built around ${motif}. ${cap(keeper)} tended it the way grandparents keep recipes — by memory, by love, and by one rule nobody wrote down, in a ${theme.themeName.toLowerCase()} of ${majority.name} families and their mixed-ancestry neighbors.`],
    ["Chapter 1 — Inciting Incident: Arrival and the Object",
      `You arrive at ${place} to find ${object} waiting where no one admits to leaving it. Citizens pretend not to stare; your companion does not pretend at all, and ${keeper} asks the question the whole story hangs on: "Did it choose you, or did you choose it?" ${cap(festival)} is days away, and the district drums already sound nervous.`],
    ["Chapter 2 — The First Quest",
      `Your first quest is small on purpose: help one citizen, learn one street, earn one true sentence. Along the way, almost too quietly to notice — ${twists[0].setup.replace(/^Planted in chapter \d+: /, "")}. The journal underlines it in pencil, the way stories do when they are being fair.`],
    ["Chapter 3 — Rising Complications",
      `By the second bell it is plain: ${trouble}. Districts take sides at ${place2}, ${faction} post guards and apologies in equal measure, and the quest board fills with citizen mini-quests that all rhyme with the same problem. And still: ${twists[1].setup.replace(/^Planted in chapter \d+: /, "")}.`],
    ["Chapter 4 — What the Citizens Knew",
      `Every citizen you help adds one true sentence, and no two sentences match. A mini-quest here reveals a shortcut; a side story there reveals a motive; the core of this planet — its tool, its craft, its stage — becomes how you investigate, told ${flavor}. One more thread, tugged gently: ${twists[2].setup.replace(/^Planted in chapter \d+: /, "")}.`],
    ["Chapter 5 — Character Revelation",
      `The keeper finally tells you the part that is not in the rulebook, and it costs them something to say. Your companion reacts before you do; the rival, watching from the arcade shadows, reacts differently than anyone expected. Last thread, planted in plain sight: ${twists[3].setup.replace(/^Planted in chapter \d+: /, "")}.`],
    ["Chapter 6 — The Midpoint Twist",
      `Halfway through, the story turns over like a festival banner in wind: ${twists[0].turn.charAt(0).toLowerCase() + twists[0].turn.slice(1)} The rival you have been chasing, the keeper you have been protecting, and the object you have been carrying all change meaning at once — and the journal rewrites its own earlier pages, fairly, from clues you already had.`],
    ["Chapter 7 — Betrayal / Alliance Turn",
      `Someone you trusted has been keeping the second secret: ${twists[1].turn.charAt(0).toLowerCase() + twists[1].turn.slice(1)} Whether it reads as betrayal or protection depends on the choices your journal remembers — and on whether you ask them why before you judge them. An unlikely alliance forms at ${place2}, banners and all.`],
    ["Chapter 8 — The Darkest Moment",
      `The festival lights go out district by district, the health bar is low, the mana bar is lower, and the third thread pulls tight: ${twists[2].turn.charAt(0).toLowerCase() + twists[2].turn.slice(1)} Citizens you helped earlier arrive unasked, one lantern each, because that is what this planet does with its debts of kindness.`],
    ["Chapter 9 — The Choice and Its Consequence",
      `There is no version where nobody pays anything, so you must choose: ${choice}. The fourth thread decides what the choice really means — ${twists[3].turn.charAt(0).toLowerCase() + twists[3].turn.slice(1)} Choices change reputation, friendships, district routes and the epilogue you actually get; diplomacy and kindness paths are always rewarded, never taxed.`],
    ["Chapter 10 — Climax Quest",
      `It comes to a head in ${climax}. Every district you helped sends somebody; every citizen chain you finished becomes a hand on the rope, a voice in the chorus, or a lantern in the line. ${twists[2].payoff.replace(/^Pays off in chapter \d+: /, "And the thread from the dark pays off: ")}`],
    ["Chapter 11 — Resolution",
      `In the end, ${resolution}. ${twists[3].payoff.replace(/^Pays off in chapter \d+: /, "The last thread ties itself: ")} ${faction} carve the new exception where everyone can read it, and ${festival} gains a verse with your choice in it.`],
    ["Chapter 12 — Epilogue and Sequel Hook",
      `Your journal keeps this planet's chapters; citizens greet you by the choice you made, and ${sequel}. Threaded through it all, one Three Hidden Moons echo points onward to another planet's story — never to the hiding place itself. Progressive free hints, accessibility alternatives, no pay-to-win.`],
  ];
  /* 13 beats listed → merge prologue into chapter count of 12 by
   * numbering Prologue + Chapters 1–11 + Epilogue = 12 entries:
   * drop the separate Resolution entry into Epilogue flow. */
  const merged = bodies.filter((_, i) => i !== 11);
  merged[11] = ["Chapter 11 — Resolution · Chapter 12 — Epilogue and Sequel Hook",
    `${bodies[11][1]} ${bodies[12][1]}`];
  const chapters: StoryChapterV37[] = merged.map(([t, body], i) => ({
    n: i + 1, title: t, body,
    quest: chapterQuest(i, i % 2 === 0 ? place : place2),
    checkpoint: checkpoints[i],
    reward: pick(r, REWARDS),
    emotion: pick(r, EMOTIONS),
  }));

  const sideTitles = pickDistinct(r, SIDE_TITLES, 3);
  const sideArcs: SideArc[] = sideTitles.map((t, k) => {
    const giverCitizen = citizenSpecies(sp, `v37-side-giver|${k}`);
    return {
      title: t,
      giver: `${giverCitizen.label} ${giverCitizen.job}`,
      beats: [
        `It starts the same morning as your main quest, three streets from ${place}, with somebody nobody watches.`,
        `A small promise made years ago comes due at the worst possible hour, and they ask for help with the part they cannot say out loud.`,
        `You choose between the fast way and the kind way; the district notices, and their family decides together because you stayed.`,
        `What they give you afterward is not payment — it is the missing context for the main story, plus a chapter-two hook at ${festival}.`,
      ],
      reward: pick(r, REWARDS),
    };
  });

  const citizenChains: CitizenChain[] = [0, 1, 2].map((k) => {
    const c = citizenSpecies(sp, `v37-citizen-chain|${k}`);
    return {
      citizen: `${c.label} ${c.job}`,
      speciesLabel: c.label,
      beats: [
        `At home near ${pick(r, PLACES)}, their ${c.job} work collides with the main story's trouble.`,
        `They tell you the whole of it only after you notice the small thing everyone else walked past — their ${c.effect} gives it away.`,
        `A mini-game, a borrowed tool and one honest conversation later, it is done; they teach you a ${majority.name} custom in return.`,
        `Their family gathers, argues, laughs, and adds your name to their wall of helpers, spelled carefully.`,
      ],
      chapterTwo: `Chapter two: they invite you to the family table during ${festival}, and a new chain starts — ${pick(r, SEQUEL_HOOKS)}.`,
    };
  });

  const engines = pickDistinct(r, MINI_GAME_ENGINES, 6);
  const games: StoryGame[] = engines.map((e, i) => ({
    engineId: e.id, name: e.name, kind: e.kind, how: e.how,
    storyTie: `Played at ${i % 2 === 0 ? place : place2} during chapter ${2 + i * 2}; ` +
      `winning earns the district's trust and a clue about ${object}.`,
    difficulty: DIFFICULTIES[Math.min(i, DIFFICULTIES.length - 1)] +
      (i >= 4 ? " (optional, checkpoints + free hints)" : ""),
    access: e.access,
    reward: pick(r, REWARDS),
  }));

  const castRoles = ["Keeper", "Rival", "Citizen Teacher", "Companion Guide", "Faction Voice"];
  const cast: CastArc[] = castRoles.map((role, k) => {
    const c = citizenSpecies(sp, `v37-cast|${role}`);
    const other = castRoles[(k + 1) % castRoles.length];
    return {
      role,
      name: role === "Keeper" ? cap(keeper) : `${c.label.split(" (")[0]} ${role}`,
      speciesLabel: c.label,
      motivation: pick(r, MOTIVATIONS),
      flaw: pick(r, FLAWS),
      growth: pick(r, GROWTHS),
      relationship: `${role} ↔ ${other}: starts guarded, turns on the chapter ${5 + k} revelation, ` +
        `ends as ${k % 2 === 0 ? "chosen family" : "respected rivals who share a table at the night bazaar"}. ` +
        `Your choices are remembered in their dialogue.`,
      opener: pick(r, OPENERS),
      emotion: pick(r, EMOTIONS),
      continuity: `${c.anatomy}; outfit: ${c.outfit}; accessory: ${c.accessory}; ` +
        `signature effect: ${c.effect}; voice: ${c.voice}; gait: ${c.gait}. ` +
        `Same species, clothing and emblem every chapter; living face blinks, ` +
        `breathes and lip-syncs, emotion following the story beat.`,
    };
  });

  const journal = chapters.map((c) =>
    `Ch. ${c.n} ${c.title.replace(/^Chapter \d+ — /, "").replace(/^Prologue — /, "Prologue: ")} · ` +
    `checkpoint: ${c.checkpoint} · quest: ${c.quest.type} · replay anytime from the journal`);
  const wordCount = chapters.reduce(
    (s, c) => s + c.body.split(/\s+/).length, 0) +
    sideArcs.reduce((s, a) => s + a.beats.join(" ").split(/\s+/).length, 0) +
    citizenChains.reduce((s, a) => s + a.beats.join(" ").split(/\s+/).length, 0);

  /* v41 Chapter 13 epilogue — separate rng stream, existing seed
   * fields only, so every planet's chapters 1–12 stay identical. */
  const er = rng(`${p.id}|story-ch13-epilogue-v41`);
  const epilogueBeat = pick(er, [
    `One season after ${festival}, ${place} keeps a bench with your name carved small, and ${faction} argue happily about whose turn it is to polish it`,
    `The next ${festival} opens with the story of your choice told by the smallest citizen, slightly wrong in the kindest places, and nobody corrects them`,
    `${cap(object)} rests now where everyone can see it and nobody needs it, which the keeper calls the only safe kind of treasure`,
    `Travelers arriving at ${place} are told your story before they are told the street names, and the district drums keep your walking pace`,
    `Your companion's tiny honorary title has become an actual festival office, with a sash, a stamp, and a queue of citizens seeking very small blessings`,
    `The wall of helpers gained a second wall, because the first filled up the winter after you left — your name is the hinge between them`,
  ] as const);
  const epilogue = {
    title: `Chapter 13 — Epilogue: ${pick(er, [
      "The Season After", "What the Festival Kept", "A Bench With Your Name",
      "The Second Wall of Helpers", "The Story Told Slightly Wrong",
      "Where the Object Rests",
    ] as const)}`,
    body: `${epilogueBeat}. ${cap(resolution)} — and the planet, being itself, has already turned that ending into a custom, a recipe, and one new verse nobody remembers learning. Citizens greet returning travelers by the choice in your journal, and ${keeper} keeps a warm cup ready at ${place2} for the day your ship crosses the portal ring again.`,
    sequelHook: `Sequel hook: ${sequel}. A chapter-two chain waits at ${place} — new citizens, the same beloved streets, and one Three Hidden Moons echo pointing onward to another planet's story, never to the hiding place itself.`,
    questPreview: `Epilogue quest preview (free to read): return during ${festival}, help ${faction} with the ${pick(er, QUEST_TYPES)} work your ending created, and choose what the second wall of helpers should hold. Playing it costs 1 credit shown first, charged only on success, owner James 0; checkpoint resume and earned loot included, rewards claim-once.`,
    checkpoint: "Epilogue Shrine — Chapter 13",
  };

  const signature = [motif, tone, secret, faction, festival, object,
    ...twists.map((t) => t.id), ...games.map((g) => g.engineId),
    ...questTypes].map((s) => s.slice(0, 22)).join(" · ");
  const fingerprint = `story37-${hash(`${p.id}|${signature}`).toString(16).padStart(8, "0")}`;

  return {
    title, logline, premise,
    themeName: theme.themeName, motif, tone, secret, faction, festival,
    object, place,
    majorityLabel: theme.homeworldLabel,
    arcLabel: arcLabel(p),
    contentLabel: p.horror_family
      ? "Horror-labelled: opt-in intensity, reduced-scares, instant exit, no gore"
      : p.cartoon_family
        ? "Family-safe cartoon: gag payoffs, heart first, no cruel humor"
        : "Family-safe adventure: diplomacy and kindness always rewarded",
    chapters, twists, sideArcs, citizenChains,
    factionQuest: `${faction} quest chain: earn the faction token through ` +
      `${pick(r, QUEST_TYPES)} and ${pick(r, QUEST_TYPES)} objectives across three districts; ` +
      `the token opens the guild hall, its mini-game and its chapter-two chain.`,
    explorationQuest: `Exploration/collectible quest: find the scattered tokens of ${festival} ` +
      `hidden from ${place} to ${place2}; each token is a one-line citizen story, ` +
      `the full set unlocks a keepsake and a Three Hidden Moons echo.`,
    dailyEvent: pick(r, DAILY_EVENTS),
    weeklyEvent: pick(r, WEEKLY_EVENTS),
    games, cast, journal, epilogue,
    moonEcho: `This planet's echo hides inside "${title}" — a clue in the ` +
      `chapter 6 twist and the exploration tokens, pointing onward to another ` +
      `world's story, never to where a Hidden Moon sleeps.`,
    wordCount, fingerprint, signature,
    creditsNote:
      "Reading the title, logline and story preview is free. Playing chapters, " +
      "quests, citizen chains and mini-games, and talking to characters, costs " +
      "credits — cost shown before each action, charged only on real success, " +
      "higher tiers pay less (minimum 1), owner James always free/unlimited. " +
      "Earned loot, checkpoint resume and chapter replay of finished chapters " +
      "are included. Insufficient credits opens this planet's Credit Pack " +
      "Store; packs refill credits only and never raise planet allowance. " +
      "All sales final, no refunds; failed actions are not charged.",
  };
}

export const STORY_EVERYWHERE_COUNTS = {
  chapters: 12, twists: 4, twistTypes: TWIST_TYPES.length,
  sideArcs: 3, citizenChains: 3, gamesPerPlanet: 6,
  gameEngines: MINI_GAME_ENGINES.length, questTypes: QUEST_TYPES.length,
  castArcs: 5,
};
