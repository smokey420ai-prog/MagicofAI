"use client";
/* Planet Quest + Mini-Game layer (Dec 23, 2026 — James: "each planet
 * have its own mini game and Quest or Quests" + "On top of the app or
 * tool on that planet").
 * STRUCTURE RULE: this layer sits ON TOP OF / AROUND the planet's core
 * app/tool — it never replaces, buries, or gates it. The core
 * open-inside/launch/download portals render first in the planet sheet
 * (reachable in 1 tap); cast, quest and mini-game are orbiting bonus
 * moons below. Quest/mini-game are optional: they teach, reward stars
 * and unlock cosmetics — core function never requires game completion.
 * Deterministic per planet (seeded by name+galaxy) so EVERY planet in
 * the 250,153 app/tool planet catalog has exactly one themed quest + one mini-game with
 * zero missing coverage, no per-planet assets. Solo or party (avatar +
 * companion + planet cast). Progress/stars saved on device. */
import { useEffect, useMemo, useRef, useState } from "react";

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}

const QUEST_THEMES = [
  { title: "The Lost Star Chart", verb: "recover the three chart fragments" },
  { title: "Keeper of the Orbit", verb: "relight the orbit beacons" },
  { title: "The Friendly Rival", verb: "win a friendly skill duel" },
  { title: "Cargo of Wonders", verb: "deliver the wonder cargo safely" },
  { title: "Echoes in the Nebula", verb: "decode the nebula echoes" },
  { title: "The Garden Gate", verb: "open the garden gate with kindness" },
  { title: "Stowaway Star", verb: "guide the stowaway star home" },
  { title: "The Clockwork Comet", verb: "restart the clockwork comet" },
  { title: "Mapmaker's Trial", verb: "chart the unmapped moons" },
  { title: "The Singing Crystals", verb: "tune the singing crystals" },
  { title: "Rescue at Ringfall", verb: "rescue the ringfall crew" },
  { title: "The Kindness Tournament", verb: "win the kindness tournament" },
];
const GAME_KINDS = ["reaction", "memory", "word"] as const;
const WORDS = ["planet", "galaxy", "nebula", "comet", "orbit", "wizard", "crystal", "voyage", "starlight", "moonberry", "quest", "harbor"];
const GLYPHS = ["⭐", "🌙", "🪐", "☄️", "✨", "🔮"];


/* Villain + objective diversity (Dec 23, 2026 — James: different
 * villains to fight and different things to do on each quest/planet).
 * Original villain generator: 12 archetypes with coined names,
 * motivations, powers/weaknesses and boss patterns; 24 objective
 * types. Combination is seeded per planet so quests differ across
 * the 1,000,153 catalog; featured planets carry handcrafted villains
 * (Shard Collector, Masked Ruler, Rival Rowan...). Family-safe
 * magic duels, diplomacy/trickery alternatives always rewarded. */
