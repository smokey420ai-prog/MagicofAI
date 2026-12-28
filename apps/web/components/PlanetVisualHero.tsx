"use client";
/* PlanetVisualHero (v28 Detail + Graphics, Dec 23, 2026).
 * Original generated SVG artwork for every planet: nebula sky,
 * seeded stars, continent planet with terminator shading, ring,
 * moons, portal ring, spaceship lanes, district lights and
 * weather — all from lib/planetVisuals genome, pure CPU SVG/CSS,
 * no GPU, no external assets, no copyrighted designs.
 * Motion: slow orbit/twinkle only; auto-paused for
 * prefers-reduced-motion, data-saver, or the pause button.
 * Labels toggle adds text callouts; aria-label + caption carry
 * the full description for screen readers. */
import { useEffect, useMemo, useState } from "react";
import {
  planetVisualGenome, seededStars,
  type PlanetVisualInput,
} from "@/lib/planetVisuals";
import {
  RENDER_TIERS, deviceSignals, hdDetailLines, pickRenderTier,
  renderHdPoster, resolutionLabel, type RenderTier,
} from "@/lib/hdDetail";
import { chargeLocalTool, localChargeNote } from "@/lib/localToolCharge";

function useMotionAllowed() {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const conn = (navigator as Navigator & {
      connection?: { saveData?: boolean };
    }).connection;
    const update = () => setAllowed(!mq.matches && !conn?.saveData);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);
  return allowed;
}

const LAND_FILL: Record<string, (g: ReturnType<typeof planetVisualGenome>) => string> = {
  land: (g) => g.palette.land,
  forest: (g) => g.palette.landAlt,
  desert: () => "hsl(42 80% 62%)",
  crystal: (g) => g.palette.glow,
  ice: () => "hsl(200 80% 88%)",
  lava: () => "hsl(14 92% 55%)",
  city: (g) => g.palette.accent,
};

