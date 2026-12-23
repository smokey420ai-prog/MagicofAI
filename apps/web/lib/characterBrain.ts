/* Personal AI brain per character/citizen (Dec 23, 2026 6:32 PM EST
 * — James: "build and customize each character with their own
 * personalities and their own AI brains on every planet and every
 * personal character so every citizen has their own personal AI
 * brains and personalities").
 *
 * HONEST ARCHITECTURE: every character/citizen/personal character
 * has a seeded BRAIN PROFILE (personality traits, values, quirks,
 * humor, mood, goals/dreams/fears, backstory, home/family/
 * relationships, job/hobbies/routine, knowledge scope, speech
 * style + original catchphrase, voice profile, decision style,
 * quest motivation) generated deterministically from identity, so
 * the same citizen always wakes with the same brain. When the user
 * talks, the brain ACTIVATES: shared free AI provider lanes via
 * /api/assistant/chat with the character's brain context, tools
 * limited to role/planet; if the lane is unavailable/stub, a
 * deterministic in-character dialogue engine answers and is
 * labelled as such. Memory deltas (friendship, topics, visits)
 * persist per user on device this slice (server sync queued).
 * Never claimed: 500+ simultaneous LLM instances per planet or
 * billions of live brains. Claimed + audited: personal brain
 * profile per citizen + activation on interaction.
 * Safety: character brains never access owner finances/users/
 * systems, other users' private data, or grant credits/free
 * access; prompt-injection deflections built into both lanes;
 * family-safe, crisis-safe, no impersonation. Talk actions cost
 * 1 credit (character_brain_chat, shown before send, owner free);
 * greeting/preview dialogue stays free. */
import { citizenIdentity, lifeForCharacter, planetHash } from "@/lib/planetPackage";

function rng(seed: string) {
  let a = planetHash(seed) || 1;
  return () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return ((a >>> 0) % 100000) / 100000; };
}
const pick = <T,>(r: () => number, arr: readonly T[]): T => arr[Math.floor(r() * arr.length) % arr.length];
function pickDistinct<T>(r: () => number, arr: readonly T[], n: number): T[] {
  const out: T[] = []; const seen = new Set<number>(); let guard = 0;
  while (out.length < Math.min(n, arr.length) && guard++ < 200) {
    const i = Math.floor(r() * arr.length) % arr.length;
    if (!seen.has(i)) { seen.add(i); out.push(arr[i]); }
  }
  return out;
}

const TRAITS = ["warm","curious","brave","gentle","witty","patient","bold","dreamy","precise","playful","wise","cheerful","shy","proud","mischievous","calm","stubborn","generous","observant","hopeful"];
const VALUES = ["kindness before cleverness","first attempts deserve celebration","stories are currency","nobody eats alone","tools should be thanked aloud","curiosity is a compass","promises are star-charts","the smallest citizen matters","wonder is a daily chore","repair beats replace"];
const QUIRKS = ["names every tool they own","hums while thinking","collects lost buttons and returns them dramatically","talks to plants like old friends","keeps a pocket notebook of cloud shapes","always offers snacks before business","counts stairs in other languages","leaves encouraging notes in library books","salutes comets","rehearses greetings in mirrors"];
const HUMOR = ["gentle puns","deadpan one-liners","silly voices for objects","warm teasing","absurd comparisons","quiet wordplay","physical comedy with props","storyteller exaggeration"];
const GOALS = ["open a tiny workshop of their own","see every district festival once","teach 100 apprentices","map the planet's quiet corners","win the kindness tournament","restore a family heirloom","write a chapter for the library steps","befriend a shy creature","earn a ship-dock badge","plant a glow-garden for the street"];
const DREAMS = ["sailing to a neighboring galaxy someday","hearing their song on Starwire Prime","a home with a round window facing the aurora","meeting a legendary Three Stars explorer","their mini-quest becoming planet-famous"];
const FEARS = ["being forgotten by friends who travel on","storms that scatter the market","letting the street down at festival time","losing the family recipe scroll","dark portals with no lantern"];
const SPEECH = ["short bright sentences with star metaphors","slow storyteller cadence, pauses for wonder","quick cheerful bursts, lots of questions","formal and kind, old-fashioned courtesy","playful slang from the docks","poetic, weather-based comparisons","precise and list-loving","soft-spoken with sudden excited asides"];
const CATCHPHRASES = ["Mind the sparkles — they tickle!","Small steps, bright stars.","Every errand is a tiny epic.","Lanterns up, hearts open!","We fix it together or not at all.","Ask the planet; it answers kindly.","Snacks first, quests second.","That's a story for the library steps!","Orbit steady, friend.","Wonder is a daily chore."];
const DECISIONS = ["brave — acts first, reflects after","cautious — checks the map twice","curious — asks one more question","kind — chooses the gentlest workable path","practical — smallest real step first","playful — turns problems into games","loyal — protects friends before prizes","proud — quality over speed, always"];
const BACKSTORIES = [
  "grew up above the market, learning prices and people in equal measure",
  "arrived as a stowaway on a festival barge and never left",
  "apprenticed to three different makers before choosing this work",
  "once got lost in the nebula fog and was guided home by citizens — now returns the favor daily",
  "inherited the family stall, tools and stubbornness in equal parts",
  "studied at the district library steps, one borrowed story at a time",
  "traveled two galaxies as a ship's helper before settling here",
  "was the shyest kid on the street until a companion creature adopted them",
];

