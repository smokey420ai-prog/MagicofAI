"use client";
/* Starquest Nexus — center galaxy expansion (Dec 23, 2026).
 * Original name/world (adjusted from James's concept for copyright
 * safety; concept intact). Procedural engines, honest counts:
 * quest catalog + generated seed space, mini-game variant space,
 * 10,240 persona-brain characters on shared lanes, 64 internal
 * game planets, CGI-style movie mode on canvas. */
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import PlanetCast from "@/components/PlanetCast";
import {
  CHARACTER_COUNT, CHARACTER_ROLES, GAME_PLANETS, MINIGAME_ENGINES,
  MINIGAME_VARIANT_SPACE, QUEST_CATALOG_SIZE, QUEST_SEED_SPACE,
  characterForIndex, characterReply, minigameForSeed, questForSeed,
  type GameCharacter,
} from "@/lib/starquestEngines";

const IN = "w-full rounded-lg bg-black/40 px-3 py-2 text-slate-100 outline-none ring-1 ring-white/10 focus:ring-violet-500";
const BTN = "rounded-lg bg-violet-600 px-4 py-2 font-semibold text-white disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-violet-300";
const GHOST = "rounded-lg bg-white/10 px-3 py-1.5 text-sm text-white hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-violet-300";

interface GalaxySave { doneQuests: number[]; met: number[]; friends: number[]; stars: number; xp: number; best: Record<string, number> }
const DEFAULT: GalaxySave = { doneQuests: [], met: [], friends: [], stars: 0, xp: 0, best: {} };

