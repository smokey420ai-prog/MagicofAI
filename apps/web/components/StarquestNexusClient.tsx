"use client";
/* Starquest Nexus (Dec 23, 2026 — James: one flagship game planet
 * with virtual-world adventure features/skills, like a video game).
 * 100% original Magic of AI Multiverse world: coined name, zones, quests,
 * characters, relics and copy. No film title/names/plot/scenes/IP.
 * Browser game planet (mobile-first, canvas-free DOM play so it
 * runs on any phone), progress in localStorage, cast speech below.
 * Playing is free; claiming a relic charges 1 credit (owner 0)
 * only on success. No gambling, no paid loot boxes, no pay-to-win. */
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import PlanetCast from "@/components/PlanetCast";
import { godPost } from "@/lib/god";
import FlagshipDepthPanel from "@/components/FlagshipDepthPanel";

const IN = "w-full rounded-lg bg-black/40 px-3 py-2 text-slate-100 outline-none ring-1 ring-white/10 focus:ring-violet-500";
const BTN = "rounded-lg bg-violet-600 px-4 py-2 font-semibold text-white disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-violet-300";
const GHOST = "rounded-lg bg-white/10 px-3 py-1.5 text-sm text-white hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-violet-300";

interface Save {
  avatarName: string; body: string; outfit: string; color: string; effect: string; pet: string;
  room: string; decor: string[]; keys: string[]; xp: number; stars: number;
  inventory: string[]; achievements: string[]; best: Record<string, number>;
  circle: string; hiddenStars: string[]; dailyDone: string;
}
const DEFAULT_SAVE: Save = {
  avatarName: "", body: "Star Sprite", outfit: "Orbit Cloak", color: "#8b5cf6",
  effect: "cosmic", pet: "Moon Fox", room: "", decor: [], keys: [], xp: 0, stars: 25,
  inventory: ["Portal Compass"], achievements: [], best: {}, circle: "", hiddenStars: [], dailyDone: "",
};
const ZONES = [
  { id: "hub", icon: "🌌", name: "Nexus Hub", blurb: "Spawn plaza, quest board, portals to every Magic studio." },
  { id: "race", icon: "🏎️", name: "Racing Nebula", blurb: "Hover-race dodge & collect — beat the ghost times." },
  { id: "arcade", icon: "🕹️", name: "Arcade Crystal", blurb: "Star-shooter timing + memory constellation." },
  { id: "library", icon: "📚", name: "Library Planet", blurb: "Riddles & trivia for the Knowledge Star Key." },
  { id: "music", icon: "🎵", name: "Music Arena", blurb: "Rhythm tap stage — then portal to Nebula Songforge." },
  { id: "workshop", icon: "🛠️", name: "Creator Workshop", blurb: "Decorate your room, design cosmetics, publish 90/10." },
  { id: "grove", icon: "🌿", name: "Companion Grove", blurb: "Help the cast, earn the Kindness Star Key, befriend companions." },
  { id: "plaza", icon: "🏪", name: "Marketplace Plaza", blurb: "Creator stalls for rooms/items/quests — 90% creator / 10% Magic." },
];
const TRIVIA = [
  { q: "Which planet is known as the Red Planet?", a: ["Mars", "Venus", "Jupiter"], right: 0 },
  { q: "What do bees collect from flowers to make honey?", a: ["Pollen only", "Nectar", "Sap"], right: 1 },
  { q: "How many sides does a hexagon have?", a: ["Five", "Seven", "Six"], right: 2 },
];
const KINDNESS = [
  { npc: "A lantern keeper's light went out before the festival.", choices: ["Relight it together", "Walk past"], good: 0 },
  { npc: "A new player can't find the Racing Nebula portal.", choices: ["Show them the map", "Race off alone"], good: 0 },
  { npc: "Your Star Circle teammate dropped their relic in the grove.", choices: ["Keep it", "Return it + help search"], good: 1 },
];
const DECOR = ["Nebula rug", "Crystal lamp", "Orbit hammock", "Star window", "Pet bed", "Trophy shelf", "Aurora curtain", "Mini stage"];
const GHOSTS = [
  { name: "Ghost · Comet Rider (NPC)", race: 18, shooter: 320 },
  { name: "Ghost · Arcade Wisp (NPC)", race: 14, shooter: 410 },
  { name: "Ghost · Nexus Champion (NPC)", race: 22, shooter: 480 },
];