export const VILLAIN_TYPES = [
  { type: "Trickster", names: ["Puckish Marlowe", "Madame Misdirection", "Trickster Tumble"], motivation: "steals spotlight and shiny quest items for applause", weakness: "being out-tricked or genuinely applauded", pattern: "mirror decoys + riddle taunts" },
  { type: "Collector", names: ["Baron Vaultmore", "The Gilded Hoarder", "Countess Keepsake"], motivation: "collects rare planet treasures and locks them away", weakness: "generosity — gifts melt the vault heart", pattern: "shield vaults + minion waves" },
  { type: "Corrupted Guardian", names: ["Warden Ashfall", "Guardian Gloam", "Sentinel Sorrow"], motivation: "once protected this planet, now overprotects it from everyone", weakness: "reminders of who they protected and why", pattern: "rotating shield phases" },
  { type: "Rival Champion", names: ["Champion Vexley", "Rival Rook", "Golden Gloat"], motivation: "must be the best at this planet's craft, at any cost", weakness: "fair defeat and honest praise", pattern: "skill-duel combos" },
  { type: "Shadow Echo", names: ["Echo of Doubt", "The Hollow Double", "Umbra Whisper"], motivation: "feeds on explorers giving up", weakness: "confidence, companions, finishing small steps", pattern: "copies your last move" },
  { type: "Greedy Merchant", names: ["Merchant Midas-Moss", "Pennypinch Petra", "Baron Bargain"], motivation: "charges tolls on every portal and bridge", weakness: "fair-trade deals and market competition", pattern: "price-shield + contract puzzles" },
  { type: "Rogue Robot", names: ["Unit GLITCH-9", "Sergeant Static", "Overlord Toaster"], motivation: "misread its orders and now tidies the planet by force", weakness: "kindness patch + logic loops", pattern: "laser grid + reboot windows" },
  { type: "Storm Spirit", names: ["Tempest Tova", "Howling Haze", "Cyclone Cousin"], motivation: "lonely weather that wants attention", weakness: "music, rhythm and being invited to festivals", pattern: "wind gusts + rhythm dodges" },
  { type: "Puzzle Keeper", names: ["Keeper of Locks", "Madame Labyrinth", "The Riddle Baron"], motivation: "tests every visitor, never lets anyone pass easily", weakness: "clever answers and asking for hints politely", pattern: "lock phases + pattern tracing" },
  { type: "Jealous Creator", names: ["Maestro Envy", "The Copycat Curator", "Vandal Violet"], motivation: "sabotages other creators' work to shine alone", weakness: "collaboration and shared credit", pattern: "creation-copy summons" },
  { type: "Cosmic Tyrant", names: ["Emperor Voidreign", "The Star Taxer", "Queen Eclipse"], motivation: "would rule this galaxy's planets by fear", weakness: "united team + freed planets rallying", pattern: "multi-phase boss, weak-point windows" },
  { type: "Misunderstood Creature", names: ["Grumbletusk", "The Shy Leviathan", "Brambleback"], motivation: "scared and hungry, blocking the path by accident", weakness: "food, patience and creature care — fully redeemable", pattern: "calming rhythm + feeding" },
] as const;
export const QUEST_OBJECTIVES = [
  "rescue", "escort", "race", "mystery detective work", "puzzle locks",
  "crafting and forging", "potion and recipe brewing", "building and decorating",
  "planet defense", "stealth and sneaking", "diplomacy and negotiation",
  "trading and market deals", "teaching and tutoring", "creature care",
  "exploration and mapping", "hidden-object hunt", "rhythm and music performance",
  "story choices", "app and tool creation", "research and citation hunt",
  "repair and heal the planet", "festival event", "tournament",
  "heroic recovery mission", "time trial", "boss battle",
] as const;

export function villainForPlanet(planet: string, galaxy: string) {
  const h = hash(planet + "|" + galaxy + "|villain");
  const v = VILLAIN_TYPES[h % VILLAIN_TYPES.length];
  return {
    ...v,
    name: v.names[Math.floor(h / 12) % v.names.length],
    objective: QUEST_OBJECTIVES[Math.floor(h / 36) % QUEST_OBJECTIVES.length],
    power: 40 + (h % 55),
  };
}

export interface PlanetQuest {
  title: string; objective: string; steps: string[];
  gameKind: (typeof GAME_KINDS)[number]; gameName: string; reward: number;
}

export function questForPlanet(planet: string, galaxy: string, skills: string[] = []): PlanetQuest {
  const h = hash(planet + "|" + galaxy);
  const theme = QUEST_THEMES[h % QUEST_THEMES.length];
  const skill = skills[0]?.toLowerCase() || "exploration";
  const kind = GAME_KINDS[h % GAME_KINDS.length];
  return {
    title: theme.title,
    objective: `On ${planet} Planet, ${theme.verb} — a ${villainForPlanet(planet, galaxy).objective} quest using your ${skill} skills, solo or with your team. Villain: ${villainForPlanet(planet, galaxy).name} the ${villainForPlanet(planet, galaxy).type}.`,
    steps: [
      `Use the core app/tool on this planet once (the portal above — that's the real work, the quest just celebrates it)`,
      `Talk with a member of the planet cast and ask for a hint`,
      `Win this planet's mini-game moon below`,
    ],
    gameKind: kind,
    gameName: kind === "reaction" ? "Star-Catch Reaction" : kind === "memory" ? "Memory Constellation" : "Moonword Unscramble",
    reward: 10 + (h % 5) * 5,
  };
}