function speak(text: string, c?: GameCharacter) {
  try {
    const u = new SpeechSynthesisUtterance(text);
    if (c) { u.pitch = c.voice.pitch; u.rate = c.voice.rate; }
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch { /* TTS unavailable — transcript still shown */ }
}

export default function StarquestGalaxyClient() {
  const [save, setSave] = useState<GalaxySave>(DEFAULT);
  const [msg, setMsg] = useState("");
  const [questQuery, setQuestQuery] = useState("");
  const [questPage, setQuestPage] = useState(0);
  const [activeQuest, setActiveQuest] = useState<number | null>(null);
  const [stepsDone, setStepsDone] = useState<boolean[]>([]);
  const [variantSeed, setVariantSeed] = useState("777");
  const [charQuery, setCharQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [selectedChar, setSelectedChar] = useState<GameCharacter>(() => characterForIndex(0));
  const [chatInput, setChatInput] = useState("");
  const [chatLog, setChatLog] = useState<{ who: string; text: string }[]>([]);
  const [planet, setPlanet] = useState<string>(GAME_PLANETS[0]);
  // extra engines
  const [mazePos, setMazePos] = useState(0); const [mazeMoves, setMazeMoves] = useState(0);
  const [reactionState, setReactionState] = useState<"idle" | "wait" | "go">("idle");
  const [reactionMs, setReactionMs] = useState<number | null>(null);
  const reactionStart = useRef(0); const reactionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [wordGuess, setWordGuess] = useState(""); const [wordSeed, setWordSeed] = useState(3);
  const [sortClicked, setSortClicked] = useState<number[]>([]);
  const sortNumbers = useMemo(() => [42, 7, 19, 3, 28, 11], []);
  const words = ["nebula", "galaxy", "planet", "wizard", "comet", "aurora", "quest", "starlight"];
  const word = words[wordSeed % words.length];
  const scrambled = useMemo(() => word.split("").reverse().join(""), [word]);
  // movie mode
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [moviePlaying, setMoviePlaying] = useState(false);
  const [camera, setCamera] = useState("Orbit dolly");
  const [subtitle, setSubtitle] = useState("Chapter 1: The Wonder Gate wakes above Nexus Hub Prime.");
  const movieRef = useRef<number>(0);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("magic-starquest-galaxy");
      if (raw) setSave({ ...DEFAULT, ...JSON.parse(raw) });
    } catch { /* fresh */ }
  }, []);
  const persist = (next: GalaxySave) => {
    setSave(next);
    try { localStorage.setItem("magic-starquest-galaxy", JSON.stringify(next)); } catch { /* ignore */ }
  };

  const questCatalog = useMemo(() => {
    const all = Array.from({ length: QUEST_CATALOG_SIZE }, (_, i) => questForSeed(i * 149 + 11));
    const q = questQuery.trim().toLowerCase();
    return q ? all.filter((x) => `${x.title} ${x.planet} ${x.difficulty}`.toLowerCase().includes(q)) : all;
  }, [questQuery]);
  const questPageItems = questCatalog.slice(questPage * 12, questPage * 12 + 12);

  const variant = useMemo(() => minigameForSeed(Number(variantSeed) || 0), [variantSeed]);

  const characters = useMemo(() => {
    const q = charQuery.trim().toLowerCase();
    const out: GameCharacter[] = [];
    // Deterministic scan with early exit — lazy, no 10k DOM nodes.
    for (let i = 0; i < CHARACTER_COUNT && out.length < 24; i++) {
      const c = characterForIndex(i);
      if (roleFilter && c.role !== roleFilter) continue;
      if (q && !`${c.name} ${c.role} ${c.planet} ${c.traits.join(" ")}`.toLowerCase().includes(q)) continue;
      out.push(c);
    }
    return out;
  }, [charQuery, roleFilter]);

  const talk = (text: string) => {
    const t = text.trim();
    if (!t) return;
    const met = save.met.includes(selectedChar.index);
    const reply = characterReply(selectedChar, t, met);
    setChatLog((log) => [...log.slice(-8), { who: "You", text: t }, { who: selectedChar.name, text: reply }]);
    setChatInput("");
    if (!met) persist({ ...save, met: [...save.met, selectedChar.index] });
    speak(reply, selectedChar);
  };
  const listen = () => {
    const w = window as unknown as { webkitSpeechRecognition?: new () => { lang: string; onresult: (e: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void; start: () => void } };
    if (!w.webkitSpeechRecognition) { setMsg("Voice input needs a browser with speech recognition — text chat always works."); return; }
    const rec = new w.webkitSpeechRecognition();
    rec.lang = "en-US";
    rec.onresult = (e) => talk(e.results[0][0].transcript);
    rec.start();
    setMsg(`🎙️ Listening… talk to ${selectedChar.name}.`);
  };

  const completeQuest = () => {
    if (activeQuest === null) return;
    const q = questForSeed(activeQuest);
    if (save.doneQuests.includes(q.seed)) { setMsg("Quest already completed — pick a new seed from 184,320."); return; }
    persist({ ...save, doneQuests: [...save.doneQuests, q.seed], stars: save.stars + q.rewardStars, xp: save.xp + q.rewardXp });
    setMsg(`✅ Quest complete: “${q.title}” +${q.rewardStars} stars, +${q.rewardXp} XP. Total quests done: ${save.doneQuests.length + 1}.`);
    setActiveQuest(null); setStepsDone([]);
  };

  // Maze: 5x5, walls fixed pattern, goal bottom-right.
  const walls = useMemo(() => new Set([2, 7, 11, 12, 16, 18, 21]), []);
  const moveMaze = (d: number) => {
    const next = mazePos + d;
    if (next < 0 || next > 24) return;
    if (Math.abs(d) === 1 && Math.floor(next / 5) !== Math.floor(mazePos / 5)) return;
    if (walls.has(next)) { setMsg("🧱 Crystal wall — find another path."); return; }
    setMazePos(next); setMazeMoves(mazeMoves + 1);
    if (next === 24) {
      persist({ ...save, stars: save.stars + 15, xp: save.xp + 30, best: { ...save.best, maze: Math.min(save.best.maze || 999, mazeMoves + 1) } });
      setMsg(`🏁 Maze solved in ${mazeMoves + 1} moves! +15 stars, +30 XP.`);
    }
  };
  const startReaction = () => {
    setReactionState("wait"); setReactionMs(null);
    reactionTimer.current = setTimeout(() => { setReactionState("go"); reactionStart.current = performance.now(); }, 900 + Math.random() * 1800);
  };
  const tapReaction = () => {
    if (reactionState === "wait") { if (reactionTimer.current) clearTimeout(reactionTimer.current); setReactionState("idle"); setMsg("Too soon! Wait for the star to light."); return; }
    if (reactionState === "go") {
      const ms = Math.round(performance.now() - reactionStart.current);
      setReactionMs(ms); setReactionState("idle");
      persist({ ...save, best: { ...save.best, reaction: Math.min(save.best.reaction || 9999, ms) } });
      setMsg(`⚡ Reaction ${ms}ms. Best: ${Math.min(save.best.reaction || 9999, ms)}ms.`);
    }
  };

  const playMovie = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    setMoviePlaying(true);
    const lines = [
      "Chapter 1: The Wonder Gate wakes above Nexus Hub Prime.",
      `${selectedChar.name}: “Explorer, the three Star Keys are calling.”`,
      "Camera sweeps the Racing Nebula — hover trails paint the sky.",
      "In Companion Grove, kindness lights the lanterns one by one.",
      "The gate opens. Your galaxy. Your quests. Your story.",
    ];
    let frame = 0;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const draw = () => {
      frame += reduced ? 4 : 1;
      const t = frame / 60;
      const g = ctx.createLinearGradient(0, 0, 0, canvas.height);
      g.addColorStop(0, "#12082e"); g.addColorStop(0.6, "#2b1055"); g.addColorStop(1, "#05060f");
      ctx.fillStyle = g; ctx.fillRect(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < 140; i++) {
        const x = (i * 97 + frame * (camera === "Orbit dolly" ? 0.6 : 0.2)) % canvas.width;
        const y = (i * 57) % canvas.height;
        ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.6 * Math.abs(Math.sin(t + i))})`;
        ctx.fillRect(x, y, 2, 2);
      }
      // planet + rings (CGI-style procedural render)
      const cx = canvas.width / 2 + (camera === "Hero close-up" ? 0 : Math.sin(t * 0.4) * 40);
      const cy = canvas.height / 2 + 10;
      const r = camera === "Hero close-up" ? 95 : 70;
      const pg = ctx.createRadialGradient(cx - r / 3, cy - r / 3, 8, cx, cy, r);
      pg.addColorStop(0, "#c4b5fd"); pg.addColorStop(0.55, "#7c3aed"); pg.addColorStop(1, "#1e1b4b");
      ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(251,191,36,0.85)"; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(cx, cy + 12, r * 1.7, r * 0.42, -0.25, 0, Math.PI * 2); ctx.stroke();
      // hero silhouette + companion
      ctx.font = "44px serif"; ctx.fillText("🧚", cx - 90 + Math.sin(t * 2) * 6, cy + 80);
      ctx.font = "30px serif"; ctx.fillText("🦊", cx + 55, cy + 88 + Math.cos(t * 2.4) * 4);
      ctx.font = "26px serif"; ctx.fillText("🗝️", cx - 12, cy - r - 18 + Math.sin(t * 1.6) * 6);
      const line = lines[Math.min(lines.length - 1, Math.floor(frame / 150))];
      setSubtitle(line);
      if (frame < 780) movieRef.current = requestAnimationFrame(draw);
      else { setMoviePlaying(false); setSubtitle("🎬 Chapter complete — director mode: change camera and replay, or make a trailer in Starframe Cinema."); }
    };
    cancelAnimationFrame(movieRef.current);
    draw();
    speak(lines[1], selectedChar);
  };
  const photoMode = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = "starquest-nexus-photo.png";
    a.click();
    setMsg("📸 Photo mode snapshot saved. Share it or portal to Nebula Canvas to remix.");
  };

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <p className="text-xs uppercase tracking-widest text-amber-300">Center Galaxy of the Magic of AI Multiverse</p>
        <h2 className="mt-1 text-2xl font-bold text-white">🌌 Starquest Nexus — the center galaxy game world</h2>
        <p className="mt-2 text-slate-300">
          James's flagship concept, built as an original Magic of AI Multiverse world (name adjusted for copyright
          safety — no film title, characters, plot or branding; the adventure is ours). It sits at the
          center of the Multiverse with portals to every studio and tool galaxy, and holds its own
          internal galaxy of game planets, quests, mini-games, characters and a movie/CGI studio.
        </p>
        <div className="mt-3 grid gap-2 text-center sm:grid-cols-2 lg:grid-cols-4">
          {[
            [`${QUEST_CATALOG_SIZE.toLocaleString()}+`, "quest catalog entries (searchable)"],
            [`${QUEST_SEED_SPACE.toLocaleString()}`, "real completable quests (seed space)"],
            [`${MINIGAME_VARIANT_SPACE.toLocaleString()}`, "mini-game variants (14 engines)"],
            [`${CHARACTER_COUNT.toLocaleString()}`, "characters with brains & voices"],
            [`${GAME_PLANETS.length}`, "internal game planets"],
            [`${save.doneQuests.length}`, "quests you completed"],
            [`${save.met.length} met · ${save.friends.length} friends`, "characters you know"],
            [`⭐ ${save.stars} · ${save.xp} XP`, "galaxy rewards earned"],
          ].map(([big, small]) => (
            <div key={small} className="rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
              <p className="text-xl font-bold text-white">{big}</p>
              <p className="text-xs text-slate-300">{small}</p>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-400">
          Honest scale: quests/mini-games/characters are deterministic generated entries from validated
          templates — every quest completable, every variant maps to a playable engine, every character
          a persona brain on shared AI lanes activated on demand (not 10,000 separate models). Internal
          game planets/quests are counted separately from the 250,153 app/tool planets (200,614 run/open inside, 49,539 launch-only) — no double-counting.
        </p>
        {msg && <p className="mt-3 rounded-lg bg-violet-600/20 px-3 py-2 text-sm text-violet-100" role="status">{msg}</p>}
      </Card>

      <Card className="p-5">
        <h3 className="text-xl font-bold text-white">🎬 Movie / CGI Studio — cinematic chapters</h3>
        <p className="text-sm text-slate-300">CGI-style procedural cutscene (canvas render, camera moves, parallax starfield, character animation, voice line, subtitles). Director mode: pick a camera, replay, photo mode, then trailer-maker portal.</p>
        <canvas ref={canvasRef} width={720} height={360} className="mt-3 w-full rounded-2xl ring-1 ring-violet-400/30" aria-label="Starquest Nexus cinematic cutscene canvas" />
        <p className="mt-2 rounded-lg bg-black/50 px-3 py-2 text-center text-sm text-amber-100" aria-live="polite">{subtitle}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <select className="rounded-lg bg-black/40 px-3 py-2 text-slate-100 ring-1 ring-white/10" value={camera} onChange={(e) => setCamera(e.target.value)} aria-label="Director camera">
            {["Orbit dolly", "Hero close-up", "Wide establishing"].map((c) => <option key={c}>{c}</option>)}
          </select>
          <button className={BTN} onClick={playMovie} disabled={moviePlaying}>{moviePlaying ? "🎬 Playing…" : "▶️ Play Chapter 1 cutscene"}</button>
          <button className={GHOST} onClick={photoMode}>📸 Photo mode</button>
          <Link className={GHOST} href="/videos">🎞️ Trailer maker (Starframe Cinema)</Link>
          <Link className={GHOST} href="/audiobooks">📖 Episode story (Lunachapter Tales)</Link>
        </div>
        <p className="mt-2 text-xs text-slate-400">Reduced-motion respected (faster chapter stepping), captions always on, device-light canvas render. Deeper 3D/WebGL scenes on roadmap — never faked as film footage.</p>
      </Card>

      <Card className="p-5">
        <h3 className="text-xl font-bold text-white">📜 Quest Catalog — {QUEST_CATALOG_SIZE.toLocaleString()} entries · {QUEST_SEED_SPACE.toLocaleString()} real quests</h3>
        <div className="mt-2 flex flex-wrap gap-2">
          <input className={`${IN} max-w-md`} placeholder="Search quests, planets, difficulty…" value={questQuery}
            onChange={(e) => { setQuestQuery(e.target.value); setQuestPage(0); }} />
          <button className={GHOST} onClick={() => {
            const seed = Math.floor(Math.random() * QUEST_SEED_SPACE);
            setActiveQuest(seed); setStepsDone([false, false, false, false]);
            setMsg(`🎲 Random quest seed #${seed.toLocaleString()} accepted. Complete the steps below.`);
          }}>🎲 Random quest (any of {QUEST_SEED_SPACE.toLocaleString()})</button>
        </div>
        <div className="mt-3 grid gap-2 md:grid-cols-2">
          {questPageItems.map((q) => (
            <div key={q.seed} className="rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
              <p className="font-medium text-white">{q.title}</p>
              <p className="text-xs text-slate-300">#{q.seed.toLocaleString()} · {q.planet} · {q.difficulty} · challenge: {q.challenge} · reward {q.rewardStars}⭐ / {q.rewardXp} XP {save.doneQuests.includes(q.seed) ? "· ✅ done" : ""}</p>
              <button className={`${GHOST} mt-2`} onClick={() => { setActiveQuest(q.seed); setStepsDone([false, false, false, false]); }}>Accept quest</button>
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-2 text-sm text-slate-300">
          <button className={GHOST} disabled={questPage === 0} onClick={() => setQuestPage(questPage - 1)}>← Prev</button>
          <span>Page {questPage + 1} · {questCatalog.length.toLocaleString()} matching catalog quests</span>
          <button className={GHOST} disabled={(questPage + 1) * 12 >= questCatalog.length} onClick={() => setQuestPage(questPage + 1)}>Next →</button>
        </div>
        {activeQuest !== null && (() => {
          const q = questForSeed(activeQuest);
          return (
            <div className="mt-4 rounded-2xl bg-violet-900/40 p-4 ring-1 ring-violet-400/30">
              <p className="font-bold text-white">Active quest #{q.seed.toLocaleString()}: {q.title}</p>
              {q.steps.map((step, i) => (
                <label key={step} className="mt-2 flex items-start gap-2 text-sm text-slate-200">
                  <input type="checkbox" checked={!!stepsDone[i]} onChange={() => setStepsDone(stepsDone.map((v, k) => (k === i ? !v : v)))} />
                  {step}
                </label>
              ))}
              <button className={`${BTN} mt-3`} disabled={!stepsDone.every(Boolean)} onClick={completeQuest}>
                Claim {q.rewardStars}⭐ + {q.rewardXp} XP
              </button>
            </div>
          );
        })()}
      </Card>

      <Card className="p-5">
        <h3 className="text-xl font-bold text-white">🕹️ Mini-Game Galaxy — {MINIGAME_VARIANT_SPACE.toLocaleString()} variants</h3>
        <p className="text-sm text-slate-300">{MINIGAME_ENGINES.length} core engines × 40 themes × 25 levels × 8 modifiers. Enter any seed to address a variant; playable slices below plus hover race / star shooter / memory / rhythm in the zones above.</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input className="w-36 rounded-lg bg-black/40 px-3 py-2 text-slate-100 ring-1 ring-white/10" value={variantSeed}
            onChange={(e) => setVariantSeed(e.target.value.replace(/[^0-9]/g, ""))} aria-label="Mini-game variant seed" />
          <button className={GHOST} onClick={() => setVariantSeed(String(Math.floor(Math.random() * MINIGAME_VARIANT_SPACE)))}>🎲 Random variant</button>
          <span className="rounded-full bg-violet-600/30 px-3 py-1 text-sm text-violet-100">#{variant.seed.toLocaleString()} · {variant.name}</span>
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
            <p className="font-semibold text-white">🧩 Maze Labyrinth {save.best.maze ? `· best ${save.best.maze} moves` : ""}</p>
            <div className="mt-2 grid w-40 grid-cols-5 gap-1">
              {Array.from({ length: 25 }, (_, i) => (
                <div key={i} className={`flex h-7 w-7 items-center justify-center rounded text-sm ${walls.has(i) ? "bg-slate-700" : i === mazePos ? "bg-violet-600" : i === 24 ? "bg-amber-500/60" : "bg-white/10"}`}>
                  {i === mazePos ? "🧚" : i === 24 ? "🗝️" : walls.has(i) ? "🧱" : ""}
                </div>
              ))}
            </div>
            <div className="mt-2 flex gap-1">
              <button className={GHOST} aria-label="Move up in the maze" onClick={() => moveMaze(-5)}>⬆️</button>
              <button className={GHOST} aria-label="Move left in the maze" onClick={() => moveMaze(-1)}>⬅️</button>
              <button className={GHOST} aria-label="Move right in the maze" onClick={() => moveMaze(1)}>➡️</button>
              <button className={GHOST} aria-label="Move down in the maze" onClick={() => moveMaze(5)}>⬇️</button>
              <button className={GHOST} onClick={() => { setMazePos(0); setMazeMoves(0); }}>Reset</button>
            </div>
          </div>
          <div className="space-y-4">
            <div className="rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
              <p className="font-semibold text-white">⚡ Reaction Star {save.best.reaction ? `· best ${save.best.reaction}ms` : ""}</p>
              <button className={`mt-2 h-16 w-full rounded-xl text-2xl ${reactionState === "go" ? "bg-amber-400 text-black" : "bg-white/10 text-white"}`}
                onClick={reactionState === "idle" ? startReaction : tapReaction}>
                {reactionState === "idle" ? "Tap to start — wait for gold…" : reactionState === "wait" ? "Wait…" : "⭐ TAP!"}
              </button>
              {reactionMs !== null && <p className="mt-1 text-sm text-slate-300">Last: {reactionMs}ms</p>}
            </div>
            <div className="rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
              <p className="font-semibold text-white">🔤 Word Unscramble: <span className="tracking-widest text-amber-200">{scrambled}</span></p>
              <div className="mt-2 flex gap-2">
                <input className={IN} value={wordGuess} onChange={(e) => setWordGuess(e.target.value)} placeholder="Your guess" />
                <button className={BTN} onClick={() => {
                  if (wordGuess.trim().toLowerCase() === word) {
                    persist({ ...save, stars: save.stars + 10, xp: save.xp + 20 });
                    setMsg(`✅ “${word}” — +10⭐ +20 XP.`); setWordSeed(wordSeed + 1); setWordGuess("");
                  } else setMsg("Not yet — think galaxy words.");
                }}>Check</button>
              </div>
            </div>
            <div className="rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
              <p className="font-semibold text-white">🔢 Number Sorting — tap smallest to largest</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {sortNumbers.map((n) => (
                  <button key={n} className={sortClicked.includes(n) ? BTN : GHOST} disabled={sortClicked.includes(n)}
                    onClick={() => {
                      const sorted = [...sortNumbers].sort((a, b) => a - b);
                      if (n === sorted[sortClicked.length]) {
                        const next = [...sortClicked, n]; setSortClicked(next);
                        if (next.length === sortNumbers.length) {
                          persist({ ...save, stars: save.stars + 10, xp: save.xp + 20 });
                          setMsg("✅ Perfect sort! +10⭐ +20 XP."); setSortClicked([]);
                        }
                      } else { setMsg("Wrong order — restart the sort."); setSortClicked([]); }
                    }}>{n}</button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Card>

      <Card className="p-5">
        <h3 className="text-xl font-bold text-white">👥 {CHARACTER_COUNT.toLocaleString()} Characters — own brains, voices & personalities</h3>
        <p className="text-sm text-slate-300">
          64 featured story characters + {(CHARACTER_COUNT - 64).toLocaleString()} citizens across {GAME_PLANETS.length} game planets.
          Each has a persona brain (personality, values, quirks, home-planet knowledge, relationship memory you control)
          on shared AI lanes, plus its own voice profile. Talk speech-to-speech or text — they give quests, hints and stories in character.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <input className={`${IN} max-w-sm`} placeholder="Search name, planet, trait…" value={charQuery} onChange={(e) => setCharQuery(e.target.value)} />
          <select className="rounded-lg bg-black/40 px-3 py-2 text-slate-100 ring-1 ring-white/10" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} aria-label="Filter by role">
            <option value="">All roles</option>
            {CHARACTER_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <button className={GHOST} onClick={() => setSelectedChar(characterForIndex(Math.floor(Math.random() * CHARACTER_COUNT)))}>
            🎲 Meet a random citizen
          </button>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {characters.map((c) => (
            <button key={c.index} onClick={() => { setSelectedChar(c); setChatLog([{ who: c.name, text: c.greeting }]); }}
              className={`rounded-xl p-3 text-left ring-1 ${selectedChar.index === c.index ? "bg-violet-600/40 ring-violet-300" : "bg-white/5 ring-white/10 hover:bg-white/10"}`}>
              <span className="font-semibold text-white">{c.featured ? "⭐ " : ""}{c.name}</span>
              <span className="block text-xs text-slate-300">{c.role} · {c.planet}</span>
              <span className="block text-xs text-slate-400">{c.species} · {c.style} · ✨{c.effect} · {c.traits.join(", ")}</span>
              {save.friends.includes(c.index) && <span className="text-xs text-amber-200">💛 Friend</span>}
            </button>
          ))}
        </div>
        <div className="mt-4 rounded-2xl bg-violet-900/40 p-4 ring-1 ring-violet-400/30">
          <p className="text-lg font-bold text-white">{selectedChar.name} <span className="text-sm font-normal text-slate-300">· {selectedChar.role} of {selectedChar.planet}</span></p>
          <p className="text-sm text-slate-300">{selectedChar.species} · {selectedChar.style} · ✨ {selectedChar.effect} · traits {selectedChar.traits.join(", ")} · values: {selectedChar.value} · quirk: {selectedChar.quirk}</p>
          <p className="text-xs text-slate-400">🧠 {selectedChar.brain}</p>
          <p className="text-xs text-slate-400">🎙️ Voice: {selectedChar.voice.label} (pitch {selectedChar.voice.pitch.toFixed(2)}, pace {selectedChar.voice.rate.toFixed(2)})</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button className={GHOST} onClick={() => speak(selectedChar.greeting, selectedChar)}>🔊 Voice preview</button>
            <button className={GHOST} onClick={listen}>🎙️ Talk speech-to-speech</button>
            <button className={GHOST} onClick={() => {
              if (save.friends.includes(selectedChar.index)) { setMsg(`${selectedChar.name} is already your friend.`); return; }
              persist({ ...save, friends: [...save.friends, selectedChar.index], met: save.met.includes(selectedChar.index) ? save.met : [...save.met, selectedChar.index] });
              setMsg(`💛 ${selectedChar.name} befriended — recruit companions in Heartlight Haven too.`);
            }}>💛 Befriend</button>
            <button className={GHOST} onClick={() => {
              persist({ ...save, met: save.met.filter((i) => i !== selectedChar.index), friends: save.friends.filter((i) => i !== selectedChar.index) });
              setChatLog([]); setMsg(`${selectedChar.name} will forget you (memory control honored).`);
            }}>Forget me</button>
            <Link className={GHOST} href="/haven">💖 Recruit to companions</Link>
          </div>
          <div className="mt-3 space-y-2" aria-live="polite">
            {chatLog.map((m, i) => (
              <p key={i} className={`rounded-lg px-3 py-2 text-sm ${m.who === "You" ? "bg-white/10 text-slate-100" : "bg-violet-600/25 text-violet-50"}`}>
                <b>{m.who}:</b> {m.text}
              </p>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <input className={IN} value={chatInput} onChange={(e) => setChatInput(e.target.value)}
              placeholder={`Ask ${selectedChar.name.split(" ")[0]} for a quest, hint, game or story…`}
              onKeyDown={(e) => { if (e.key === "Enter") talk(chatInput); }} />
            <button className={BTN} onClick={() => talk(chatInput)}>Send</button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {["Give me a quest", "What game should I play?", "Who are you?", "I need a hint"].map((q) => (
              <button key={q} className={GHOST} onClick={() => talk(q)}>{q}</button>
            ))}
          </div>
        </div>
      </Card>

      <Card className="p-5">
        <h3 className="text-xl font-bold text-white">🪐 Internal Galaxy — {GAME_PLANETS.length} game planets</h3>
        <p className="text-sm text-slate-300">Each planet holds ~{Math.floor(CHARACTER_COUNT / GAME_PLANETS.length)} citizens, assigned quests/mini-games and its own cast to talk to. Portal travel inside the center galaxy; studio/tool galaxies orbit around it.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {GAME_PLANETS.map((p) => (
            <button key={p} onClick={() => setPlanet(p)}
              className={planet === p ? BTN : GHOST}>{p}</button>
          ))}
        </div>
        <p className="mt-3 font-semibold text-white">Now visiting: {planet}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button className={GHOST} onClick={() => {
            const idx = GAME_PLANETS.indexOf(planet as typeof GAME_PLANETS[number]);
            setSelectedChar(characterForIndex(idx >= 0 ? idx : 0));
            setMsg(`Met a featured character of ${planet} — scroll to the character card to talk.`);
          }}>Meet a local character</button>
          <Link className={GHOST} href="/multiverse">🗺️ Back to Multiverse center map</Link>
          <Link className={GHOST} href="/tools">🪐 Tool/AI-app galaxies</Link>
          <Link className={GHOST} href="/haven">💖 Companion galaxy</Link>
        </div>
      </Card>

      <PlanetCast planet={planet} galaxy="Starquest Nexus Center Galaxy" featured />
    </div>
  );
}
