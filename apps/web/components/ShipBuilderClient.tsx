"use client";
/* Spaceship Builder + Flight (Dec 23, 2026 — James: build your own
 * spaceship, customize any way, fly to all planets).
 * COPYRIGHT-SAFE original design system: general sci-fi archetypes
 * (saucer, arrow fighter, ring ship...) with huge combinatorial
 * variety — never exact film/franchise ship designs, names, logos
 * or insignia. Ship names moderated for trademark terms. Procedural
 * SVG preview, garage of saved ships, steer/collect flight mini-
 * game, docking records planet allowance (distinct once, revisits
 * free, owner unlimited/0). Cosmetics/upgrades earned or optional
 * credits — no pay-to-win, no owner spend. */
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import { godPost } from "@/lib/god";
import AvatarMovementStage from "@/components/AvatarMovementStage";
import { flagshipScene } from "@/lib/fineDetailV31";

const IN = "w-full rounded-lg bg-black/40 px-3 py-2 text-slate-100 outline-none ring-1 ring-white/10 focus:ring-violet-500";
const BTN = "rounded-lg bg-violet-600 px-4 py-2 font-semibold text-white disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-violet-300";
const GHOST = "rounded-lg bg-white/10 px-3 py-1.5 text-sm text-white hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-violet-300";

const HULLS = ["Saucer Disc", "Arrow Fighter", "Ring Ship", "Cathedral Cruiser", "Crystal Shard", "Dragon-Wing", "Organic Seed", "Steampunk Brass", "Neon Racer", "Royal Yacht", "Explorer Frigate", "Colony Ark"];
const NOSES = ["Bubble Cockpit", "Spear Nose", "Twin Pods", "Crown Bridge", "Needle Probe", "Whale Brow", "Lantern Dome", "Blade Fin"];
const WINGS = ["Swept Wings", "Ring Halo", "Solar Sails", "Dragon Wings", "Fin Trio", "Orbit Hoops", "Crystal Petals", "Brass Propellers", "Neon Blades", "No Wings (sleek)"];
const ENGINES = ["Twin Ion Trails", "Aurora Drive", "Crystal Core", "Brass Boilers", "Star Sails", "Gravity Rings", "Comet Jets", "Silent Glow"];
const MATERIALS = ["Pearl White", "Midnight Violet", "Solar Gold", "Crystal Prism", "Brass & Leather", "Neon Circuit", "Forest Spirit Wood", "Ocean Pearl"];
const DECALS = ["Star Emblem", "Moonberry Mark", "Comet Stripe", "Aurora Swirl", "Quest Key Crest", "Plain (no decal)"];
const INTERIORS = ["Bridge + Lounge", "Workshop Bay", "Companion Quarters", "Trophy Wall", "Garden Dome", "Music Cabin"];
const DESTINATIONS = [
  { name: "Starquest Nexus (Center)", href: "/starquest", planetId: "magic-game:starquest-nexus" },
  { name: "Nebula Songforge", href: "/music", planetId: "studio:music" },
  { name: "Starframe Cinema", href: "/videos", planetId: "studio:videos" },
  { name: "Heartlight Haven", href: "/haven", planetId: "studio:haven" },
  { name: "Mirrorforge Planets", href: "/mirrorforge", planetId: "studio:mirrorforge" },
  { name: "Tool Multiverse", href: "/tools", planetId: "studio:tools" },
  { name: "Orbit Life", href: "/orbit-life", planetId: "studio:orbit-life" },
  { name: "My Realm", href: "/my-realm", planetId: "studio:my-realm" },
];
const BLOCKED_NAME_WORDS = ["enterprise", "millennium", "falcon", "x-wing", "xwing", "tie fighter", "star destroyer", "death star", "galactica", "serenity", "nostromo", "tardis", "voyager", "defiant", "discovery one", "hal 9000"];
export const SHIP_COMBINATIONS =
  HULLS.length * NOSES.length * WINGS.length * ENGINES.length * MATERIALS.length * DECALS.length * INTERIORS.length * 24 * 24;
// hulls×noses×wings×engines×materials×decals×interiors×hull-color×glow-color

interface Ship {
  name: string; hull: string; nose: string; wings: string; engine: string;
  material: string; decal: string; interior: string; color: string; glow: string;
  crew: { pilot: string; engineer: string; navigator: string; storyteller: string };
}
const DEFAULT_SHIP: Ship = {
  name: "Moonberry Voyager", hull: HULLS[1], nose: NOSES[0], wings: WINGS[0], engine: ENGINES[0],
  material: MATERIALS[1], decal: DECALS[0], interior: INTERIORS[0], color: "#7c3aed", glow: "#f59e0b",
  crew: { pilot: "Your Avatar", engineer: "Companion", navigator: "Planet Guide", storyteller: "Your avatar assistant (guide)" },
};