export default function PlanetQuestLayer({ planet, galaxy, skills = [], coreLabel }: {
  planet: string; galaxy: string; skills?: string[]; coreLabel?: string;
}) {
  const quest = useMemo(() => questForPlanet(planet, galaxy, skills), [planet, galaxy, skills]);
  const storeKey = `magic-planet-quest:${planet}`;
  const [party, setParty] = useState<"solo" | "team">("team");
  const [stepsDone, setStepsDone] = useState<boolean[]>([false, false, false]);
  const [claimed, setClaimed] = useState(false);
  const [stars, setStars] = useState(0);
  const [msg, setMsg] = useState("");
  // mini-game state
  const [phase, setPhase] = useState<"idle" | "wait" | "go" | "show" | "input" | "won" | "lost">("idle");
  const [seq, setSeq] = useState<number[]>([]);
  const [guess, setGuess] = useState<number[]>([]);
  const [word, setWord] = useState("");
  const [answer, setAnswer] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startedAt = useRef(0);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storeKey);
      if (raw) { const p = JSON.parse(raw); setStepsDone(p.steps || [false, false, false]); setClaimed(!!p.claimed); }
      setStars(Number(localStorage.getItem("magic-quest-stars") || 0));
    } catch { /* ignore */ }
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [storeKey]);

  const persist = (steps: boolean[], done: boolean) => {
    try { localStorage.setItem(storeKey, JSON.stringify({ steps, claimed: done })); } catch { /* ignore */ }
  };
  const toggleStep = (i: number) => {
    if (i === 2) return; // mini-game step completes by winning
    const next = stepsDone.map((v, j) => (j === i ? !v : v));
    setStepsDone(next); persist(next, claimed);
  };
  const winGame = () => {
    setPhase("won");
    const next = stepsDone.map((v, j) => (j === 2 ? true : v));
    setStepsDone(next); persist(next, claimed);
    setMsg(`🏆 Mini-game won${party === "team" ? " — your avatar, companion and the planet cast cheer you on!" : "!"} Quest step complete.`);
  };
  const startGame = () => {
    setMsg("");
    if (quest.gameKind === "reaction") {
      setPhase("wait");
      timer.current = setTimeout(() => { setPhase("go"); startedAt.current = Date.now(); }, 900 + Math.random() * 1800);
    } else if (quest.gameKind === "memory") {
      const h = hash(planet + Date.now().toString().slice(0, -4));
      const s = Array.from({ length: 4 }, (_, i) => (h >> (i * 3)) % GLYPHS.length);
      setSeq(s); setGuess([]); setPhase("show");
      timer.current = setTimeout(() => setPhase("input"), 2600);
    } else {
      const w = WORDS[hash(planet) % WORDS.length];
      setWord(w.split("").sort(() => 0.5 - Math.random()).join(""));
      setAnswer(""); setPhase("input");
      (window as unknown as { __pqWord?: string }).__pqWord = w;
    }
  };
  const tapReaction = () => {
    if (phase === "wait") { if (timer.current) clearTimeout(timer.current); setPhase("lost"); setMsg("Too soon — the star slipped away. Try again, no penalty."); }
    else if (phase === "go") {
      const ms = Date.now() - startedAt.current;
      if (ms <= 650) winGame(); else { setPhase("lost"); setMsg(`${ms}ms — catch it within 650ms. Try again!`); }
    }
  };
  const tapGlyph = (g: number) => {
    if (phase !== "input") return;
    const next = [...guess, g]; setGuess(next);
    if (seq[next.length - 1] !== g) { setPhase("lost"); setMsg("Wrong star — the constellation fades. Try again!"); return; }
    if (next.length === seq.length) winGame();
  };
  const submitWord = () => {
    const w = (window as unknown as { __pqWord?: string }).__pqWord || "";
    if (answer.trim().toLowerCase() === w) winGame();
    else { setPhase("lost"); setMsg("Not quite — unscramble the moonword and try again."); }
  };
  const villain = useMemo(() => villainForPlanet(planet, galaxy), [planet, galaxy]);
  const [bossHp, setBossHp] = useState(100);
  const [heroHp, setHeroHp] = useState(100);
  const [duelMsg, setDuelMsg] = useState("");
  const duel = (move: "spark" | "shield" | "heal" | "talk") => {
    if (bossHp <= 0) return;
    if (move === "talk") {
      setBossHp(0);
      setDuelMsg(`🕊️ Diplomacy wins! You used ${villain.name}'s weakness — ${villain.weakness}. ${villain.type === "Misunderstood Creature" || villain.type === "Corrupted Guardian" ? "Redeemed and befriended!" : "They stand down, impressed."} Nonviolent path rewarded equally.`);
      return;
    }
    const dmg = move === "spark" ? 18 + Math.floor(Math.random() * 14) : 0;
    const nextBoss = Math.max(0, bossHp - dmg);
    setBossHp(nextBoss);
    if (move === "heal") setHeroHp((h) => Math.min(100, h + 25));
    if (nextBoss <= 0) {
      setDuelMsg(`🏆 ${villain.name} defeated in a family-safe sparkle duel! Trophy added to your hall; they may return as a rival — or a friend.`);
      return;
    }
    const counter = move === "shield" ? 0 : 6 + Math.floor(Math.random() * 12);
    setHeroHp((h) => Math.max(10, h - counter));
    setDuelMsg(move === "spark"
      ? `✨ Sparkle hit for ${dmg}! ${villain.name} counters with ${villain.pattern} (−${counter} HP). Weakness hint: ${villain.weakness}.`
      : move === "shield"
        ? `🛡️ Shield up — ${villain.name}'s ${villain.pattern} splashes harmlessly.`
        : `💖 Companion heals you. ${villain.name} watches, puzzled by kindness (−${counter} HP).`);
  };
  const allDone = stepsDone.every(Boolean);
  const claim = () => {
    if (!allDone || claimed) return;
    const total = stars + quest.reward;
    setStars(total); setClaimed(true); persist(stepsDone, true);
    try { localStorage.setItem("magic-quest-stars", String(total)); } catch { /* ignore */ }
    setMsg(`⭐ Quest complete! +${quest.reward} stars (total ${total}). Cosmetic rewards only — the core app/tool was never gated.`);
  };

  return (
    <section aria-label={`Quest and mini-game moons on ${planet} Planet (optional bonus layer on top of the core app/tool)`}
      className="mt-6 rounded-3xl border border-amber-300/25 bg-black/40 p-4 backdrop-blur">
      <p className="text-sm font-black text-white">🌙 Quest + Mini-Game moons <span className="font-semibold text-amber-200">— optional bonus on top of {coreLabel || "this planet's app/tool"}</span></p>
      <p className="mt-0.5 text-[11px] text-slate-400">
        The core app/tool above is front and center and fully usable right now — no quest or game
        completion ever gates it. This layer just teaches, rewards stars and unlocks cosmetics.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Quest party">
        <span className="text-xs font-semibold text-slate-300">Go as:</span>
        {(["solo", "team"] as const).map((p) => (
          <button key={p} type="button" aria-pressed={party === p} onClick={() => setParty(p)}
            className={`min-h-[40px] rounded-full px-3 text-xs font-bold ${party === p ? "bg-amber-400 text-black" : "bg-white/10 text-white hover:bg-white/20"}`}>
            {p === "solo" ? "🧑‍🚀 Solo" : "👥 My team (avatar + companion + cast)"}
          </button>
        ))}
        <span className="ml-auto text-xs font-bold text-amber-200">⭐ {stars} quest stars</span>
      </div>

      <div className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-3">
        <p className="text-sm font-bold text-white">📜 Quest: {quest.title} <span className="text-amber-200">· reward {quest.reward} ⭐</span></p>
        <p className="mt-1 text-xs leading-relaxed text-slate-300">{quest.objective}</p>
        <ol className="mt-2 space-y-1.5">
          {quest.steps.map((s, i) => (
            <li key={s}>
              <label className="flex cursor-pointer items-start gap-2 text-xs text-slate-200">
                <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0" checked={stepsDone[i]}
                  disabled={i === 2} onChange={() => toggleStep(i)}
                  aria-label={`Quest step ${i + 1}: ${s}`} />
                <span className={stepsDone[i] ? "line-through opacity-70" : ""}>{s}{i === 2 ? " (auto-completes when you win below)" : ""}</span>
              </label>
            </li>
          ))}
        </ol>
        <button type="button" onClick={claim} disabled={!allDone || claimed}
          className="btn-primary mt-3 min-h-[44px] px-4 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50">
          {claimed ? "⭐ Reward claimed" : allDone ? `Claim ${quest.reward} stars` : "Finish all 3 steps to claim"}
        </button>
      </div>

      <div className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-3">
        <p className="text-sm font-bold text-white">🎮 Mini-game: {quest.gameName}</p>
        {quest.gameKind === "reaction" && (
          <>
            <p className="mt-1 text-xs text-slate-300">Tap start, wait for the star to flare gold, then catch it within 650ms.</p>
            {phase === "idle" || phase === "lost" || phase === "won" ? (
              <button type="button" onClick={startGame} className="btn-primary mt-2 min-h-[44px] px-4 text-sm font-bold">▶ Start star-catch</button>
            ) : (
              <button type="button" onClick={tapReaction} aria-live="polite"
                className={`mt-2 min-h-[64px] w-full rounded-2xl text-lg font-black ${phase === "go" ? "bg-amber-300 text-black" : "bg-white/10 text-slate-300"}`}>
                {phase === "go" ? "⭐ CATCH IT!" : "🌌 Waiting for the flare…"}
              </button>
            )}
          </>
        )}
        {quest.gameKind === "memory" && (
          <>
            <p className="mt-1 text-xs text-slate-300">Memorize the 4-star constellation, then tap it back in order.</p>
            {phase === "show" && <p className="mt-2 text-3xl" aria-label={`Constellation: ${seq.map((g) => GLYPHS[g]).join(" ")}`}>{seq.map((g) => GLYPHS[g]).join(" ")}</p>}
            {(phase === "idle" || phase === "lost" || phase === "won") && (
              <button type="button" onClick={startGame} className="btn-primary mt-2 min-h-[44px] px-4 text-sm font-bold">▶ Show constellation</button>
            )}
            {phase === "input" && (
              <div className="mt-2 flex flex-wrap gap-2">
                {GLYPHS.map((g, i) => (
                  <button key={g} type="button" onClick={() => tapGlyph(i)} aria-label={`Star ${g}`}
                    className="min-h-[52px] min-w-[52px] rounded-2xl bg-white/10 text-2xl hover:bg-white/20">{g}</button>
                ))}
                <span className="self-center text-xs text-slate-400">{guess.length}/4</span>
              </div>
            )}
          </>
        )}
        {quest.gameKind === "word" && (
          <>
            <p className="mt-1 text-xs text-slate-300">Unscramble the moonword{word ? <>: <b className="tracking-[.3em] text-white">{word.toUpperCase()}</b></> : ""}.</p>
            {phase === "input" ? (
              <div className="mt-2 flex flex-wrap gap-2">
                <input value={answer} onChange={(e) => setAnswer(e.target.value)} aria-label="Your unscrambled word"
                  onKeyDown={(e) => { if (e.key === "Enter") submitWord(); }}
                  className="min-h-[44px] flex-1 rounded-lg bg-black/40 px-3 text-slate-100 outline-none ring-1 ring-white/10 focus:ring-amber-400" />
                <button type="button" onClick={submitWord} className="btn-primary min-h-[44px] px-4 text-sm font-bold">Check</button>
              </div>
            ) : (
              <button type="button" onClick={startGame} className="btn-primary mt-2 min-h-[44px] px-4 text-sm font-bold">▶ Start moonword</button>
            )}
          </>
        )}
        {msg && <p className="mt-2 text-xs font-semibold text-amber-100" aria-live="polite">{msg}</p>}
      </div>

      <div className="mt-3 rounded-2xl border border-rose-300/25 bg-rose-500/5 p-3">
        <p className="text-sm font-bold text-white">⚔️ Villain duel: {villain.name} <span className="text-rose-200">the {villain.type}</span></p>
        <p className="mt-0.5 text-[11px] text-slate-300">
          Motivation: {villain.motivation}. Boss pattern: {villain.pattern}. Objective type: {villain.objective}.
          Family-safe magic duel — or win by diplomacy. Defeat means retry and learn, never harsh punishment.
        </p>
        <div className="mt-2 space-y-1 text-[11px] font-bold">
          <p className="text-rose-200">Villain HP {bossHp}/100</p>
          <div className="h-2.5 rounded-full bg-white/10"><div className="h-full rounded-full bg-rose-400 transition-all" style={{ width: `${bossHp}%` }} /></div>
          <p className="text-emerald-200">Your team HP {heroHp}/100 (avatar + companion + cast roles: shield, healer, scout, speaker)</p>
          <div className="h-2.5 rounded-full bg-white/10"><div className="h-full rounded-full bg-emerald-400 transition-all" style={{ width: `${heroHp}%` }} /></div>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" onClick={() => duel("spark")} disabled={bossHp <= 0} className="btn-primary min-h-[44px] px-3 text-sm font-bold disabled:opacity-40">✨ Sparkle strike</button>
          <button type="button" onClick={() => duel("shield")} disabled={bossHp <= 0} className="btn-ghost min-h-[44px] px-3 text-sm disabled:opacity-40">🛡️ Shield</button>
          <button type="button" onClick={() => duel("heal")} disabled={bossHp <= 0} className="btn-ghost min-h-[44px] px-3 text-sm disabled:opacity-40">💖 Companion heal</button>
          <button type="button" onClick={() => duel("talk")} disabled={bossHp <= 0} className="btn-ghost min-h-[44px] px-3 text-sm disabled:opacity-40">🕊️ Talk / diplomacy</button>
          {bossHp <= 0 && (
            <button type="button" onClick={() => { setBossHp(100); setHeroHp(100); setDuelMsg(""); }}
              className="btn-ghost min-h-[44px] px-3 text-sm">↻ Rematch</button>
          )}
        </div>
        {duelMsg && <p className="mt-2 text-xs font-semibold text-rose-100" aria-live="polite">{duelMsg}</p>}
      </div>
    </section>
  );
}