export default function PlanetVisualHero({
  planet, compact = false,
}: {
  planet: PlanetVisualInput;
  compact?: boolean;
}) {
  const g = useMemo(() => planetVisualGenome(planet), [planet]);
  const stars = useMemo(
    () => seededStars(planet.id, compact ? 60 : g.starDensity),
    [planet.id, compact, g.starDensity]);
  const motionAllowed = useMotionAllowed();
  const [paused, setPaused] = useState(false);
  const [labels, setLabels] = useState(false);
  const [tier, setTier] = useState<RenderTier>(RENDER_TIERS[2]);
  const [hdNote, setHdNote] = useState("");
  const [hdBusy, setHdBusy] = useState(false);
  useEffect(() => { setTier(pickRenderTier(deviceSignals())); }, []);
  const hdLines = useMemo(() => hdDetailLines({
    name: planet.name ?? planet.id, biome: g.biome,
    paletteName: g.paletteName, weather: g.weather,
    architecture: g.architecture, flora: g.flora, fauna: g.fauna,
    fingerprint: g.fingerprint,
  }), [g, planet.id, planet.name]);

  async function exportHdPoster() {
    if (hdBusy) return;
    setHdBusy(true); setHdNote("");
    try {
      const canvas = document.createElement("canvas");
      const proof = renderHdPoster(canvas, {
        seed: planet.id, title: planet.name ?? planet.id,
        subtitle: `${g.biome} · ${g.paletteName} · Magic of AI Multiverse · ${canvas.width}×${canvas.height} render`,
        kind: "planet", palette: g.palette, tier,
      });
      if (!proof.width) { setHdNote(proof.label); return; }
      const charge = await chargeLocalTool("hd-poster-export");
      if (!charge.ok) { setHdNote(charge.error); return; }
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = `${planet.id}-${proof.width}x${proof.height}-hd-poster.png`;
      a.click();
      setHdNote(`✅ Measured ${proof.width}×${proof.height} PNG downloaded. ${proof.label} ${localChargeNote(charge.creditsCharged)}`);
    } finally { setHdBusy(false); }
  }
  const animate = motionAllowed && !paused;
  /* v45 cinematic LOD: compact cards + low/data-saver tiers render
     fewer seeded nodes; reduced-motion/data-saver already stop
     animation via useMotionAllowed. Static detail stays truthful:
     SVG is resolution-independent, 4K only on measured export. */
  const lodScale = compact ? 0.35 : Math.min(1.4, Math.max(0.35, tier.detailScale));
  const nightSide = /night|starlight|moonrise|dusk/.test(g.dayPhase);
  const dawnSide = /dawn|morning|afternoon/.test(g.dayPhase);
  const skyline = useMemo(
    () => seededStars(`${planet.id}|skyline`, Math.round(26 * lodScale) + 8),
    [planet.id, lodScale]);
  const crowd = useMemo(
    () => seededStars(`${planet.id}|crowd`, Math.round((nightSide ? 34 : 52) * lodScale) + 8),
    [planet.id, lodScale, nightSide]);
  const dust = useMemo(
    () => seededStars(`${planet.id}|dust`, Math.round(36 * lodScale) + 6),
    [planet.id, lodScale]);
  const uid = `pv-${g.fingerprint}`;
  const name = planet.name ?? planet.id;
  const description =
    `${name}: ${g.artStyle} generated artwork, ${g.paletteName} palette, ` +
    `${g.biome}, ${g.terrain}, ${g.weather}, ${g.dayPhase}, ` +
    `${g.moons.length} moon${g.moons.length > 1 ? "s" : ""}` +
    `${g.ring.present ? ", ringed planet" : ""}, ${g.architecture}, ` +
    `${g.flora}, ${g.fauna}. Visual fingerprint ${g.fingerprint}.`;

  return (
    <figure className="overflow-hidden rounded-3xl border border-white/10 bg-black/40">
      <div className="cinematic-letterbox depth-parallax">
      <svg viewBox="0 0 800 420" role="img" aria-label={description}
        className="block h-auto w-full">
        <defs>
          <radialGradient id={`${uid}-sky`} cx="50%" cy="38%" r="85%">
            <stop offset="0%" stopColor={g.palette.skyMid} />
            <stop offset="55%" stopColor={g.palette.skyDeep} />
            <stop offset="100%" stopColor="#02020a" />
          </radialGradient>
          <radialGradient id={`${uid}-planet`} cx="36%" cy="30%" r="80%">
            <stop offset="0%" stopColor={g.palette.glow} />
            <stop offset="38%" stopColor={g.palette.ocean} />
            <stop offset="78%" stopColor={g.palette.skyMid} />
            <stop offset="100%" stopColor={g.palette.skyDeep} />
          </radialGradient>
          <linearGradient id={`${uid}-term`} x1="0" y1="0" x2="1" y2="0.35">
            <stop offset="52%" stopColor="rgba(0,0,0,0)" />
            <stop offset="82%" stopColor="rgba(0,0,10,0.55)" />
            <stop offset="100%" stopColor="rgba(0,0,10,0.88)" />
          </linearGradient>
          <clipPath id={`${uid}-clip`}>
            <circle cx="400" cy="215" r="128" />
          </clipPath>
          {/* v45: atmosphere rim, day/night grade, cinematic vignette */}
          <linearGradient id={`${uid}-atmo`} x1="0" y1="0" x2="1" y2="0.6">
            <stop offset="0%" stopColor={g.palette.glow} stopOpacity="0.95" />
            <stop offset="55%" stopColor={g.palette.accent} stopOpacity="0.45" />
            <stop offset="100%" stopColor={g.palette.accent} stopOpacity="0.05" />
          </linearGradient>
          <radialGradient id={`${uid}-vig`} cx="50%" cy="46%" r="72%">
            <stop offset="62%" stopColor="rgba(0,0,10,0)" />
            <stop offset="100%" stopColor="rgba(0,0,12,0.62)" />
          </radialGradient>
          <linearGradient id={`${uid}-grade`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={nightSide ? "rgba(56,48,163,0.20)"
              : dawnSide ? "rgba(251,191,36,0.16)" : "rgba(125,211,252,0.10)"} />
            <stop offset="100%" stopColor={nightSide ? "rgba(2,0,24,0.34)"
              : "rgba(76,29,149,0.14)"} />
          </linearGradient>
        </defs>

        <rect width="800" height="420" fill={`url(#${uid}-sky)`} />
        <ellipse cx="190" cy="90" rx="230" ry="80" fill={g.palette.nebulaA} opacity="0.28" />
        <ellipse cx="640" cy="330" rx="260" ry="95" fill={g.palette.nebulaB} opacity="0.24" />
        <ellipse cx="660" cy="70" rx="150" ry="55" fill={g.palette.accent} opacity="0.14" />
        {/* v45 far parallax: distant sister worlds + horizon glow */}
        <circle cx="96" cy="308" r="34" fill={g.palette.skyMid} opacity="0.55" />
        <circle cx="96" cy="308" r="34" fill="none" stroke={g.palette.glow}
          strokeWidth="1.6" opacity="0.35" />
        <circle cx="724" cy="286" r="22" fill={g.palette.skyMid} opacity="0.5" />
        <ellipse cx="400" cy="428" rx="430" ry="54" fill={g.palette.nebulaA} opacity="0.22" />
        {dust.map((s, i) => (
          <circle key={`dust-${i}`} cx={s.x * 8} cy={s.y * 4.2}
            r={0.7 + s.s * 0.55} fill={i % 4 === 0 ? "#ffe9b8" : g.palette.glow}
            opacity={0.16 + s.o * 0.34}>
            {animate && i % 3 === 0 && (
              <animate attributeName="cy"
                values={`${s.y * 4.2};${s.y * 4.2 - 14}`}
                dur={`${7 + (i % 5)}s`} repeatCount="indefinite" />
            )}
          </circle>
        ))}

        {stars.map((s, i) => (
          <circle key={i} cx={s.x * 8} cy={s.y * 4.2} r={s.s}
            fill="#ffffff" opacity={s.o}>
            {animate && s.twinkle && (
              <animate attributeName="opacity"
                values={`${s.o};${Math.max(0.12, s.o - 0.45)};${s.o}`}
                dur={`${2.4 + (i % 5) * 0.7}s`} repeatCount="indefinite" />
            )}
          </circle>
        ))}

        {/* spaceship lanes */}
        {Array.from({ length: g.shipLaneCount }, (_, i) => (
          <g key={i} opacity="0.75">
            <path d={`M ${-20 + i * 30} ${330 - i * 46} Q 400 ${190 - i * 38} ${830 - i * 24} ${96 + i * 30}`}
              fill="none" stroke={g.palette.accent} strokeWidth="1.4"
              strokeDasharray="3 9" opacity="0.55" />
            <polygon points="0,-5 13,0 0,5 -4,0"
              fill={g.palette.glow}
              transform={`translate(${150 + i * 210} ${292 - i * 52}) rotate(${-18 + i * 9})`}>
              {animate && (
                <animateMotion dur={`${16 + i * 6}s`} repeatCount="indefinite"
                  path={`M ${-170 - i * 60} ${38 + i * 10} Q ${250 - i * 210} ${-102 + i * 14} ${680 - i * 234} ${-196 + i * 82}`} />
              )}
            </polygon>
          </g>
        ))}

        {/* ring behind planet */}
        {g.ring.present && (
          <ellipse cx="400" cy="215" rx="205" ry={34 + g.ring.width}
            fill="none"
            stroke={`hsl(${g.ring.hue} 85% ${g.ring.icy ? 82 : 64}%)`}
            strokeWidth={g.ring.width} opacity="0.5"
            transform={`rotate(${g.ring.tilt} 400 215)`} />
        )}

        {/* planet body */}
        <circle cx="400" cy="215" r="140" fill={g.palette.glow} opacity="0.16" />
        <circle cx="400" cy="215" r="128" fill={`url(#${uid}-planet)`}
          stroke={g.mood === "cartoon" ? "#0b0b18" : g.palette.glow}
          strokeWidth={g.outlineWeight} />
        <g clipPath={`url(#${uid}-clip)`}>
          {g.continents.map((c, i) => (
            <ellipse key={i}
              cx={272 + c.cx * 2.56} cy={87 + c.cy * 2.56}
              rx={c.rx * 2.1} ry={c.ry * 2.1}
              fill={LAND_FILL[c.kind](g)} opacity={c.kind === "city" ? 0.5 : 0.82}
              stroke={g.mood === "cartoon" ? "rgba(5,5,20,0.65)" : "none"}
              strokeWidth={g.mood === "cartoon" ? 2.4 : 0}
              transform={`rotate(${c.rotate} ${272 + c.cx * 2.56} ${87 + c.cy * 2.56})`} />
          ))}
          {/* district city lights on the night side (v45 denser,
              LOD-scaled, warm + accent clusters) */}
          {seededStars(`${planet.id}|lights`,
            Math.round((18 + g.cityLightDensity * (nightSide ? 110 : 70)) * lodScale))
            .map((s, i) => (
              <circle key={i} cx={400 + s.x * 1.15} cy={110 + s.y * 2.05}
                r={0.9 + s.s * 0.55}
                fill={i % 5 === 0 ? g.palette.accent : i % 3 === 0 ? "#fff3c4" : "#ffd98a"}
                opacity={0.5 + s.o * 0.5} />
            ))}
          {/* seeded cloud / weather bands drifting over the surface */}
          {seededStars(`${planet.id}|clouds`, Math.round(7 * lodScale) + 3)
            .map((s, i) => (
              <ellipse key={`cloud-${i}`}
                cx={300 + s.x * 2} cy={118 + s.y * 1.9}
                rx={34 + s.s * 30} ry={6 + s.s * 5}
                fill="#ffffff" opacity={g.weatherKind === "fog" ? 0.2 : 0.11}>
                {animate && (
                  <animate attributeName="cx"
                    values={`${300 + s.x * 2};${316 + s.x * 2};${300 + s.x * 2}`}
                    dur={`${18 + i * 3}s`} repeatCount="indefinite" />
                )}
              </ellipse>
            ))}
          <rect x="272" y="87" width="256" height="256" fill={`url(#${uid}-term)`} />
          {g.weatherKind === "fog" && (
            <>
              <ellipse cx="360" cy="300" rx="190" ry="34" fill="#cfd8ff" opacity="0.2" />
              <ellipse cx="470" cy="150" rx="170" ry="28" fill="#cfd8ff" opacity="0.15" />
            </>
          )}
          {g.mood === "cartoon" && seededStars(`${planet.id}|dots`, 42).map((s, i) => (
            <circle key={i} cx={285 + s.x * 2.3} cy={100 + s.y * 2.3} r="2.2"
              fill="#ffffff" opacity="0.2" />
          ))}
        </g>
        {/* v45 atmosphere rim-light + specular key light */}
        <circle cx="400" cy="215" r="129.5" fill="none"
          stroke={`url(#${uid}-atmo)`} strokeWidth="3.2" opacity="0.9" />
        <path d="M306 132 A128 128 0 0 1 402 87" fill="none"
          stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.55" />
        <ellipse cx="348" cy="142" rx="52" ry="30" fill="rgba(255,250,225,0.20)"
          transform="rotate(-24 348 142)" />
        {/* ring front arc */}
        {g.ring.present && (
          <path d="M 205 252 A 205 46 0 0 0 595 252"
            fill="none"
            stroke={`hsl(${g.ring.hue} 85% ${g.ring.icy ? 86 : 70}%)`}
            strokeWidth={g.ring.width} opacity="0.8" strokeLinecap="round"
            transform={`rotate(${g.ring.tilt} 400 215)`} />
        )}

        {/* moons */}
        {g.moons.map((m, i) => {
          const rad = (m.angle * Math.PI) / 180;
          const mx = 400 + Math.cos(rad) * 128 * m.orbit;
          const my = 215 + Math.sin(rad) * 74 * m.orbit;
          return (
            <g key={i}>
              <ellipse cx="400" cy="215" rx={128 * m.orbit} ry={74 * m.orbit}
                fill="none" stroke="#ffffff" strokeWidth="0.8"
                strokeDasharray="2 7" opacity="0.28" />
              <circle cx={mx} cy={my} r={m.size}
                fill={`hsl(${m.hue} 65% 78%)`} stroke="rgba(0,0,20,0.45)" />
              {m.cratered && (
                <>
                  <circle cx={mx - m.size * 0.3} cy={my - m.size * 0.2}
                    r={m.size * 0.22} fill="rgba(0,0,30,0.22)" />
                  <circle cx={mx + m.size * 0.35} cy={my + m.size * 0.3}
                    r={m.size * 0.16} fill="rgba(0,0,30,0.2)" />
                </>
              )}
              {labels && (
                <text x={mx} y={my - m.size - 6} textAnchor="middle"
                  fontSize="12" fill="#ffffff">{m.name}</text>
              )}
            </g>
          );
        })}

        {/* portal ring */}
        <g opacity="0.9">
          <circle cx="688" cy="118" r="34" fill="none"
            stroke={`hsl(${g.portalHue} 95% 72%)`} strokeWidth="4"
            strokeDasharray="10 7">
            {animate && (
              <animateTransform attributeName="transform" type="rotate"
                from="0 688 118" to="360 688 118" dur="26s"
                repeatCount="indefinite" />
            )}
          </circle>
          <circle cx="688" cy="118" r="22" fill={`hsl(${g.portalHue} 90% 60%)`} opacity="0.24" />
          <circle cx="688" cy="118" r="42" fill="none"
            stroke={`hsl(${g.portalHue} 95% 80%)`} strokeWidth="1.4"
            strokeDasharray="2 10" opacity="0.7">
            {animate && (
              <animateTransform attributeName="transform" type="rotate"
                from="360 688 118" to="0 688 118" dur="34s"
                repeatCount="indefinite" />
            )}
          </circle>
          <ellipse cx="688" cy="118" rx="13" ry="20"
            fill={`hsl(${g.portalHue} 95% 86%)`} opacity="0.35" />
          {labels && (
            <text x="688" y="168" textAnchor="middle" fontSize="12" fill="#ffffff">
              Portal ring
            </text>
          )}
        </g>

        {/* weather layer */}
        {(g.weatherKind === "rain" || g.weatherKind === "snow" ||
          g.weatherKind === "petals" || g.weatherKind === "embers") &&
          seededStars(`${planet.id}|weather`, compact ? 26 : 54).map((s, i) => (
            <circle key={i} cx={s.x * 8} cy={s.y * 4.2}
              r={g.weatherKind === "rain" ? 1.1 : 2 + s.s}
              fill={g.weatherKind === "embers" ? "#ffb36b"
                : g.weatherKind === "petals" ? "#ffc7e3" : "#eaf4ff"}
              opacity={0.35 + s.o * 0.5}>
              {animate && (
                <animate attributeName="cy"
                  values={`${s.y * 4.2};${s.y * 4.2 + (g.weatherKind === "embers" ? -26 : 30)}`}
                  dur={`${3 + (i % 4)}s`} repeatCount="indefinite" />
              )}
            </circle>
          ))}
        {g.weatherKind === "aurora" && (
          <path d="M0 84 Q 200 20 400 74 T 800 54 L800 0 L0 0 Z"
            fill={g.palette.accent} opacity="0.2" />
        )}
        {g.weatherKind === "meteors" && seededStars(`${planet.id}|meteor`, 7).map((s, i) => (
          <line key={i} x1={s.x * 8} y1={s.y * 2.4}
            x2={s.x * 8 - 42} y2={s.y * 2.4 + 24}
            stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.75" />
        ))}
        {/* v45 near parallax: foreground district skyline, lit
            windows, plaza crowd dots — seeded, LOD-scaled */}
        <path d="M0 420 L0 388 Q140 362 300 382 Q470 402 620 380 Q730 366 800 384 L800 420 Z"
          fill="rgba(3,3,18,0.88)" />
        {skyline.map((s, i) => {
          const bw = 14 + s.s * 16;
          const bh = 26 + s.o * (nightSide ? 74 : 58);
          const bx = (s.x / 100) * 780;
          const by = 420 - bh;
          return (
            <g key={`b-${i}`} opacity="0.96">
              <rect x={bx} y={by} width={bw} height={bh} rx="3"
                fill={i % 4 === 0 ? g.palette.skyMid : "rgba(8,8,30,0.94)"}
                stroke={g.palette.accent} strokeWidth="0.7" strokeOpacity="0.4" />
              {s.twinkle && (
                <polygon points={`${bx},${by} ${bx + bw / 2},${by - 13} ${bx + bw},${by}`}
                  fill={g.palette.accent} opacity="0.75" />
              )}
              {[0.28, 0.52, 0.76].map((f, j) => (
                <rect key={j} x={bx + bw * (0.22 + (j % 2) * 0.36)}
                  y={by + bh * f} width="3.2" height="4.4" rx="1"
                  fill={nightSide || j === 1 ? "#ffd98a" : "#bfe9ff"}
                  opacity={0.45 + s.o * 0.5} />
              ))}
              <circle cx={bx + bw / 2} cy={by - 3} r="1.8"
                fill={g.palette.glow} opacity="0.9" />
            </g>
          );
        })}
        {crowd.map((s, i) => {
          const cx = 26 + (s.x / 100) * 748;
          const cy = 398 + s.y * 0.18;
          return (
            <g key={`c-${i}`} opacity={0.75 + s.o * 0.25}>
              <circle cx={cx} cy={cy - 4.6} r={1.7 + s.s * 0.5}
                fill={i % 4 === 0 ? "#ffe9c9" : g.palette.glow} />
              <ellipse cx={cx} cy={cy} rx={2.4 + s.s * 0.6} ry="3.4"
                fill={i % 3 === 0 ? g.palette.accent : "rgba(16,14,44,0.95)"} />
            </g>
          );
        })}
        {/* day/night grade + vignette over the whole frame */}
        <rect width="800" height="420" fill={`url(#${uid}-grade)`} pointerEvents="none" />
        <rect width="800" height="420" fill={`url(#${uid}-vig)`} pointerEvents="none" />
        {labels && (
          <text x="400" y="392" textAnchor="middle" fontSize="15"
            fontWeight="700" fill="#ffffff">
            {name} · {g.biome}
          </text>
        )}
      </svg>
      </div>
      <figcaption className="space-y-2 p-3 text-xs text-slate-300">
        <span className="flex flex-wrap gap-1.5">
          {[g.paletteName, g.artStyle, g.biome, g.weather, g.dayPhase,
            g.festival, `visual ${g.fingerprint}`].map((chip) => (
            <span key={chip} className="rounded-full bg-white/10 px-2 py-0.5">{chip}</span>
          ))}
        </span>
        {!compact && (
          <span className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setPaused((p) => !p)}
              aria-pressed={paused}
              className="min-h-[44px] rounded-full border border-white/20 px-3 font-semibold text-white">
              {paused ? "▶ Resume motion" : "⏸ Pause motion"}
            </button>
            <button type="button" onClick={() => setLabels((p) => !p)}
              aria-pressed={labels}
              className="min-h-[44px] rounded-full border border-white/20 px-3 font-semibold text-white">
              {labels ? "Hide labels" : "Show labels"}
            </button>
            <span>
              Original generated artwork · {resolutionLabel("resolution-independent")} ·
              CPU SVG · no GPU · reduced-motion and data-saver respected ·
              preview free, actions cost credits shown first (owner free).
            </span>
            <label className="flex min-h-[44px] items-center gap-2 font-semibold text-white">
              4K HD detail render
              <select value={tier.id} aria-label="Poster render resolution"
                onChange={(e) => setTier(RENDER_TIERS.find((r) => r.id === e.target.value) ?? RENDER_TIERS[2])}
                className="min-h-[44px] rounded-full border border-white/20 bg-slate-800 px-3 text-sm text-white">
                {RENDER_TIERS.map((r) => (
                  <option key={r.id} value={r.id}>{r.label}</option>
                ))}
              </select>
            </label>
            <button type="button" onClick={exportHdPoster} disabled={hdBusy}
              className="min-h-[44px] rounded-full bg-fuchsia-600 px-3 font-semibold text-white disabled:opacity-60">
              {hdBusy ? "Rendering…" : `🖼️ Export ${tier.id === "2160" ? "4K " : ""}HD poster · 1 credit (owner free)`}
            </button>
            {hdNote ? <span role="status" aria-live="polite" className="text-amber-100">{hdNote}</span> : null}
            <details className="w-full">
              <summary className="min-h-[44px] cursor-pointer font-semibold text-white">
                ✨ 4K HD fine detail here
              </summary>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {hdLines.map((line) => <li key={line}>{line}</li>)}
                <li>Adaptive LOD: your device tier was picked from cores/memory/data-saver
                  (480/720/1080 on phones); 3840×2160 is an explicit export render, measured
                  before download. Native-4K badges belong only to verified 2160p Theater
                  sources/streams — posters and frame proofs never badge a film.</li>
              </ul>
            </details>
          </span>
        )}
      </figcaption>
    </figure>
  );
}

