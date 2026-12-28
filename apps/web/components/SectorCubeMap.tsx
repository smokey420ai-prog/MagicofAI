"use client";

/* v45 Part B — Sector Cube Map.
 * Zoom from this planet out to its system, galaxy and the whole
 * Multiverse. Each level is a field of isometric SVG sector cubes
 * seeded by planet id, with a seeded zone badge per sector
 * (Safe / Danger / Magic / Tech). Pure SVG + buttons: no new
 * dependencies, light enough to lazy-load below the fold.
 * Scale copy is exact: 1,000,153 base planets (plus only planets
 * James personally publishes). */
import { useMemo, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";

export interface SectorMapPlanet {
  id: string;
  name: string;
  hue?: number;
  genre?: string;
  districts?: string[];
}

type Zoom = "planet" | "system" | "galaxy" | "multiverse";
type Zone = "Safe" | "Danger" | "Magic" | "Tech";

const ZOOMS: { id: Zoom; label: string; blurb: string }[] = [
  { id: "planet", label: "🪐 Planet", blurb: "Districts on this planet" },
  { id: "system", label: "☀️ System", blurb: "Neighboring planets in this system" },
  { id: "galaxy", label: "🌌 Galaxy", blurb: "Star sectors across the galaxy" },
  { id: "multiverse", label: "♾️ Multiverse", blurb: "Galaxy sectors of the whole Multiverse" },
];
const ZONE_STYLE: Record<Zone, string> = {
  Safe: "bg-emerald-500/25 text-emerald-100",
  Danger: "bg-red-500/25 text-red-100",
  Magic: "bg-fuchsia-500/25 text-fuchsia-100",
  Tech: "bg-cyan-500/25 text-cyan-100",
};
const ZONES: Zone[] = ["Safe", "Danger", "Magic", "Tech"];
const NAME_A = ["Star", "Moon", "Comet", "Aurora", "Ember", "Velvet", "Crystal",
  "Echo", "Solar", "Mist", "Onyx", "Lumen"];
const NAME_B = ["reach", "haven", "spire", "drift", "garden", "forge", "tide",
  "veil", "harbor", "crown", "song", "gate"];

function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed: number) {
  let a = seed || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Sector {
  id: string; name: string; zone: Zone; hue: number;
  col: number; row: number; height: number; home?: boolean;
}

function sectorsFor(planet: SectorMapPlanet, zoom: Zoom): Sector[] {
  const rand = rng(hashSeed(`${planet.id}:${zoom}`));
  const cols = zoom === "planet" ? 4 : zoom === "system" ? 5 : 6;
  const rows = zoom === "planet" ? 3 : 4;
  const districts = planet.districts?.length ? planet.districts : [];
  const out: Sector[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const i = row * cols + col;
      const home = zoom === "planet"
        ? i === Math.floor(cols * rows / 2)
        : zoom === "system" && i === Math.floor(cols * rows / 2);
      const name = home
        ? (zoom === "planet" ? `${planet.name} · you are here` : planet.name)
        : zoom === "planet" && districts[i % Math.max(1, districts.length)]
          ? districts[i % districts.length]
          : `${NAME_A[Math.floor(rand() * NAME_A.length)]}${NAME_B[Math.floor(rand() * NAME_B.length)]} ${
              zoom === "multiverse" ? "Galaxy" : zoom === "galaxy" ? "Sector" : zoom === "system" ? "World" : "District"}`;
      out.push({
        id: `${zoom}-${i}`, name, home,
        zone: home ? "Safe" : ZONES[Math.floor(rand() * ZONES.length)],
        hue: Math.floor(((planet.hue ?? 270) + rand() * 160 - 80 + 360) % 360),
        col, row, height: 14 + rand() * 30,
      });
    }
  }
  return out;
}

/* One isometric cube: top / left / right faces as SVG polygons. */
function Cube({ s, selected, onSelect }: {
  s: Sector; selected: boolean; onSelect: (s: Sector) => void;
}) {
  const w = 34; const d = 17; // half-width, iso depth
  const cx = 70 + (s.col - s.row) * (w + 4);
  const cy = 46 + (s.col + s.row) * (d + 2) - s.height;
  const top = `${cx},${cy - d} ${cx + w},${cy} ${cx},${cy + d} ${cx - w},${cy}`;
  const left = `${cx - w},${cy} ${cx},${cy + d} ${cx},${cy + d + s.height} ${cx - w},${cy + s.height}`;
  const right = `${cx + w},${cy} ${cx},${cy + d} ${cx},${cy + d + s.height} ${cx + w},${cy + s.height}`;
  const ring = selected || s.home ? "#f0abfc" : "rgba(255,255,255,0.18)";
  return (
    <g role="button" tabIndex={0} aria-label={`${s.name}, ${s.zone} zone${s.home ? ", you are here" : ""}`}
      className="cursor-pointer focus:outline-none"
      onClick={() => onSelect(s)}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(s); } }}>
      <polygon points={left} fill={`hsl(${s.hue} 55% 30%)`} stroke={ring} strokeWidth={selected || s.home ? 2.4 : 1} />
      <polygon points={right} fill={`hsl(${s.hue} 60% 40%)`} stroke={ring} strokeWidth={selected || s.home ? 2.4 : 1} />
      <polygon points={top} fill={`hsl(${s.hue} 75% ${selected ? 68 : 56}%)`} stroke={ring} strokeWidth={selected || s.home ? 2.4 : 1} />
      {s.home && (
        <text x={cx} y={cy - d - 8} textAnchor="middle" fontSize="15" aria-hidden>📍</text>
      )}
      <text x={cx} y={cy + d + s.height + 14} textAnchor="middle" fontSize="9.5"
        fill={selected ? "#fff" : "#cbd5e1"} fontWeight={selected ? 700 : 500}>
        {s.name.length > 18 ? `${s.name.slice(0, 17)}…` : s.name}
      </text>
    </g>
  );
}

