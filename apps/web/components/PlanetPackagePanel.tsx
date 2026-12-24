"use client";
/* Planet Package panel (Dec 23, 2026 depth wave): renders the full
 * per-planet package — theme, app feature + skills, tool feature +
 * skills, skill moons, population/districts, living encounter, cast
 * life (homes/families/jobs/routines), quest chain, and this
 * planet's assigned playable mini-game engine. Sits BELOW the core
 * app/tool (core first, never gated). Browsing/preview free; actions
 * inside linked features cost credits on success, owner free.
 * Mini-game play costs 1 credit per planet per day (minigame_play,
 * shown before start, idempotent same-day replays included, owner
 * free — v26 closed the free-practice leak; preview/how-to stays
 * free). Quest star rewards save on device (server sync queued,
 * labelled). Reduced-motion: no auto animation
 * is required to play — every engine is tap/keyboard friendly. */
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  planetPackage, lifeForCharacter, planetHash,
  citizenIdentity, citizenOwnQuest, citizenCount,
  type PlanetClass, type MiniEngineId,
} from "@/lib/planetPackage";
import {
  brainForCitizen, activateBrain, loadBrainMemory, saveBrainMemory,
} from "@/lib/characterBrain";
import PlanetDeepGuide, { CitizenDeepProfile } from "@/components/PlanetDeepGuide";
import { citizenBehavior, crowdFlow } from "@/lib/citizenBehavior";
import { citizenDeepDetail, citizenFingerprint } from "@/lib/deepDetail";

const GLYPHS = ["⭐", "🌙", "🪐", "☄️", "✨", "🔮"];

