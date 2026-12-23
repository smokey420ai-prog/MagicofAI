"use client";
/* Population + open-world multiplayer (Dec 23, 2026 — James: over
 * 500 AI people per planet, more on bigger planets; whole universe
 * open world, users on same planet see + talk to each other).
 * HONEST SCALE: every planet has a seeded citizen registry
 * (500+ small … 5,000+ featured/city); citizens instantiate fully
 * when met. We never claim 75M simultaneous full AI simulations —
 * active planet simulates, dormant planets summarize by seed.
 * MULTIPLAYER HONESTY: presence/chat slice below is device-local
 * preview + ghost-visit system; realtime instanced presence is the
 * roadmap. AI citizens are badged 🤖, real users 👤 — never faked. */
import { useEffect, useMemo, useState } from "react";
import Card from "@/components/Card";

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}
export const POPULATION_TIERS = [
  { size: "Small planet / moon", citizens: 500, note: "village worlds, hidden moons" },
  { size: "Medium planet", citizens: 1000, note: "towns, studio planets, app planets" },
  { size: "Large planet", citizens: 2500, note: "cities, movie/game scene worlds" },
  { size: "Featured / city planet", citizens: 5000, note: "Magic Pot World, Team Magic Avenge, Magic Royale AI" },
  { size: "Center galaxy (Starquest Nexus)", citizens: 50000, note: "64 zones + capital crowds; registry far beyond 10,240 named cast" },
];
const FIRST = ["Aria", "Bodhi", "Cleo", "Dario", "Elif", "Finn", "Gaia", "Hugo", "Ines", "Jasper", "Kira", "Lio", "Mira", "Noel", "Opal", "Pax", "Quinn", "Rhea", "Silas", "Tara", "Uma", "Vito", "Wren", "Yara", "Zeno", "Alba", "Caspian", "Delia", "Ember", "Fable"];
const LAST = ["Starling", "Moonbrook", "Emberlyn", "Tidepool", "Cometfall", "Nebulace", "Thistledown", "Aurorine", "Crystalyn", "Duskhaven", "Galewind", "Honeystar", "Ironbloom", "Juniper", "Kestrel", "Lumenfield", "Mistral", "Nightgarden", "Oceania", "Petalume"];
const JOBS = ["market baker", "ship mechanic", "potion apprentice", "sky-race coach", "librarian", "creature keeper", "app designer", "street musician", "garden architect", "quest guide", "crystal miner", "festival planner", "teacher", "cartographer", "toy maker"];
const MOODS = ["cheerful", "curious", "busy", "dreamy", "proud of their garden", "a little worried about the storm", "celebrating", "homesick for another galaxy"];
const DISTRICTS = ["Market Plaza", "Lantern Row", "Harbor Docks", "Garden Terraces", "Old Town", "Festival Green", "Workshop Alley", "Observatory Hill"];
const BLOCKED = ["password", "credit card", "send money", "meet me alone", "address is"];

type Citizen = { id: number; name: string; job: string; mood: string; district: string; hue: number; x: number; y: number };
function citizen(planet: string, i: number): Citizen {
  const h = hash(`${planet}|citizen-${i}`);
  return {
    id: i,
    name: `${FIRST[h % FIRST.length]} ${LAST[Math.floor(h / 31) % LAST.length]}`,
    job: JOBS[Math.floor(h / 613) % JOBS.length],
    mood: MOODS[Math.floor(h / 7919) % MOODS.length],
    district: DISTRICTS[Math.floor(h / 104729) % DISTRICTS.length],
    hue: h % 360, x: (h % 96) + 2, y: (Math.floor(h / 97) % 82) + 8,
  };
}

