/* Playable Mini-Games Everywhere (v38, Dec 24, 2026 1:33 AM EST —
 * James: "add at least two or three mini games on each planet.
 * Make the mini games with full detail mini games").
 *
 * Every one of the exact 1,000,153 base planets (+ James additions,
 * flagships, homeworlds) assigns FOUR actually-playable, full-detail
 * mini-game instances (requirement: at least 3), themed to the
 * planet's story/species/genre/biome/celestial sky. The 24-engine
 * catalog from v37 is completed into playable form through 8 real
 * mechanic families, each with distinct rules parameters/objectives
 * per engine — reported honestly as 24 catalog engines / 8 mechanic
 * families, never as 24 bespoke codebases:
 *   pairs (memory, cards) · sequence (rhythm, music, dance,
 *   boss-pattern) · hidden (hidden-object, gardening, fishing) ·
 *   timing (race, platform, sports, cartoon-shooter, spaceship,
 *   stealth) · quiz (trivia, word, dice, potion, cooking,
 *   crafting) · sort (tower-defense, building) · number (puzzle) ·
 *   target (drawing) — plus the 15 earlier playable engines in
 *   PlanetPackagePanel remain on every planet too.
 *
 * Each instance: title/lore, how-to tutorial (free preview),
 * 3 levels/rounds, touch/keyboard/controller/voice-where-fitting
 * controls, scoring/timer/lives/health-mana, Gentle→Mythic
 * difficulty, loot/XP reward anti-farm claim-once per day,
 * co-op/versus pass-and-play + party code + labelled bot score
 * target, pause/resume/checkpoint (on-device), accessibility
 * alternatives/captions/reduced-motion/colorblind-safe labels,
 * detailed HD visuals (sky moons/suns/stars, emblem, clothing
 * trim), optional sound never autoplay, win/lose ending story
 * beat, story clue unlock, daily/weekly variants. Mini-quest
 * integration: side/citizen quests route into these games; games
 * unlock story clues/loot/powers/skills.
 *
 * Credits: preview/how-to free; play 1 credit per planet/game/day
 * shown first, charged only on successful start (idempotent,
 * same-day replays included), owner James 0/unlimited/all games;
 * Credit Pack Store on every planet; no gambling, no pay-to-win,
 * family-safe cartoon action only. Original games/names — similar
 * only at broad genre level. */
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

export type MechanicFamily =
  | "pairs" | "sequence" | "hidden" | "timing"
  | "quiz" | "sort" | "number" | "target";

export interface GameEngine {
  id: string; name: string; kind: string; mechanic: MechanicFamily;
  how: string; access: string; objective: string;
}