function ShipSvg({ ship, angle }: { ship: Ship; angle: number }) {
  const skew = Math.sin((angle * Math.PI) / 180) * 14;
  const saucer = ship.hull.includes("Saucer");
  const ring = ship.hull.includes("Ring") || ship.wings.includes("Ring") || ship.wings.includes("Hoops");
  const dragon = ship.hull.includes("Dragon") || ship.wings.includes("Dragon");
  return (
    <svg viewBox="0 0 360 220" className="w-full" role="img" aria-label={`${ship.name}, ${ship.hull} spaceship preview`}>
      <defs>
        <linearGradient id="hullGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
          <stop offset="35%" stopColor={ship.color} />
          <stop offset="100%" stopColor="#0f0a2e" />
        </linearGradient>
        <radialGradient id="glowGrad"><stop offset="0%" stopColor={ship.glow} /><stop offset="100%" stopColor="transparent" /></radialGradient>
      </defs>
      {Array.from({ length: 40 }, (_, i) => (
        <circle key={i} cx={(i * 83) % 360} cy={(i * 47) % 220} r={i % 5 === 0 ? 2 : 1} fill="#fff" opacity={0.35 + (i % 6) / 12} />
      ))}
      <g transform={`translate(${skew} 0)`}>
        {/* engine trails */}
        <path d="M70 118 L8 104 L34 118 L8 132 Z" fill="url(#glowGrad)" opacity="0.9" />
        <path d="M78 132 L24 128 L44 140 L24 150 Z" fill="url(#glowGrad)" opacity="0.7" />
        {/* wings */}
        {dragon ? (
          <>
            <path d="M150 96 Q90 30 40 44 Q92 66 104 104 Z" fill={ship.color} opacity="0.85" />
            <path d="M160 140 Q104 196 52 186 Q104 166 112 132 Z" fill={ship.color} opacity="0.7" />
          </>
        ) : ship.wings.includes("Sails") ? (
          <path d="M150 60 L150 176 L96 118 Z" fill="#e0f2fe" opacity="0.55" />
        ) : !ship.wings.includes("No Wings") ? (
          <>
            <path d="M170 100 L96 52 L128 108 Z" fill={ship.color} opacity="0.9" />
            <path d="M170 138 L96 186 L128 130 Z" fill={ship.color} opacity="0.75" />
          </>
        ) : null}
        {ring && <ellipse cx="185" cy="118" rx="118" ry="34" fill="none" stroke={ship.glow} strokeWidth="7" opacity="0.9" transform="rotate(-8 185 118)" />}
        {/* hull */}
        {saucer ? (
          <>
            <ellipse cx="190" cy="118" rx="118" ry="34" fill="url(#hullGrad)" />
            <ellipse cx="190" cy="96" rx="52" ry="26" fill="url(#hullGrad)" />
          </>
        ) : ship.hull.includes("Crystal") ? (
          <path d="M70 118 L190 66 L330 118 L190 170 Z" fill="url(#hullGrad)" />
        ) : ship.hull.includes("Cathedral") ? (
          <path d="M72 140 L120 78 L150 104 L185 58 L220 104 L252 78 L306 118 L252 150 L110 152 Z" fill="url(#hullGrad)" />
        ) : (
          <path d="M66 118 Q150 76 250 92 L336 118 L250 144 Q150 160 66 118 Z" fill="url(#hullGrad)" />
        )}
        {/* cockpit */}
        <ellipse cx={ship.nose.includes("Twin") ? 238 : 252} cy="106" rx="30" ry="15" fill="#bae6fd" opacity="0.95" />
        {ship.nose.includes("Twin") && <ellipse cx="208" cy="100" rx="18" ry="11" fill="#bae6fd" opacity="0.9" />}
        {/* windows + lights */}
        {[130, 160, 190, 220].map((x) => <circle key={x} cx={x} cy="126" r="4" fill={ship.glow} />)}
        <circle cx="322" cy="118" r="5" fill={ship.glow} />
        {/* decal */}
        <text x="168" y="112" fontSize="22" textAnchor="middle">
          {ship.decal.includes("Star") ? "⭐" : ship.decal.includes("Moonberry") ? "🫐" : ship.decal.includes("Comet") ? "☄️" : ship.decal.includes("Aurora") ? "🌈" : ship.decal.includes("Key") ? "🗝️" : ""}
        </text>
      </g>
      <text x="180" y="208" fontSize="13" fill="#e2e8f0" textAnchor="middle">{ship.name} · {ship.hull} · {ship.material}</text>
    </svg>
  );
}