function MiniGame({ engine, planet, genre, setting, coreLabel }: {
  engine: MiniEngineId; planet: string; genre: string; setting: string; coreLabel?: string;
}) {
  const seed = useMemo(() => planetHash(`${planet}|${engine}`), [planet, engine]);
  const [msg, setMsg] = useState("");
  const [won, setWon] = useState(false);
  const [round, setRound] = useState(0);
  const win = (text: string) => {
    setWon(true); setMsg(text);
    try {
      const key = `magic-minigame-best:${planet}`;
      const prev = Number(localStorage.getItem(key) || 0);
      localStorage.setItem(key, String(prev + 1));
      const stars = Number(localStorage.getItem("magic-quest-stars") || 0) + 5;
      localStorage.setItem("magic-quest-stars", String(stars));
    } catch { /* device only */ }
  };
  const reset = () => { setWon(false); setMsg(""); setRound((x) => x + 1); };

  // trivia — questions about this planet itself (always answerable)
  const trivia = useMemo(() => [
    { q: `What kind of world is ${planet}?`, options: [genre, "Underwater tax office", "Silent void"], answer: genre },
    { q: `Where does this planet's story unfold?`, options: ["A cardboard box", setting, "Nowhere at all"], answer: setting },
    { q: `What should you use first on this planet?`, options: ["The core app/tool (never gated)", "A locked door", "Nothing, ever"], answer: "The core app/tool (never gated)" },
  ], [planet, genre, setting]);
  const [tIdx, setTIdx] = useState(0);

  // hidden stars 5x5
  const hidden = useMemo(() => new Set([seed % 25, (seed >> 3) % 25, (seed >> 6) % 25]), [seed, round]);
  const [taps, setTaps] = useState<number[]>([]);
  // sorting
  const cargo = useMemo(() => [
    { name: "🪶 Feather crate", w: 1 }, { name: "📦 Moonberry box", w: 3 },
    { name: "🧰 Tool chest", w: 5 }, { name: "⚓ Anchor ingot", w: 9 },
  ].sort((a, b) => ((seed >> a.w) % 7) - ((seed >> b.w) % 7)), [seed, round]);
  const [sorted, setSorted] = useState<number[]>([]);
  // rhythm timing
  const [marker, setMarker] = useState(0);
  const [rhythmHits, setRhythmHits] = useState(0);
  const raf = useRef<number | null>(null);
  useEffect(() => () => { if (raf.current) cancelAnimationFrame(raf.current); }, []);
  const startRhythm = () => {
    setMsg(""); const t0 = Date.now();
    const tick = () => {
      const p = ((Date.now() - t0) % 1600) / 1600;
      setMarker(p < 0.5 ? p * 2 : 2 - p * 2);
      raf.current = requestAnimationFrame(tick);
    };
    tick();
  };
  const stopRhythm = () => {
    if (raf.current) cancelAnimationFrame(raf.current);
    if (marker >= 0.42 && marker <= 0.58) {
      const hits = rhythmHits + 1; setRhythmHits(hits);
      if (hits >= 3) win("🎵 Perfect rhythm — the festival band plays your name! +5 stars.");
      else { setMsg(`Golden zone! ${hits}/3 — go again.`); startRhythm(); }
    } else { setRhythmHits(0); setMsg("Missed the golden zone — streak reset, try again."); }
  };
  // pattern lock
  const pattern = useMemo(() => Array.from({ length: 4 }, (_, i) => (seed >> (i * 4 + round)) % GLYPHS.length), [seed, round]);
  const [showPattern, setShowPattern] = useState(false);
  const [patternGuess, setPatternGuess] = useState<number[]>([]);
  // target range
  const [targetsHit, setTargetsHit] = useState(0);
  const [targetPos, setTargetPos] = useState(0);
  // number trail
  const seqStart = (seed % 9) + 2; const seqStep = (seed % 5) + 2;
  const seq = [seqStart, seqStart + seqStep, seqStart + seqStep * 2, seqStart + seqStep * 3];
  // story choice / care / maze share step state
  const [step, setStep] = useState(0);
  // builder
  const [blocks, setBlocks] = useState<number[]>([]);
  // race
  const [racePos, setRacePos] = useState(0);
  const [lastSide, setLastSide] = useState<"L" | "R" | null>(null);
  const raceStart = useRef(0);
  // v26 credit gate: 1 credit per planet mini-game per day.
  const [started, setStarted] = useState(false);
  const [gateBusy, setGateBusy] = useState(false);
  const [gateNote, setGateNote] = useState("");
  async function startGame() {
    setGateBusy(true); setGateNote("");
    const day = Math.floor(Date.now() / 86400000);
    try {
      const res = await fetch("/api/backend/tools/action/charge", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ kind: "minigame_play", ref: `${planet}|${engine}`,
          idempotency_key: `minigame_play:${planet}:${engine}:${day}` }),
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setGateNote(`Not started — ${data?.detail || `HTTP ${res.status}`}. Mini-game play costs 1 credit per planet per day (owner free); blocked starts are never charged. Sign in, top up in this world's Credit Pack Store, or renew to play.`);
        return;
      }
      setStarted(true);
      setGateNote(data?.owner_free
        ? "Owner: 0 credits — play as much as you like."
        : `Charged ${data?.credits_charged ?? 1} credit for today's play on this planet — same-day replays included. Balance: ${data?.balance ?? "—"}.`);
    } catch {
      setGateNote("Not started — backend unreachable, nothing charged. Try again when connected.");
    } finally { setGateBusy(false); }
  }
  // constellation: tap stars 1..6 in order (positions seeded)
  const constStars = useMemo(() => {
    const arr = [1, 2, 3, 4, 5, 6];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = (seed >> (i * 3 + round)) % (i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }, [seed, round]);
  const [constNext, setConstNext] = useState(1);
  // echo chimes: sequence grows 3 -> 4 -> 5 across rounds
  const [echoRound, setEchoRound] = useState(0);
  const echoSeq = useMemo(
    () => Array.from({ length: 3 + echoRound }, (_, i) => (seed >> (i * 5 + echoRound * 7 + round)) % GLYPHS.length),
    [seed, echoRound, round]);
  const [showEcho, setShowEcho] = useState(false);
  const [echoGuess, setEchoGuess] = useState<number[]>([]);
  // glow garden: 4 glow-flowers among 16, 7 taps
  const glow = useMemo(() => new Set([seed % 16, (seed >> 4) % 16, (seed >> 8) % 16, (seed >> 12) % 16]), [seed, round]);
  const [gardenTaps, setGardenTaps] = useState<number[]>([]);

  const btn = "btn-ghost min-h-[48px] px-3 text-sm";
  const primary = "btn-primary min-h-[48px] px-4 text-sm font-bold";

  if (!started) {
    return (
      <div>
        <button type="button" disabled={gateBusy} onClick={() => void startGame()}
          className="btn-primary min-h-[48px] px-4 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50">
          {gateBusy ? "Starting…" : "▶ Play mini-game · 1 credit (owner free)"}
        </button>
        <p className="mt-1 text-[11px] text-slate-400">
          1 credit covers this planet&apos;s mini-game for today, replays included — shown before
          start, charged only on successful start, never on a blocked start. How-to preview above is free.
        </p>
        {gateNote && <p className="mt-2 text-xs font-semibold text-amber-100" aria-live="polite">{gateNote}</p>}
      </div>
    );
  }
  return (
    <div>
      {gateNote && <p className="mb-2 text-[11px] font-semibold text-teal-100" aria-live="polite">{gateNote}</p>}
      {engine === "trivia" && !won && (
        <div>
          <p className="text-sm font-semibold text-white">{trivia[tIdx].q}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {trivia[tIdx].options.map((o) => (
              <button key={o} type="button" className={btn} onClick={() => {
                if (o !== trivia[tIdx].answer) { setMsg("Not quite — the cast whispers a hint: think about this planet itself."); return; }
                if (tIdx + 1 >= trivia.length) win("🏆 Trivia Trial complete — you know this planet! +5 stars.");
                else { setTIdx(tIdx + 1); setMsg("Correct! Next question…"); }
              }}>{o}</button>
            ))}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">Question {tIdx + 1}/3{coreLabel ? ` · core: ${coreLabel}` : ""}</p>
        </div>
      )}
      {engine === "hidden" && !won && (
        <div>
          <p className="text-xs text-slate-300">Find 3 hidden stars in 8 taps. Found {taps.filter((t) => hidden.has(t)).length}/3 · taps {taps.length}/8</p>
          <div className="mt-2 grid max-w-[260px] grid-cols-5 gap-1.5" role="group" aria-label="Hidden star sky grid">
            {Array.from({ length: 25 }, (_, i) => (
              <button key={i} type="button" disabled={taps.includes(i)} aria-label={`Sky cell ${i + 1}`}
                className="min-h-[44px] rounded-lg bg-white/10 text-lg disabled:opacity-90"
                onClick={() => {
                  const next = [...taps, i]; setTaps(next);
                  const found = next.filter((t) => hidden.has(t)).length;
                  if (found >= hidden.size) win("⭐ All hidden stars found — the sky applauds! +5 stars.");
                  else if (next.length >= 8) setMsg("Out of taps — the stars reshuffle. Play again!");
                }}>
                {taps.includes(i) ? (hidden.has(i) ? "⭐" : "·") : "🌌"}
              </button>
            ))}
          </div>
        </div>
      )}
      {engine === "sorting" && !won && (
        <div>
          <p className="text-xs text-slate-300">Tap cargo lightest → heaviest. Sorted {sorted.length}/4</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {cargo.map((c) => (
              <button key={c.name} type="button" disabled={sorted.includes(c.w)} className={btn}
                onClick={() => {
                  const expected = [...cargo].sort((a, b) => a.w - b.w)[sorted.length];
                  if (c.w !== expected.w) { setSorted([]); setMsg("Dock bell! Wrong order — cargo reshuffled, start again."); return; }
                  const next = [...sorted, c.w]; setSorted(next);
                  if (next.length === 4) win("📦 Cargo sorted perfectly — dock crew cheers! +5 stars.");
                }}>{c.name}{sorted.includes(c.w) ? " ✓" : ""}</button>
            ))}
          </div>
        </div>
      )}
      {engine === "rhythm" && !won && (
        <div>
          <p className="text-xs text-slate-300">Stop the marker in the golden center zone, 3 times. Hits {rhythmHits}/3</p>
          <div className="relative mt-2 h-6 overflow-hidden rounded-full bg-white/10" aria-hidden>
            <div className="absolute inset-y-0 left-[42%] w-[16%] bg-amber-300/70" />
            <div className="absolute inset-y-0 w-2 bg-white" style={{ left: `${marker * 98}%` }} />
          </div>
          <div className="mt-2 flex gap-2">
            <button type="button" className={primary} onClick={startRhythm}>▶ Start sweep</button>
            <button type="button" className={btn} onClick={stopRhythm}>🎵 Stop on the beat</button>
          </div>
        </div>
      )}
      {engine === "pattern" && !won && (
        <div>
          {showPattern
            ? <p className="text-3xl" aria-label={`Lock pattern ${pattern.map((g) => GLYPHS[g]).join(" ")}`}>{pattern.map((g) => GLYPHS[g]).join(" ")}</p>
            : <button type="button" className={primary} onClick={() => { setShowPattern(true); setPatternGuess([]); setTimeout(() => setShowPattern(false), 2400); }}>👁️ Show lock pattern</button>}
          {!showPattern && (
            <div className="mt-2 flex flex-wrap gap-2">
              {GLYPHS.map((g, i) => (
                <button key={g} type="button" aria-label={`Glyph ${g}`} className="min-h-[52px] min-w-[52px] rounded-2xl bg-white/10 text-2xl"
                  onClick={() => {
                    const next = [...patternGuess, i]; setPatternGuess(next);
                    if (pattern[next.length - 1] !== i) { setPatternGuess([]); setMsg("Lock clicks shut — watch the pattern again."); return; }
                    if (next.length === pattern.length) win("🔓 Puzzle lock opened — vault of wonders inside! +5 stars.");
                  }}>{g}</button>
              ))}
              <span className="self-center text-xs text-slate-400">{patternGuess.length}/4</span>
            </div>
          )}
        </div>
      )}
      {engine === "target" && !won && (
        <div>
          <p className="text-xs text-slate-300">Tap the sparkle target 5 times as it hops around. Hits {targetsHit}/5</p>
          <div className="relative mt-2 h-32 rounded-2xl bg-black/40">
            <button type="button" aria-label="Sparkle target"
              className="absolute min-h-[52px] min-w-[52px] rounded-full bg-amber-300 text-2xl text-black"
              style={{ left: `${(targetPos * 37) % 78}%`, top: `${(targetPos * 53) % 55}%` }}
              onClick={() => {
                const hits = targetsHit + 1; setTargetsHit(hits); setTargetPos(targetPos + 1);
                if (hits >= 5) win("🎯 Five sparkles tagged — range champion! +5 stars.");
              }}>✨</button>
          </div>
        </div>
      )}
      {engine === "number" && !won && (
        <div>
          <p className="text-sm font-semibold text-white">Comet trail: {seq.join(" → ")} → ?</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {[seq[3] + seqStep, seq[3] + seqStep + 1, seq[3] * 2].sort((a, b) => ((seed >> 2) % 3) - 1 || a - b).map((n) => (
              <button key={n} type="button" className={btn} onClick={() => {
                if (n === seq[3] + seqStep) win("☄️ Pattern spotted — the comet trail continues! +5 stars.");
                else setMsg(`Not ${n} — look at the gaps between comets.`);
              }}>{n}</button>
            ))}
          </div>
        </div>
      )}
      {(engine === "story" || engine === "care" || engine === "maze") && !won && (() => {
        const paths = {
          story: [
            { q: "A storm spirit blocks the festival bridge, crying. You…", good: "Ask what's wrong and offer a song", bad: ["Shout at the clouds", "Run past silently"] },
            { q: "It lost its lantern in the market. You…", good: "Ask the cast and search together", bad: ["Blame the merchant", "Give up"] },
            { q: "Lantern found! The spirit offers a wish. You…", good: "Wish for the festival to include everyone", bad: ["Wish for all the prizes", "Wish the spirit away"] },
          ],
          care: [
            { q: "Your companion is tired and droopy. First…", good: "Offer water and a cozy rest spot", bad: ["Start a race", "Ignore it"] },
            { q: "After rest, they're hungry. You…", good: "Share a moonberry snack", bad: ["Offer spicy comet peppers", "Skip the meal"] },
            { q: "Energy returning! To finish care time…", good: "Gentle play and a kind word", bad: ["Boss fight immediately", "Leave them alone all day"] },
          ],
          maze: [
            { q: "Nebula maze gate 1: three arches. The scout's clue: 'Follow the moon.'", good: "🌙 Moon arch", bad: ["☄️ Comet arch", "🔮 Crystal arch"] },
            { q: "Gate 2: 'Then the star that guides sailors home.'", good: "⭐ Star arch", bad: ["🌌 Void arch", "🪐 Ring arch"] },
            { q: "Gate 3: 'Finish where wishes sparkle.'", good: "✨ Sparkle arch", bad: ["🌑 Shadow arch", "🧊 Frost arch"] },
          ],
        }[engine];
        const node = paths[step];
        if (!node) return null;
        return (
          <div>
            <p className="text-sm font-semibold text-white">{node.q}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {[node.good, ...node.bad].sort((a, b) => ((seed + step) % 2 ? a.localeCompare(b) : b.localeCompare(a))).map((o) => (
                <button key={o} type="button" className={btn} onClick={() => {
                  if (o !== node.good) { setStep(0); setMsg("That path loops back — the cast encourages you to try the kind/clever way."); return; }
                  if (step + 1 >= paths.length) win(engine === "care" ? "💖 Companion glowing with care! +5 stars." : engine === "maze" ? "🧭 Maze cleared — explorer badge earned! +5 stars." : "📖 Kind ending reached — the cast cheers! +5 stars.");
                  else { setStep(step + 1); setMsg("Good choice — onward!"); }
                }}>{o}</button>
              ))}
            </div>
            <p className="mt-1 text-[11px] text-slate-400">Step {step + 1}/3 · wrong paths loop kindly, no harsh punishment</p>
          </div>
        );
      })()}
      {engine === "builder" && !won && (
        <div>
          <p className="text-xs text-slate-300">Place 6 starlight blocks anywhere to complete the bridge. Placed {blocks.length}/6</p>
          <div className="mt-2 grid max-w-[320px] grid-cols-6 gap-1.5" role="group" aria-label="Starlight bridge builder grid">
            {Array.from({ length: 18 }, (_, i) => (
              <button key={i} type="button" aria-label={`Bridge cell ${i + 1}`} aria-pressed={blocks.includes(i)}
                className={`min-h-[44px] rounded-lg text-lg ${blocks.includes(i) ? "bg-amber-300 text-black" : "bg-white/10"}`}
                onClick={() => {
                  const next = blocks.includes(i) ? blocks.filter((b) => b !== i) : [...blocks, i].slice(0, 6);
                  setBlocks(next);
                  if (next.length === 6) win("🌉 Starlight bridge complete — citizens cross cheering! +5 stars.");
                }}>{blocks.includes(i) ? "⭐" : "·"}</button>
            ))}
          </div>
        </div>
      )}
      {engine === "race" && !won && (
        <div>
          <p className="text-xs text-slate-300">Alternate ◀ ▶ thrusters 16 times, fast! Progress {racePos}/16</p>
          <div className="mt-2 h-4 overflow-hidden rounded-full bg-white/10" aria-hidden>
            <div className="h-full bg-cyan-300 transition-all" style={{ width: `${(racePos / 16) * 100}%` }} />
          </div>
          <div className="mt-2 flex gap-2">
            {(["L", "R"] as const).map((side) => (
              <button key={side} type="button" className={`${primary} flex-1`} aria-label={`${side === "L" ? "Left" : "Right"} thruster`}
                onClick={() => {
                  if (racePos === 0) raceStart.current = Date.now();
                  if (lastSide === side) { setMsg("Same thruster twice — alternate left, right!"); return; }
                  setLastSide(side);
                  const next = racePos + 1; setRacePos(next);
                  if (next >= 16) {
                    const secs = ((Date.now() - raceStart.current) / 1000).toFixed(1);
                    win(`🏁 Hover dash finished in ${secs}s — personal best saved on device! +5 stars.`);
                  }
                }}>{side === "L" ? "◀ Left" : "Right ▶"}</button>
            ))}
          </div>
        </div>
      )}
      {engine === "constellation" && !won && (
        <div>
          <p className="text-xs text-slate-300">Tap the stars in order to draw the constellation. Next: <b className="text-white">{constNext}</b> · drawn {constNext - 1}/6</p>
          <div className="mt-2 grid max-w-[300px] grid-cols-3 gap-2" role="group" aria-label="Constellation stars">
            {constStars.map((n) => (
              <button key={n} type="button" disabled={n < constNext} aria-label={`Star ${n}`}
                className={`min-h-[56px] rounded-2xl text-lg font-black ${n < constNext ? "bg-amber-300 text-black" : "bg-white/10 text-white"}`}
                onClick={() => {
                  if (n !== constNext) { setConstNext(1); setMsg(`That was star ${n} — the constellation unravels kindly. Start from 1.`); return; }
                  if (n === 6) win("🌌 Constellation drawn — this planet's sky-sign shines! +5 stars.");
                  else { setConstNext(n + 1); setMsg(`Star ${n} lit — find ${n + 1}.`); }
                }}>{n < constNext ? "⭐" : `✦ ${n}`}</button>
            ))}
          </div>
        </div>
      )}
      {engine === "echo" && !won && (
        <div>
          <p className="text-xs text-slate-300">Echo round {echoRound + 1}/3 — sequence of {echoSeq.length} chimes. Repeated {echoGuess.length}/{echoSeq.length}</p>
          {showEcho
            ? <p className="mt-1 text-3xl" aria-label={`Chime sequence ${echoSeq.map((g) => GLYPHS[g]).join(" ")}`}>{echoSeq.map((g) => GLYPHS[g]).join(" ")}</p>
            : <button type="button" className={`${primary} mt-2`} onClick={() => { setShowEcho(true); setEchoGuess([]); setTimeout(() => setShowEcho(false), 2000 + echoRound * 600); }}>🔔 Hear the chimes</button>}
          {!showEcho && (
            <div className="mt-2 flex flex-wrap gap-2">
              {GLYPHS.map((g, i) => (
                <button key={g} type="button" aria-label={`Chime ${g}`} className="min-h-[52px] min-w-[52px] rounded-2xl bg-white/10 text-2xl"
                  onClick={() => {
                    if (echoSeq[echoGuess.length] !== i) { setEchoGuess([]); setMsg("Wrong chime — the echo fades. Hear it again."); return; }
                    const next = [...echoGuess, i]; setEchoGuess(next);
                    if (next.length === echoSeq.length) {
                      if (echoRound >= 2) win("🔔 Perfect echo — the chime tower harmonizes! +5 stars.");
                      else { setEchoRound(echoRound + 1); setEchoGuess([]); setMsg(`Round ${echoRound + 1} echoed! One chime longer now.`); }
                    }
                  }}>{g}</button>
              ))}
            </div>
          )}
        </div>
      )}
      {engine === "garden" && !won && (
        <div>
          <p className="text-xs text-slate-300">Find {glow.size} glow-flowers among 16 blooms in 7 taps. Found {gardenTaps.filter((t) => glow.has(t)).length}/{glow.size} · taps {gardenTaps.length}/7</p>
          <div className="mt-2 grid max-w-[280px] grid-cols-4 gap-1.5" role="group" aria-label="Glow garden blooms">
            {Array.from({ length: 16 }, (_, i) => (
              <button key={i} type="button" disabled={gardenTaps.includes(i)} aria-label={`Bloom ${i + 1}`}
                className="min-h-[48px] rounded-lg bg-white/10 text-lg disabled:opacity-90"
                onClick={() => {
                  const next = [...gardenTaps, i]; setGardenTaps(next);
                  const found = next.filter((t) => glow.has(t)).length;
                  if (found >= glow.size) win("🌸 Every glow-flower lit — the garden glows for the street! +5 stars.");
                  else if (next.length >= 7) setMsg("Nightfall — the blooms reshuffle. Play again!");
                }}>
                {gardenTaps.includes(i) ? (glow.has(i) ? "🌸" : "🍂") : "🌱"}
              </button>
            ))}
          </div>
        </div>
      )}
      {msg && <p className="mt-2 text-xs font-semibold text-amber-100" aria-live="polite">{msg}</p>}
      {(won || msg.includes("reshuffle") || msg.includes("Out of taps")) && (
        <button type="button" className={`${btn} mt-2`} onClick={() => {
          reset(); setTIdx(0); setTaps([]); setSorted([]); setRhythmHits(0);
          setPatternGuess([]); setTargetsHit(0); setStep(0); setBlocks([]);
          setRacePos(0); setLastSide(null); setConstNext(1);
          setEchoRound(0); setEchoGuess([]); setGardenTaps([]);
        }}>↻ Play again</button>
      )}
    </div>
  );
}

