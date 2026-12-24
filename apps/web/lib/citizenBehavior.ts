/* Randomized living citizen behavior (Dec 23, 2026 7:15 PM EST,
 * James: "make all citizens randomize so they randomly do things on
 * every planet").
 *
 * Model, honest + CPU-efficient: seeded RNG per citizen + planet +
 * day + hour-bucket + visit count, so behavior is coherent,
 * reproducible and auditable, yet revisits and different hours
 * differ. Utility-weighted action choice from personality/mood/job/
 * hobby + day phase + weather + festival/event flags. LOD: near/
 * featured citizens get full activity + location + dialogue + emote;
 * mid crowd is summarized as district flow counts; dormant citizens
 * are never fake-simulated. Ambient citizen life is free — credits
 * only ever charge user actions. Family-safe action set; citizens
 * never stalk/harass the player; block/privacy rules unchanged. */

export type DayPhase = "dawn" | "morning" | "midday" | "afternoon"
  | "evening" | "night";
export type Weather = "clear" | "star-rain" | "nebula-fog" | "solar-breeze"
  | "meteor-shower" | "quiet-snow";

export interface CitizenBehavior {
  action: string;
  actionKind: string;
  location: string;
  district: string;
  dialogue: string;
  emote: string;
  moodNow: string;
  questContext: string;
  seed: string;
}

export interface BehaviorInput {
  planet: string;
  citizenIndex: number;
  name: string;
  job: string;
  hobby: string;
  personality: string;
  mood: string;
  home: string;
  district: string;
  districts: string[];
  daySeed?: number;
  hour?: number;
  visit?: number;
  friendship?: number;
  chapter?: number;
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: string): () => number {
  let a = hash(seed) || 1;
  return () => {
    a ^= a << 13; a >>>= 0;
    a ^= a >> 17;
    a ^= a << 5; a >>>= 0;
    return (a % 100000) / 100000;
  };
}

export function dayPhaseFor(hour: number): DayPhase {
  if (hour < 5) return "night";
  if (hour < 8) return "dawn";
  if (hour < 12) return "morning";
  if (hour < 15) return "midday";
  if (hour < 18) return "afternoon";
  if (hour < 22) return "evening";
  return "night";
}

const WEATHERS: Weather[] = ["clear", "star-rain", "nebula-fog",
  "solar-breeze", "meteor-shower", "quiet-snow"];

export function weatherFor(planet: string, daySeed: number,
                           hourBucket: number): Weather {
  const r = rng(`${planet}|weather|${daySeed}|${hourBucket}`);
  return WEATHERS[Math.floor(r() * WEATHERS.length)];
}

interface ActionDef {
  kind: string;
  weight: number;
  phases: DayPhase[];
  places: string[];
  text: (c: BehaviorInput, place: string) => string;
  dialogue: (c: BehaviorInput) => string;
  emote: string;
  quest: string;
  traitBoost?: Record<string, number>;
  weatherBoost?: Partial<Record<Weather, number>>;
}