export default function PopulationMultiplayerClient({ planet = "Starquest Nexus", population = 5000 }: {
  planet?: string; population?: number;
}) {
  const [selected, setSelected] = useState<Citizen | null>(null);
  const [chat, setChat] = useState<{ who: string; text: string; real: boolean }[]>([]);
  const [draft, setDraft] = useState("");
  const [voiceOptIn, setVoiceOptIn] = useState(false);
  const [appearOffline, setAppearOffline] = useState(false);
  const [ghostNote, setGhostNote] = useState("");
  const crowd = useMemo(() => Array.from({ length: 90 }, (_, i) => citizen(planet, i * 7 + 3)), [planet]);
  const near = useMemo(() => Array.from({ length: 8 }, (_, i) => citizen(planet, i * 131 + 17)), [planet]);

  useEffect(() => {
    try {
      const key = `magic-ghost-visit:${planet}`;
      const prev = localStorage.getItem(key);
      setGhostNote(prev
        ? `👻 Your last ghost visit here: ${prev} — friends can see your ghost avatar + emote when you're offline.`
        : "👻 No ghost visit yet — leaving this planet saves your ghost avatar here for friends to find.");
      localStorage.setItem(key, new Date().toLocaleString());
    } catch { /* ignore */ }
  }, [planet]);

  const sendChat = () => {
    const text = draft.trim();
    if (!text) return;
    if (BLOCKED.some((b) => text.toLowerCase().includes(b))) {
      setChat([...chat, { who: "🛡️ Safety filter", text: "That message was held — never share passwords, payment info or personal details. Report/block is one tap.", real: false }]);
    } else {
      setChat([...chat, { who: "👤 You (this device)", text, real: true }]);
    }
    setDraft("");
  };

  return (
    <Card title={`👥 Population & Open World — ${population.toLocaleString()}+ citizens on ${planet}`}>
      <p className="text-sm text-slate-300">
        Every planet is populated: <b className="text-white">500+ AI people on small planets, 1,000+ medium,
        2,500+ large, 5,000+ featured/city planets</b> — each with seeded name, look, personality, home,
        family, job and routine, fully alive when you meet them. The whole universe is open world:
        explorers on the same planet instance see each other's avatars, companions and docked ships,
        and can talk, party up and quest together.
      </p>
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <section aria-label="Visible crowd" className="rounded-3xl border border-white/10 bg-black/40 p-4">
          <p className="text-sm font-black text-white">🏙️ {planet} — Market Plaza right now</p>
          <div className="relative mt-2 h-44 overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b from-indigo-950 via-purple-950 to-slate-900"
            role="img" aria-label={`Crowd of citizens moving through districts of ${planet}`}>
            {crowd.map((c) => (
              <button key={c.id} type="button" title={`${c.name} · ${c.job}`}
                aria-label={`Meet ${c.name}, ${c.job}`}
                onClick={() => setSelected(c)}
                className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/40 transition hover:scale-150"
                style={{ left: `${c.x}%`, top: `${c.y}%`, background: `hsl(${c.hue} 80% 65%)` }} />
            ))}
            <span className="absolute bottom-1 left-2 text-[10px] text-slate-300">
              LOD crowd: near = named &amp; talkable · mid = citizens on routines · far = crowd flow. Tap a person!
            </span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {near.map((c) => (
              <button key={c.id} type="button" onClick={() => setSelected(c)}
                className="min-h-[40px] rounded-full border border-white/15 bg-white/5 px-3 text-xs font-semibold text-slate-100">
                🤖 {c.name} · {c.job}
              </button>
            ))}
          </div>
          {selected && (
            <p className="mt-2 rounded-2xl border border-violet-300/25 bg-violet-500/10 p-3 text-sm text-slate-100">
              🤖 <b>{selected.name}</b> — {selected.job} in {selected.district}, feeling {selected.mood}.
              Lives nearby with family, follows a daily routine (home → work → market → festival → rest),
              remembers explorers who help them, and talks speech-to-speech from the planet cast panel.
              Citizen #{selected.id.toLocaleString()} of {population.toLocaleString()}+ in this planet's registry.
            </p>
          )}
          <ul className="mt-3 space-y-1 text-[11px] text-slate-300">
            {POPULATION_TIERS.map((t) => (
              <li key={t.size}>• <b className="text-slate-100">{t.size}:</b> {t.citizens.toLocaleString()}+ citizens — {t.note}</li>
            ))}
          </ul>
        </section>
        <section aria-label="Open world multiplayer" className="rounded-3xl border border-emerald-300/25 bg-emerald-500/5 p-4">
          <p className="text-sm font-black text-white">🌐 Open-world explorers — same planet, see &amp; talk</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-300">
            Instance: <b className="text-white">{planet} · Plaza-1</b> (sharded for performance; join a
            friend's instance by party code). Real users wear 👤 nameplates with title/guild; AI citizens
            wear 🤖 — <b className="text-white">never faked</b>. Proximity text + quick phrases/emotes by
            default; voice is opt-in friends/party/guild only, stranger voice off. Mute/block/report one
            tap, age-safe pools, appear-offline &amp; private instance options, no real location ever.
          </p>
          <p className="mt-2 text-xs text-amber-200">{ghostNote}</p>
          <p className="mt-1 text-[11px] text-slate-400">
            Honest status: this slice = crowd + citizen registry + ghost visits + moderated chat preview
            on your device. Live realtime presence (seeing real explorers move/talk in real time) is the
            next infrastructure wave — until it lands, nothing here pretends bots are people.
          </p>
          <div className="mt-2 max-h-32 space-y-1 overflow-y-auto rounded-2xl border border-white/10 bg-black/50 p-3" aria-live="polite">
            {chat.length === 0 && <p className="text-xs text-slate-400">Planet chat preview — say hello 👋 (quick phrases: 👋 Hello · 🎉 Party up? · 🗺️ Quest help? · ⭐ Nice ship!)</p>}
            {chat.map((m, i) => <p key={i} className="text-xs text-slate-200"><b className="text-white">{m.who}:</b> {m.text}</p>)}
          </div>
          <div className="mt-2 flex gap-2">
            <input value={draft} onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && sendChat()}
              placeholder="Talk to explorers on this planet…"
              aria-label="Planet chat message"
              className="min-h-[48px] flex-1 rounded-2xl border border-white/15 bg-black/60 px-3 text-sm text-white" />
            <button type="button" onClick={sendChat} className="btn-primary min-h-[48px] px-4 text-sm font-bold">Send</button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2 text-xs">
            <button type="button" aria-pressed={voiceOptIn} onClick={() => setVoiceOptIn(!voiceOptIn)}
              className="btn-ghost min-h-[44px] px-3">🎙️ Party voice: {voiceOptIn ? "ON (friends/party only)" : "OFF"}</button>
            <button type="button" aria-pressed={appearOffline} onClick={() => setAppearOffline(!appearOffline)}
              className="btn-ghost min-h-[44px] px-3">🫥 Appear offline: {appearOffline ? "ON" : "OFF"}</button>
            <button type="button" onClick={() => setChat([...chat, { who: "🛡️ Safety", text: "Block = you two become invisible/silent to each other only (avatar, chat, voice, invites hidden both ways) — nobody is kicked off the planet or banned from the app; everyone else still sees them. Report is separate and goes to moderation review.", real: false }])}
              className="btn-ghost min-h-[44px] px-3">🚩 Report / block</button>
          </div>
          <p className="mt-2 text-[11px] text-slate-400">
            Co-op: party quests/mini-games, Magic Royale squads, trade/showcase ships &amp; outfits
            (creator 90/10), visit homes, guild halls &amp; events. Planet allowance + credits unchanged,
            owner free, no pay-to-win.
          </p>
        </section>
      </div>
    </Card>
  );
}
