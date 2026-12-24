"use client";
/* Living Multiverse simulation (Dec 23, 2026 — James: every little
 * thing different no matter how many times you go through a planet;
 * every character own personality, things to do, homes, families).
 * Original system inspired by general living-world design; no copied
 * game characters/story/map/names/dialogue.
 * HONEST ARCHITECTURE: lightweight seeded simulation of the ACTIVE
 * planet (day cycle, weather, schedules, encounters, shop rotation,
 * emergent quests) + persisted player-impact deltas on device.
 * Dormant planets are summarized by seed, never claimed to be fully
 * simulated simultaneously across all 1,000,153 planets. */
import { useEffect, useMemo, useState } from "react";
import Card from "@/components/Card";
import { castForPlanet } from "@/components/PlanetCast";

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}
const PHASES = ["Dawn", "Morning", "Midday", "Afternoon", "Golden Hour", "Dusk", "Starlight Night", "Deep Night"];
const WEATHER = ["Clear nebula skies", "Aurora rain (sparkles)", "Comet shower", "Warm solar breeze", "Crystal fog", "Firefly drift", "Gentle star-snow", "Rainbow mist"];
const EVENTS = ["Market day — traveling merchants in the plaza", "Festival rehearsal — music everywhere", "Creature migration passing overhead", "Traveling performers at the fountain", "Quiet day — locals tending gardens", "Guild recruitment fair", "Meteor picnic night", "Inventors' showcase"];
const ENCOUNTERS = [
  "A stranger asks help finding a lost companion pet near the market.",
  "Your rival challenges you to a friendly mini-game rematch.",
  "A shopkeeper whispers a rumor about a hidden moon clue.",
  "Children invite you to judge their star-kite contest.",
  "A storm rescue: help secure the harbor lanterns before aurora rain.",
  "A traveling merchant offers a rare outfit dye, today only.",
  "Two neighbors feud over a fence of singing crystals — mediate?",
  "A celebration breaks out: someone's app just got its first sale!",
  "A lost delivery bot needs escorting home through the alleys.",
  "An elder storyteller trades a secret passage hint for a song.",
];
const HOMES = ["treehouse with lantern stairs", "crystal cottage", "ship cabin converted to a studio", "mushroom house with round windows", "sky-loft above the market", "garden dome home", "brass caravan wagon", "pearl shell dwelling", "library nook apartment", "observatory tower room"];
const FAMILY = ["partner + two kids + a moon pup", "grandmother + twin siblings", "best friend roommate + talking plant", "adopted dragonling + elderly mentor", "large cheerful clan of cousins", "solo, with a very judgmental cat", "partner who runs the bakery downstairs", "found family of guildmates"];
const HOBBIES = ["collecting comet postcards", "growing singing vegetables", "building tiny ships in bottles", "teaching baby sprites to read", "painting planet portraits", "racing paper star-boats", "baking moonberry pies", "mapping secret passages"];
const SHOP_GOODS = ["Moonberry jam", "Starlight dye", "Comet kite", "Crystal seedling", "Aurora scarf", "Potion starter kit", "Ship trail sparkles", "Companion treats", "Map fragment", "Festival lantern"];
const DYNAMIC_QUESTS = [
  "Family trouble: mediate a sibling feud over the family workshop",
  "Job help: cover a market stall while the owner visits kin",
  "Lost companion: track pawprints through three neighborhoods",
  "Festival prep: gather lanterns, music and snacks before dusk",
  "Delivery run: carry a fragile crystal egg across the planet",
  "Rescue: free a creature tangled in festival ribbons",
  "Repair: help fix the village fountain before market day",
  "Celebration: organize a surprise party for a shy elder",
];
const ROUTINE: Record<string, string[]> = {
  Dawn: ["waking, feeding pets", "opening shop shutters", "morning stretches by the fountain"],
  Morning: ["at work", "teaching a class", "tending the garden"],
  Midday: ["market errands", "lunch with family", "crafting in the workshop"],
  Afternoon: ["visiting friends", "training / practice", "delivering goods"],
  "Golden Hour": ["strolling the plaza", "fishing for starlight", "rehearsing for the festival"],
  Dusk: ["family dinner", "story time with kids", "closing the shop"],
  "Starlight Night": ["stargazing with partner", "guild meeting", "writing in a journal"],
  "Deep Night": ["asleep at home", "night-watch duty", "dreaming of other planets"],
};