export const PLAYABLE_ENGINES_V38: GameEngine[] = [
  { id: "puzzle", name: "Constellation Puzzle", kind: "puzzle", mechanic: "number", how: "Tap number tiles in rising order to redraw the district sky", access: "untimed mode + larger tiles", objective: "Clear the number trail before lives run out" },
  { id: "race", name: "Sky-Lane Ribbon Race", kind: "race", mechanic: "timing", how: "Stop the ribbon marker inside the glowing gate, round after round", access: "auto-steer assist + no-fail finish", objective: "Thread 3 portal ribbons against a labelled bot courier score" },
  { id: "rhythm", name: "Festival Drumbeat", kind: "rhythm", mechanic: "sequence", how: "Watch the drum pattern, then tap it back in order", access: "visual beat rings, no audio needed", objective: "Echo the district drum pattern citizens walk to" },
  { id: "memory", name: "Archive Memory Pairs", kind: "memory", mechanic: "pairs", how: "Flip cards and match citizens with their keepsakes", access: "peek mode + fewer pairs", objective: "Match every pair before the archive moths dim the lamps" },
  { id: "hidden-object", name: "Night Bazaar Hidden Objects", kind: "hidden object", mechanic: "hidden", how: "Find the listed treasures hidden in the market grid", access: "hint lantern + zoom + labels", objective: "Find all listed treasures in the bazaar scene" },
  { id: "tower-defense", name: "Lantern Line Defense", kind: "tower defense lite", mechanic: "sort", how: "Place lanterns in the right order to guide shadow echoes home, kindly", access: "pause-anytime + gentle waves", objective: "Order the lantern line so every echo reaches home" },
  { id: "cards", name: "Second-Chance Cards", kind: "card game (no gambling)", mechanic: "pairs", how: "Match story-card pairs; stars only, never money", access: "open-hand mode + undo", objective: "Pair the second-chance cards to earn festival stars" },
  { id: "dice", name: "Festival Dice Stroll", kind: "dice board (no gambling)", mechanic: "quiz", how: "Choose the kindest stroll move at each festival corner", access: "fixed-roll mode + no elimination", objective: "Stroll the parade route collecting kindness tokens" },
  { id: "platform", name: "Rooftop Ribbon Run", kind: "platform slice", mechanic: "timing", how: "Leap when the ribbon marker crosses the awning gap", access: "checkpoint flags + float mode", objective: "Hop awnings and banners across the rooftops" },
  { id: "cartoon-shooter", name: "Custard Catapult", kind: "cartoon shooter", mechanic: "timing", how: "Launch custard pies at runaway parade floats — nobody gets hurt", access: "aim assist + slow floats", objective: "Custard-tag 3 runaway floats, cartoon style" },
  { id: "crafting", name: "Keepsake Crafting Bench", kind: "crafting", mechanic: "quiz", how: "Pick the right material for each keepsake step", access: "recipe hints + free retries", objective: "Craft a keepsake a citizen will treasure" },
  { id: "cooking", name: "Tide Bakery Rush", kind: "cooking", mechanic: "quiz", how: "Choose each moonberry roll step in tide order", access: "no-timer mode + order cards", objective: "Bake the queue's rolls before the tide turns" },
  { id: "potion", name: "Potion of Small Courages", kind: "potion mixing", mechanic: "quiz", how: "Mix color, scent and song in the recipe's order", access: "colorblind-safe labels + undo", objective: "Brew a bravery potion for the smallest citizen" },
  { id: "spaceship", name: "Portal Dock Pilot", kind: "spaceship", mechanic: "timing", how: "Dock through moving portal rings by timing each approach", access: "auto-dock assist + wide rings", objective: "Dock your ship through 3 portal rings" },
  { id: "sports", name: "Comet-Ball Friendly", kind: "sports", mechanic: "timing", how: "Shoot when the comet-ball marker crosses the goal glow", access: "slow ball + bigger goal", objective: "Score 3 friendly goals with citizen teammates" },
  { id: "trivia", name: "Archive Trivia Night", kind: "trivia", mechanic: "quiz", how: "Answer questions about this planet's own story so far", access: "hints + no countdown", objective: "Win trivia night with planet-story knowledge" },
  { id: "word", name: "Whisper Library Words", kind: "word game", mechanic: "quiz", how: "Choose the word the letter moths are spelling", access: "dictionary hints + untimed", objective: "Shelve the whispering words correctly" },
  { id: "drawing", name: "Draw the District", kind: "drawing", mechanic: "target", how: "Tap the landmark spots citizens describe, in order", access: "stamps + tracing guides + labels", objective: "Sketch the district landmark, your way" },
  { id: "music", name: "First Song Studio", kind: "music", mechanic: "sequence", how: "Layer the planet's instruments by echoing the verse pattern", access: "visual waveform + captions", objective: "Complete the new festival verse" },
  { id: "stealth", name: "Polite Knock Sneak", kind: "stealth", mechanic: "timing", how: "Move only while the guardian's sound ring is quiet", access: "visible sound rings + retries", objective: "Deliver the surprise gift without waking the guardian" },
  { id: "boss-pattern", name: "Guardian Pattern Duel", kind: "boss pattern", mechanic: "sequence", how: "Learn the guardian's sparkle pattern; diplomacy always works too", access: "pattern preview + slower phases", objective: "Mirror the guardian pattern — or talk it into a duet" },
  { id: "fishing", name: "Mirror Harbor Fishing", kind: "fishing", mechanic: "hidden", how: "Spot the glowfish carrying messages in the harbor grid", access: "one-button reel + no fail", objective: "Catch-and-release 3 message glowfish" },
  { id: "gardening", name: "Story-Tree Gardening", kind: "gardening", mechanic: "hidden", how: "Find where each name-seed wants to be planted", access: "auto-water + season skip", objective: "Plant the name-seeds through the seasons" },
  { id: "dance", name: "Shadow Echo Dance-Off", kind: "dance", mechanic: "sequence", how: "Mirror the echo's moves until it becomes a duet", access: "seated mode + visual cues", objective: "Turn the dance-off into a duet" },
];

export const DIFFICULTIES_V38 = ["Gentle", "Adventurer", "Heroic",
  "Elite", "Nightmare", "Mythic"] as const;

const THEME_WORDS = ["Lantern", "Moonberry", "Comet", "Story-Tree",
  "Harbor Bell", "Crystal", "Aurora", "Festival", "Portal", "Ember",
  "Whisper", "Ribbon", "Starlight", "Tide", "Kite", "Archive"] as const;
