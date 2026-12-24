"use client";
/* CelestialPanel (v37 addition, Dec 24, 2026 — James: "add
 * moons and suns and different stars in the galaxies all in my
 * multiverse"). Seeded sky for every planet/flagship: 0–5 named
 * moons with phases/calendar/quests, 1–3 suns (binary/trinary),
 * named stars/constellations with original lore, nebula, comet,
 * meteor showers, rings/asteroids, galaxy placement with map
 * layers planet → system → galaxy → multiverse. Resolution-
 * independent SVG, static/reduced-motion safe, text fallback.
 * Sky/map previews free; travel/quests/games credits shown
 * first, success-only, owner James always 0. Celestial bodies
 * never inflate the exact 1,000,153 planet base. */
import { useMemo } from "react";
import Card from "@/components/Card";
import { celestialSystem } from "@/lib/celestialV37";
import type { PlanetVisualInput } from "@/lib/planetVisuals";

function skyStars(seed: string, n: number) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  const out: { x: number; y: number; r: number; hue: number }[] = [];
  let a = h >>> 0 || 1;
  const next = () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return ((a >>> 0) % 10000) / 10000; };
  for (let i = 0; i < n; i++) {
    out.push({ x: next() * 400, y: next() * 150, r: 0.6 + next() * 1.6,
      hue: [45, 200, 280, 340, 170][Math.floor(next() * 5)] });
  }
  return out;
}