export default function SectorCubeMap({ planet }: { planet: SectorMapPlanet }) {
  const [zoom, setZoom] = useState<Zoom>("planet");
  const sectors = useMemo(() => sectorsFor(planet, zoom), [planet, zoom]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = sectors.find((s) => s.id === selectedId)
    ?? sectors.find((s) => s.home) ?? sectors[0];
  const cols = Math.max(...sectors.map((s) => s.col)) + 1;
  const rows = Math.max(...sectors.map((s) => s.row)) + 1;
  const vbW = 140 + (cols + rows) * 38;
  const vbH = 110 + (cols + rows) * 20;

  return (
    <Card title="🧊 Sector Cube Map"
      sub={`Zoom out from ${planet.name}: planet → system → galaxy → Multiverse. One of exactly 1,000,153 base planets (plus only planets James personally publishes).`}>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Map zoom level">
        {ZOOMS.map((z) => (
          <button key={z.id} type="button" aria-pressed={zoom === z.id}
            onClick={() => { setZoom(z.id); setSelectedId(null); }}
            className={`min-h-[48px] rounded-full px-4 py-2 text-sm font-semibold text-white focus:outline-none focus:ring-2 focus:ring-cyan-300 ${
              zoom === z.id ? "bg-fuchsia-600" : "bg-white/10 hover:bg-white/20"}`}>
            {z.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-sm text-slate-300">
        {ZOOMS.find((z) => z.id === zoom)?.blurb}. Tap a cube sector to inspect its zone.
      </p>

      <div className="mt-3 overflow-x-auto rounded-3xl border border-white/10 bg-slate-950/50">
        <svg viewBox={`0 0 ${vbW} ${vbH}`} className="mx-auto block h-auto w-full max-w-2xl"
          role="group" aria-label={`${zoom} sector cube map for ${planet.name}`}>
          {[...sectors]
            .sort((a, b) => (a.col + a.row) - (b.col + b.row))
            .map((s) => (
              <Cube key={s.id} s={s} selected={selected?.id === s.id}
                onSelect={(sec) => setSelectedId(sec.id)} />
            ))}
        </svg>
      </div>

      {selected && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-white/5 p-3"
          role="status" aria-live="polite">
          <b className="text-white">{selected.name}</b>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${ZONE_STYLE[selected.zone]}`}>
            {selected.zone} zone
          </span>
          <span className="text-sm text-slate-300">
            {selected.zone === "Safe" && "Calm streets, friendly citizens, gentle quests."}
            {selected.zone === "Danger" && "Wild edges and tougher quests — checkpoints and free hints still apply, no pay-to-win."}
            {selected.zone === "Magic" && "Spell-rich sector: signature effects and moon-touched citizens."}
            {selected.zone === "Tech" && "Gadget-rich sector: tools, ships and robot crew nearby."}
          </span>
        </div>
      )}

      <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="All sectors at this zoom">
        {sectors.map((s) => (
          <li key={s.id}>
            <button type="button" onClick={() => setSelectedId(s.id)}
              aria-pressed={selected?.id === s.id}
              className={`min-h-[48px] rounded-full px-3 py-1.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-300 ${
                selected?.id === s.id ? "bg-fuchsia-600 text-white" : "bg-white/10 text-slate-200"}`}>
              {s.home ? "📍 " : ""}{s.name} · {s.zone}
            </button>
          </li>
        ))}
      </ul>

      <nav className="mt-4 flex flex-wrap gap-2 text-sm" aria-label="Travel from the sector map">
        <Link href="/planets" className="inline-flex min-h-[48px] items-center rounded-full bg-fuchsia-600 px-4 py-2 font-semibold text-white">
          🪐 All 1,000,153 base planets
        </Link>
        <Link href="/network" className="inline-flex min-h-[48px] items-center rounded-full bg-indigo-600 px-4 py-2 font-semibold text-white">
          🕸️ Multiverse Network
        </Link>
        <Link href="/starlight-hub" className="inline-flex min-h-[48px] items-center rounded-full bg-slate-700 px-4 py-2 font-semibold text-white">
          ✨ Starlight Hub
        </Link>
      </nav>
      <p className="mt-3 text-xs text-slate-400">
        Sector names and zone badges are seeded from this planet, so every one of the
        1,000,153 base planets charts its own neighborhood — browsing the map is free.
      </p>
    </Card>
  );
}