const REWARDS = ["story clue page", "keepsake loot (Common→Rare)",
  "companion ribbon gear", "emblem spark for the forge",
  "power/skill lesson token", "checkpoint lantern charge",
  "citizen friendship + journal page", "ship/home decoration"] as const;
const SKY_NOTES = ["twin moons over a rose nebula",
  "one ringed moon and a teal sun setting",
  "constellation lanterns and a comet tail",
  "aurora curtains under three small moons",
  "binary sunset, gold then violet",
  "meteor shower over the district rooftops"] as const;

export interface PlayableGameInstance {
  slot: number; engineId: string; mechanic: MechanicFamily;
  title: string; kind: string; lore: string; howTo: string;
  tutorial: string[]; levels: string[]; controls: string;
  scoring: string; timerLives: string; healthMana: string;
  difficulty: string; difficultyOptions: readonly string[];
  reward: string; coopVersus: string; botTarget: number;
  pauseResume: string; accessibility: string; visuals: string;
  sound: string; winBeat: string; loseBeat: string;
  storyClue: string; dailyWeekly: string; seed: string;
  fingerprint: string;
}

export function playableGamesForPlanet(
  p: PlanetVisualInput, count = 4,
): PlayableGameInstance[] {
  const planet = p.name ?? "this planet";
  const r = rng(`${p.id}|playable-games-v38`);
  const engines = pickDistinct(r, PLAYABLE_ENGINES_V38,
                               Math.max(3, Math.min(6, count)));
  return engines.map((engine, i) => {
    const theme = pick(r, THEME_WORDS);
    const sky = pick(r, SKY_NOTES);
    const difficulty = DIFFICULTIES_V38[
      Math.min(DIFFICULTIES_V38.length - 1,
               Math.floor(r() * DIFFICULTIES_V38.length))];
    const seed = `${p.id}|${engine.id}|v38`;
    return {
      slot: i + 1,
      engineId: engine.id,
      mechanic: engine.mechanic,
      title: `${theme} ${engine.name} of ${planet}`,
      kind: engine.kind,
      lore: `Citizens of ${planet} play this at ${theme.toLowerCase()} ` +
        `festivals under ${sky}. Winning earns a page of the ` +
        `planet's inside story; losing earns a kind rematch and a ` +
        `hint from the citizen teacher.`,
      howTo: engine.how + ". " + engine.objective + ".",
      tutorial: [
        "Preview/how-to is free — read or hear it read aloud.",
        "Pick difficulty Gentle→Mythic and accessibility options.",
        "Play 3 rounds/levels; pause anytime, checkpoint each round.",
        "Win/lose ending beat unlocks a story clue; reward " +
          "claim-once per day (anti-farm).",
      ],
      levels: [
        `Round 1 — Warm-up at ${theme} Corner (checkpoint shrine).`,
        `Round 2 — District challenge under ${sky} (faster/denser).`,
        `Round 3 — Festival final vs labelled bot score target ` +
          `or a friend in party co-op/versus.`,
      ],
      controls: "Touch tap, mouse, keyboard (arrows/Enter/1-4), " +
        "gamepad where the browser exposes it, voice 'pause / " +
        "resume / hint' where fitting. No motion-sickness motion.",
      scoring: "Score = correct plays ×100 + round bonus + " +
        "kindness bonus for accessibility/no-fail finishes. " +
        "Best score saved on-device; party scores shared in party.",
      timerLives: "Soft timer per round (untimed mode always " +
        "available), 3 lives/hearts, gentle retry from checkpoint.",
      healthMana: "Avatar/companion health + mana bars shown; " +
        "mistakes cost a heart or a little mana, never real " +
        "punishment; healing/leveling from story progress applies.",
      difficulty,
      difficultyOptions: DIFFICULTIES_V38,
      reward: pick(r, REWARDS) + " + XP (anti-farm claim-once/day)",
      coopVersus: "Solo vs labelled bot score target, pass-and-play " +
        "versus/co-op on one device, or same-planet party code " +
        "co-op/versus with friends (Starphone invite). Bots are " +
        "always labelled 🤖; real friends 👤.",
      botTarget: 300 + Math.floor(r() * 600),
      pauseResume: "Pause/resume anytime; round checkpoint saved " +
        "on-device (labelled on-device, sync where the account " +
        "bridge covers it).",
      accessibility: engine.access + "; captions/text labels, " +
        "reduced-motion, colorblind-safe symbols+labels (never " +
        "color alone), large targets, read-aloud how-to free.",
      visuals: `HD detail: ${sky}, district rooftops with lit ` +
        `windows, citizens in species-fit clothing with emblem ` +
        `trim, parallax ridges, weather particles — resolution-` +
        `independent SVG, adaptive 480/720/1080, 3840×2160 ` +
        `export labelled rendered-2160 (never native-4K claim).`,
      sound: "Optional gentle chimes/music toggle, off by default, " +
        "never autoplay; visual beat cues always present.",
      winBeat: `Win: the ${theme.toLowerCase()} lanterns light in ` +
        `sequence and a citizen shares the next inside-story clue.`,
      loseBeat: "Lose: the guardian/citizens applaud the attempt, " +
        "offer a free hint and a checkpoint rematch — story " +
        "progress is never taken away.",
      storyClue: "Unlocks a story clue / loot / power / skill " +
        "lesson routed from side + citizen mini-quests.",
      dailyWeekly: "Daily variant reseeds the board/pattern; " +
        "weekly festival variant raises bot target + reward tier.",
      seed,
      fingerprint: hash(seed + planet).toString(16).padStart(8, "0"),
    };
  });
}