/* Compact orb for planet cards / registry rows. */
export function PlanetVisualOrb({ planet, size = 56 }: {
  planet: PlanetVisualInput; size?: number;
}) {
  const g = useMemo(() => planetVisualGenome(planet), [planet]);
  const uid = `orb-${g.fingerprint}`;
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img"
      aria-label={`${planet.name ?? planet.id}, ${g.biome}, ${g.paletteName} palette`}
      className="shrink-0">
      <defs>
        <radialGradient id={uid} cx="36%" cy="30%" r="80%">
          <stop offset="0%" stopColor={g.palette.glow} />
          <stop offset="45%" stopColor={g.palette.ocean} />
          <stop offset="100%" stopColor={g.palette.skyDeep} />
        </radialGradient>
        <clipPath id={`${uid}-c`}><circle cx="60" cy="60" r="42" /></clipPath>
      </defs>
      {g.ring.present && (
        <ellipse cx="60" cy="60" rx="56" ry="15" fill="none"
          stroke={`hsl(${g.ring.hue} 85% 74%)`} strokeWidth="4" opacity="0.65"
          transform={`rotate(${g.ring.tilt} 60 60)`} />
      )}
      <circle cx="60" cy="60" r="42" fill={`url(#${uid})`}
        stroke={g.mood === "cartoon" ? "#0b0b18" : g.palette.glow}
        strokeWidth={g.outlineWeight} />
      <g clipPath={`url(#${uid}-c)`}>
        {g.continents.slice(0, 5).map((c, i) => (
          <ellipse key={i} cx={18 + c.cx * 0.84} cy={18 + c.cy * 0.84}
            rx={c.rx * 0.8} ry={c.ry * 0.8}
            fill={LAND_FILL[c.kind](g)} opacity="0.85"
            transform={`rotate(${c.rotate} ${18 + c.cx * 0.84} ${18 + c.cy * 0.84})`} />
        ))}
        {/* v45 orb: night-side district lights + terminator shade */}
        {seededStars(`${planet.id}|orb-lights`, 16).map((s, i) => (
          <circle key={i} cx={62 + s.x * 0.36} cy={34 + s.y * 0.52}
            r="1.1" fill="#ffd98a" opacity={0.5 + s.o * 0.5} />
        ))}
        <ellipse cx="88" cy="62" rx="26" ry="44" fill="rgba(0,0,18,0.34)" />
        <ellipse cx="42" cy="38" rx="17" ry="10" fill="rgba(255,250,225,0.24)"
          transform="rotate(-24 42 38)" />
      </g>
      <path d="M30 32 A42 42 0 0 1 62 18" fill="none" stroke="#ffffff"
        strokeWidth="2.2" strokeLinecap="round" opacity="0.6" />
      <circle cx="60" cy="60" r="43.5" fill="none" stroke={g.palette.glow}
        strokeWidth="1.4" strokeDasharray="3 8" opacity="0.55" />
      {g.moons.slice(0, 2).map((m, i) => (
        <circle key={i} cx={i === 0 ? 104 : 14} cy={i === 0 ? 24 : 92}
          r={Math.max(3, m.size * 0.55)} fill={`hsl(${m.hue} 65% 80%)`} />
      ))}
    </svg>
  );
}