export default function ShipBuilderClient() {
  const [ship, setShip] = useState<Ship>(DEFAULT_SHIP);
  const [garage, setGarage] = useState<Ship[]>([]);
  const [angle, setAngle] = useState(0);
  const [msg, setMsg] = useState("");
  const [dest, setDest] = useState(DESTINATIONS[1]);
  const [flying, setFlying] = useState(false);
  const [flight, setFlight] = useState({ lane: 1, tick: 0, stars: 0 });
  const flightRef = useRef(flight);
  flightRef.current = flight;

  useEffect(() => {
    try {
      const raw = localStorage.getItem("magic-ship-garage");
      if (raw) {
        const parsed = JSON.parse(raw) as { ship: Ship; garage: Ship[] };
        setShip({ ...DEFAULT_SHIP, ...parsed.ship, crew: { ...DEFAULT_SHIP.crew, ...parsed.ship.crew } });
        setGarage(parsed.garage || []);
      }
    } catch { /* fresh shipyard */ }
  }, []);
  const saveAll = (nextShip: Ship, nextGarage: Ship[]) => {
    setShip(nextShip); setGarage(nextGarage);
    try { localStorage.setItem("magic-ship-garage", JSON.stringify({ ship: nextShip, garage: nextGarage })); } catch { /* ignore */ }
  };
  const nameBlocked = useMemo(
    () => BLOCKED_NAME_WORDS.find((w) => ship.name.toLowerCase().includes(w)),
    [ship.name]);

  const randomize = () => {
    const pick = <T,>(arr: readonly T[]) => arr[Math.floor(Math.random() * arr.length)];
    const colors = ["#7c3aed", "#db2777", "#0891b2", "#d97706", "#059669", "#dc2626", "#2563eb", "#9333ea"];
    saveAll({
      ...ship, hull: pick(HULLS), nose: pick(NOSES), wings: pick(WINGS), engine: pick(ENGINES),
      material: pick(MATERIALS), decal: pick(DECALS), interior: pick(INTERIORS),
      color: pick(colors), glow: pick(colors),
    }, garage);
    setMsg("🎲 Random original design rolled from the shipyard parts wall.");
  };
  const preset = (kind: string) => {
    const presets: Record<string, Partial<Ship>> = {
      "Sleek Fighter": { hull: "Arrow Fighter", nose: "Spear Nose", wings: "Swept Wings", engine: "Twin Ion Trails", material: "Neon Circuit", color: "#0891b2", glow: "#22d3ee" },
      "Classic Saucer": { hull: "Saucer Disc", nose: "Bubble Cockpit", wings: "No Wings (sleek)", engine: "Silent Glow", material: "Pearl White", color: "#94a3b8", glow: "#facc15" },
      "Royal Cruiser": { hull: "Cathedral Cruiser", nose: "Crown Bridge", wings: "Ring Halo", engine: "Gravity Rings", material: "Solar Gold", color: "#b45309", glow: "#fde68a" },
      "Dragon Voyager": { hull: "Dragon-Wing", nose: "Whale Brow", wings: "Dragon Wings", engine: "Aurora Drive", material: "Forest Spirit Wood", color: "#059669", glow: "#a7f3d0" },
      "Crystal Ark": { hull: "Crystal Shard", nose: "Lantern Dome", wings: "Crystal Petals", engine: "Crystal Core", material: "Crystal Prism", color: "#9333ea", glow: "#f0abfc" },
    };
    saveAll({ ...ship, ...presets[kind] }, garage);
    setMsg(`✨ Preset applied: ${kind} — an original archetype vibe, then make it yours.`);
  };

  useEffect(() => {
    if (!flying) return;
    const id = setInterval(() => {
      const f = flightRef.current;
      const tick = f.tick + 1;
      const starLane = (tick * 5 + 1) % 3;
      const stars = f.stars + (starLane === f.lane ? 1 : 0);
      setFlight({ ...f, tick, stars });
      if (tick >= 24) {
        setFlying(false);
        godPost("tools/planet-explore", { planet_id: dest.planetId }, true).catch(() => {});
        setMsg(`🛬 Docked at ${dest.name} aboard ${ship.name}! Collected ${stars} flight stars. New planets count once toward allowance; revisits free; owner/Multiverse all planets, owner 0 credits. Tap “Step onto planet” to enter.`);
        try {
          const u = new SpeechSynthesisUtterance(`Docking complete. Welcome to ${dest.name}, crew.`);
          window.speechSynthesis.speak(u);
        } catch { /* silent dock */ }
      }
    }, 420);
    return () => clearInterval(id);
  }, [flying, dest, ship.name]);

  const exportCard = () => {
    const text = `🚀 ${ship.name}\nHull: ${ship.hull} · Nose: ${ship.nose} · Wings: ${ship.wings}\nEngine: ${ship.engine} · Material: ${ship.material} · Decal: ${ship.decal}\nInterior: ${ship.interior}\nCrew — Pilot: ${ship.crew.pilot} · Engineer: ${ship.crew.engineer} · Navigator: ${ship.crew.navigator} · Storyteller: ${ship.crew.storyteller}\nBuilt in Magic of AI Multiverse Starquest Nexus shipyard. Original design.`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    a.download = `${ship.name.replace(/\s+/g, "-").toLowerCase()}-ship-card.txt`;
    a.click();
    setMsg("📇 Ship card exported. Publish designs in Marketplace Plaza under creator 90/10.");
  };

  const select = (label: string, key: keyof Ship, options: string[]) => (
    <label className="text-sm text-slate-300">{label}
      <select className={IN} value={ship[key] as string}
        onChange={(e) => saveAll({ ...ship, [key]: e.target.value }, garage)}>
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
    </label>
  );

  return (
    <Card className="p-5">
      <p className="text-xs uppercase tracking-widest text-amber-300">Shipyard Planet · build & fly your own spaceship</p>
      <h2 className="mt-1 text-2xl font-bold text-white">🛸 Spaceship Builder — {SHIP_COMBINATIONS.toLocaleString()} original combinations</h2>
      <p className="mt-2 text-slate-300">
        Design any vibe — saucer, sleek fighter, ring ship, cathedral cruiser, dragon-wing, crystal ark —
        from original Magic of AI Multiverse parts. Inspired by general sci-fi archetypes only: never exact movie
        ship designs, names, logos or insignia, so your ship is truly yours (and sellable 90/10).
        Then board with avatar + companion + crew and fly to every planet.
      </p>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl bg-gradient-to-br from-violet-950/80 to-black/70 p-3 ring-1 ring-violet-400/30">
          <ShipSvg ship={ship} angle={angle} />
          <label className="mt-1 block text-sm text-slate-300">Rotate preview {angle}°
            <input type="range" min="-40" max="40" value={angle} className="w-full" onChange={(e) => setAngle(Number(e.target.value))} />
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            {["Sleek Fighter", "Classic Saucer", "Royal Cruiser", "Dragon Voyager", "Crystal Ark"].map((p) => (
              <button key={p} className={GHOST} onClick={() => preset(p)}>{p}</button>
            ))}
            <button className={GHOST} onClick={randomize}>🎲 Randomize</button>
            <button className={GHOST} onClick={exportCard}>📇 Export ship card</button>
          </div>
          <p className="mt-2 text-xs text-slate-400">Interior: {ship.interior} · bridge crew talk speech-to-speech in Open Universe group talk. CGI flyby: play the Movie Studio cutscene above, then trailer portal.</p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-sm text-slate-300 sm:col-span-2">Ship name & registry
            <input className={IN} value={ship.name} onChange={(e) => saveAll({ ...ship, name: e.target.value }, garage)} />
          </label>
          {nameBlocked && <p className="text-sm text-rose-300 sm:col-span-2">⚠️ “{nameBlocked}” is a famous franchise ship name — pick an original name so your design stays yours and sellable.</p>}
          {select("Hull archetype", "hull", HULLS)}
          {select("Nose / cockpit", "nose", NOSES)}
          {select("Wings / fins / rings", "wings", WINGS)}
          {select("Engines / trails", "engine", ENGINES)}
          {select("Material", "material", MATERIALS)}
          {select("Decal / emblem (original)", "decal", DECALS)}
          {select("Interior rooms", "interior", INTERIORS)}
          <label className="text-sm text-slate-300">Hull color
            <input type="color" className="h-10 w-full rounded-lg bg-black/40 ring-1 ring-white/10" value={ship.color}
              onChange={(e) => saveAll({ ...ship, color: e.target.value }, garage)} /></label>
          <label className="text-sm text-slate-300">Glow / engine color
            <input type="color" className="h-10 w-full rounded-lg bg-black/40 ring-1 ring-white/10" value={ship.glow}
              onChange={(e) => saveAll({ ...ship, glow: e.target.value }, garage)} /></label>
          {(["pilot", "engineer", "navigator", "storyteller"] as const).map((role) => (
            <label key={role} className="text-sm capitalize text-slate-300">Crew · {role}
              <input className={IN} value={ship.crew[role]}
                onChange={(e) => saveAll({ ...ship, crew: { ...ship.crew, [role]: e.target.value } }, garage)} /></label>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button className={BTN} disabled={!!nameBlocked || !ship.name.trim()}
          onClick={() => {
            const next = [...garage.filter((g) => g.name !== ship.name), ship].slice(-12);
            saveAll(ship, next);
            setMsg(`💾 ${ship.name} saved to your garage (${next.length} ship${next.length === 1 ? "" : "s"}). Showcase or sell designs 90/10 in Marketplace Plaza.`);
          }}>💾 Save to garage</button>
        {garage.map((g) => (
          <button key={g.name} className={GHOST} onClick={() => { saveAll(g, garage); setMsg(`🛸 Boarded ${g.name} (${g.hull}).`); }}>
            {g.name}
          </button>
        ))}
        <Link className={GHOST} href="/create">🏪 Publish design (creator 90/10)</Link>
      </div>

      <div className="mt-5 rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
        <h3 className="font-bold text-white">🚀 Fly to a planet</h3>
        <p className="text-sm text-slate-300">Pick a destination, launch, steer lanes to collect flight stars (optional — fast-travel anytime). Docking steps you onto the planet.</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <select className="rounded-lg bg-black/40 px-3 py-2 text-slate-100 ring-1 ring-white/10" value={dest.name}
            onChange={(e) => setDest(DESTINATIONS.find((d) => d.name === e.target.value) || DESTINATIONS[0])} aria-label="Flight destination">
            {DESTINATIONS.map((d) => <option key={d.href}>{d.name}</option>)}
          </select>
          <button className={BTN} disabled={flying || !!nameBlocked}
            onClick={() => { setFlight({ lane: 1, tick: 0, stars: 0 }); setFlying(true); setMsg(`🚀 ${ship.name} launching to ${dest.name} — crew aboard: ${ship.crew.pilot}, ${ship.crew.engineer}, ${ship.crew.navigator}.`); }}>
            {flying ? `Flying… ${flight.tick}/24 · ⭐${flight.stars}` : "🚀 Launch"}
          </button>
          <button className={GHOST} onClick={() => {
            godPost("tools/planet-explore", { planet_id: dest.planetId }, true).catch(() => {});
            setMsg(`🌀 Fast-traveled to ${dest.name}. Revisits free; new planets count once.`);
          }}>🌀 Fast-travel (skip flight)</button>
          <Link className={GHOST} href={dest.href}>🛬 Step onto planet: {dest.name}</Link>
        </div>
        <div className="mx-auto mt-3 grid max-w-xs grid-cols-3 gap-1" aria-label="Flight lanes">
          {[0, 1, 2].map((row) => [0, 1, 2].map((lane) => {
            const starHere = flying && row === 0 && lane === ((flight.tick * 5 + 1) % 3);
            const shipHere = row === 2 && lane === flight.lane;
            return (
              <div key={`${row}-${lane}`} className={`flex h-11 items-center justify-center rounded-lg text-xl ${shipHere ? "bg-violet-600/60 ring-2 ring-violet-300" : "bg-black/40"}`}>
                {shipHere ? "🛸" : starHere ? "⭐" : row === 0 ? "☄️" : ""}
              </div>
            );
          }))}
        </div>
        <div className="mt-2 flex justify-center gap-2">
          <button className={GHOST} onClick={() => setFlight({ ...flight, lane: Math.max(0, flight.lane - 1) })}>⬅️ Steer left</button>
          <button className={GHOST} onClick={() => setFlight({ ...flight, lane: Math.min(2, flight.lane + 1) })}>Steer right ➡️</button>
        </div>
        <p className="mt-2 text-xs text-slate-400">Upgrades (speed, cargo, rooms, effects) earn through quests/stars; optional credit cosmetics only, confirmed before spend, owner free. Ship quests: delivery, rescue, exploration and races join the quest catalog seeds.</p>
      </div>
      {msg && <p className="mt-3 rounded-lg bg-violet-600/20 px-3 py-2 text-sm text-violet-100" role="status">{msg}</p>}
      <AvatarMovementStage scene={flagshipScene("ship-dock")} />
    </Card>
  );
}