/* Citizen mini-quests board (James 6:28 PM): rotating daily quests
 * given by this planet's citizens. Accepting costs 1 credit
 * (quest_play via the allowlisted charge endpoint, idempotent per
 * quest, success-only, owner 0 — shown before start). Completing
 * earns stars + friendship + a journal entry (device-saved this
 * slice, server sync queued). Daily rotation caps farming. */
function CitizenMiniQuests({ planet, quests }: {
  planet: string;
  quests: ReturnType<typeof planetPackage>["citizenMiniQuests"];
}) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [stepsDone, setStepsDone] = useState<boolean[]>([]);
  const [doneIds, setDoneIds] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(`magic-citizen-quests:${planet}`);
      if (raw) setDoneIds(JSON.parse(raw) as string[]);
    } catch { /* ignore */ }
  }, [planet]);

  async function accept(q: (typeof quests)[number]) {
    setBusy(true); setNote("");
    try {
      const res = await fetch("/api/backend/tools/action/charge", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ kind: "quest_play", ref: q.id, idempotency_key: `quest_play:${q.id}` }),
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setNote(`Not started — ${data?.detail || `HTTP ${res.status}`}. Mini-quests cost ${q.creditCost} credit (owner free); failed/blocked starts are never charged. Sign in, top up credits, or renew to play.`);
        return;
      }
      setActiveId(q.id); setStepsDone(q.steps.map(() => false));
      setNote(data?.owner_free
        ? `Owner: 0 credits. ${q.giver} waves you over — quest accepted!`
        : `Charged ${data?.credits_charged ?? q.creditCost} credit on start. Balance: ${data?.balance ?? "—"}. ${q.giver} waves you over — quest accepted!`);
    } catch {
      setNote("Not started — backend unreachable, nothing charged. Try again when connected.");
    } finally { setBusy(false); }
  }

  function complete(q: (typeof quests)[number]) {
    const nextDone = doneIds.includes(q.id) ? doneIds : [...doneIds, q.id];
    setDoneIds(nextDone); setActiveId(null);
    try {
      localStorage.setItem(`magic-citizen-quests:${planet}`, JSON.stringify(nextDone));
      const stars = Number(localStorage.getItem("magic-quest-stars") || 0) + q.rewardStars;
      localStorage.setItem("magic-quest-stars", String(stars));
      const journal = JSON.parse(localStorage.getItem("magic-citizen-journal") || "[]") as unknown[];
      journal.unshift({ planet, giver: q.giver, title: q.title, at: new Date().toISOString() });
      localStorage.setItem("magic-citizen-journal", JSON.stringify(journal.slice(0, 100)));
      const friends = JSON.parse(localStorage.getItem("magic-citizen-friendship") || "{}") as Record<string, number>;
      friends[q.giver] = (friends[q.giver] || 0) + 1;
      localStorage.setItem("magic-citizen-friendship", JSON.stringify(friends));
    } catch { /* device only */ }
    setNote(`⭐ Mini-quest complete! +${q.rewardStars} stars ${q.rewardNote}. ${q.giver.split(" ")[0]}'s mood lifts, their routine brightens, and your journal remembers helping on ${planet}. New citizen quests rotate tomorrow.`);
  }

  return (
    <div className="rounded-3xl border border-teal-300/25 bg-teal-500/5 p-4">
      <p className="text-sm font-black text-white">🧑‍🤝‍🧑 Citizen mini-quests — help the people of {planet}</p>
      <p className="mt-0.5 text-xs text-slate-300">
        Three fresh mini-quests from this planet&apos;s citizens every day — deliveries, lost companions,
        repairs, festival prep, teaching, mediation and more. Accepting costs <b className="text-white">1 credit</b>{" "}
        (shown before start, success-only, owner free). Rewards: stars, friendship, lore and planet
        reputation. Solo or with your team; givers rotate daily so it never grinds the same errand.
      </p>
      <div className="mt-3 grid gap-2 lg:grid-cols-3">
        {quests.map((q) => {
          const done = doneIds.includes(q.id);
          const active = activeId === q.id;
          return (
            <article key={q.id} className="rounded-2xl border border-white/10 bg-black/35 p-3">
              <p className="text-sm font-black text-white">{done ? "✓ " : "📋 "}{q.title}</p>
              <p className="mt-0.5 text-[11px] text-teal-200">
                From {q.giver} · {q.giverJob} · lives in {q.giverHome}, {q.giverFamily}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">{q.objective}</p>
              <p className="mt-1 text-[11px] font-bold text-amber-200">
                Reward {q.rewardStars} ⭐ {q.rewardNote} · cost {q.creditCost} credit to accept
              </p>
              {active ? (
                <div className="mt-2">
                  <ol className="space-y-1.5">
                    {q.steps.map((s, i) => (
                      <li key={s}>
                        <label className="flex cursor-pointer items-start gap-2 text-xs text-slate-200">
                          <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0" checked={!!stepsDone[i]}
                            onChange={() => setStepsDone(stepsDone.map((v, j) => (j === i ? !v : v)))}
                            aria-label={`Mini-quest step ${i + 1}: ${s}`} />
                          <span className={stepsDone[i] ? "line-through opacity-70" : ""}>{s}</span>
                        </label>
                      </li>
                    ))}
                  </ol>
                  <button type="button" disabled={!stepsDone.every(Boolean)}
                    onClick={() => complete(q)}
                    className="btn-primary mt-2 min-h-[44px] px-3 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50">
                    {stepsDone.every(Boolean) ? `Complete — claim ${q.rewardStars} ⭐` : "Finish the steps to complete"}
                  </button>
                </div>
              ) : (
                <button type="button" disabled={done || busy} onClick={() => void accept(q)}
                  className="btn-primary mt-2 min-h-[44px] px-3 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50">
                  {done ? "✓ Helped today — new quests tomorrow" : `Accept mini-quest · ${q.creditCost} credit`}
                </button>
              )}
            </article>
          );
        })}
      </div>
      {note && <p className="mt-2 text-xs font-semibold text-teal-100" aria-live="polite">{note}</p>}
    </div>
  );
}

