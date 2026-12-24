"use client";
/* v20 flagship depth + visible living-citizen strip.
 * CPU-light: eight seeded citizens, one 2.4s tick, transform-only motion,
 * pause control, prefers-reduced-motion respected, battery-saver still
 * frame. Ambient citizen life is free; user actions elsewhere show
 * credit costs first and James (owner) is always free. */
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { FLAGSHIP_DETAIL, type FlagshipId } from "@/lib/flagshipDetail";
import { citizenBehavior, dayPhaseFor, weatherFor } from "@/lib/citizenBehavior";

const CITIZENS = [
  { name: "Mira", job: "lantern keeper", hobby: "star-chart sketching", personality: "curious", mood: "hopeful" },
  { name: "Tobin", job: "market baker", hobby: "festival drumming", personality: "warm", mood: "cheerful" },
  { name: "Sable", job: "archivist", hobby: "puzzle locks", personality: "precise", mood: "calm" },
  { name: "Rowan", job: "sky-race coach", hobby: "kite building", personality: "bold", mood: "energetic" },
  { name: "Ivo", job: "shipwright", hobby: "model rockets", personality: "patient", mood: "proud" },
  { name: "Willa", job: "creature keeper", hobby: "garden songs", personality: "gentle", mood: "kind" },
  { name: "Nova", job: "reporter", hobby: "source detective games", personality: "witty", mood: "alert" },
  { name: "Bramble", job: "quest guide", hobby: "trail mapping", personality: "brave", mood: "steady" },
];

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined"
    && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