const ACTIONS: ActionDef[] = [
  { kind: "work", weight: 22, phases: ["morning", "midday", "afternoon"],
    places: ["workshop", "studio desk", "guild hall", "market stall"],
    text: (c, p) => `working as ${c.job} at the ${p}, humming a ${c.hobby} tune between tasks`,
    dialogue: (c) => `Busy morning! Being ${c.job} keeps my hands happy — ask me about my mini-quest when you have a moment.`,
    emote: "🛠️", quest: "Their mini-quest grows out of today's work problem." },
  { kind: "wander", weight: 12,
    phases: ["dawn", "morning", "midday", "afternoon", "evening"],
    places: ["lantern lane", "portal plaza", "garden steps", "dock boardwalk"],
    text: (c, p) => `wandering ${p}, greeting neighbors and window-shopping for ${c.hobby} supplies`,
    dialogue: () => `Lovely ${"day"} for a wander — every corner of this planet surprises me.`,
    emote: "🚶", quest: "A wandering citizen notices something odd worth investigating.",
    traitBoost: { curious: 8, dreamy: 6, playful: 5 } },
  { kind: "market", weight: 11, phases: ["morning", "midday", "afternoon", "evening"],
    places: ["market square", "traveling merchant row", "spice arcade"],
    text: (c, p) => `trading at ${p}, bargaining kindly over ${c.hobby} materials`,
    dialogue: () => `The traveling merchant swears these moonberries are fresh — help me judge the price?`,
    emote: "🧺", quest: "Market-help context: prices, deliveries, a missing crate." },
  { kind: "library", weight: 8, phases: ["morning", "midday", "afternoon", "evening"],
    places: ["library nook", "scholar tower steps", "archive balcony"],
    text: (c, p) => `reading at the ${p}, researching ${c.hobby} and planet lore`,
    dialogue: () => `I just learned our district's founding story — want the short version or the dramatic one?`,
    emote: "📚", quest: "A lore clue here feeds their chapter quest.",
    traitBoost: { wise: 8, curious: 6, precise: 5 },
    weatherBoost: { "nebula-fog": 6, "quiet-snow": 6 } },
  { kind: "teach", weight: 9, phases: ["morning", "midday", "afternoon"],
    places: ["arena ring", "skill-moon classroom", "practice court"],
    text: (c, p) => `teaching ${c.hobby} basics at the ${p} to two eager apprentices`,
    dialogue: (c) => `Watch my form, then try it yourself — teaching ${c.hobby} is my favorite part of the week.`,
    emote: "🎓", quest: "Teaching quest context: help an apprentice practice.",
    traitBoost: { patient: 8, warm: 6, wise: 5 } },
  { kind: "hobby", weight: 12,
    phases: ["dawn", "morning", "midday", "afternoon", "evening"],
    places: ["garden terrace", "rooftop studio", "riverbank", "home porch"],
    text: (c, p) => `practicing ${c.hobby} at the ${p}, completely absorbed`,
    dialogue: (c) => `${c.hobby} time is sacred time. Want to see what I made yesterday?`,
    emote: "🎨", quest: "Their hobby project needs one missing ingredient.",
    traitBoost: { dreamy: 7, playful: 6, cheerful: 5 } },
  { kind: "family", weight: 10, phases: ["dawn", "evening", "night", "midday"],
    places: ["home", "family table", "courtyard"],
    text: (c, p) => `at ${p} (${c.home}) sharing a meal and stories with family`,
    dialogue: () => `Family first — we were just retelling the comet-night story. Sit, there's always room.`,
    emote: "🏡", quest: "Family errand context: a gift, a recipe, a reunion." },
  { kind: "socialize", weight: 10, phases: ["midday", "afternoon", "evening"],
    places: ["tea house", "festival green", "story circle"],
    text: (c, p) => `socializing at the ${p}, swapping rumors and ${c.hobby} tips`,
    dialogue: () => `Did you hear? A cousin of mine on another planet needs help — explorers carry the best news.`,
    emote: "💬", quest: "Rumor here may point to a citizen referral quest.",
    traitBoost: { warm: 7, witty: 6, cheerful: 6, shy: -5 } },
  { kind: "help-neighbor", weight: 8,
    phases: ["morning", "midday", "afternoon", "evening"],
    places: ["neighbor's gate", "community board", "repair bench"],
    text: (c, p) => `helping a neighbor at the ${p} — kindness is local law here`,
    dialogue: () => `We look after each other on this planet. Lend a hand and the whole district glows.`,
    emote: "🤝", quest: "Helping spawns/refreshes their personal mini-quest context.",
    traitBoost: { gentle: 8, warm: 6, brave: 4 } },
  { kind: "celebrate", weight: 6, phases: ["afternoon", "evening"],
    places: ["festival green", "lantern bridge", "dance plaza"],
    text: (c, p) => `celebrating at the ${p} — music, lanterns, and ${c.hobby} show-and-tell`,
    dialogue: () => `Festival energy! Dance one round, then I'll tell you my quest with confetti on it.`,
    emote: "🎉", quest: "Festival-prep context: decorations, rehearsals, lost props.",
    weatherBoost: { "star-rain": 10, "meteor-shower": 8 } },
  { kind: "travel", weight: 5, phases: ["dawn", "morning", "afternoon"],
    places: ["spaceship dock", "portal ring", "merchant caravan gate"],
    text: (c, p) => `at the ${p}, packing ${c.hobby} goods for a merchant/performer trip to another district`,
    dialogue: () => `Off to trade stories and supplies two districts over — wish me clear lanes!`,
    emote: "🛸", quest: "Delivery/travel context across districts or planets.",
    traitBoost: { brave: 6, bold: 6, curious: 5 } },
  { kind: "shelter", weight: 3,
    phases: ["dawn", "morning", "midday", "afternoon", "evening", "night"],
    places: ["awning cafe", "library doorway", "covered arcade"],
    text: (c, p) => `sheltering at the ${p}, watching the weather and sketching ${c.hobby} ideas`,
    dialogue: () => `Weather's putting on a show — best seat in the district, honestly.`,
    emote: "☂️", quest: "Weather errand: escort, rescue a banner, dry the festival bunting.",
    weatherBoost: { "star-rain": 14, "quiet-snow": 10, "nebula-fog": 8 } },
  { kind: "rest", weight: 22, phases: ["night", "dawn"],
    places: ["home", "hammock grove", "quiet observatory"],
    text: (c, p) => `resting at ${p} (${c.home}), dreaming in ${c.hobby} colors`,
    dialogue: () => `Shh… almost asleep. Come back at dawn and I'll be full of plans.`,
    emote: "🌙", quest: "Dream clue for tomorrow's chapter quest." },
  { kind: "stargaze", weight: 6, phases: ["evening", "night"],
    places: ["observatory hill", "rooftop", "dock pier"],
    text: (c, p) => `stargazing at the ${p}, naming constellations after ${c.hobby} heroes`,
    dialogue: () => `That bright one? We call it the Lantern. Somewhere out there, another planet's citizens are looking back.`,
    emote: "🔭", quest: "Star-chart errand or Three Stars rumor (clue only, never a map pin).",
    weatherBoost: { clear: 8, "meteor-shower": 12 } },
];

