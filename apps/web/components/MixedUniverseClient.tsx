"use client";
/* Mixed Universe layout + original virtual-world cinematic HUD
 * (Dec 23, 2026 5:46 PM EST — James: mix all planets together, app
 * planet then movie/tool/TV planet; whole galaxy/universe/multiverse
 * with immersive virtual-world feeling).
 * DESIGN: original Magic of AI Multiverse signature — neon-cosmic map, floating
 * planet islands, portal rings, flight lanes, game HUD (quest
 * tracker/minimap/XP), avatar showcase. Feeling only: NO film title,
 * virtual-world brand names, logos, exact HUD trade dress, character/
 * vehicle/costume designs, scenes or dialogue in UI. Readability,
 * reduced-motion and mobile guardrails; pricing/legal stay clear. */
import Link from "next/link";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import Card from "@/components/Card";

/* v40 payload: galaxy zoom/canvas is its own lazy chunk — the
 * starquest/tv-worlds first load keeps the HUD, filters and
 * planet islands; the canvas streams in behind a labelled
 * placeholder with reserved height (no layout jump). */
const GalaxyCanvas = dynamic(() => import("@/components/GalaxyCanvas"), {
  ssr: false,
  loading: () => (
    <div role="status" aria-label="Loading galaxy canvas"
      className="grid place-items-center rounded-3xl border border-white/10 bg-black/40 text-sm text-slate-300"
      style={{ minHeight: 320 }}>
      🌌 Summoning the galaxy canvas…
    </div>),
});

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}
type PlanetClass = "App" | "Movie" | "Game" | "TV" | "Tool";
const CLASS_META: Record<PlanetClass, { icon: string; href: string; hue: number }> = {
  App: { icon: "🤖", href: "/tools", hue: 190 },
  Movie: { icon: "🎬", href: "/movie-planets", hue: 280 },
  Game: { icon: "🎮", href: "/scene-worlds", hue: 130 },
  TV: { icon: "📺", href: "/tv-worlds", hue: 320 },
  Tool: { icon: "🛠️", href: "/workbench", hue: 40 },
};
const GALAXIES = [
  { name: "Nebula Music Galaxy", flavor: "music apps beside rhythm games beside band TV worlds beside concert movie planets" },
  { name: "Storybook Spiral", flavor: "wizard movie planets, tale-writing apps, quest games and family-saga TV towns" },
  { name: "Neon Circuit Galaxy", flavor: "coding tools, cyber movie districts, arcade game planets, spy TV agencies" },
  { name: "Crystal Garden Galaxy", flavor: "art apps, fairy movie forests, creature games, cooking TV arenas" },
  { name: "Heroes' Cluster", flavor: "hero-forge tools, team movie planets, battle game worlds, corporate-hero TV satire" },
  { name: "Center Galaxy — Starquest Nexus", flavor: "the game heart: avatar hub, portals to every class, Three Hidden Moons rumors" },
];
const NAMES: Record<PlanetClass, string[]> = {
  App: ["Songforge App Planet", "Canvas AI Planet", "Chat Companion Planet", "Code Spell App", "Photo Magic Planet"],
  Movie: ["Spellspire Academy", "Magic Pot World", "Team Magic Avenge", "Saltcrown Seas", "Neonrain District"],
  Game: ["Crystal Dash Planet", "Star-Catch Arena", "Maze Moon", "Rhythm Reef", "Magic Royale AI"],
  TV: ["Fameforge Heroes", "Moonberry Diner", "Golden Whisk Arena", "Clockwork Agents", "Harmony High Band"],
  Tool: ["Wonder Tools Planet", "Comet Charts World", "Memory Orbit", "Starbrand Kit", "Spellcode Playground"],
};
type MixedPlanet = { name: string; cls: PlanetClass; galaxy: string; size: string; citizens: string };
function cluster(galaxy: string, seedBump: number): MixedPlanet[] {
  const classes: PlanetClass[] = ["App", "Movie", "Game", "TV", "Tool"];
  return Array.from({ length: 15 }, (_, i) => {
    const h = hash(`${galaxy}|${seedBump}|${i}`);
    // Seeded interleaving: guarantee mixed composition, no segregated quadrants.
    const cls = classes[(i + (h % 3)) % classes.length];
    const names = NAMES[cls];
    return {
      name: names[h % names.length], cls, galaxy,
      size: ["Small moon", "Medium", "Large", "City planet"][h % 4],
      citizens: ["500+", "1,000+", "2,500+", "5,000+"][h % 4],
    };
  });
}