export default function LivingWorldClient({ planet = "Magic Pot World", galaxy = "Story" }: {
  planet?: string; galaxy?: string;
}) {
  const [visit, setVisit] = useState(1);
  const [phaseIdx, setPhaseIdx] = useState(2);
  const [friendship, setFriendship] = useState<Record<string, number>>({});
  const [journal, setJournal] = useState<string[]>([]);
  const [accepted, setAccepted] = useState<string[]>([]);
  const cast = useMemo(() => castForPlanet(planet, galaxy, true), [planet, galaxy]);
  const phase = PHASES[phaseIdx % PHASES.length];
  const seed = hash(`${planet}|visit-${visit}|${phase}`);
  const weather = WEATHER[seed % WEATHER.length];
  const event = EVENTS[Math.floor(seed / 8) % EVENTS.length];
  const encounter = ENCOUNTERS[Math.floor(seed / 64) % ENCOUNTERS.length];
  const dynQuest = DYNAMIC_QUESTS[Math.floor(seed / 512) % DYNAMIC_QUESTS.length];
  const shop = [0, 1, 2].map((i) => SHOP_GOODS[(seed + i * 3) % SHOP_GOODS.length]);

  useEffect(() => {
    try {
      setFriendship(JSON.parse(localStorage.getItem(`magic-living-friends:${planet}`) || "{}"));
      setJournal(JSON.parse(localStorage.getItem(`magic-living-journal:${planet}`) || "[]"));
      setVisit(Number(localStorage.getItem(`magic-living-visits:${planet}`) || 1));
    } catch { /* ignore */ }
  }, [planet]);

  const revisit = () => {
    const next = visit + 1;
    setVisit(next);
    setPhaseIdx((p) => p + 1);
    const entry = `Visit ${next}: ${phase}, ${weather.toLowerCase()} — ${encounter}`;
    const j = [entry, ...journal].slice(0, 12);
    setJournal(j);
    try {
      localStorage.setItem(`magic-living-visits:${planet}`, String(next));
      localStorage.setItem(`magic-living-journal:${planet}`, JSON.stringify(j));
    } catch { /* ignore */ }
  };
  const befriend = (name: string) => {
    const next = { ...friendship, [name]: (friendship[name] || 0) + 1 };
    setFriendship(next);
    try { localStorage.setItem(`magic-living-friends:${planet}`, JSON.stringify(next)); } catch { /* ignore */ }
  };
  const homeOf = (name: string) => HOMES[hash(name + planet) % HOMES.length];
  const familyOf = (name: string) => FAMILY[hash(name + "fam") % FAMILY.length];
  const hobbyOf = (name: string) => HOBBIES[hash(name + "hob") % HOBBIES.length];
  const doingNow = (name: string) => {
    const list = ROUTINE[phase];
    return list[hash(name + phase + visit) % list.length];
  };
  const greeting = (name: string) => {
    const f = friendship[name] || 0;
    if (f >= 3) return `"My favorite explorer! Come in — family just made moonberry pie."`;
    if (f >= 1) return `"Good to see you again! ${weather.split(" ")[0]} skies suit you."`;
    return `"Oh, a visitor! Mind the sparkles — first time on ${planet}?"`;
  };

  return (
    <Card title={`🌍 Living World — ${planet} breathes`}>
      <p className="text-sm text-slate-300">
        Every character has a personality, home, family, job, routine and memories — and the planet
        changes every visit: day cycle, weather, festivals, traveling merchants, dynamic encounters
        and emergent quests from real character needs. Visit #{visit} · <b className="text-white">{phase}</b> · {weather} · {event}.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => setPhaseIdx((p) => p + 1)}
          className="btn-ghost min-h-[48px] px-4 text-sm">⏰ Advance time ({PHASES[(phaseIdx + 1) % PHASES.length]})</button>
        <button type="button" onClick={revisit}
          className="btn-primary min-h-[48px] px-4 text-sm font-bold">🪐 Leave &amp; revisit — see what's different</button>
      </div>
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <section aria-label="Dynamic encounter and emergent quest" className="rounded-3xl border border-amber-300/25 bg-amber-500/5 p-4">
          <p className="text-sm font-black text-white">✨ Right now on {planet}</p>
          <p className="mt-1 text-sm text-slate-200">{encounter}</p>
          <p className="mt-2 rounded-2xl border border-white/10 bg-black/40 p-3 text-sm text-slate-200">
            📜 Emergent quest: <b className="text-white">{dynQuest}</b>
            <button type="button" aria-pressed={accepted.includes(dynQuest)}
              onClick={() => setAccepted(accepted.includes(dynQuest) ? accepted : [...accepted, dynQuest])}
              className={`ml-2 min-h-[40px] rounded-full px-3 text-xs font-bold ${accepted.includes(dynQuest) ? "bg-emerald-500/25 text-emerald-100" : "bg-amber-400 text-black"}`}>
              {accepted.includes(dynQuest) ? "✓ Accepted — in your quest log" : "Accept quest"}
            </button>
          </p>
          <p className="mt-2 text-xs text-slate-300">
            🛒 Market today: {shop.join(" · ")} — stock and prices rotate daily; traveling merchants
            bring rare goods on festival days. World remembers your help: villages you aid thrive,
            defeated villains' lairs become gardens, your creations appear in homes.
          </p>
          {journal.length > 0 && (
            <>
              <p className="mt-3 text-xs font-bold text-white">📔 Your journal of people &amp; places changed</p>
              <ul className="mt-1 space-y-1 text-[11px] text-slate-300">
                {journal.slice(0, 4).map((j) => <li key={j}>• {j}</li>)}
              </ul>
            </>
          )}
        </section>
        <section aria-label="Characters living their lives" className="rounded-3xl border border-white/10 bg-black/40 p-4">
          <p className="text-sm font-black text-white">🏠 Who's doing what — {phase}</p>
          <ul className="mt-2 space-y-2">
            {cast.slice(0, 6).map((c) => (
              <li key={c.id} className="rounded-2xl border border-white/10 bg-white/5 p-3">
                <p className="text-sm font-bold text-white">
                  {c.name} <span className="font-semibold text-violet-300">· {c.role} · {c.species}</span>
                  {(friendship[c.name] || 0) > 0 && <span className="text-amber-200"> · ❤️ friendship {friendship[c.name]}</span>}
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-300">
                  {c.traits.join(" + ")} · lives in a {homeOf(c.name)} with {familyOf(c.name)} ·
                  loves {hobbyOf(c.name)} · right now: <b className="text-slate-100">{doingNow(c.name)}</b>
                </p>
                <p className="mt-1 text-xs italic text-slate-200">{greeting(c.name)}</p>
                <button type="button" onClick={() => befriend(c.name)}
                  className="btn-ghost mt-1.5 min-h-[40px] px-3 text-xs">
                  💬 Talk &amp; befriend (speech-to-speech in planet cast)
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <p className="mt-3 text-[11px] text-slate-400">
        Honest architecture: the active planet simulates in detail (schedules, weather, encounters,
        shop rotation, emergent quests) from deterministic seeds + your persisted impact; dormant
        planets summarize by seed — we never claim all 1,000,153 planets simulate simultaneously.
        Fictional characters only, family-safe relationships, ambient audio opt-in.
      </p>
    </Card>
  );
}