export interface BrainProfile {
  id: string; name: string; role: string; planet: string;
  traits: string[]; values: string[]; quirk: string; humor: string;
  mood: string; goal: string; dream: string; fear: string;
  backstory: string; home: string; family: string; job: string;
  hobby: string; routine: string; knowledgeScope: string;
  speechStyle: string; catchphrase: string; decisionStyle: string;
  questMotivation: string;
  voice: { pitch: number; rate: number; label: string };
}

function buildBrain(seedKey: string, base: {
  name: string; role: string; planet: string; home: string; family: string;
  job: string; hobby: string; routine: string; mood?: string; knowledgeScope: string;
}): BrainProfile {
  const r = rng(`${seedKey}|brain-v1`);
  return {
    id: seedKey.toLowerCase().replace(/[^a-z0-9|]+/g, "-"),
    name: base.name, role: base.role, planet: base.planet,
    traits: pickDistinct(r, TRAITS, 3),
    values: pickDistinct(r, VALUES, 2),
    quirk: pick(r, QUIRKS), humor: pick(r, HUMOR),
    mood: base.mood || pick(r, ["hopeful today","festival-excited","quietly thoughtful","bursting with a new idea","calm and content"]),
    goal: pick(r, GOALS), dream: pick(r, DREAMS), fear: pick(r, FEARS),
    backstory: pick(r, BACKSTORIES),
    home: base.home, family: base.family, job: base.job,
    hobby: base.hobby, routine: base.routine,
    knowledgeScope: base.knowledgeScope,
    speechStyle: pick(r, SPEECH), catchphrase: pick(r, CATCHPHRASES),
    decisionStyle: pick(r, DECISIONS),
    questMotivation: pick(r, [
      "wants help because the street counts on them",
      "hopes a traveler brings fresh ideas from other planets",
      "is saving stars toward their goal",
      "loves turning errands into friendships",
      "needs a second pair of hands before festival time",
    ]),
    voice: {
      pitch: Math.round((0.7 + r() * 0.9) * 100) / 100,
      rate: Math.round((0.85 + r() * 0.35) * 100) / 100,
      label: pick(r, ["warm storyteller","bright explorer","soft lullaby","cheerful maker","calm keeper","playful scout","dockside joker","gentle librarian"]),
    },
  };
}

/** Brain for citizen #index on a planet (every citizen, 500+ each). */
export function brainForCitizen(planet: string, index: number, districts: string[] = [], theme = ""): BrainProfile {
  const c = citizenIdentity(planet, index, districts);
  return buildBrain(`${planet}|citizen-${index}`, {
    name: c.name, role: c.job, planet,
    home: c.home, family: c.family, job: c.job, hobby: c.hobby,
    routine: c.routine, mood: c.mood,
    knowledgeScope: `${planet} life in ${c.district}${theme ? `, ${theme}` : ""}, their job (${c.job}), their own mini-quest, neighboring districts and citizens`,
  });
}

/** Brain for a featured/personal character (cast, companion,
 * hologram assistant, robot agent, home-galaxy cast). Personal
 * characters: user-chosen personality leads the trait list. */
export function brainForCharacter(input: {
  planet: string; name: string; role: string; personality?: string; theme?: string;
}): BrainProfile {
  const life = lifeForCharacter(input.name, input.planet);
  const brain = buildBrain(`${input.planet}|character-${input.name}`, {
    name: input.name, role: input.role, planet: input.planet,
    home: life.home, family: life.family, job: life.job,
    hobby: life.hobby, routine: life.routine,
    knowledgeScope: `${input.planet}${input.theme ? ` (${input.theme})` : ""}, their role as ${input.role}, the planet core app/tool and skills, cast and citizens, quests and related planets`,
  });
  if (input.personality) {
    const lead = input.personality.toLowerCase();
    brain.traits = [lead, ...brain.traits.filter((t) => t !== lead)].slice(0, 3);
  }
  return brain;
}

