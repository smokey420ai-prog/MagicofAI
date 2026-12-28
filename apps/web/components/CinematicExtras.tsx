"use client";
/* Cinematic Extras (v45) — letterbox strip, on-device scoreboard,
 * artifacts inventory, garage/workshop doors and the Creator
 * Archive journal. HONEST LABELS: every number here is an echo
 * read from THIS device's localStorage (your own play), shown
 * only after opt-in. No fake users, no invented leaderboard —
 * other players appear only through real connected features. */
import { useEffect, useState } from "react";
import Link from "next/link";

const OPT_IN_KEY = "magic-cinematic-scoreboard-opt-in-v45";

interface Echoes {
  royaleMatches: number; royaleWins: number; royaleBest: number; royaleStars: number;
  rankedPoints: number; rankedWins: number; rankedMatches: number;
  glow: string | null;
}

const EMPTY: Echoes = {
  royaleMatches: 0, royaleWins: 0, royaleBest: 0, royaleStars: 0,
  rankedPoints: 0, rankedWins: 0, rankedMatches: 0, glow: null,
};

function readEchoes(): Echoes {
  const out = { ...EMPTY };
  try {
    const stats = JSON.parse(localStorage.getItem("magic-royale-stats") || "null");
    if (stats) {
      out.royaleMatches = Number(stats.matches) || 0;
      out.royaleWins = Number(stats.wins) || 0;
      out.royaleBest = Number(stats.best) || 0;
      out.royaleStars = Number(stats.stars) || 0;
    }
    const ranked = JSON.parse(localStorage.getItem("magic-royale-v45-ranked-on-device") || "null");
    if (ranked) {
      out.rankedPoints = Number(ranked.points) || 0;
      out.rankedWins = Number(ranked.wins) || 0;
      out.rankedMatches = Number(ranked.matches) || 0;
    }
    out.glow = localStorage.getItem("moa-starlight-glow-v44");
  } catch { /* storage unavailable — show honest zeros */ }
  return out;
}

const JOURNAL = [
  {
    icon: "🎬", title: "Archive Entry I — The First Lantern",
    body: "The Creator lit a lantern over an empty galaxy and wrote: “Every tool, every story, every game gets its own planet — and every planet gets a door.” The Hub still keeps that lantern burning at its center.",
  },
  {
    icon: "🛸", title: "Archive Entry II — Ships Before Roads",
    body: "Why build roads between worlds when a ship can sing you there? The garage keeps fifty hulls polished, and the workshop will happily bend a cheaper one from starwood and stubbornness.",
  },
  {
    icon: "🌑", title: "Archive Entry III — Three Hidden Moons",
    body: "Three moons hide in dark places, inside dark rooms, inside dark places. The Archive records echoes, never locations — some doors are earned by wandering, not bought.",
  },
  {
    icon: "👑", title: "Archive Entry IV — The Practice Island",
    body: "Champions are made before they are crowned. The practice island floats beside the real arena so anyone can learn the storm, the loot and the landing — free, against honest labelled bots.",
  },
];

