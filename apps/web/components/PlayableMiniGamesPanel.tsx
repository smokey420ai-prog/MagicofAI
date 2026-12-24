"use client";
/* Playable mini-games panel (v38): 4 full-detail playable games on
 * every planet (at least 3 required), 24 catalog engines through 8
 * mechanic families, all playable here: pairs, sequence, hidden,
 * timing, quiz, sort, number, target. Preview/how-to free; play
 * 1 credit/planet/game/day shown first, charged only on successful
 * start, idempotent, same-day replays included, owner James 0.
 * Solo vs labelled bot target, pass-and-play versus/co-op, party
 * code tie-in, pause/resume/checkpoint on-device, accessibility
 * alternatives, health/mana HUD, win/lose story beats, reward
 * anti-farm claim-once/day. No gambling, no pay-to-win. */
import { useEffect, useMemo, useRef, useState } from "react";
import Card from "@/components/Card";
import {
  DIFFICULTIES_V38, dailyBonusGameForPlanet, playableGamesForPlanet,
  type PlayableGameInstance,
} from "@/lib/playableGamesV38";
import type { PlanetVisualInput } from "@/lib/planetVisuals";

function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619);
  }
  let a = h >>> 0 || 1;
  return () => {
    a ^= a << 13; a ^= a >>> 17; a ^= a << 5;
    return ((a >>> 0) % 100000) / 100000;
  };
}
function shuffled<T>(seed: string, items: T[]): T[] {
  const r = seeded(seed);
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1)) % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const SYMBOLS = ["🌙", "⭐", "🔮", "🪐", "🌸", "🔔", "🗝️", "🎵"];
const QUIZ: { q: string; choices: string[]; answer: number }[] = [
  { q: "A citizen's inside story is locked. Kindest first step?",
    choices: ["Listen and help their mini-quest", "Skip the planet",
              "Pay to win"], answer: 0 },
  { q: "You reached a brand-new planet. How did you get here?",
    choices: ["Teleported without unlocking", "Flew your spaceship",
              "Bought the planet"], answer: 1 },
  { q: "Your friend is on another planet. Voice-to-voice how?",
    choices: ["Starphone call", "Shout across space",
              "Real phone number scraping"], answer: 0 },
  { q: "A mini-game reward was already claimed today. Then?",
    choices: ["Claim duplicates", "Anti-farm: replay for score, " +
              "reward tomorrow", "Pay extra"], answer: 1 },
];