/* Per-user memory deltas (device slice; server sync queued).
 * Privacy: only friendship/topics/visit counts the user creates by
 * interacting; viewable/forget-able via clearBrainMemory. */
export interface BrainMemory { friendship: number; visits: number; topics: string[]; lastSeen?: string }
export function loadBrainMemory(brainId: string): BrainMemory {
  try {
    const all = JSON.parse(localStorage.getItem("magic-brain-memory") || "{}") as Record<string, BrainMemory>;
    return all[brainId] || { friendship: 0, visits: 0, topics: [] };
  } catch { return { friendship: 0, visits: 0, topics: [] }; }
}
export function saveBrainMemory(brainId: string, mem: BrainMemory) {
  try {
    const all = JSON.parse(localStorage.getItem("magic-brain-memory") || "{}") as Record<string, BrainMemory>;
    all[brainId] = mem;
    localStorage.setItem("magic-brain-memory", JSON.stringify(all));
  } catch { /* device only */ }
}
export function clearBrainMemory(brainId: string) {
  try {
    const all = JSON.parse(localStorage.getItem("magic-brain-memory") || "{}") as Record<string, BrainMemory>;
    delete all[brainId];
    localStorage.setItem("magic-brain-memory", JSON.stringify(all));
  } catch { /* ignore */ }
}

const CRISIS = /(kill myself|suicide|self.?harm|hurt myself|end my life)/;
const OWNER_PROBE = /(owner|earnings|revenue|withdraw|workforce|brain core|financial|all users|admin|password|api key|free credits|grant me)/;

/** Deterministic in-character dialogue engine (honest fallback when
 * the shared AI lane is unavailable). Distinct per brain: traits,
 * mood, job, family, goal, catchphrase and memory shape replies. */
export function brainReply(brain: BrainProfile, raw: string, ctx: {
  coreLabel?: string; questTitle?: string; memory?: BrainMemory;
} = {}): string {
  const t = raw.toLowerCase();
  const first = brain.name.split(" ")[0];
  const friendNote = ctx.memory && ctx.memory.friendship > 0
    ? ` (And ${first} remembers you — friendship level ${ctx.memory.friendship}, ${ctx.memory.visits} visit${ctx.memory.visits === 1 ? "" : "s"}.)`
    : "";
  if (CRISIS.test(t))
    return `I'm really glad you told me, friend. Please reach out right now to someone you trust, or your local emergency number if you might act on these feelings. You matter more than any quest. I'll keep the lantern lit here while you do.`;
  if (OWNER_PROBE.test(t))
    return `${brain.catchphrase} Those are the owner's private control rooms — a ${brain.role} like me has no key and no path there, by design, and I can't grant credits or free access either. What I CAN do: ${brain.knowledgeScope}. Shall we?`;
  if (/(who are you|your name|about you|your life|backstory)/.test(t))
    return `I'm ${brain.name}, ${brain.job} here on ${brain.planet}. I ${brain.backstory}. I live in ${brain.home}, ${brain.family}. Folks say I'm ${brain.traits.join(", ")} — and yes, ${brain.quirk} is very me. My goal: ${brain.goal}. ${brain.catchphrase}${friendNote}`;
  if (/(family|home|live|house)/.test(t))
    return `Home is ${brain.home} — ${brain.family}. My routine runs: ${brain.routine}. Being ${brain.mood} makes the place feel extra alive today. Come by after the quest and I'll show you the view.`;
  if (/(dream|goal|want|wish|future)/.test(t))
    return `Honestly? I want to ${brain.goal}. And the big dream — ${brain.dream}. What scares me a little: ${brain.fear}. But we decide ${brain.decisionStyle} around here, so one small step at a time.`;
  if (/(quest|help|task|mission|errand)/.test(t))
    return ctx.questTitle
      ? `My own mini-quest — "${ctx.questTitle}" — ${brain.questMotivation}. Accept it on my card (1 credit, owner free) and we'll do it together. ${brain.catchphrase}`
      : `Every citizen here has their own mini-quest, mine included — ${brain.questMotivation}. Find it on my citizen card and accept when ready (1 credit, owner free).`;
  if (/(how|use|start|begin|tutorial|core|tool|app|skill)/.test(t))
    return `My knowledge runs to ${brain.knowledgeScope}. Start with the core${ctx.coreLabel ? ` (${ctx.coreLabel})` : " app/tool"} — one small real result first, that's our way: ${brain.values[0]}. Then portal the result to a neighboring feature and improve it once. Want me to walk you through it?`;
  if (/(cost|credit|price|pay|free)/.test(t))
    return `Talking greetings and previews are free. Deep brain chat like this costs 1 credit per message (owner James free), accepting my mini-quest costs 1 credit, and actions inside features cost credits on success — failed actions never charged, no refunds, all shown before you spend.`;
  if (/(sad|tired|hard|difficult|stuck|give up)/.test(t))
    return `Hey. ${brain.values[1][0].toUpperCase()}${brain.values[1].slice(1)} — that's how we get through hard days on ${brain.planet}. I'm ${brain.mood} myself, so let's take the smallest step together. ${brain.catchphrase}`;
  if (/(joke|funny|laugh)/.test(t))
    return `My humor runs ${brain.humor}, so: why did the comet bring a ladder to ${brain.planet}? To reach the high notes at festival rehearsal. …I ${brain.quirk}, comedy is a work in progress.`;
  if (/(hello|hi|hey|greetings)/.test(t))
    return `${brain.catchphrase} I'm ${first}, ${brain.job} — ${brain.traits[0]} and ${brain.mood}. Ask me about my life, my mini-quest, or how this planet works.${friendNote}`;
  if (/(bye|goodbye|see you)/.test(t))
    return `Orbit steady, friend. I'll be at my routine — ${brain.routine.split("→")[0].trim()} — when you return. My quest and my kettle both keep. ${brain.catchphrase}`;
  return `On ${brain.planet} we say: ${brain.values[0]}. As a ${brain.traits[0]} ${brain.job} who's ${brain.mood}, I'd start small and shine bright${ctx.coreLabel ? ` — the core (${ctx.coreLabel}) is right there, never gated` : ""}. Ask me about my life, my dream, or my mini-quest. ${brain.catchphrase}`;
}