export default function FlagshipDepthPanel({ id }: { id: FlagshipId }) {
  const detail = FLAGSHIP_DETAIL[id];
  const [tick, setTick] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    setReduced(prefersReducedMotion());
  }, []);

  useEffect(() => {
    if (paused || reduced) return;
    const timer = window.setInterval(() => setTick((t) => t + 1), 2400);
    return () => window.clearInterval(timer);
  }, [paused, reduced]);

  const now = useMemo(() => new Date(), []);
  const hour = now.getHours();
  const daySeed = Math.floor(now.getTime() / 86400000);
  const phase = dayPhaseFor(hour);
  const weather = weatherFor(detail.name, daySeed, Math.floor(hour / 3));
  const districts = detail.districts.map((d) => d.name);

  const citizens = CITIZENS.map((c, i) => {
    const behavior = citizenBehavior({
      planet: detail.name,
      citizenIndex: 9000 + i,
      name: c.name,
      job: c.job,
      hobby: c.hobby,
      personality: c.personality,
      mood: c.mood,
      home: `${districts[i % districts.length]} home`,
      district: districts[i % districts.length],
      districts,
      daySeed,
      hour,
      visit: tick,
    });
    const lane = i % 4;
    const drift = reduced || paused ? 0 : ((tick * (7 + i * 3) + i * 13) % 72) - 36;
    return { ...c, behavior, lane, drift };
  });

  return (
    <section
      aria-label={`${detail.name} flagship depth and living citizens`}
      className="mt-4 rounded-3xl border border-violet-300/20 bg-gradient-to-br from-violet-950/70 via-slate-950/80 to-cyan-950/50 p-4 text-left shadow-[0_0_40px_rgba(139,92,246,0.16)] sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.22em] text-cyan-200">
            Flagship depth · handcrafted layer
          </p>
          <h2 className="mt-1 text-xl font-black text-white sm:text-2xl">
            🌌 Arriving on {detail.name}
          </h2>
        </div>
        <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold text-slate-100">
          {phase} · {weather} · CPU-light life
        </span>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-slate-100">{detail.arrival}</p>
      <p className="mt-2 text-xs leading-relaxed text-slate-300">
        <b className="text-white">Senses:</b> {detail.sensory}
      </p>

      <div className="mt-4 rounded-2xl border border-white/10 bg-black/25 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-black text-white">👥 Citizens living their day</h3>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-pressed={paused}
            className="min-h-[44px] rounded-full bg-white/10 px-4 text-xs font-bold text-white hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            {paused ? "▶ Resume motion" : "⏸ Pause motion"}
          </button>
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
          Seeded randomized behavior by personality, job, hobby, day phase, weather and visit.
          Ambient life is free. {reduced ? "Reduced-motion is on, so citizens hold still." : "Motion is transform-only and pauses anytime."}
        </p>

        <div
          aria-hidden="true"
          className="relative mt-3 h-36 overflow-hidden rounded-2xl border border-white/10 bg-[radial-gradient(circle_at_20%_20%,rgba(34,211,238,0.22),transparent_32%),radial-gradient(circle_at_80%_10%,rgba(168,85,247,0.28),transparent_36%),linear-gradient(180deg,rgba(15,23,42,0.25),rgba(2,6,23,0.72))]"
        >
          {districts.map((d, i) => (
            <span
              key={d}
              className="absolute max-w-[24%] truncate rounded-full bg-black/35 px-2 py-0.5 text-[10px] font-bold text-cyan-100"
              style={{ left: `${3 + i * 25}%`, top: 8 }}
            >
              {d}
            </span>
          ))}
          {citizens.map((c, i) => (
            <span
              key={c.name}
              title={`${c.name}: ${c.behavior.action}`}
              className="absolute flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/15 text-base shadow-lg transition-transform duration-1000 ease-in-out"
              style={{
                left: `${6 + i * 11.5}%`,
                top: `${34 + c.lane * 22}px`,
                transform: `translateX(${c.drift}px) translateY(${c.lane % 2 ? -3 : 3}px)`,
              }}
            >
              {c.behavior.emote}
            </span>
          ))}
          <span className="absolute bottom-2 left-3 right-3 truncate text-[11px] font-semibold text-slate-200">
            Now: {citizens[tick % citizens.length].name} is {citizens[tick % citizens.length].behavior.action}
          </span>
        </div>

        {(() => {
          const card = (c: (typeof citizens)[number]) => (
            <li key={c.name} className="rounded-xl bg-white/5 p-3 text-xs leading-relaxed text-slate-200">
              <b className="text-white">{c.behavior.emote} {c.name}</b> · {c.job}
              <span className="block text-slate-400">
                {c.personality} · feeling {c.mood} · loves {c.hobby}
              </span>
              <span className="text-cyan-100">Now:</span> {c.behavior.action} in {c.behavior.district}.
              <br />
              <span className="italic text-slate-300">“{c.behavior.dialogue}”</span>
            </li>
          );
          return (
            <>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">{citizens.slice(0, 4).map(card)}</ul>
              <details className="mt-2">
                <summary className="flex min-h-[44px] cursor-pointer items-center rounded-full bg-white/10 px-4 text-xs font-bold text-white hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300">
                  Meet the other 4 citizens living here
                </summary>
                <ul className="mt-2 grid gap-2 sm:grid-cols-2">{citizens.slice(4).map(card)}</ul>
              </details>
            </>
          );
        })()}
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
          <h3 className="text-sm font-black text-white">🗺️ Districts & routes</h3>
          <ul className="mt-2 space-y-2 text-xs leading-relaxed text-slate-200">
            {detail.districts.map((d) => (
              <li key={d.name}>
                <b className="text-white">{d.name}</b> — {d.detail}
                <span className="block text-cyan-200">{d.route}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
          <h3 className="text-sm font-black text-white">🎭 Cast moments</h3>
          <ul className="mt-2 space-y-2 text-xs leading-relaxed text-slate-200">
            {detail.castMoments.map((m) => (
              <li key={m.who}>
                <b className="text-white">{m.who}</b> — {m.moment}
                <span className="block text-amber-200">Teaches: {m.teaches}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <article className="rounded-2xl border border-amber-300/20 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-50">
          <h3 className="text-sm font-black text-white">⭐ Flagship quest: {detail.quest.title}</h3>
          <p className="mt-1">{detail.quest.hook}</p>
          <p className="mt-1"><b>Diplomacy path:</b> {detail.quest.diplomacy}</p>
          <p className="mt-1"><b>Reward:</b> {detail.quest.reward}</p>
          <p className="mt-1 text-amber-100/80">Quest actions show credit costs before play; owner James plays free.</p>
        </article>
        <article className="rounded-2xl border border-cyan-300/20 bg-cyan-500/10 p-3 text-xs leading-relaxed text-cyan-50">
          <h3 className="text-sm font-black text-white">🎮 Mini-game: {detail.miniGame.title}</h3>
          <p className="mt-1">{detail.miniGame.how}</p>
          <p className="mt-1"><b>Accessibility:</b> {detail.miniGame.accessibility}</p>
          <p className="mt-1 text-cyan-100/80">Core tools stay usable first; quests and mini-games orbit on top.</p>
        </article>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-slate-300">
        <b className="text-white">Lore:</b> {detail.lore}
      </p>
      <nav aria-label={`${detail.name} network links`} className="mt-3 flex flex-wrap gap-2">
        {detail.network.map((n) => (
          <Link
            key={n.href + n.label}
            href={n.href}
            className="inline-flex min-h-[44px] items-center rounded-full bg-white/10 px-4 text-xs font-bold text-white hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            {n.label} →
          </Link>
        ))}
      </nav>
      <p className="mt-3 text-[11px] leading-relaxed text-slate-400">{detail.honesty}</p>
    </section>
  );
}