export default function MixedUniverseClient() {
  const [galaxyIdx, setGalaxyIdx] = useState(5);
  const [seedBump, setSeedBump] = useState(0);
  const [filter, setFilter] = useState<"All" | PlanetClass>("All");
  const [jump, setJump] = useState<MixedPlanet | null>(null);
  const galaxy = GALAXIES[galaxyIdx];
  const planets = useMemo(() => cluster(galaxy.name, seedBump), [galaxy, seedBump]);
  const shown = filter === "All" ? planets : planets.filter((p) => p.cls === filter);
  const composition = (Object.keys(CLASS_META) as PlanetClass[])
    .map((c) => `${CLASS_META[c].icon} ${c} ×${planets.filter((p) => p.cls === c).length}`).join(" · ");

  const surpriseJump = () => {
    const all = GALAXIES.flatMap((g, gi) => cluster(g.name, seedBump + gi));
    setJump(all[Math.floor(Math.random() * all.length)]);
  };

  return (
    <Card title="🌌 Mixed Universe — every jump, a different kind of planet">
      {/* Original game HUD strip */}
      <div className="flex flex-wrap items-center gap-2 rounded-3xl border border-cyan-300/25 bg-black/60 p-3 text-xs" aria-label="Explorer HUD">
        <span className="font-black text-white">🧑‍🚀 Explorer HUD</span>
        <span className="rounded-full bg-white/10 px-2 py-1">⭐ Stars 0</span>
        <span className="rounded-full bg-white/10 px-2 py-1">XP Lv 1</span>
        <span className="flex items-center gap-1">Quest tracker:
          <span className="h-2 w-24 overflow-hidden rounded-full bg-white/15"><span className="block h-full w-1/3 bg-cyan-300" /></span>
          Three Hidden Moons clue hunt
        </span>
        <span className="relative ml-auto hidden h-12 w-20 overflow-hidden rounded-xl border border-white/15 bg-indigo-950 sm:block" aria-label="Minimap">
          {planets.slice(0, 10).map((p, i) => (
            <span key={i} className="absolute h-1.5 w-1.5 rounded-full"
              style={{ left: `${(hash(p.name + i) % 88) + 4}%`, top: `${(hash(p.cls + i) % 76) + 8}%`, background: `hsl(${CLASS_META[p.cls].hue} 90% 70%)` }} />
          ))}
          <span className="absolute bottom-0.5 left-1 text-[8px] text-slate-300">MINIMAP</span>
        </span>
      </div>
      <p className="mt-3 text-sm text-slate-300">
        All <b className="text-white">1,000,153 base planets are mixed together</b> — no segregated quadrants.
        Pop up on an app planet, fly to a movie planet, portal to a TV planet, dock at a tool planet,
        drop into a game planet. Galaxies have flavor, neighbors are always a surprise, and filters
        still find exact types when you want them. Counts stay exact per class: 250,153 apps/tools ·
        250,000 movie · 250,000 game · 250,000 TV (80,000 cartoon).
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {GALAXIES.map((g, i) => (
          <button key={g.name} type="button" aria-pressed={i === galaxyIdx}
            onClick={() => { setGalaxyIdx(i); setJump(null); }}
            className={`min-h-[48px] rounded-full px-4 text-xs font-bold ${i === galaxyIdx ? "bg-cyan-400 text-black" : "border border-white/15 bg-white/5 text-slate-100"}`}>
            {g.name}
          </button>
        ))}
        <button type="button" onClick={() => setSeedBump(seedBump + 1)} className="btn-ghost min-h-[48px] px-4 text-xs">
          🚀 Fly to next neighborhood
        </button>
        <button type="button" onClick={surpriseJump} className="btn-primary min-h-[48px] px-4 text-sm font-bold">
          🌀 Surprise Jump — unknown planet
        </button>
      </div>
      <p className="mt-2 text-xs text-slate-300">
        <b className="text-white">{galaxy.name}</b> — {galaxy.flavor}.<br />
        This neighborhood's mix: {composition} (proof: every class beside every other class).
      </p>
      {jump && (
        <div className="mt-3 rounded-3xl border border-amber-300/40 bg-amber-500/10 p-4" role="status">
          <p className="text-sm font-black text-white">
            🌀 Portal preview: {CLASS_META[jump.cls].icon} {jump.name} — {jump.cls} planet · {jump.galaxy}
          </p>
          <p className="mt-1 text-xs text-slate-200">
            {jump.size} · {jump.citizens} citizens · core app/tool first, cast + quest + mini-game on top.
            Preview is free — exploration counts only when you confirm landing (allowance-aware;
            Multiverse + owner unlimited).
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Link href={CLASS_META[jump.cls].href} className="btn-primary inline-flex min-h-[48px] items-center px-4 text-sm font-bold">
              🚀 Land on {jump.name}
            </Link>
            <button type="button" onClick={surpriseJump} className="btn-ghost min-h-[48px] px-4 text-sm">🎲 Reroll portal</button>
            <button type="button" onClick={() => setJump(null)} className="btn-ghost min-h-[48px] px-4 text-sm">Stay here</button>
          </div>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Filter planets by class">
        {(["All", "App", "Movie", "Game", "TV", "Tool"] as const).map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}
            className={`min-h-[44px] rounded-full px-3 text-xs font-bold ${filter === f ? "bg-white text-black" : "border border-white/15 bg-white/5 text-slate-200"}`}>
            {f === "All" ? "🌌 All mixed" : `${CLASS_META[f].icon} ${f}`}
          </button>
        ))}
      </div>
      <div className="mt-3">
        <GalaxyCanvas nodes={planets.map((p) => ({
          name: p.name, cls: `${p.cls} planet`,
          hue: CLASS_META[p.cls].hue, href: CLASS_META[p.cls].href,
        }))} />
      </div>
      {/* Floating planet islands with portal rings */}
      <div className="relative mt-3 grid gap-2 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-[#070b2a] via-[#150a3a] to-black p-3 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((p, i) => (
          <Link key={`${p.name}-${i}`} href={CLASS_META[p.cls].href}
            className="group relative rounded-3xl border border-white/10 bg-white/5 p-3 transition hover:border-cyan-300/50">
            <span aria-hidden className="pointer-events-none absolute -right-3 -top-3 h-14 w-14 rounded-full border-2 border-dashed opacity-40 transition group-hover:rotate-45 motion-reduce:transition-none"
              style={{ borderColor: `hsl(${CLASS_META[p.cls].hue} 90% 70%)` }} />
            <span aria-hidden className="block h-10 w-10 rounded-full shadow-[0_0_24px_rgba(103,232,249,0.45)]"
              style={{ background: `radial-gradient(circle at 32% 30%, hsl(${CLASS_META[p.cls].hue} 95% 82%), hsl(${CLASS_META[p.cls].hue} 85% 45%) 55%, hsl(${CLASS_META[p.cls].hue} 80% 22%))` }} />
            <p className="mt-2 text-sm font-bold text-white">{CLASS_META[p.cls].icon} {p.name}</p>
            <p className="text-[11px] text-slate-300">
              <span className="rounded-full bg-white/10 px-1.5 py-0.5 font-bold">{p.cls} planet</span>{" "}
              {p.size} · {p.citizens} citizens · neighbors: mixed
            </p>
          </Link>
        ))}
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
        Sample journey: 🤖 Songforge App Planet → 🎬 Magic Pot World quest → 🎮 Magic Royale AI match →
        📺 Fameforge Heroes episode → 🛠️ Wonder Tools — one flight, five kinds of planet. Character
        rumors and Three Hidden Moons clues point across classes; daily mixed itineraries chain app → movie →
        game → TV. Original Magic of AI Multiverse virtual-world design: neon-cosmic map, floating islands, portal
        rings, flight lanes and HUD — no copied film designs, names or scenes. Reduced-motion respected;
        sign-in/pricing/legal stay plain and trustworthy.
      </p>
    </Card>
  );
}