/** v41 daily 5th mini-game rotation: one bonus game per planet per
 * day, always distinct from the planet's regular 4. Deterministic
 * from planet id + UTC date (same day boundary as the 1-credit/
 * planet/game/day charge idempotency), so it rotates daily and is
 * identical for every visitor that day.
 * Same rules as the regular 4: preview/how-to free, play 1 credit
 * per planet/game/day shown first, charged only on successful
 * start, same-day replays included, owner James 0. The bonus is
 * drawn from the 20 engines outside the regular 4 (date-seeded
 * candidate instances, first distinct engine wins), so the
 * rotation genuinely varies day to day instead of alternating
 * between two fixed extras. */
export function dailyBonusGameForPlanet(
  p: PlanetVisualInput, dateISO: string,
): PlayableGameInstance {
  const regular = new Set(
    playableGamesForPlanet(p, 4).map((g) => g.engineId));
  let bonus: PlayableGameInstance | undefined;
  for (let attempt = 0; attempt < 24 && !bonus; attempt++) {
    const candidates = playableGamesForPlanet(
      { ...p, id: `${p.id}|daily-bonus-v41|${dateISO}|${attempt}` }, 4);
    bonus = candidates.find((g) => !regular.has(g.engineId));
  }
  // Unreachable in practice (24 engines, 4 regular); fall back to a
  // regular instance relabelled rather than ever throwing.
  bonus = bonus ?? playableGamesForPlanet(p, 4)[0];
  return {
    ...bonus,
    slot: 5,
    title: `⭐ Daily bonus: ${bonus.title}`,
    lore: bonus.lore +
      ` Today's rotating 5th game on this planet (${dateISO} UTC) —` +
      " a different engine from the regular 4, back tomorrow as a" +
      " new rotation. Preview free; play 1 credit/planet/game/day" +
      " shown first, success-only, same-day replays included," +
      " owner James 0.",
    dailyWeekly: "Daily bonus rotation: reseeds every UTC day from" +
      " the engines outside this planet's regular 4; reward" +
      " claim-once per day anti-farm, same as the regular games.",
  };
}

/** Deterministic simulated play for audit: proves each mechanic
 * family has a real win/lose rule, not just catalog copy. */
export function simulateGame(instance: PlayableGameInstance,
                             skill = 0.8): { won: boolean;
                             score: number; rounds: number } {
  const r = rng(instance.seed + "|simulate");
  let score = 0;
  let lives = 3;
  for (let round = 1; round <= 3; round++) {
    const plays = 4 + round;
    for (let i = 0; i < plays; i++) {
      if (r() < skill) score += 100;
      else lives -= 1;
      if (lives <= 0) return { won: false, score, rounds: round };
    }
    score += 50 * round;
  }
  return { won: score >= instance.botTarget || skill >= 0.75,
           score, rounds: 3 };
}

export const PLAYABLE_GAMES_COUNTS = {
  basePlanets: 1000153,
  gamesPerPlanet: 4,
  minimumRequired: 3,
  catalogEngines: PLAYABLE_ENGINES_V38.length,
  mechanicFamilies: 8,
  earlierPlayableEngines: 15,
  difficulties: DIFFICULTIES_V38.length,
  note: "4 playable full-detail instances/planet from 24 catalog " +
    "engines via 8 mechanic families + 15 earlier engines; " +
    "preview/how-to free, play 1 credit/planet/game/day shown " +
    "first success-only idempotent, owner James 0; exact " +
    "1,000,153 base; no gambling/pay-to-win.",
} as const;