export default function PlayableMiniGamesPanel({
  planet,
}: { planet: PlanetVisualInput }) {
  /* v41: regular 4 + today's rotating daily-bonus 5th game (distinct
   * engine, UTC-day rotation, same 1 credit/planet/game/day rule,
   * preview free, owner James 0). */
  const todayUTC = useMemo(
    () => new Date().toISOString().slice(0, 10), []);
  const games = useMemo(
    () => [...playableGamesForPlanet(planet, 4),
           dailyBonusGameForPlanet(planet, todayUTC)],
    [planet, todayUTC]);
  const [selected, setSelected] = useState(0);
  const game: PlayableGameInstance = games[selected] ?? games[0];
  const [difficulty, setDifficulty] = useState(game.difficulty);
  const [mode, setMode] = useState<"solo" | "pass" | "party">("solo");
  const [partyCode, setPartyCode] = useState("");
  const [untimed, setUntimed] = useState(false);
  const [labels, setLabels] = useState(true);
  const [sound, setSound] = useState(false);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState<"" | "win" | "lose">("");
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [round, setRound] = useState(1);
  const [progress, setProgress] = useState(0);
  const [turn, setTurn] = useState(1);
  const [feedback, setFeedback] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [marker, setMarker] = useState(0);
  const markerDir = useRef(1);
  const hue = planet.hue ?? 265;

  const diffIndex = Math.max(0, DIFFICULTIES_V38.indexOf(
    difficulty as (typeof DIFFICULTIES_V38)[number]));
  const boardSeed = `${game.seed}|${difficulty}|round-${round}`;
  const pairCards = useMemo(() => shuffled(boardSeed,
    [0, 0, 1, 1, 2, 2, 3, 3]), [boardSeed]);
  const sequence = useMemo(() => {
    const r = seeded(boardSeed + "|seq");
    return Array.from({ length: 3 + round },
      () => Math.floor(r() * 4));
  }, [boardSeed, round]);
  const hiddenTargets = useMemo(() => shuffled(boardSeed + "|hidden",
    Array.from({ length: 16 }, (_, i) => i)).slice(0, 3), [boardSeed]);
  const sortItems = useMemo(() => shuffled(boardSeed + "|sort",
    [1, 2, 3, 4, 5, 6]), [boardSeed]);
  const numberTiles = useMemo(() => shuffled(boardSeed + "|number",
    [1, 2, 3, 4, 5, 6, 7, 8, 9]), [boardSeed]);
  const targetCells = useMemo(() => shuffled(boardSeed + "|target",
    Array.from({ length: 12 }, (_, i) => i)).slice(0, 3), [boardSeed]);
  const quiz = QUIZ[(progress + round - 1) % QUIZ.length];
  const goal = game.mechanic === "pairs" ? 4
    : game.mechanic === "sequence" ? sequence.length
    : game.mechanic === "hidden" ? 3
    : game.mechanic === "timing" ? 3
    : game.mechanic === "quiz" ? 3
    : game.mechanic === "sort" ? 6
    : game.mechanic === "number" ? 9 : 3;

  useEffect(() => {
    setDifficulty(game.difficulty);
    reset(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, planet.id]);

  useEffect(() => {
    if (!started || paused || finished || game.mechanic !== "timing") return;
    const speed = untimed ? 1 : 2 + diffIndex;
    const id = window.setInterval(() => {
      setMarker((value) => {
        let next = value + markerDir.current * speed;
        if (next >= 100) { next = 100; markerDir.current = -1; }
        if (next <= 0) { next = 0; markerDir.current = 1; }
        return next;
      });
    }, 50);
    return () => window.clearInterval(id);
  }, [started, paused, finished, game.mechanic, diffIndex, untimed]);

  function beep(good: boolean) {
    if (!sound) return;
    try {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      osc.frequency.value = good ? 880 : 220;
      osc.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    } catch { /* sound is optional, never required */ }
  }

  function reset(keepStarted: boolean) {
    setStarted(keepStarted);
    setPaused(false);
    setFinished("");
    setScore(0);
    setLives(3);
    setRound(1);
    setProgress(0);
    setTurn(1);
    setPicked([]);
    setMatched([]);
    setMarker(0);
    setFeedback("");
  }

  function checkpoint(nextRound: number, nextScore: number) {
    try {
      localStorage.setItem(
        `magic-minigame-checkpoint:${planet.id}:${game.engineId}`,
        JSON.stringify({ round: nextRound, score: nextScore,
                         difficulty, at: Date.now() }));
    } catch { /* on-device checkpoint is best-effort, labelled */ }
  }

  function correct(points = 100) {
    beep(true);
    const nextProgress = progress + 1;
    const nextScore = score + points;
    setScore(nextScore);
    if (mode === "pass") setTurn((t) => (t === 1 ? 2 : 1));
    if (nextProgress >= goal) {
      if (round >= 3) {
        const won = nextScore >= Math.min(game.botTarget, 700)
          || lives > 0;
        setFinished(won ? "win" : "lose");
        setFeedback(won ? game.winBeat : game.loseBeat);
        claimReward(won);
      } else {
        const nextRound = round + 1;
        setRound(nextRound);
        setProgress(0);
        setPicked([]);
        setMatched([]);
        checkpoint(nextRound, nextScore);
        setFeedback(`✅ Round ${round} complete — checkpoint saved ` +
          `on-device. Round ${nextRound}: ${game.levels[nextRound - 1]}`);
      }
    } else {
      setProgress(nextProgress);
      setFeedback(`✅ Correct! ${nextProgress}/${goal} this round.`);
    }
  }

  function wrong(message: string) {
    beep(false);
    const nextLives = lives - 1;
    setLives(nextLives);
    if (nextLives <= 0) {
      setFinished("lose");
      setFeedback(`${message} ${game.loseBeat}`);
    } else {
      setFeedback(`${message} Hearts left: ${nextLives}. ` +
        "Free hint: slow down, use labels/untimed mode anytime.");
    }
  }

  function claimReward(won: boolean) {
    if (!won) return;
    const key = `magic-minigame-reward:${planet.id}:${game.engineId}:` +
      new Date().toISOString().slice(0, 10);
    try {
      if (localStorage.getItem(key)) {
        setNote("Reward already claimed today for this game " +
          "(anti-farm claim-once) — score/replay still count, " +
          "reward refreshes tomorrow. Earned rewards included, " +
          "no extra charge.");
        return;
      }
      localStorage.setItem(key, game.reward);
      setNote(`🎁 Reward claimed: ${game.reward}. ${game.storyClue} ` +
        "Claim-once per day anti-farm; included with play, no " +
        "extra charge.");
    } catch {
      setNote(`🎁 Reward: ${game.reward} (on-device claim record ` +
        "unavailable in this browser).");
    }
  }

  async function start() {
    if (busy) return;
    setBusy(true);
    setNote("");
    try {
      const day = new Date().toISOString().slice(0, 10);
      const res = await fetch("/api/backend/tools/action/charge", {
        method: "POST",
        headers: { "Content-Type": "application/json",
                   Accept: "application/json" },
        body: JSON.stringify({
          kind: "minigame_play",
          ref: `${planet.id}|${game.engineId}|${mode}` +
            (partyCode ? `|${partyCode}` : ""),
          idempotency_key: `minigame_play:${planet.id}:` +
            `${game.engineId}:${day}`,
        }),
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setNote(`Not started — ${data?.detail || `HTTP ${res.status}`}. ` +
          "Play is 1 credit per planet/game/day shown first, " +
          "charged only on successful start (owner free); blocked " +
          "starts are never charged. Use this world's Credit Pack " +
          "Store or renew, then play.");
        return;
      }
      reset(true);
      setNote(data?.charged_now === false
        ? "Today's play already paid for this planet/game — " +
          "same-day replays included, no double charge."
        : `Charged ${data?.credits_charged ?? 1} credit(s) on ` +
          "successful start (owner James 0). Balance: " +
          `${data?.balance ?? "unlimited/owner"}.`);
      try {
        const saved = localStorage.getItem(
          `magic-minigame-checkpoint:${planet.id}:${game.engineId}`);
        if (saved) {
          const parsed = JSON.parse(saved) as { round?: number };
          if (parsed.round && parsed.round > 1) {
            setRound(Math.min(3, parsed.round));
            setFeedback(`↩️ Resumed from on-device checkpoint ` +
              `round ${parsed.round}.`);
          }
        }
      } catch { /* fresh start */ }
    } catch {
      setNote("Not started — backend unreachable, nothing charged. " +
        "Try again when connected.");
    } finally {
      setBusy(false);
    }
  }

  function voiceControl() {
    const Recognition = (window as unknown as {
      SpeechRecognition?: new () => {
        lang: string; onresult: ((e: { results: { [i: number]:
          { [j: number]: { transcript: string } } } }) => void) | null;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string; onresult: ((e: { results: { [i: number]:
          { [j: number]: { transcript: string } } } }) => void) | null;
        start: () => void;
      };
    }).SpeechRecognition ?? (window as unknown as {
      webkitSpeechRecognition?: new () => {
        lang: string; onresult: ((e: { results: { [i: number]:
          { [j: number]: { transcript: string } } } }) => void) | null;
        start: () => void;
      };
    }).webkitSpeechRecognition;
    if (!Recognition) {
      setFeedback("Voice control is not available in this browser — " +
        "touch/keyboard/gamepad controls all work; nothing charged.");
      return;
    }
    const recognition = new Recognition();
    recognition.lang = "en-US";
    recognition.onresult = (event) => {
      const text = event.results[0][0].transcript.toLowerCase();
      if (text.includes("pause")) setPaused(true);
      else if (text.includes("resume")) setPaused(false);
      else if (text.includes("hint")) {
        setFeedback(`💡 Hint: ${game.howTo} Accessibility: ` +
          `${game.accessibility}`);
      } else {
        setFeedback(`Heard “${text}”. Voice controls here: pause, ` +
          "resume, hint.");
      }
    };
    recognition.start();
    setFeedback("🎙️ Listening for pause / resume / hint…");
  }

  const btn = "min-h-[52px] rounded-2xl border border-white/15 " +
    "bg-white/10 px-3 py-2 text-lg font-bold text-white " +
    "hover:bg-white/20 disabled:opacity-50";
  const canPlay = started && !paused && !finished;

  function board() {
    if (!started) {
      return <p className="text-sm text-slate-300">
        Preview/how-to above is free. Press Play — 1 credit per
        planet/game/day shown first, charged only on successful
        start, owner James free — then the board appears here.
      </p>;
    }
    if (finished) {
      return <div className="rounded-2xl bg-white/5 p-4 text-center">
        <p className="text-3xl" aria-hidden>{finished === "win" ? "🏆" : "🌙"}</p>
        <p className="mt-1 font-bold text-white">
          {finished === "win" ? "You win!" : "Kind rematch?"}
        </p>
        <p className="text-sm text-slate-200">{feedback}</p>
        <p className="mt-1 text-sm text-slate-300">
          Final score {score} · 🤖 labelled bot target {game.botTarget} ·
          hearts {Math.max(0, lives)}
        </p>
        <button onClick={start} disabled={busy}
          className="mt-3 min-h-[48px] rounded-full bg-fuchsia-600 px-5 py-2 font-semibold text-white">
          Play again (same-day replay included)
        </button>
      </div>;
    }
    if (paused) {
      return <div className="rounded-2xl bg-white/5 p-4 text-center">
        <p className="font-bold text-white">⏸️ Paused — checkpoint round {round}</p>
        <button onClick={() => setPaused(false)}
          className="mt-3 min-h-[48px] rounded-full bg-emerald-600 px-5 py-2 font-semibold text-white">
          ▶️ Resume
        </button>
      </div>;
    }
    switch (game.mechanic) {
      case "pairs":
        return <div className="grid grid-cols-4 gap-2" role="group"
          aria-label="Memory pairs board">
          {pairCards.map((value, i) => {
            const open = picked.includes(i) || matched.includes(i);
            return <button key={i} disabled={!canPlay || open}
              aria-label={open ? `Card ${SYMBOLS[value]}` : `Hidden card ${i + 1}`}
              className={btn}
              onClick={() => {
                const next = [...picked, i];
                if (next.length < 2) { setPicked(next); return; }
                const [a, b] = next;
                setPicked([]);
                if (pairCards[a] === pairCards[b]) {
                  setMatched((m) => [...m, a, b]);
                  correct();
                } else wrong("Not a pair — the archive moths flutter.");
              }}>
              {open ? SYMBOLS[value] : "✦"}
              {labels && open ? <span className="block text-[10px]">pair {value + 1}</span> : null}
            </button>;
          })}
        </div>;
      case "sequence":
        return <div>
          <p className="text-sm text-slate-200">
            Pattern: {sequence.map((s) => SYMBOLS[s]).join(" ")}
            {labels ? ` (${sequence.map((s) => s + 1).join("-")})` : ""}
            {" "}· your taps {progress}/{sequence.length}
          </p>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {[0, 1, 2, 3].map((s) => (
              <button key={s} disabled={!canPlay} className={btn}
                aria-label={`Symbol ${s + 1} ${SYMBOLS[s]}`}
                onClick={() => sequence[progress] === s
                  ? correct()
                  : wrong("Wrong beat — watch the pattern again.")}>
                {SYMBOLS[s]}{labels ? <span className="block text-[10px]">{s + 1}</span> : null}
              </button>
            ))}
          </div>
        </div>;
      case "hidden":
        return <div>
          <p className="text-sm text-slate-200">
            Find {3 - progress} hidden treasure(s) in the scene grid.
            Hint lantern: treasures glow near rows{" "}
            {hiddenTargets.map((t) => Math.floor(t / 4) + 1).join(", ")}.
          </p>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {Array.from({ length: 16 }, (_, i) => (
              <button key={i} disabled={!canPlay || picked.includes(i)}
                className={btn} aria-label={`Scene spot ${i + 1}`}
                onClick={() => {
                  setPicked((p) => [...p, i]);
                  if (hiddenTargets.includes(i)) correct();
                  else wrong("Just festival bunting there.");
                }}>
                {picked.includes(i)
                  ? (hiddenTargets.includes(i) ? "💎" : "·")
                  : "🏮"}
              </button>
            ))}
          </div>
        </div>;
      case "timing":
        return <div>
          <p className="text-sm text-slate-200">
            Stop the marker inside the glowing gate (42–58){" "}
            {3 - progress} more time(s). Cartoon-safe, nobody gets hurt.
          </p>
          <div className="relative mt-3 h-8 overflow-hidden rounded-full bg-slate-800"
            role="img" aria-label={`Timing marker at ${Math.round(marker)} percent, gate 42 to 58`}>
            <div className="absolute top-0 h-full bg-emerald-400/50"
              style={{ left: "42%", width: "16%" }} />
            <div className="absolute top-0 h-full w-2 bg-white"
              style={{ left: `calc(${marker}% - 4px)` }} />
          </div>
          <button disabled={!canPlay}
            className="mt-3 min-h-[52px] w-full rounded-full bg-fuchsia-600 px-5 py-2 font-bold text-white"
            onClick={() => marker >= 42 && marker <= 58
              ? correct(120)
              : wrong(`Marker at ${Math.round(marker)} — outside the gate.`)}>
            🎯 Stop in the gate
          </button>
        </div>;
      case "quiz":
        return <div>
          <p className="font-semibold text-white">
            Question {progress + 1}/3: {quiz.q}
          </p>
          <div className="mt-2 grid gap-2">
            {quiz.choices.map((choice, i) => (
              <button key={choice} disabled={!canPlay}
                className={`${btn} text-left text-sm`}
                onClick={() => i === quiz.answer
                  ? correct()
                  : wrong("Not quite — the archive keeper hints: " +
                          "kind, honest, friend-first.")}>
                {labels ? `${i + 1}. ` : ""}{choice}
              </button>
            ))}
          </div>
        </div>;
      case "sort":
        return <div>
          <p className="text-sm text-slate-200">
            Tap lanterns in rising order 1→6. Next: {progress + 1}.
          </p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {sortItems.map((value) => (
              <button key={value} disabled={!canPlay || value <= progress}
                className={btn} aria-label={`Lantern ${value}`}
                onClick={() => value === progress + 1
                  ? correct()
                  : wrong("That lantern lights later in the line.")}>
                🏮 {labels ? value : "✦"}
              </button>
            ))}
          </div>
        </div>;
      case "number":
        return <div>
          <p className="text-sm text-slate-200">
            Tap star tiles in rising order. Next: {progress + 1}/9.
          </p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {numberTiles.map((value) => (
              <button key={value} disabled={!canPlay || value <= progress}
                className={btn} aria-label={`Star tile ${value}`}
                onClick={() => value === progress + 1
                  ? correct(60)
                  : wrong("That star connects later in the constellation.")}>
                ⭐ {value}
              </button>
            ))}
          </div>
        </div>;
      default: // target
        return <div>
          <p className="text-sm text-slate-200">
            Tap the described landmark spots in order. Next spot is
            marked with a faint ✦ ({progress + 1}/3).
          </p>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {Array.from({ length: 12 }, (_, i) => (
              <button key={i} disabled={!canPlay || picked.includes(i)}
                className={btn} aria-label={`District spot ${i + 1}`}
                onClick={() => {
                  if (targetCells[progress] === i) {
                    setPicked((p) => [...p, i]);
                    correct();
                  } else wrong("That rooftop is in another sketch.");
                }}>
                {picked.includes(i) ? "🏰"
                  : targetCells[progress] === i ? "✦" : "·"}
              </button>
            ))}
          </div>
        </div>;
    }
  }

  return (
    <Card title="🎮 Playable mini-games — 4 + today's daily-bonus 5th (full detail)"
      sub={`At least 3 playable mini-games on every planet: 4 themed instances from the 24-engine catalog (8 mechanic families) plus a rotating daily-bonus 5th game — a different engine every UTC day (today ${todayUTC}) — and the earlier 15-engine game in the planet package below. Preview/how-to free; play 1 credit/planet/game/day on successful start, same-day replays included, owner James free; no gambling, no pay-to-win.`}>
      <div className="grid gap-2 sm:grid-cols-2">
        {games.map((item, i) => (
          <button key={item.engineId + item.slot}
            onClick={() => setSelected(i)} aria-pressed={i === selected}
            className={`min-h-[52px] rounded-2xl border p-3 text-left text-sm ${
              i === selected
                ? "border-fuchsia-300/70 bg-fuchsia-500/15 text-white"
                : "border-white/10 bg-white/5 text-slate-200"}`}>
            <b>{item.slot}. {item.title}</b>
            {item.slot === 5 && (
              <span className="ml-2 rounded-full bg-amber-400/25 px-2 py-0.5 text-[11px] font-bold text-amber-100">
                ⭐ daily bonus · rotates {todayUTC} UTC · same 1 credit/day rule
              </span>)}
            <span className="block text-xs text-slate-300">
              {item.kind} · mechanic {item.mechanic} · {item.difficulty} ·
              🤖 bot target {item.botTarget} · reward {item.reward}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-3 rounded-3xl border border-white/10 p-4"
        style={{ background: `linear-gradient(160deg, hsl(${hue} 70% 18%), hsl(${(hue + 70) % 360} 65% 12%))` }}>
        <h3 className="text-lg font-bold text-white">{game.title}</h3>
        <p className="mt-1 text-sm text-slate-100">{game.lore}</p>
        <p className="mt-2 text-sm text-slate-100">
          <b className="text-white">How to play (free preview):</b>{" "}
          {game.howTo}
        </p>
        <ol className="mt-1 list-decimal space-y-1 pl-5 text-xs text-slate-200">
          {game.tutorial.map((step) => <li key={step}>{step}</li>)}
          {game.levels.map((level) => <li key={level}>{level}</li>)}
        </ol>
        <p className="mt-2 text-xs text-slate-200">
          Controls: {game.controls} Scoring: {game.scoring}{" "}
          {game.timerLives} {game.healthMana}
        </p>
        <p className="mt-1 text-xs text-slate-200">
          Co-op/versus: {game.coopVersus} {game.pauseResume}{" "}
          Accessibility: {game.accessibility} Visuals: {game.visuals}{" "}
          Sound: {game.sound} {game.dailyWeekly} {game.storyClue}
        </p>

        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="text-xs text-slate-100">Difficulty
            <select value={difficulty}
              onChange={(e) => { setDifficulty(e.target.value); reset(false); }}
              className="mt-1 block min-h-[48px] rounded-2xl border border-white/20 bg-black/60 px-3 text-white">
              {DIFFICULTIES_V38.map((d) => <option key={d}>{d}</option>)}
            </select>
          </label>
          <label className="text-xs text-slate-100">Mode
            <select value={mode}
              onChange={(e) => setMode(e.target.value as typeof mode)}
              className="mt-1 block min-h-[48px] rounded-2xl border border-white/20 bg-black/60 px-3 text-white">
              <option value="solo">Solo vs 🤖 labelled bot target</option>
              <option value="pass">Pass-and-play versus/co-op (2 players, one device)</option>
              <option value="party">Same-planet party code co-op/versus</option>
            </select>
          </label>
          {mode === "party" && (
            <label className="text-xs text-slate-100">Party code
              <input value={partyCode}
                onChange={(e) => setPartyCode(e.target.value.toUpperCase())}
                placeholder="PARTY-XXXXXX"
                className="mt-1 block min-h-[48px] rounded-2xl border border-white/20 bg-black/60 px-3 text-white" />
            </label>
          )}
          <label className="flex min-h-[48px] items-center gap-2 text-sm text-white">
            <input type="checkbox" checked={untimed}
              onChange={(e) => setUntimed(e.target.checked)} />
            Untimed / slow mode
          </label>
          <label className="flex min-h-[48px] items-center gap-2 text-sm text-white">
            <input type="checkbox" checked={labels}
              onChange={(e) => setLabels(e.target.checked)} />
            Labels (colorblind-safe)
          </label>
          <label className="flex min-h-[48px] items-center gap-2 text-sm text-white">
            <input type="checkbox" checked={sound}
              onChange={(e) => setSound(e.target.checked)} />
            Sound chimes (off by default)
          </label>
        </div>

        <div className="mt-3" aria-label="Health and mana bars">
          <p className="text-xs text-slate-100">
            ❤️ Health {Math.max(0, lives)}/3 · 🔮 Mana{" "}
            {Math.max(0, 50 - (3 - Math.max(0, lives)) * 10)}/50 ·
            ⭐ Score {score} · 🤖 bot target {game.botTarget} ·
            Round {round}/3 · {mode === "pass"
              ? `👤 Player ${turn}'s turn` : mode === "party"
                ? `👥 Party ${partyCode || "(enter code)"} — shared ` +
                  "objectives in the co-op panel below"
                : "👤 You vs 🤖 labelled bot"}
          </p>
          <div className="mt-1 h-3 overflow-hidden rounded-full bg-black/50">
            <div className="h-full bg-rose-400 transition-all"
              style={{ width: `${Math.max(0, lives) / 3 * 100}%` }} />
          </div>
          <div className="mt-1 h-3 overflow-hidden rounded-full bg-black/50">
            <div className="h-full bg-cyan-300 transition-all"
              style={{ width: `${Math.max(0, 50 - (3 - Math.max(0, lives)) * 10) / 50 * 100}%` }} />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button onClick={start} disabled={busy}
            className="min-h-[52px] rounded-full bg-fuchsia-600 px-6 py-2 font-bold text-white disabled:opacity-60">
            {busy ? "Starting…" : started
              ? "↻ Restart (same-day replay included)"
              : "▶️ Play — 1 credit/planet/game/day, shown first, success-only (owner free)"}
          </button>
          {started && !finished && (
            <button onClick={() => setPaused((v) => !v)}
              className="min-h-[52px] rounded-full bg-slate-700 px-5 py-2 font-semibold text-white">
              {paused ? "▶️ Resume" : "⏸️ Pause"}
            </button>
          )}
          <button onClick={voiceControl}
            className="min-h-[52px] rounded-full bg-slate-700 px-5 py-2 font-semibold text-white">
            🎙️ Voice: pause / resume / hint
          </button>
          <button onClick={() => setFeedback(`💡 Hint: ${game.howTo} ` +
              `Accessibility: ${game.accessibility}`)}
            className="min-h-[52px] rounded-full bg-slate-700 px-5 py-2 font-semibold text-white">
            💡 Free hint
          </button>
        </div>
        {note && <p className="mt-2 text-sm text-cyan-100" role="status">{note}</p>}
        {feedback && started && !finished && (
          <p className="mt-2 text-sm text-amber-100" role="status">{feedback}</p>
        )}
        <div className="mt-3">{board()}</div>
        <p className="mt-3 text-xs text-slate-300">
          Win beat: {game.winBeat} Lose beat: {game.loseBeat} Reward:{" "}
          {game.reward}. Side/citizen mini-quests route into these
          games; games unlock story clues/loot/powers/skills. Credit
          Pack Store is on this planet above; packs never raise
          planet allowance; no refunds; failed/blocked starts never
          charged.
        </p>
      </div>
    </Card>
  );
}