export default function StarquestNexusClient() {
  const [save, setSave] = useState<Save>(DEFAULT_SAVE);
  const [zone, setZone] = useState("hub");
  const [msg, setMsg] = useState("");
  const [emote, setEmote] = useState("👋");
  // race
  const [lane, setLane] = useState(1); const [raceOn, setRaceOn] = useState(false);
  const [raceScore, setRaceScore] = useState(0); const [raceTick, setRaceTick] = useState(0);
  const raceRef = useRef<{ lane: number; score: number; tick: number }>({ lane: 1, score: 0, tick: 0 });
  // shooter
  const [shotPos, setShotPos] = useState(0); const [shotScore, setShotScore] = useState(0);
  const [shots, setShots] = useState(0); const [shotOn, setShotOn] = useState(false);
  // memory
  const [memSeq, setMemSeq] = useState<number[]>([]); const [memInput, setMemInput] = useState<number[]>([]);
  const [memFlash, setMemFlash] = useState(-1); const [memMsg, setMemMsg] = useState("");
  // rhythm
  const [beat, setBeat] = useState(0); const [rhythmScore, setRhythmScore] = useState(0); const [rhythmOn, setRhythmOn] = useState(false);
  const [triviaAns, setTriviaAns] = useState<number[]>([-1, -1, -1]);
  const [kindAns, setKindAns] = useState<number[]>([-1, -1, -1]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("magic-starquest-save");
      if (raw) setSave({ ...DEFAULT_SAVE, ...JSON.parse(raw) });
    } catch { /* fresh save */ }
    godPost("tools/planet-explore", { planet_id: "magic-game:starquest-nexus" }, true).catch(() => {});
  }, []);
  const persist = (next: Save) => {
    setSave(next);
    try { localStorage.setItem("magic-starquest-save", JSON.stringify(next)); } catch { /* ignore */ }
  };
  const level = 1 + Math.floor(save.xp / 100);
  const award = (base: Save, xp: number, stars: number, ach?: string): Save => ({
    ...base, xp: base.xp + xp, stars: base.stars + stars,
    achievements: ach && !base.achievements.includes(ach) ? [...base.achievements, ach] : base.achievements,
  });
  const earnKey = (key: string, relic: string) => {
    if (save.keys.includes(key)) { setMsg(`You already hold the ${key} Star Key.`); return; }
    const next = award({ ...save, keys: [...save.keys, key], inventory: [...save.inventory, relic] }, 60, 30, `${key} Key Bearer`);
    persist(next);
    setMsg(`🗝️ ${key} Star Key earned! +60 XP, +30 stars, relic added: ${relic}. Keys: ${next.keys.length}/3.`);
  };

  // Hover race: obstacles/stars stream down 3 lanes.
  const raceCells = useMemo(() => {
    const cells: { row: number; lane: number; kind: string }[] = [];
    for (let i = 0; i < 6; i++) {
      const t = raceTick - i;
      if (t < 0) continue;
      cells.push({ row: i, lane: (t * 7 + 1) % 3, kind: t % 3 === 0 ? "⭐" : "🪨" });
    }
    return cells;
  }, [raceTick]);
  useEffect(() => {
    if (!raceOn) return;
    const id = setInterval(() => {
      const r = raceRef.current; r.tick += 1;
      const hazardLane = (r.tick * 7 + 1) % 3;
      if (r.tick % 3 === 0 && hazardLane === r.lane) r.score += 2; // star collect
      else if (r.tick % 3 !== 0 && hazardLane === r.lane) r.score = Math.max(0, r.score - 1); // bump
      else r.score += 1;
      setRaceTick(r.tick); setRaceScore(r.score);
      if (r.tick >= 30) {
        setRaceOn(false);
        setSave((s) => {
          const best = Math.max(s.best.race || 0, r.score);
          const next = award({ ...s, best: { ...s.best, race: best } }, r.score, Math.floor(r.score / 2), r.score >= 22 ? "Nebula Racer" : undefined);
          try { localStorage.setItem("magic-starquest-save", JSON.stringify(next)); } catch { /* ignore */ }
          return next;
        });
        setMsg(`🏁 Race finished! Score ${r.score}. XP + stars banked. Ghost champion target: 22.`);
      }
    }, 450);
    return () => clearInterval(id);
  }, [raceOn]);
  const startRace = () => { raceRef.current = { lane, score: 0, tick: 0 }; setRaceScore(0); setRaceTick(0); setRaceOn(true); };
  const moveLane = (l: number) => { setLane(l); raceRef.current.lane = l; };

  useEffect(() => {
    if (!shotOn) return;
    const id = setInterval(() => setShotPos((p) => (p + 7) % 100), 60);
    return () => clearInterval(id);
  }, [shotOn]);
  const shoot = () => {
    const dist = Math.abs(shotPos - 50);
    const pts = dist <= 5 ? 100 : dist <= 12 ? 60 : dist <= 22 ? 30 : 0;
    const total = shotScore + pts; const n = shots + 1;
    setShotScore(total); setShots(n);
    if (n >= 5) {
      setShotOn(false);
      const best = Math.max(save.best.shooter || 0, total);
      persist(award({ ...save, best: { ...save.best, shooter: best } }, Math.floor(total / 10), Math.floor(total / 20), total >= 400 ? "Star Marksman" : undefined));
      setMsg(`🎯 Shooter done: ${total}/500. Best saved. NPC ghost champion: 480.`);
    } else setMsg(pts === 100 ? "Bullseye! +100" : pts ? `Hit +${pts}` : "Miss — wait for the star to cross the center ring.");
  };

  const startMemory = () => {
    const seq = Array.from({ length: 5 }, () => Math.floor(Math.random() * 4));
    setMemSeq(seq); setMemInput([]); setMemMsg("Watch the constellation…");
    seq.forEach((v, i) => {
      setTimeout(() => setMemFlash(v), 500 * (i + 1));
      setTimeout(() => setMemFlash(-1), 500 * (i + 1) + 350);
    });
    setTimeout(() => setMemMsg("Your turn — tap the stars in order."), 500 * seq.length + 400);
  };
  const tapMemory = (v: number) => {
    if (!memSeq.length) return;
    const next = [...memInput, v]; setMemInput(next);
    if (memSeq[next.length - 1] !== v) { setMemMsg("Constellation faded — try again, no penalty."); setMemSeq([]); return; }
    if (next.length === memSeq.length) {
      setMemMsg("✨ Constellation complete! +40 XP, +15 stars.");
      persist(award(save, 40, 15, "Constellation Keeper")); setMemSeq([]);
    }
  };

  useEffect(() => {
    if (!rhythmOn) return;
    const id = setInterval(() => setBeat((b) => (b + 1) % 4), 600);
    return () => clearInterval(id);
  }, [rhythmOn]);
  const tapBeat = () => {
    if (beat === 0) { setRhythmScore((s) => s + 10); setMsg("🎵 Perfect beat +10"); }
    else setMsg("Off-beat — tap when the first drum lights.");
    if (rhythmScore + 10 >= 50 && beat === 0) {
      setRhythmOn(false);
      persist(award({ ...save, best: { ...save.best, rhythm: Math.max(save.best.rhythm || 0, rhythmScore + 10) } }, 30, 10, "Arena Rhythm Star"));
      setMsg("🏆 Rhythm set complete! +30 XP. Portal to Nebula Songforge to make the full song.");
    }
  };

  const claimRelic = async () => {
    const key = `starquest-${Date.now()}`;
    const r = await godPost<{ ok: boolean; credits_charged: number }>(
      "tools/real-tool/charge", { tool: "starquest-relic", idempotency_key: key }, true);
    if (r.error || !r.data?.ok) { setMsg(`${r.error || "Could not charge credits — sign in / check balance."} Nothing was charged.`); return; }
    const relic = ["Aurora Cloak Pin", "Comet Trail Boots", "Crystal Pet Collar", "Nebula Room Banner"][save.inventory.length % 4];
    persist({ ...save, inventory: [...save.inventory, relic] });
    setMsg(r.data.credits_charged > 0
      ? `✨ Relic claimed for 1 credit: ${relic}. Cosmetic only — never pay-to-win.`
      : `✨ Relic claimed free (owner): ${relic}.`);
  };
  const findHiddenStar = (spot: string) => {
    if (save.hiddenStars.includes(spot)) { setMsg("You already found this hidden star."); return; }
    persist(award({ ...save, hiddenStars: [...save.hiddenStars, spot] }, 15, 5, "Hidden Star Finder"));
    setMsg(`🌟 Hidden star found at ${spot}! +15 XP. ${save.hiddenStars.length + 1} found so far — more hide across the zones.`);
  };
  const dailyQuest = () => {
    const today = new Date().toISOString().slice(0, 10);
    if (save.dailyDone === today) { setMsg("Daily quest already done today — new one tomorrow."); return; }
    persist(award({ ...save, dailyDone: today }, 25, 10));
    setMsg("📜 Daily quest complete: visit a zone + help the Nexus shine. +25 XP, +10 stars.");
  };

  const triviaScore = TRIVIA.filter((t, i) => triviaAns[i] === t.right).length;
  const kindScore = KINDNESS.filter((k, i) => kindAns[i] === k.good).length;

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <p className="text-xs uppercase tracking-widest text-violet-300">Flagship game planet · Wonderverse Galaxy</p>
        <h1 className="mt-1 text-3xl font-bold text-white">🌌 Starquest Nexus</h1>
        <p className="mt-2 text-slate-300">
          One playable virtual-world planet inside Magic of AI Multiverse: make your avatar, explore 8 zones,
          earn the three Star Keys (Creativity · Knowledge · Kindness), race, shoot stars, solve
          constellations, decorate your room, join a Star Circle and portal into every Magic studio.
          Original Magic of AI Multiverse world and characters — a browser game planet today (not VR), deeper
          3D/multiplayer on the roadmap. No gambling, no paid loot boxes, never pay-to-win.
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-sm text-slate-200">
          <span className="rounded-full bg-white/10 px-3 py-1">⭐ Level {level} · {save.xp} XP</span>
          <span className="rounded-full bg-white/10 px-3 py-1">🪙 {save.stars} stars (earned by play)</span>
          <span className="rounded-full bg-white/10 px-3 py-1">🗝️ Star Keys {save.keys.length}/3 {save.keys.join(" · ")}</span>
          <span className="rounded-full bg-white/10 px-3 py-1">🎒 {save.inventory.length} relics</span>
          <span className="rounded-full bg-white/10 px-3 py-1">🏅 {save.achievements.length} achievements</span>
          {save.circle && <span className="rounded-full bg-violet-600/40 px-3 py-1">⭕ Star Circle: {save.circle}</span>}
        </div>
        {msg && <p className="mt-3 rounded-lg bg-violet-600/20 px-3 py-2 text-sm text-violet-100" role="status">{msg}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <button className={GHOST} onClick={dailyQuest}>📜 Daily quest</button>
          <button className={GHOST} onClick={claimRelic}>✨ Claim cosmetic relic (1 credit · owner free)</button>
          <Link className={GHOST} href="/haven">🐾 Companion joins you (Heartlight Haven)</Link>
          <Link className={GHOST} href="/my-realm">👤 My Realm avatar & team</Link>
          <Link className={GHOST} href="/multiverse">🪐 Multiverse map</Link>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-xl font-bold text-white">🧑‍🚀 Your Avatar</h2>
        <div className="mt-3 grid gap-4 md:grid-cols-[180px_1fr]">
          <div className="rounded-2xl p-4 text-center" style={{ background: `radial-gradient(circle at 50% 30%, ${save.color}66, rgba(0,0,0,.55) 70%)` }}>
            <div className="text-6xl" aria-hidden>{save.body === "Moon Fox" ? "🦊" : save.body === "Brass Robot" ? "🤖" : save.body === "Crystal Deer" ? "🦌" : "🧚"}</div>
            <div className="mt-1 text-2xl" aria-hidden>{emote}</div>
            <p className="font-semibold text-white">{save.avatarName || "Unnamed Explorer"}</p>
            <p className="text-xs text-slate-300">{save.body} · {save.outfit}<br />✨ {save.effect} effect · 🐾 {save.pet}</p>
            <div className="mt-2 flex justify-center gap-1">
              {["👋", "🎉", "💃", "🙌", "😴"].map((e) => (
                <button key={e} className={GHOST} onClick={() => setEmote(e)} aria-label={`Emote ${e}`}>{e}</button>
              ))}
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-sm text-slate-300">Avatar name
              <input className={IN} value={save.avatarName} placeholder="e.g. Nova Moonberry"
                onChange={(e) => persist({ ...save, avatarName: e.target.value })} /></label>
            <label className="text-sm text-slate-300">Body
              <select className={IN} value={save.body} onChange={(e) => persist({ ...save, body: e.target.value })}>
                {["Star Sprite", "Moon Fox", "Brass Robot", "Crystal Deer"].map((b) => <option key={b}>{b}</option>)}
              </select></label>
            <label className="text-sm text-slate-300">Outfit
              <select className={IN} value={save.outfit} onChange={(e) => persist({ ...save, outfit: e.target.value })}>
                {["Orbit Cloak", "Racer Jacket", "Storyteller Robe", "Crystal Armor", "Maker Overalls"].map((b) => <option key={b}>{b}</option>)}
              </select></label>
            <label className="text-sm text-slate-300">Signature effect
              <select className={IN} value={save.effect} onChange={(e) => persist({ ...save, effect: e.target.value })}>
                {["fire", "ice", "lightning", "nature", "shadow", "gold", "water", "earth", "cosmic", "starlight"].map((b) => <option key={b}>{b}</option>)}
              </select></label>
            <label className="text-sm text-slate-300">Companion pet
              <select className={IN} value={save.pet} onChange={(e) => persist({ ...save, pet: e.target.value })}>
                {["Moon Fox", "Comet Cat", "Aurora Moth", "Tide Turtle", "Ember Dragonling"].map((b) => <option key={b}>{b}</option>)}
              </select></label>
            <label className="text-sm text-slate-300">Aura color
              <input type="color" className="h-10 w-full rounded-lg bg-black/40 ring-1 ring-white/10" value={save.color}
                onChange={(e) => persist({ ...save, color: e.target.value })} /></label>
          </div>
        </div>
        <p className="mt-2 text-xs text-slate-400">Character sheet saves on this device and travels conceptually with your My Realm avatar/companions into studios. Family-safe defaults; no voice chat with strangers — talk speech-to-speech with the planet cast below.</p>
      </Card>

      <Card className="p-5">
        <h2 className="text-xl font-bold text-white">🗺️ Hub World — pick a zone</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {ZONES.map((z) => (
            <button key={z.id} onClick={() => setZone(z.id)}
              className={`rounded-xl p-3 text-left ring-1 transition ${zone === z.id ? "bg-violet-600/40 ring-violet-300" : "bg-white/5 ring-white/10 hover:bg-white/10"}`}>
              <span className="text-2xl" aria-hidden>{z.icon}</span>
              <span className="block font-semibold text-white">{z.name}</span>
              <span className="block text-xs text-slate-300">{z.blurb}</span>
            </button>
          ))}
        </div>
        <button className={`${GHOST} mt-3`} onClick={() => findHiddenStar(ZONES.find((z) => z.id === zone)?.name || "Hub")}>
          🔭 Look for a hidden star here
        </button>
      </Card>

      {zone === "hub" && (
        <Card className="p-5">
          <h2 className="text-xl font-bold text-white">📜 Main Quest — The Three Star Keys</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-slate-200">
            <li><b>Creativity Key</b> — name your avatar + decorate your room with 3+ items in Creator Workshop. {save.keys.includes("Creativity") ? "✅" : ""}</li>
            <li><b>Knowledge Key</b> — answer 2 of 3 riddles in Library Planet. {save.keys.includes("Knowledge") ? "✅" : ""}</li>
            <li><b>Kindness Key</b> — make 3 kind choices in Companion Grove. {save.keys.includes("Kindness") ? "✅" : ""}</li>
          </ol>
          {save.keys.length === 3 && <p className="mt-2 rounded-lg bg-amber-500/20 px-3 py-2 text-amber-100">👑 All three Star Keys held — you are a Nexus Keeper. The Wonder Gate glows for you; new seasonal quests join the daily cycle.</p>}
          <h3 className="mt-4 font-semibold text-white">🌀 Portals to Magic studios</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {[["🎵 Nebula Songforge", "/music"], ["🎬 Starframe Cinema", "/videos"], ["📖 Lunachapter Tales", "/audiobooks"],
              ["🎨 Nebula Canvas", "/images"], ["💛 Heartlight Haven", "/haven"], ["🪞 Mirrorforge Planets", "/mirrorforge"],
              ["🎮 Game Maker", "/games"], ["🔎 AI Search", "/search"]].map(([label, href]) => (
              <Link key={href} className={GHOST} href={href}>{label}</Link>
            ))}
          </div>
          <h3 className="mt-4 font-semibold text-white">🏆 Personal bests & NPC ghost targets (local, honest)</h3>
          <ul className="mt-1 text-sm text-slate-300">
            <li>You — Race best: {save.best.race || 0} · Shooter best: {save.best.shooter || 0} · Rhythm best: {save.best.rhythm || 0}</li>
            {GHOSTS.map((g) => <li key={g.name}>{g.name} — Race {g.race} · Shooter {g.shooter}</li>)}
          </ul>
          <p className="text-xs text-slate-400">Ghosts are labelled NPC targets, not fake players. Friend leaderboards join when accounts share scores.</p>
          <h3 className="mt-4 font-semibold text-white">🎒 Inventory & achievements</h3>
          <p className="text-sm text-slate-300">{save.inventory.join(" · ") || "Empty"}</p>
          <p className="text-sm text-slate-300">{save.achievements.join(" · ") || "No achievements yet — finish a mini-game!"}</p>
        </Card>
      )}

      {zone === "race" && (
        <Card className="p-5">
          <h2 className="text-xl font-bold text-white">🏎️ Racing Nebula — Hover Race</h2>
          <p className="text-sm text-slate-300">Switch lanes to collect ⭐ and dodge 🪨 for 30 ticks. Score: <b className="text-white">{raceScore}</b> · Best: {save.best.race || 0}</p>
          <div className="mx-auto mt-3 grid max-w-sm grid-cols-3 gap-1" aria-label="Race track">
            {[0, 1, 2, 3, 4, 5].map((row) => [0, 1, 2].map((l) => {
              const cell = raceCells.find((c) => c.row === row && c.lane === l);
              const isPlayer = row === 5 && l === lane;
              return (
                <div key={`${row}-${l}`} className={`flex h-12 items-center justify-center rounded-lg text-2xl ${isPlayer ? "bg-violet-600/60 ring-2 ring-violet-300" : "bg-white/5"}`}>
                  {isPlayer ? "🛸" : cell?.kind || ""}
                </div>
              );
            }))}
          </div>
          <div className="mt-3 flex justify-center gap-2">
            <button className={GHOST} onClick={() => moveLane(Math.max(0, lane - 1))}>⬅️ Left</button>
            <button className={BTN} onClick={startRace} disabled={raceOn}>{raceOn ? "Racing…" : "🏁 Start race"}</button>
            <button className={GHOST} onClick={() => moveLane(Math.min(2, lane + 1))}>Right ➡️</button>
          </div>
        </Card>
      )}

      {zone === "arcade" && (
        <Card className="p-5">
          <h2 className="text-xl font-bold text-white">🕹️ Arcade Crystal</h2>
          <h3 className="mt-2 font-semibold text-white">🎯 Star Shooter timing (5 shots)</h3>
          <div className="relative mt-2 h-10 overflow-hidden rounded-lg bg-black/50 ring-1 ring-white/10">
            <div className="absolute inset-y-0 left-[45%] w-[10%] bg-emerald-400/30" aria-hidden />
            <div className="absolute top-1 text-2xl transition-none" style={{ left: `${shotPos}%` }} aria-hidden>⭐</div>
          </div>
          <p className="mt-1 text-sm text-slate-300">Shoot when the star crosses the green ring. Score {shotScore} · Shots {shots}/5 · Best {save.best.shooter || 0}</p>
          <div className="mt-2 flex gap-2">
            <button className={BTN} onClick={() => { setShotScore(0); setShots(0); setShotOn(true); }} disabled={shotOn}>Start</button>
            <button className={GHOST} onClick={shoot} disabled={!shotOn}>🎯 Shoot</button>
          </div>
          <h3 className="mt-5 font-semibold text-white">✨ Memory Constellation</h3>
          <p className="text-sm text-slate-300">{memMsg || "Watch 5 stars light up, then repeat the pattern."}</p>
          <div className="mt-2 flex gap-2">
            {[0, 1, 2, 3].map((v) => (
              <button key={v} onClick={() => tapMemory(v)} aria-label={`Star ${v + 1}`}
                className={`h-14 w-14 rounded-full text-2xl ring-2 ${memFlash === v ? "bg-amber-300 ring-amber-100" : "bg-white/10 ring-white/20"}`}>⭐</button>
            ))}
            <button className={BTN} onClick={startMemory}>Start pattern</button>
          </div>
        </Card>
      )}

      {zone === "library" && (
        <Card className="p-5">
          <h2 className="text-xl font-bold text-white">📚 Library Planet — Knowledge Star Key</h2>
          {TRIVIA.map((t, i) => (
            <div key={t.q} className="mt-3">
              <p className="font-medium text-white">{i + 1}. {t.q}</p>
              <div className="mt-1 flex flex-wrap gap-2">
                {t.a.map((a, j) => (
                  <button key={a} className={triviaAns[i] === j ? BTN : GHOST}
                    onClick={() => setTriviaAns(triviaAns.map((v, k) => (k === i ? j : v)))}>{a}</button>
                ))}
              </div>
            </div>
          ))}
          <p className="mt-3 text-sm text-slate-300">Correct so far: {triviaScore}/3 (need 2)</p>
          <button className={`${BTN} mt-2`} disabled={triviaScore < 2} onClick={() => earnKey("Knowledge", "Library Lens")}>
            🗝️ Claim Knowledge Star Key
          </button>
        </Card>
      )}

      {zone === "music" && (
        <Card className="p-5">
          <h2 className="text-xl font-bold text-white">🎵 Music Arena — Rhythm Tap</h2>
          <p className="text-sm text-slate-300">Tap on the first drum (🥁 lights) to score. Reach 50 to finish the set. Score: {rhythmScore}</p>
          <div className="mt-3 flex gap-2" aria-hidden>
            {[0, 1, 2, 3].map((b) => (
              <div key={b} className={`flex h-14 w-14 items-center justify-center rounded-full text-2xl ${rhythmOn && beat === b ? "bg-fuchsia-500/70 ring-2 ring-fuchsia-200" : "bg-white/10"}`}>
                {b === 0 ? "🥁" : "🎶"}
              </div>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <button className={BTN} onClick={() => { setRhythmScore(0); setRhythmOn(true); }} disabled={rhythmOn}>Start beat</button>
            <button className={GHOST} onClick={tapBeat} disabled={!rhythmOn}>👏 Tap</button>
            <Link className={GHOST} href="/music">🎵 Make the full song in Nebula Songforge</Link>
          </div>
        </Card>
      )}

      {zone === "workshop" && (
        <Card className="p-5">
          <h2 className="text-xl font-bold text-white">🛠️ Creator Workshop — Your Room</h2>
          <label className="mt-2 block text-sm text-slate-300">Room name
            <input className={IN} value={save.room} placeholder="e.g. Moonberry Sky Loft"
              onChange={(e) => persist({ ...save, room: e.target.value })} /></label>
          <div className="mt-3 flex flex-wrap gap-2">
            {DECOR.map((d) => {
              const on = save.decor.includes(d);
              return (
                <button key={d} className={on ? BTN : GHOST}
                  onClick={() => persist({ ...save, decor: on ? save.decor.filter((x) => x !== d) : [...save.decor, d] })}>
                  {on ? "✅ " : ""}{d}
                </button>
              );
            })}
          </div>
          <div className="mt-3 rounded-2xl bg-gradient-to-br from-violet-900/60 to-black/60 p-4 ring-1 ring-white/10">
            <p className="font-semibold text-white">🏠 {save.room || "Unnamed Room"} · {save.avatarName || "Explorer"} & {save.pet}</p>
            <p className="text-sm text-slate-300">{save.decor.length ? save.decor.join(" · ") : "Empty room — pick decor above. Friends can visit decorated rooms; stranger visits are off by default."}</p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className={BTN} disabled={!save.avatarName.trim() || save.decor.length < 3}
              onClick={() => earnKey("Creativity", "Workshop Wonder Wrench")}>
              🗝️ Claim Creativity Star Key (name avatar + 3 decor)
            </button>
            <Link className={GHOST} href="/create">🌀 Publish creations (creator 90/10)</Link>
            <Link className={GHOST} href="/games">🎮 Build more games</Link>
          </div>
        </Card>
      )}

      {zone === "grove" && (
        <Card className="p-5">
          <h2 className="text-xl font-bold text-white">🌿 Companion Grove — Kindness Star Key</h2>
          {KINDNESS.map((k, i) => (
            <div key={k.npc} className="mt-3">
              <p className="font-medium text-white">{k.npc}</p>
              <div className="mt-1 flex flex-wrap gap-2">
                {k.choices.map((c, j) => (
                  <button key={c} className={kindAns[i] === j ? BTN : GHOST}
                    onClick={() => setKindAns(kindAns.map((v, x) => (x === i ? j : v)))}>{c}</button>
                ))}
              </div>
            </div>
          ))}
          <p className="mt-3 text-sm text-slate-300">Kind choices: {kindScore}/3</p>
          <button className={`${BTN} mt-2`} disabled={kindScore < 3} onClick={() => earnKey("Kindness", "Grove Heart Lantern")}>
            🗝️ Claim Kindness Star Key
          </button>
          <Link className={`${GHOST} ml-2`} href="/haven">💛 Befriend companions in Heartlight Haven</Link>
        </Card>
      )}

      {zone === "plaza" && (
        <Card className="p-5">
          <h2 className="text-xl font-bold text-white">🏪 Marketplace Plaza & Star Circles</h2>
          <p className="text-sm text-slate-300">
            Creator stalls sell user-made avatar items, rooms and quests under creator terms:
            <b className="text-white"> 90% creator / 10% Magic of AI Multiverse</b>, Stripe fees/tax shown separately.
            Cosmetics only — nothing here buys quest completion. Moderation + family-safe defaults apply.
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <label className="text-sm text-slate-300">Create / join a Star Circle (guild)
              <input className={IN} value={save.circle} placeholder="e.g. Moonberry Explorers"
                onChange={(e) => persist({ ...save, circle: e.target.value })} /></label>
            <div className="flex items-end gap-2">
              <button className={BTN} disabled={!save.circle.trim()}
                onClick={() => { persist(award(save, 20, 0, "Star Circle Founder")); setMsg(`⭕ Star Circle “${save.circle}” saved on this device. Invite friends from My Realm; challenge events are non-violent score quests.`); }}>
                Save my Star Circle
              </button>
              <Link className={GHOST} href="/creator-commission">💰 Creator 90/10 dashboard</Link>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link className={GHOST} href="/create">🛍️ Publish an item/room/quest</Link>
            <Link className={GHOST} href="/mirrorforge">🪞 Feature planets</Link>
            <Link className={GHOST} href="/tools">🪐 Explore 50,000+ tool planets</Link>
          </div>
          <p className="mt-2 text-xs text-slate-400">Honest limits: browser game planet with local save + NPC ghosts today. Live multiplayer, shared rooms and deeper 3D are roadmap — never faked as live.</p>
        </Card>
      )}

      <PlanetCast planet="Starquest Nexus" galaxy="Wonderverse Galaxy" featured />
      <FlagshipDepthPanel id="starquest-nexus" />
    </div>
  );
}