export default function CelestialPanel({ planet }: { planet: PlanetVisualInput }) {
  const c = useMemo(() => celestialSystem(planet), [planet]);
  const stars = useMemo(() => skyStars(c.fingerprint, 90), [c.fingerprint]);
  const skyLabel =
    `Sky of ${planet.name ?? "this planet"}: ${c.systemLabel}; ` +
    (c.moons.length
      ? `${c.moons.length} moon${c.moons.length > 1 ? "s" : ""} — ` +
        c.moons.map((m) => `${m.name} (${m.surface}, ${m.phase})`).join(", ")
      : "no moons, star calendar instead") +
    `; ${c.starDensity}; nebula: ${c.nebula}.`;
  return (
    <div className="space-y-5">
      <Card title="🌙☀️✨ Moons, suns & stars of this world"
        sub={`${c.systemLabel} · ${c.moons.length} moon${c.moons.length === 1 ? "" : "s"} · in the ${c.galaxy.name} ${c.galaxy.type}. Sky preview free; travel, moon quests and games cost credits shown first, success-only, owner free.`}>
        <svg viewBox="0 0 400 170" role="img" aria-label={skyLabel}
          className="w-full rounded-2xl ring-1 ring-white/15"
          style={{ background: "linear-gradient(180deg,#070b24 0%,#141b45 55%,#2a1e52 100%)" }}>
          <title>{skyLabel}</title>
          {stars.map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={s.r}
              fill={`hsl(${s.hue} 90% 85%)`} opacity={0.55 + (i % 5) * 0.1} />
          ))}
          <ellipse cx={320} cy={42} rx={64} ry={16} fill="hsl(280 80% 65%)" opacity={0.16} />
          <ellipse cx={320} cy={42} rx={42} ry={10} fill="hsl(320 85% 70%)" opacity={0.18} />
          {c.suns.map((s) => (
            <g key={s.name}>
              <circle cx={s.x * 4} cy={s.y * 2.2} r={s.r * 2.6}
                fill={`hsl(${s.hue} 95% 70%)`} opacity={0.25} />
              <circle cx={s.x * 4} cy={s.y * 2.2} r={s.r * 1.5}
                fill={`hsl(${s.hue} 95% 78%)`} />
              <text x={s.x * 4} y={s.y * 2.2 + s.r * 1.5 + 13} textAnchor="middle"
                fontSize={9} fill="#fff">{s.name}</text>
            </g>
          ))}
          {c.moons.map((m) => (
            <g key={m.name}>
              {m.ringed && (
                <ellipse cx={m.x * 4} cy={m.y * 2.6} rx={m.r * 3.2} ry={m.r * 0.9}
                  fill="none" stroke={`hsl(${m.hue} 80% 80%)`} strokeWidth={1.6} opacity={0.8} />
              )}
              <circle cx={m.x * 4} cy={m.y * 2.6} r={m.r * 1.7}
                fill={`hsl(${m.hue} 55% 82%)`} />
              <circle cx={m.x * 4 - m.r * 0.5} cy={m.y * 2.6 - m.r * 0.4}
                r={m.r * 0.45} fill={`hsl(${m.hue} 40% 68%)`} opacity={0.8} />
              <circle cx={m.x * 4 + m.r * 0.6} cy={m.y * 2.6 + m.r * 0.5}
                r={m.r * 0.32} fill={`hsl(${m.hue} 40% 70%)`} opacity={0.8} />
              <text x={m.x * 4} y={m.y * 2.6 + m.r * 1.7 + 12} textAnchor="middle"
                fontSize={9} fill="#e0e7ff">{m.name} · {m.phase}</text>
            </g>
          ))}
          <path d="M0 158 Q100 138 200 152 T400 146 V170 H0 Z" fill="#0b102e" opacity={0.9} />
        </svg>
        <p className="mt-2 text-xs text-slate-400">{skyLabel} Resolution-independent
          sky detail; adaptive detail, data-saver and reduced-motion keep the
          same composition, calmer. 2160 poster exports stay labelled by
          measured pixels, never claimed native 4K unless verified.</p>

        <div className="mt-3 grid gap-3 text-sm text-slate-200 sm:grid-cols-2">
          <div>
            <p className="font-bold text-white">☀️ Suns</p>
            <ul className="mt-1 space-y-1">
              {c.suns.map((s) => (
                <li key={s.name}><b className="text-white">{s.name}</b> — {s.kind}: {s.note}.</li>
              ))}
            </ul>
            <p className="mt-1 text-xs text-slate-400">{c.dayLength}. Seasons: {c.seasons}.</p>
          </div>
          <div>
            <p className="font-bold text-white">✨ Stars & constellations</p>
            <p className="mt-1">{cap(c.starDensity)}; {c.starColors}.</p>
            <ul className="mt-1 space-y-1">
              {c.constellations.map((k) => (
                <li key={k.name}><b className="text-white">{cap(k.name)}</b> — {k.shape};
                  brightest star {k.brightStar}; {k.lore}.</li>
              ))}
            </ul>
          </div>
        </div>

        {c.moons.length > 0 ? (
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {c.moons.map((m) => (
              <li key={m.name} className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-200">
                <b className="text-white">🌙 {m.name}</b>
                <span className="block text-xs font-semibold text-indigo-200">
                  {m.surface} moon · {m.sizeKm.toLocaleString()} km · {m.craters}
                  {m.ringed ? " · ringed" : ""} · {m.phase} tonight
                </span>
                <span className="mt-1 block">Cities: {m.cities}. Tides: {m.tide}.</span>
                <span className="mt-1 block italic">Myth: {m.myth}.</span>
                <span className="mt-1 block text-xs text-slate-400">{cap(m.visitable)}.
                  Travel/quests 1 credit shown first, success-only, owner free.</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-200">
            🌌 This world has <b className="text-white">no moons</b> — citizens keep a
            star calendar, celebrate star-occultations, and borrow moonlight
            stories from neighbor planets.
          </p>
        )}
        {/* v41 moon-visit scene card: a named-moon visit quest preview
            inside this planet panel — not a separate route or planet,
            never inflates the exact 1,000,153 base. Preview free;
            travel/quest credits shown first under existing rules. */}
        {c.moons.length > 0 ? (
          <article aria-label={`Moon-visit scene preview: ${c.moons[0].name}`}
            className="mt-3 rounded-2xl border border-indigo-300/30 bg-indigo-500/10 p-4 text-sm text-slate-200">
            <p className="font-bold text-white">
              🚀 Moon-visit scene preview — {c.moons[0].name}
              <span className="ml-2 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-indigo-100">
                preview free · inside this planet, not a separate route
              </span>
            </p>
            <p className="mt-1">
              Your ship crosses the portal lane as {c.moons[0].name} hangs{" "}
              {c.moons[0].phase} over {planet.name ?? "this planet"}; below,
              a {c.moons[0].surface} shore, {c.moons[0].craters}, and the
              lights of {c.moons[0].cities}. Citizens here say:{" "}
              <i>{c.moons[0].myth}</i>. Tides back home answer with{" "}
              {c.moons[0].tide}, and the landing shrine keeps a checkpoint
              lantern lit for returning travelers.
            </p>
            <p className="mt-1">
              <b className="text-white">Visit quest preview:</b>{" "}
              {c.quests[0] ?? `Carry a festival lantern to ${c.moons[0].name} and bring back one true story`} —
              moon-phase timing, a citizen guide, and a claim-once keepsake
              reward; accessibility alternatives and free hints included.
            </p>
            <p className="mt-1 text-xs text-indigo-100">
              Costs shown first, existing rules: moon travel{" "}
              <b className="text-white">1 credit</b> + visit quest{" "}
              <b className="text-white">1 credit</b>, each charged only on
              real success, higher tiers pay less (minimum 1), owner
              James always 0/unlimited. Reading this scene preview is
              free. Travel starts from your ship/portal flow on this
              planet — this card is a preview, not a new route, and
              moons never add to the exact 1,000,153 planet count.
              Insufficient credits opens this planet&apos;s Credit Pack
              Store; packs never raise planet allowance; no refunds.
            </p>
          </article>
        ) : (
          <article aria-label="Star-calendar visit scene preview"
            className="mt-3 rounded-2xl border border-indigo-300/30 bg-indigo-500/10 p-4 text-sm text-slate-200">
            <p className="font-bold text-white">
              🌌 Star-calendar visit scene preview
              <span className="ml-2 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-indigo-100">
                preview free · inside this planet, not a separate route
              </span>
            </p>
            <p className="mt-1">
              This world has no moon to visit, so citizens sail the
              star-occultation calendar instead: a night platform above{" "}
              {planet.name ?? "this planet"}, {c.starDensity}, and a
              borrowed-moonlight story circle under {c.nebula}.
            </p>
            <p className="mt-1">
              <b className="text-white">Visit quest preview:</b>{" "}
              {c.quests[0] ?? "Chart one occultation with the citizen astronomers and bring back a star story"} —
              claim-once keepsake reward, free hints, accessibility
              alternatives included.
            </p>
            <p className="mt-1 text-xs text-indigo-100">
              Costs shown first, existing rules: sky-platform travel{" "}
              <b className="text-white">1 credit</b> + visit quest{" "}
              <b className="text-white">1 credit</b>, success-only,
              owner James always 0. Preview free; not a new route and
              never adds to the exact 1,000,153 planet count.
            </p>
          </article>
        )}
      </Card>

      <details className="glass rounded-3xl p-4">
        <summary className="min-h-[44px] cursor-pointer font-bold text-white">
          🗓️ Moonrise calendar, eclipses, comets & celestial quests
        </summary>
        <div className="mt-3 space-y-2 text-sm text-slate-200">
          <ul className="space-y-1">
            {c.calendar.map((line) => <li key={line}>🌙 {line}.</li>)}
          </ul>
          <p>🌑 <b className="text-white">Eclipse:</b> {c.eclipse}</p>
          <p>☄️ <b className="text-white">Comet:</b> {c.comet}.</p>
          <p>🌠 <b className="text-white">Meteor showers:</b> {cap(c.meteorShower)}.</p>
          <p>🪐 <b className="text-white">Rings & asteroids:</b> {cap(c.asteroids)}.
            Nearby: {c.nearbyPlanets}. Overhead: {c.galaxyArmView}.</p>
          <p className="font-bold text-white">⚔️ Celestial quests along the story</p>
          <ul className="list-disc space-y-1 pl-5">
            {c.quests.map((q) => <li key={q}>{q} — moon phases unlock quests,
              games and loot; cost shown first, success-only, owner free.</li>)}
          </ul>
          <p>🎮 <b className="text-white">Celestial games:</b> {c.games.join(" · ")} —
            accessibility alternatives, anti-farm rewards, no gambling.</p>
          <p className="text-xs text-slate-400">{c.culture}</p>
          <p className="rounded-2xl border border-indigo-300/25 bg-indigo-500/10 p-3 text-indigo-50">
            🌑 {c.hiddenMoonsNote}
          </p>
        </div>
      </details>

      <details className="glass rounded-3xl p-4">
        <summary className="min-h-[44px] cursor-pointer font-bold text-white">
          🌌 Galaxy placement — {c.galaxy.name} ({c.galaxy.type})
        </summary>
        <div className="mt-3 space-y-2 text-sm text-slate-200">
          <p><b className="text-white">{c.galaxy.name}</b>, a {c.galaxy.type} in{" "}
            {c.galaxy.sector}, {c.galaxy.cluster}. Theme: {c.galaxy.theme}.</p>
          <p>🎉 <b className="text-white">Galaxy event arc:</b> {c.galaxy.eventArc}.</p>
          <p>🚀 {c.galaxy.travel}</p>
          <p className="text-xs text-slate-400">
            Spiral, barred, elliptical, irregular, ring, dwarf and colliding
            galaxies fill the Multiverse map with named sectors and star
            clusters; ship flight, portal lanes and walkable-scene skies all
            show this system. Celestial fingerprint {c.fingerprint} · {c.signature}
          </p>
          <p className="text-xs text-slate-400">{c.creditsNote}</p>
        </div>
      </details>
    </div>
  );
}

function cap(s: string) { return s.charAt(0).toUpperCase() + s.slice(1); }