export default function CinematicExtras() {
  const [optIn, setOptIn] = useState(false);
  const [echoes, setEchoes] = useState<Echoes>(EMPTY);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try { setOptIn(localStorage.getItem(OPT_IN_KEY) === "yes"); } catch { /* ignore */ }
    setEchoes(readEchoes());
    setLoaded(true);
  }, []);

  const toggleOptIn = () => {
    const next = !optIn;
    setOptIn(next);
    try { localStorage.setItem(OPT_IN_KEY, next ? "yes" : "no"); } catch { /* ignore */ }
    if (next) setEchoes(readEchoes());
  };

  const artifacts = [
    echoes.royaleWins > 0 && {
      icon: "🏆", name: "Royale Champion Sigil",
      note: `Echo of ${echoes.royaleWins} arena win(s) on this device.`,
    },
    echoes.royaleStars > 0 && {
      icon: "⭐", name: "Jar of Royale Stars",
      note: `${echoes.royaleStars} stars gathered from placements and eliminations.`,
    },
    echoes.rankedPoints > 0 && {
      icon: "🏅", name: "Practice Ladder Medal",
      note: `${echoes.rankedPoints} on-device ranked points across ${echoes.rankedMatches} practice match(es).`,
    },
    echoes.glow && {
      icon: "✨", name: "Glow Identity Shard",
      note: `Your Starlight Hub glow (“${echoes.glow}”), saved on this device.`,
    },
    echoes.royaleBest > 0 && {
      icon: "🪂", name: "Best Landing Ribbon",
      note: `Best arena placement so far: #${echoes.royaleBest}.`,
    },
  ].filter(Boolean) as { icon: string; name: string; note: string }[];

  const scoreRows: [string, string][] = [
    ["Royale matches (this device)", String(echoes.royaleMatches)],
    ["Royale wins", String(echoes.royaleWins)],
    ["Best placement", echoes.royaleBest ? `#${echoes.royaleBest}` : "—"],
    ["Royale stars", String(echoes.royaleStars)],
    ["Practice ranked points", String(echoes.rankedPoints)],
    ["Practice wins / matches", `${echoes.rankedWins} / ${echoes.rankedMatches}`],
  ];

  return (
    <div className="space-y-4">
      {/* letterbox cinematic strip */}
      <section aria-label="Cinematic letterbox strip" className="overflow-hidden rounded-3xl bg-black shadow-2xl">
        <div aria-hidden className="h-7 bg-black" />
        <div className="relative bg-gradient-to-r from-[#0b0630] via-[#2a1060] to-[#0b2a4a] px-5 py-8 text-center">
          <p className="text-[10px] font-black uppercase tracking-[0.35em] text-cyan-200/80">
            Magic of AI Multiverse presents
          </p>
          <p className="mt-2 text-2xl font-black text-white motion-safe:animate-pulse sm:text-3xl">
            ✨ The Starlight Hub ✨
          </p>
          <p className="mx-auto mt-2 max-w-xl text-sm text-slate-200">
            One plaza, a million planet doors — walk the neon galaxy, keep your artifacts,
            tune your ship, and read the Creator Archive between adventures.
          </p>
          <p className="mt-3 text-[11px] text-slate-400">
            Rendered on your device CPU · original Magic look · reduced-motion respected
          </p>
        </div>
        <div aria-hidden className="h-7 bg-black" />
      </section>

      {/* scoreboard: on-device echoes, opt-in */}
      <section aria-label="Your on-device scoreboard" className="glass rounded-3xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-white">📋 Scoreboard — your echoes</h2>
          <button type="button" onClick={toggleOptIn} aria-pressed={optIn}
            className={`min-h-[48px] rounded-full px-4 text-sm font-black ${optIn ? "bg-emerald-400 text-black" : "bg-white/10 text-white"}`}>
            {optIn ? "✅ Showing my on-device echoes" : "Show my on-device echoes (opt-in)"}
          </button>
        </div>
        <p className="mt-1 text-xs text-slate-400">
          Opt-in and on-device only: these numbers are read from this browser&apos;s own saved play.
          No fake users and no invented leaderboard — you are the only name on this board.
        </p>
        {optIn && loaded ? (
          <div className="mt-3 overflow-hidden rounded-2xl border border-white/10">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Your saved results on this device</caption>
              <tbody>
                {scoreRows.map(([label, value]) => (
                  <tr key={label} className="border-b border-white/5 last:border-0">
                    <th scope="row" className="px-3 py-2 font-semibold text-slate-300">{label}</th>
                    <td className="px-3 py-2 text-right font-black text-white">{value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {echoes.royaleMatches === 0 && echoes.rankedMatches === 0 && (
              <p className="px-3 py-2 text-xs text-slate-400">
                No echoes yet on this device — play a Royale match and your real results will appear here.
              </p>
            )}
          </div>
        ) : (
          <p className="mt-3 rounded-2xl bg-white/5 px-3 py-3 text-sm text-slate-300">
            Scoreboard is off. Tap the opt-in button to reveal your own saved results — nothing leaves this device.
          </p>
        )}
      </section>

      {/* artifacts inventory seeded from localStorage echoes */}
      <section aria-label="Artifacts inventory" className="glass rounded-3xl p-4">
        <h2 className="text-lg font-extrabold text-white">🧰 Artifacts Inventory</h2>
        <p className="mt-1 text-xs text-slate-400">
          Seeded from echoes saved on this device — artifacts appear as you actually play and choose.
        </p>
        {artifacts.length ? (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {artifacts.map((a) => (
              <li key={a.name} className="rounded-2xl border border-amber-300/25 bg-amber-400/5 p-3">
                <p className="text-2xl" aria-hidden>{a.icon}</p>
                <p className="mt-1 font-bold text-white">{a.name}</p>
                <p className="text-xs text-slate-300">{a.note}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 rounded-2xl bg-white/5 px-3 py-3 text-sm text-slate-300">
            Your artifact shelf is empty for now. Win stars in the arena, climb the practice ladder,
            or pick a glow identity above — each real echo becomes an artifact here.
          </p>
        )}
      </section>

      {/* garage / workshop doors */}
      <section aria-label="Garage and workshop" className="grid gap-3 sm:grid-cols-2">
        <Link href="/ship-ai" className="glass group rounded-3xl p-4 transition hover:-translate-y-0.5">
          <p className="text-3xl" aria-hidden>🛸</p>
          <h2 className="mt-1 font-extrabold text-white group-hover:underline">Starship Garage</h2>
          <p className="mt-1 text-sm text-slate-300">
            Meet your ship AI, tune your ride between planets, and plan the next jump.
          </p>
          <p className="mt-2 text-xs font-semibold text-cyan-200">Open the garage →</p>
        </Link>
        <Link href="/avatar-creator" className="glass group rounded-3xl p-4 transition hover:-translate-y-0.5">
          <p className="text-3xl" aria-hidden>🧑‍🎨</p>
          <h2 className="mt-1 font-extrabold text-white group-hover:underline">Avatar Workshop</h2>
          <p className="mt-1 text-sm text-slate-300">
            Forge your avatar and companion look — signature effects, living faces, your style.
          </p>
          <p className="mt-2 text-xs font-semibold text-cyan-200">Open the workshop →</p>
        </Link>
      </section>

      {/* Creator Archive journal */}
      <section aria-label="Creator Archive journal" className="glass rounded-3xl p-4">
        <h2 className="text-lg font-extrabold text-white">📖 Creator Archive</h2>
        <p className="mt-1 text-xs text-slate-400">
          Original journal cards from the Multiverse&apos;s own archive — lore, not homework.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {JOURNAL.map((j) => (
            <article key={j.title} className="rounded-2xl border border-violet-300/20 bg-violet-500/5 p-4">
              <p className="text-2xl" aria-hidden>{j.icon}</p>
              <h3 className="mt-1 font-bold text-white">{j.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-300">{j.body}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