const MOOD_NOW = ["hopeful", "festival-excited", "quietly proud",
  "bursting with an idea", "a little rushed", "cozy and calm",
  "homesick for a neighboring planet", "tired but determined"];

export function citizenBehavior(input: BehaviorInput): CitizenBehavior {
  const daySeed = input.daySeed ?? Math.floor(Date.now() / 86400000);
  const hour = input.hour ?? new Date().getHours();
  const hourBucket = Math.floor(hour / 3); // 8 coherent blocks/day
  const visit = input.visit ?? 0;
  const phase = dayPhaseFor(hour);
  const weather = weatherFor(input.planet, daySeed, hourBucket);
  const seed = `${input.planet}|citizen-behavior|${input.citizenIndex}`
    + `|${daySeed}|${hourBucket}|visit-${visit}`;
  const r = rng(seed);

  const festival = hash(`${input.planet}|festival|${daySeed}`) % 7 === 0;
  let total = 0;
  const weighted = ACTIONS.map((a) => {
    let w = a.weight;
    if (!a.phases.includes(phase)) w *= 0.12;
    w += a.traitBoost?.[input.personality] ?? 0;
    w += a.weatherBoost?.[weather] ?? 0;
    if (festival && (a.kind === "celebrate" || a.kind === "socialize"
        || a.kind === "market")) w += 10;
    if ((input.friendship ?? 0) > 0
        && (a.kind === "socialize" || a.kind === "help-neighbor")) w += 4;
    if ((input.chapter ?? 0) > 0 && a.kind === "teach") w += 3;
    w = Math.max(0.5, w);
    total += w;
    return { a, w };
  });
  let roll = r() * total;
  let chosen = weighted[0].a;
  for (const { a, w } of weighted) {
    roll -= w;
    if (roll <= 0) { chosen = a; break; }
  }
  const place = chosen.places[Math.floor(r() * chosen.places.length)];
  const districts = input.districts.length
    ? input.districts : [input.district];
  const district = chosen.kind === "travel" || chosen.kind === "wander"
    ? districts[Math.floor(r() * districts.length)]
    : input.district;
  const tails = [
    ` The ${district} bells just chimed.`,
    ` Someone nearby is humming the district anthem.`,
    ` A merchant cousin waved from across the way.`,
    ` The sky here never looks the same twice.`,
    ` My family will want the full story tonight.`,
    ` Starwire screens are showing today's festival board.`,
    ``, ``,
  ];
  const tail = tails[Math.floor(r() * tails.length)];
  return {
    action: chosen.text(input, place),
    actionKind: chosen.kind,
    location: `${place}, ${district}`,
    district,
    dialogue: chosen.dialogue(input) + tail,
    emote: chosen.emote,
    moodNow: MOOD_NOW[Math.floor(r() * MOOD_NOW.length)],
    questContext: chosen.quest,
    seed,
  };
}

/** Mid-crowd LOD: district flow summary without simulating everyone. */
export function crowdFlow(planet: string, districts: string[],
                          citizensLabel: string,
                          daySeed = Math.floor(Date.now() / 86400000),
                          hour = new Date().getHours()) {
  const phase = dayPhaseFor(hour);
  const weather = weatherFor(planet, daySeed, Math.floor(hour / 3));
  const r = rng(`${planet}|crowd|${daySeed}|${Math.floor(hour / 3)}`);
  const base = phase === "night" ? 0.08 : phase === "dawn" ? 0.25
    : phase === "evening" ? 0.65 : 0.85;
  const weatherFactor = weather === "star-rain" || weather === "quiet-snow"
    ? 0.55 : weather === "meteor-shower" ? 1.25 : 1;
  return {
    phase, weather,
    districts: districts.map((d) => ({
      district: d,
      density: Math.min(1, Math.max(0.03,
        base * weatherFactor * (0.6 + r() * 0.8))),
      note: phase === "night" ? "mostly home asleep"
        : weather === "star-rain" ? "sheltering under awnings, cafes full"
        : weather === "meteor-shower" ? "crowds gathering to watch"
        : "citizens moving between home, work and social spots",
    })),
    populationLabel: citizensLabel,
    honest: "Near citizens run the full behavior engine; mid crowd "
      + "is animated routine flow; dormant citizens summarized — "
      + "never billions of simultaneous simulations claimed.",
  };
}