/* Every citizen has their own mini-quest (James 6:30 PM): browse /
 * search this planet's citizens needing help — each citizen seed
 * generates their identity + personal quest on the spot. Talk shows
 * their dialogue (spoken if you tap 🔊), accept costs 1 credit
 * (quest_play, idempotent, owner free), completion earns stars +
 * friendship + journal and unlocks their chapter-2 quest as their
 * life evolves. Counts are the planet's population tier minimum;
 * dormant citizens are summarized, never fake-simulated. */
function CitizenDirectory({ planet, districts, citizensLabel }: {
  planet: string; districts: string[]; citizensLabel: string;
}) {
  const total = citizenCount(citizensLabel);
  const [page, setPage] = useState(0);
  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState("All");
  const [talkId, setTalkId] = useState<string | null>(null);
  const [deepId, setDeepId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [stepsDone, setStepsDone] = useState<boolean[]>([]);
  const [chapters, setChapters] = useState<Record<string, number>>({});
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [chatText, setChatText] = useState("");
  const [chatLog, setChatLog] = useState<{ id: string; who: string; text: string }[]>([]);
  const [visit, setVisit] = useState(0);
  const PAGE = 6;
  // Randomized living behavior: each revisit reseeds citizen
  // activities/locations/dialogue (seeded per citizen+planet+day+
  // hour+visit — coherent and auditable, never identical twice).
  useEffect(() => {
    try {
      const key = `magic-citizen-visits:${planet}`;
      const next = Number(localStorage.getItem(key) || 0) + 1;
      localStorage.setItem(key, String(next));
      setVisit(next);
    } catch { setVisit(1); }
  }, [planet]);
  const flow = useMemo(
    () => crowdFlow(planet, districts, citizensLabel), [planet, districts, citizensLabel]);

  async function brainChat(quest: ReturnType<typeof citizenOwnQuest>) {
    const message = chatText.trim();
    if (!message || busy) return;
    setBusy(true); setNote("");
    try {
      const res = await fetch("/api/backend/tools/action/charge", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          kind: "character_brain_chat", ref: quest.id,
          idempotency_key: `character_brain_chat:${quest.id}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
        }),
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setNote(`Brain chat not sent — ${data?.detail || `HTTP ${res.status}`}. Deep brain chat costs 1 credit per message (owner free); greeting/preview talk stays free, blocked sends never charged.`);
        return;
      }
      const brain = brainForCitizen(planet, quest.citizenIndex, districts);
      const memory = loadBrainMemory(brain.id);
      const { reply, lane } = await activateBrain(brain, message, { questTitle: quest.title, memory });
      const nextMemory = {
        friendship: memory.friendship, visits: memory.visits + 1,
        topics: [...memory.topics, message.slice(0, 40)].slice(-10),
        lastSeen: new Date().toISOString(),
      };
      saveBrainMemory(brain.id, nextMemory);
      setChatLog((log) => [...log.slice(-5),
        { id: quest.id, who: "You", text: message },
        { id: quest.id, who: `${quest.giver.split(" ")[0]} 🧠${lane === "ai" ? "" : " (in-character engine)"}`, text: reply }]);
      setChatText("");
      speak(reply);
    } catch {
      setNote("Brain chat not sent — backend unreachable, nothing charged.");
    } finally { setBusy(false); }
  }

  useEffect(() => {
    try {
      const raw = localStorage.getItem(`magic-citizen-chapters:${planet}`);
      if (raw) setChapters(JSON.parse(raw) as Record<string, number>);
    } catch { /* ignore */ }
  }, [planet]);

  const citizens = useMemo(() => {
    const out: ReturnType<typeof citizenOwnQuest>[] = [];
    const q = query.trim().toLowerCase();
    // Scan a bounded window of citizen seeds for search/filter so
    // phones never instantiate thousands at once; paging walks the
    // full population deterministically.
    const start = q || kindFilter !== "All" ? 0 : page * PAGE;
    const scanLimit = q || kindFilter !== "All" ? 600 : PAGE;
    for (let i = start; i < Math.min(total, start + scanLimit) && out.length < PAGE; i++) {
      const chapter = chapters[String(i)] || 0;
      const quest = citizenOwnQuest(planet, i, districts, chapter);
      if (kindFilter !== "All" && quest.kind !== kindFilter) continue;
      if (q && !`${quest.giver} ${quest.giverJob} ${quest.title} ${quest.kind}`.toLowerCase().includes(q)) continue;
      out.push(quest);
    }
    return out;
  }, [planet, districts, total, page, query, kindFilter, chapters]);

  const kinds = ["All", "delivery", "lost-pet", "repair", "festival-prep", "market-help",
    "creature-care", "teaching", "mediation", "ingredients", "lost-item", "app-help",
    "exploration-errand", "garden", "story-swap"];

  async function accept(quest: ReturnType<typeof citizenOwnQuest>) {
    setBusy(true); setNote("");
    try {
      const res = await fetch("/api/backend/tools/action/charge", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ kind: "quest_play", ref: quest.id, idempotency_key: `quest_play:${quest.id}` }),
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setNote(`Not started — ${data?.detail || `HTTP ${res.status}`}. Each citizen mini-quest costs 1 credit to accept (owner free); blocked starts are never charged.`);
        return;
      }
      setActiveId(quest.id); setStepsDone(quest.steps.map(() => false));
      setNote(data?.owner_free
        ? `Owner: 0 credits. ${quest.giver} beams — their personal mini-quest is yours!`
        : `Charged ${data?.credits_charged ?? 1} credit. Balance: ${data?.balance ?? "—"}. ${quest.giver} beams — their personal mini-quest is yours!`);
    } catch {
      setNote("Not started — backend unreachable, nothing charged.");
    } finally { setBusy(false); }
  }

  function complete(quest: ReturnType<typeof citizenOwnQuest>) {
    const nextChapters = { ...chapters, [String(quest.citizenIndex)]: quest.chapter + 1 };
    setChapters(nextChapters); setActiveId(null);
    try {
      localStorage.setItem(`magic-citizen-chapters:${planet}`, JSON.stringify(nextChapters));
      const stars = Number(localStorage.getItem("magic-quest-stars") || 0) + quest.rewardStars;
      localStorage.setItem("magic-quest-stars", String(stars));
      const journal = JSON.parse(localStorage.getItem("magic-citizen-journal") || "[]") as unknown[];
      journal.unshift({ planet, giver: quest.giver, title: quest.title, chapter: quest.chapter + 1, at: new Date().toISOString() });
      localStorage.setItem("magic-citizen-journal", JSON.stringify(journal.slice(0, 100)));
      const friends = JSON.parse(localStorage.getItem("magic-citizen-friendship") || "{}") as Record<string, number>;
      friends[quest.giver] = (friends[quest.giver] || 0) + 1;
      localStorage.setItem("magic-citizen-friendship", JSON.stringify(friends));
    } catch { /* device only */ }
    setNote(`⭐ ${quest.giver.split(" ")[0]}'s mini-quest complete! +${quest.rewardStars} stars ${quest.rewardNote}. Their home glows a little brighter, routine brightens — and a chapter ${quest.chapter + 2} quest from their evolving life is now on their card.`);
  }

  function speak(text: string) {
    try {
      window.speechSynthesis?.cancel();
      window.speechSynthesis?.speak(new SpeechSynthesisUtterance(text));
    } catch { /* text remains */ }
  }

  return (
    <div className="rounded-3xl border border-indigo-300/25 bg-indigo-500/5 p-4">
      <p className="text-sm font-black text-white">
        🧑‍🤝‍🧑 Every citizen has their own mini-quest — {citizensLabel} citizens on {planet}, {citizensLabel} personal mini-quests
      </p>
      <p className="mt-0.5 text-xs text-slate-300">
        Each citizen&apos;s quest is seeded from who they are — job, family, home, personality, hobby,
        mood and this planet&apos;s theme. Talk to a citizen, hear their ask, accept for{" "}
        <b className="text-white">1 credit</b> (owner free), help them, and their life evolves into a
        chapter-2 quest. Search citizens or filter by quest kind; paging walks the whole population.
      </p>
      <p className="mt-2 text-[11px] text-cyan-100" role="status">
        🎲 Living planet right now ({flow.phase}, {flow.weather}): citizens randomly
        work, wander, trade, teach, celebrate, shelter and rest — weighted by who they
        are, the hour, weather and festivals. Revisit and they&apos;ll be doing different
        things in different places. Crowd flow:{" "}
        {flow.districts.map((d) => `${d.district} ${Math.round(d.density * 100)}%`).join(" · ")}.
        {" "}{flow.honest} Ambient citizen life is free; credits only charge your actions.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <input value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }}
          placeholder="Search citizens, jobs, quests…" aria-label="Search citizens needing help"
          className="min-h-[48px] min-w-[200px] flex-1 rounded-2xl border border-white/15 bg-black/60 px-3 text-sm text-white" />
        <select value={kindFilter} onChange={(e) => { setKindFilter(e.target.value); setPage(0); }}
          aria-label="Filter citizen mini-quests by kind"
          className="min-h-[48px] rounded-2xl border border-white/15 bg-black/60 px-3 text-sm text-white">
          {kinds.map((k) => <option key={k} value={k}>{k === "All" ? "All quest kinds" : k}</option>)}
        </select>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {citizens.map((quest) => {
          const citizen = citizenIdentity(planet, quest.citizenIndex, districts);
          const active = activeId === quest.id;
          return (
            <article key={quest.id} className="rounded-2xl border border-white/10 bg-black/35 p-3">
              <p className="text-sm font-black text-white">
                {quest.giver} <span className="text-[10px] font-bold text-indigo-300">citizen #{quest.citizenIndex + 1} of {citizensLabel} · chapter {quest.chapter + 1}</span>
              </p>
              <p className="mt-0.5 text-[11px] text-slate-300">
                {quest.personality} {quest.giverJob} · {citizen.district} · lives in {quest.giverHome}, {quest.giverFamily}.
                Hobby: {quest.hobby}. Mood: {quest.mood}.
              </p>
              {(() => {
                const now = citizenBehavior({
                  planet, citizenIndex: quest.citizenIndex, name: quest.giver,
                  job: quest.giverJob, hobby: quest.hobby,
                  personality: quest.personality, mood: quest.mood,
                  home: quest.giverHome, district: citizen.district,
                  districts, visit, chapter: quest.chapter,
                });
                return (
                  <p className="mt-1 text-[11px] text-cyan-100">
                    {now.emote} <b className="text-white">Now:</b> {now.action} — {now.location}.
                    Mood: {now.moodNow}. <span className="italic">“{now.dialogue}”</span>
                  </p>
                );
              })()}
              <p className="mt-1.5 text-xs font-bold text-indigo-100">📋 {quest.title}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-300">{quest.objective}</p>
              <p className="mt-1 text-[11px] font-bold text-amber-200">
                Reward {quest.rewardStars} ⭐ {quest.rewardNote} · accept 1 credit
              </p>
              <button type="button" onClick={() => setDeepId(deepId === quest.id ? null : quest.id)}
                className="btn-ghost mt-2 min-h-[44px] px-3 text-sm" aria-expanded={deepId === quest.id}>
                {deepId === quest.id ? "▾ Hide deep profile" : `▸ Deep profile: look, home, family, schedule, skills`}
              </button>
              {deepId === quest.id && (<>
                <p className="mt-1 text-[11px] text-indigo-200">🧬 Citizen fingerprint <b className="text-white">{citizenFingerprint(planet, quest.citizenIndex, districts)}</b> — no other citizen on this planet shares this exact identity; the next citizen is built different from the last.</p>
                <CitizenDeepProfile name={quest.giver}
                  detail={citizenDeepDetail(planet, quest.citizenIndex, districts)} />
              </>)}
              {talkId === quest.id && (() => {
                const brain = brainForCitizen(planet, quest.citizenIndex, districts);
                const memory = loadBrainMemory(brain.id);
                return (
                  <div className="mt-2 rounded-xl bg-white/5 p-2.5 text-xs leading-relaxed text-slate-200">
                    <p className="italic">
                      {quest.dialogue}
                      <button type="button" onClick={() => speak(quest.dialogue)}
                        className="ml-2 rounded-full bg-white/10 px-2 py-1 text-[11px] font-bold not-italic text-white"
                        aria-label={`Hear ${quest.giver} speak their quest`}>🔊 Hear them</button>
                    </p>
                    <p className="mt-2 text-[11px] text-indigo-200">
                      🧠 {quest.giver.split(" ")[0]}&apos;s personal AI brain: {brain.traits.join(" · ")} ·
                      values {brain.values.join("; ")} · quirk: {brain.quirk} · humor: {brain.humor} ·
                      goal: {brain.goal} · dream: {brain.dream} · decides {brain.decisionStyle} ·
                      voice: {brain.voice.label} · catchphrase: “{brain.catchphrase}”
                      {memory.friendship > 0 || memory.visits > 0
                        ? ` · remembers you: friendship ${memory.friendship}, ${memory.visits} chats`
                        : " · hasn't met you yet — first impressions matter"}
                    </p>
                    <div className="mt-2 space-y-1.5" aria-live="polite" aria-label={`Brain chat with ${quest.giver}`}>
                      {chatLog.filter((m) => m.id === quest.id).map((m, i) => (
                        <p key={i} className={`rounded-lg px-2.5 py-1.5 text-xs ${m.who === "You" ? "ml-6 bg-violet-600/40 text-white" : "mr-6 bg-black/40 text-slate-100"}`}>
                          <b>{m.who}:</b> {m.text}
                        </p>
                      ))}
                    </div>
                    <div className="mt-2 flex gap-2">
                      <input value={chatText} onChange={(e) => setChatText(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") void brainChat(quest); }}
                        placeholder={`Ask ${quest.giver.split(" ")[0]} anything…`}
                        aria-label={`Brain chat message to ${quest.giver}`}
                        className="min-h-[44px] min-w-0 flex-1 rounded-xl bg-black/50 px-3 text-sm text-white outline-none ring-1 ring-white/15 focus:ring-indigo-400" />
                      <button type="button" disabled={busy || !chatText.trim()} onClick={() => void brainChat(quest)}
                        className="btn-primary min-h-[44px] px-3 text-sm font-bold disabled:opacity-50">
                        🧠 Ask · 1 credit
                      </button>
                    </div>
                    <p className="mt-1 text-[10px] text-slate-400">
                      Deep brain chat: 1 credit/message shown before send (owner free), shared free AI lanes
                      with this citizen&apos;s brain context; in-character engine fallback labelled. Greeting
                      above is free. Brains never access owner finances/users/systems.
                    </p>
                  </div>
                );
              })()}
              {active ? (
                <div className="mt-2">
                  <ol className="space-y-1.5">
                    {quest.steps.map((s, i) => (
                      <li key={s}>
                        <label className="flex cursor-pointer items-start gap-2 text-xs text-slate-200">
                          <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0" checked={!!stepsDone[i]}
                            onChange={() => setStepsDone(stepsDone.map((v, j) => (j === i ? !v : v)))}
                            aria-label={`Citizen quest step ${i + 1}: ${s}`} />
                          <span className={stepsDone[i] ? "line-through opacity-70" : ""}>{s}</span>
                        </label>
                      </li>
                    ))}
                  </ol>
                  <button type="button" disabled={!stepsDone.every(Boolean)} onClick={() => complete(quest)}
                    className="btn-primary mt-2 min-h-[44px] px-3 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50">
                    {stepsDone.every(Boolean) ? `Complete — claim ${quest.rewardStars} ⭐` : "Finish the steps to complete"}
                  </button>
                </div>
              ) : (
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" onClick={() => setTalkId(talkId === quest.id ? null : quest.id)}
                    className="btn-ghost min-h-[44px] px-3 text-sm" aria-expanded={talkId === quest.id}>
                    🗣️ Talk to {quest.giver.split(" ")[0]}
                  </button>
                  <button type="button" disabled={busy} onClick={() => void accept(quest)}
                    className="btn-primary min-h-[44px] px-3 text-sm font-bold disabled:opacity-50">
                    Accept their mini-quest · 1 credit
                  </button>
                </div>
              )}
            </article>
          );
        })}
        {citizens.length === 0 && (
          <p className="text-xs text-slate-300">No citizens match that search in the scanned neighborhood — clear the search or page deeper into the population.</p>
        )}
      </div>
      {!query && kindFilter === "All" && (
        <div className="mt-3 flex items-center gap-2">
          <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}
            className="btn-ghost min-h-[44px] px-4 text-sm disabled:opacity-40">← Previous citizens</button>
          <span className="text-xs text-slate-300">
            Citizens {page * PAGE + 1}–{Math.min(total, page * PAGE + PAGE)} of {citizensLabel} · every one has their own mini-quest
          </span>
          <button type="button" disabled={(page + 1) * PAGE >= total} onClick={() => setPage(page + 1)}
            className="btn-ghost min-h-[44px] px-4 text-sm disabled:opacity-40">More citizens →</button>
        </div>
      )}
      {note && <p className="mt-2 text-xs font-semibold text-indigo-100" aria-live="polite">{note}</p>}
    </div>
  );
}

export default function PlanetPackagePanel({ cls, name, genre, setting, coreLabel, skillLabels, castNames, featured }: {
  cls: PlanetClass; name: string; genre?: string; setting?: string;
  coreLabel?: string; skillLabels?: string[]; castNames?: string[]; featured?: boolean;
}) {
  const [reducedScares, setReducedScares] = useState(false);
  const pkg = useMemo(
    () => planetPackage({ cls, name, genre, setting, coreLabel, skillLabels, featured }),
    [cls, name, genre, setting, coreLabel, skillLabels, featured],
  );
  const featureCard = (icon: string, label: string, f: typeof pkg.appFeature) => (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
      <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-200">{icon} {label}</p>
      <p className="mt-0.5 text-sm font-black text-white">{f.name}</p>
      <p className="mt-1 text-xs leading-relaxed text-slate-300">{f.blurb}</p>
      <div className="mt-2 flex flex-wrap gap-1">
        {f.skillIds.map((id) => {
          const s = pkg.skills.find((x) => x.id === id);
          return <span key={id} className="rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold text-cyan-100">{s?.label ?? id.replace(/_/g, " ")}</span>;
        })}
      </div>
      <Link href={f.href} className="btn-primary mt-2 inline-flex min-h-[44px] items-center px-3 text-sm font-bold">
        Open {f.name} →
      </Link>
      <p className="mt-1 text-[10px] text-slate-400">{f.creditNote} · owner free · browsing free</p>
    </div>
  );

  return (
    <section aria-label={`Complete planet package for ${name}`} className="mt-4 space-y-3">
      <div className="rounded-3xl border border-violet-300/25 bg-violet-500/5 p-4">
        <p className="text-sm font-black text-white">
          🪐 Complete planet package — theme, features, skills, cast life, quests, mini-game, citizens
        </p>
        <p className="mt-1 text-xs leading-relaxed text-slate-300">
          <b className="text-white">{pkg.theme.genre}</b> in <b className="text-white">{pkg.theme.setting}</b> ·{" "}
          {pkg.theme.artStyle} art · palette {pkg.theme.palette} · ambience: {pkg.theme.ambience} ·{" "}
          music: {pkg.theme.music}. Local custom: {pkg.theme.culture}. Festival: {pkg.theme.festival}.{" "}
          Weather on arrival: {pkg.theme.weather}.
        </p>
        <p className="mt-2 rounded-xl bg-black/35 p-2.5 text-xs text-amber-100" aria-live="polite">
          🌍 Living world today: {pkg.encounterToday}
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {featureCard("✨", "App feature + skills on this planet", pkg.appFeature)}
          {featureCard("🛠️", "Tool feature + skills on this planet", pkg.toolFeature)}
        </div>
        <p className="mt-3 text-[11px] font-bold uppercase tracking-wider text-cyan-200">
          🌙 Skill moons — from the 80-skill taxonomy, tap to open that skill&apos;s home surface
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {pkg.skills.map((s) => (
            <Link key={s.id} href={s.surface}
              className="rounded-full border border-cyan-300/30 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] font-bold text-cyan-100 hover:bg-cyan-500/25">
              {s.label}
            </Link>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Planet portals">
          {pkg.portals.map((p) => (
            <Link key={p.label} href={p.href} className="rounded-full bg-white/10 px-3 py-2 text-[11px] font-bold text-slate-100 hover:bg-white/20">
              {p.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-3xl border border-white/10 bg-black/35 p-4">
          <p className="text-sm font-black text-white">
            👥 {pkg.population.citizens} citizens · {pkg.population.tier}
          </p>
          <p className="mt-1 text-xs text-slate-300">
            Districts: {pkg.population.districts.join(" · ")}. Citizens keep homes, families, jobs and
            daily routines; featured cast below fully wakes when you meet them (speech-to-speech above).
            AI citizens are badged 🤖, real users 👤 — presence honesty: ghost visits today, live
            real-time presence is the next infrastructure wave, never faked.
          </p>
          {castNames && castNames.length > 0 && (
            <ul className="mt-2 space-y-1.5">
              {castNames.slice(0, 5).map((cn) => {
                const life = lifeForCharacter(cn, name);
                return (
                  <li key={cn} className="rounded-xl bg-white/5 p-2 text-[11px] leading-relaxed text-slate-300">
                    <b className="text-white">{cn}</b> — {life.job}, lives in {life.home}, {life.family}.
                    Hobby: {life.hobby}. Routine: {life.routine}.
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="rounded-3xl border border-amber-300/25 bg-amber-500/5 p-4">
          <p className="text-sm font-black text-white">📜 Quest chain — {pkg.questChain.arcLabel}</p>
          <p className="mt-1 text-sm font-bold text-amber-100">
            Main: {pkg.questChain.main.title} · {pkg.questChain.main.rewardStars} ⭐ · {pkg.questChain.main.difficulty}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-300">{pkg.questChain.main.objective}</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs text-slate-200">
            {pkg.questChain.main.steps.map((s) => <li key={s}>{s}</li>)}
          </ol>
          <p className="mt-2 text-xs text-slate-300">
            <b className="text-white">Side quest:</b> {pkg.questChain.side.title} — {pkg.questChain.side.objective}
          </p>
          <p className="mt-1 text-xs text-slate-300">
            <b className="text-white">Emergent today:</b> {pkg.questChain.emergent}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Villain: {pkg.questChain.main.villainKind} — sparkle duel, trickery or diplomacy all rewarded.
            Checkpoints + hints + accessibility alternatives; core app/tool never gated by quest completion.
          </p>
          <div className="mt-3 rounded-2xl border border-violet-300/25 bg-violet-500/10 p-3">
            <p className="text-xs font-black uppercase tracking-wider text-violet-200">
              📖 This planet&apos;s story — every quest tells a little story, different on every planet
            </p>
            {pkg.questChain.horror && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-red-500/20 px-2 py-1 text-[11px] font-bold text-red-100">
                  🌑 Horror Planet · intensity labelled · opt-in scary mode
                </span>
                <button type="button" aria-pressed={reducedScares}
                  onClick={() => setReducedScares(!reducedScares)}
                  className="min-h-[44px] rounded-full bg-white/10 px-3 text-xs font-bold text-white hover:bg-white/20">
                  {reducedScares ? "Scary story shown mildly — tap for full" : "Reduced scares"}
                </button>
                <Link href="/planets" className="inline-flex min-h-[44px] items-center rounded-full bg-white/10 px-3 text-xs font-bold text-white hover:bg-white/20">
                  Exit horror planet
                </Link>
                <span className="text-[11px] text-slate-300">
                  Photosensitivity-safe (no flashing) · reduced-motion respected · no gore/torture/explicit content · minors protected
                </span>
              </div>
            )}
            {reducedScares && pkg.questChain.horror ? (
              <p className="mt-2 text-xs leading-relaxed text-slate-200">
                Mild version: a spooky mystery on this planet needs your help; citizens, choices and a
                kind resolution wait, and one clue echoes the {pkg.questChain.story.moonClue.moon}.
                Full scary chapters are opt-in above.
              </p>
            ) : (
              <ol className="mt-2 space-y-1 text-xs leading-relaxed text-slate-200">
                <li><b className="text-white">Setup.</b> {pkg.questChain.story.setup}</li>
                <li><b className="text-white">Conflict.</b> {pkg.questChain.story.conflict}</li>
                <li><b className="text-white">Choice.</b> {pkg.questChain.story.choice}</li>
                <li><b className="text-white">Climax.</b> {pkg.questChain.story.climax}</li>
                <li><b className="text-white">Resolution.</b> {pkg.questChain.story.resolution}</li>
                <li><b className="text-white">Epilogue.</b> {pkg.questChain.story.epilogue}</li>
                <li><b className="text-white">Side story.</b> {pkg.questChain.story.sideStory}</li>
              </ol>
            )}
            <p className="mt-2 rounded-xl bg-black/30 p-2 text-xs leading-relaxed text-amber-100">
              🌑 <b>Main story — collecting the Three Hidden Moons.</b> {pkg.questChain.story.moonClue.clue}
            </p>
          </div>
        </div>
      </div>

      <PlanetDeepGuide cls={cls} name={name} genre={pkg.theme.genre}
        districts={pkg.population.districts} skills={pkg.skills} castNames={castNames} />

      <CitizenMiniQuests planet={name} quests={pkg.citizenMiniQuests} />
      <CitizenDirectory planet={name} districts={pkg.population.districts}
        citizensLabel={pkg.population.citizens} />

      <div className="rounded-3xl border border-emerald-300/25 bg-emerald-500/5 p-4">
        <p className="text-sm font-black text-white">🎮 This planet&apos;s mini-game: {pkg.miniGame.name}</p>
        <p className="mt-0.5 text-xs text-slate-300">
          {pkg.miniGame.how} Play costs 1 credit per planet per day (owner free, shown before
          start, same-day replays included); winning earns 5 quest stars (saved on device, server
          sync queued). One of 15 playable engines across the universe — every planet is assigned its own.
        </p>
        <div className="mt-3">
          <MiniGame engine={pkg.miniGame.id} planet={name} genre={pkg.theme.genre}
            setting={pkg.theme.setting} coreLabel={coreLabel} />
        </div>
      </div>
    </section>
  );
}