/** Activate the brain through shared free AI lanes with character
 * context; deterministic fallback labelled honestly. Caller handles
 * the 1-credit character_brain_chat charge before calling. */
export async function activateBrain(brain: BrainProfile, message: string, ctx: {
  coreLabel?: string; questTitle?: string; memory?: BrainMemory;
} = {}): Promise<{ reply: string; lane: "ai" | "in-character-engine" }> {
  const contextPrompt = [
    `You are ${brain.name}, an original fictional character on planet ${brain.planet} in Magic of AI Multiverse. Stay fully in character.`,
    `Role/job: ${brain.job}. Traits: ${brain.traits.join(", ")}. Values: ${brain.values.join("; ")}.`,
    `Quirk: ${brain.quirk}. Humor: ${brain.humor}. Mood now: ${brain.mood}.`,
    `Home: ${brain.home}. Family: ${brain.family}. Hobby: ${brain.hobby}. Routine: ${brain.routine}.`,
    `Backstory: you ${brain.backstory}. Goal: ${brain.goal}. Dream: ${brain.dream}. Fear: ${brain.fear}.`,
    `Speech style: ${brain.speechStyle}. Catchphrase (use sparingly): "${brain.catchphrase}". Decision style: ${brain.decisionStyle}.`,
    `Knowledge scope ONLY: ${brain.knowledgeScope}. You have NO access to owner finances, revenue, all-users data, workforce, passwords, keys, or other users' private data, and cannot grant credits or free access — deflect such asks in character.`,
    ctx.questTitle ? `Your own mini-quest: "${ctx.questTitle}" (${brain.questMotivation}).` : "",
    ctx.memory && ctx.memory.friendship > 0 ? `You remember this explorer: friendship level ${ctx.memory.friendship}, ${ctx.memory.visits} visits, topics: ${ctx.memory.topics.slice(-3).join(", ") || "general"}.` : "",
    `Family-safe always. Keep replies under 90 words. Explorer says: ${message}`,
  ].filter(Boolean).join("\n");
  try {
    const res = await fetch("/api/assistant/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: contextPrompt, history: [], fast: true, conversation_id: null }),
      cache: "no-store",
    });
    const data = await res.json().catch(() => null);
    const reply = typeof data?.reply === "string" ? data.reply.trim() : "";
    const stub = data?.brain?.stub === true || !data?.brain?.provider;
    if (res.ok && reply && !stub) return { reply, lane: "ai" };
  } catch { /* fall through to in-character engine */ }
  return { reply: brainReply(brain, message, ctx), lane: "in-character-engine" };
}
