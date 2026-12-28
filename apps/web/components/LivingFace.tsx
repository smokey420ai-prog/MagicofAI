"use client";
/* LivingFace (Dec 23, 2026): every avatar, companion, character,
 * citizen, Gody, Sovereign, hologram/robot face gets distinct
 * features + expressions matching personality/feelings, talking
 * lip-sync facial movement, and idle blink + breathe + gaze like a
 * human even when silent. CPU SVG, original designs, no likeness.
 *
 * LOD honesty: "full" animates everything (near characters),
 * "simple" keeps blink/breath/expression (mid crowd), "silhouette"
 * is a far-crowd shape. Faces wake when met — a billion citizens
 * are never claimed simultaneously animated. Ambient facial/idle
 * life is free; talking/actions keep shown-first credit costs.
 * Expression is also labelled in words for screen readers; reduced
 * motion freezes idle animation. No camera/biometric inference —
 * expression comes from personality, story context, and dialogue
 * text sentiment only. */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  EXPRESSIONS, Expression, FaceParams, blendParams, blinkFactor,
  breathFactor, faceFeatures, gazeDrift, seedHash, talkingMouth,
} from "@/lib/livingFace";

export default function LivingFace({
  seed, name, expression = "neutral", talkingText = "",
  size = 96, lod = "full", reducedMotion = false, showLabel = false,
  cinematic = true,
}: {
  seed: string; name: string; expression?: Expression;
  talkingText?: string; size?: number;
  lod?: "full" | "simple" | "silhouette";
  reducedMotion?: boolean; showLabel?: boolean;
  /* v45 additive: seeded rim-light / depth / signature glow ring.
     Defaults on so every character inherits it; opt out per call. */
  cinematic?: boolean;
}) {
  const f = useMemo(() => faceFeatures(seed), [seed]);
  const [now, setNow] = useState(0);
  const params = useRef<FaceParams>(EXPRESSIONS[expression]);
  const talkStart = useRef(0);

  useEffect(() => {
    if (talkingText) talkStart.current = performance.now();
  }, [talkingText]);

  useEffect(() => {
    if (reducedMotion || lod === "silhouette") return;
    let raf = 0; let last = 0;
    const loop = (t: number) => {
      if (t - last > 33) { last = t; setNow(t / 1000); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [reducedMotion, lod]);

  // Smooth expression transitions (blend toward target each frame).
  params.current = blendParams(params.current, EXPRESSIONS[expression],
    reducedMotion ? 1 : 0.18);
  const p = params.current;

  const blink = reducedMotion || lod === "silhouette" ? 1 : blinkFactor(seed, now);
  const breath = reducedMotion || lod === "silhouette" ? 0.5 : breathFactor(seed, now);
  const gaze = lod === "full" && !reducedMotion
    ? gazeDrift(seed, now) : { x: 0, y: 0 };
  const talkMs = Math.max(600, talkingText.length * 68);
  const talkProgress = talkingText
    ? Math.min(1, (performance.now() - talkStart.current) / talkMs) : 0;
  const talking = !!talkingText && talkProgress < 1;
  const mouth = talking
    ? talkingMouth(talkingText, talkProgress)
    : { width: 0.8, round: 0.2, open: p.mouthOpen, jaw: p.mouthOpen * 0.6 };

  const skin = `hsl(${f.skinHue} 72% 74%)`;
  const skinDeep = `hsl(${f.skinHue} 58% 52%)`;
  const hair = `hsl(${f.hairHue} 72% 42%)`;
  const iris = `hsl(${f.eyeHue} 85% 42%)`;
  const eyeOpen = Math.max(0.05, Math.min(1.2, p.eyeOpen * blink));
  const eyeH = 5.2 * eyeOpen * (f.eyeShape === "sleepy" ? 0.75 : 1);
  const pupilX = (p.gazeX + gaze.x) * 2.4;
  const pupilY = (p.gazeY + gaze.y) * 1.8;
  const mouthW = 13 * mouth.width;
  const mouthOpenPx = 1.5 + mouth.open * 9;
  const curve = p.mouthCurve * 6;
  const shoulderY = 104 - breath * 2.2;
  /* v45 cinematic grade, seeded per identity (deterministic):
     rim hue opposite-ish the hair, signature hue from the eyes,
     ring dash/phase unique to this character. CPU SVG only. */
  const rimHue = Math.floor((f.hairHue + 130 + seedHash(seed + ":rim") * 90) % 360);
  const sigHue = Math.floor((f.eyeHue + seedHash(seed + ":sig") * 70) % 360);
  const rim = `hsl(${rimHue} 95% 74%)`;
  const sig = `hsl(${sigHue} 95% 68%)`;
  const uid = `lf-${Math.floor(seedHash(seed + ":uid") * 1e9).toString(36)}`;
  const ringSpin = cinematic && lod === "full" && !reducedMotion
    ? (now * 7 + seedHash(seed + ":ring") * 360) % 360
    : seedHash(seed + ":ring") * 360;
  const label = `${name}: ${expression}${talking ? ", talking" : ""}, ` +
    `${f.hairStyle}, ${f.marking !== "none" ? f.marking + ", " : ""}` +
    `idle quirk ${f.idleQuirk}. Original living face.`;

  if (lod === "silhouette") {
    return (
      <svg width={size} height={size} viewBox="0 0 120 120" role="img"
        aria-label={`${name} (far crowd silhouette)`}>
        {cinematic && (
          <circle cx="60" cy="60" r="54" fill="none" stroke={sig}
            strokeWidth="1.6" strokeDasharray="3 9" opacity="0.45"
            transform={`rotate(${ringSpin} 60 60)`} />
        )}
        <circle cx="60" cy="46" r="26" fill={`hsl(${f.skinHue} 40% 30%)`} />
        <ellipse cx="60" cy="104" rx="34" ry="20" fill={`hsl(${f.hairHue} 45% 26%)`} />
        {cinematic && (
          <path d="M82 30 A26 26 0 0 1 84 62" fill="none" stroke={rim}
            strokeWidth="2.4" strokeLinecap="round" opacity="0.8" />
        )}
      </svg>
    );
  }

  return (
    <figure className="inline-flex flex-col items-center gap-1">
      <svg width={size} height={size} viewBox="0 0 120 120" role="img"
        aria-label={label}
        className={cinematic ? "rim-glow shrink-0" : "shrink-0"}
        style={cinematic
          ? ({ "--rim-glow-color": `hsl(${sigHue} 95% 62% / 0.5)` } as CSSProperties)
          : undefined}>
        {cinematic && (
          <defs>
            <radialGradient id={`${uid}-skin`} cx="36%" cy="28%" r="85%">
              <stop offset="0%" stopColor={`hsl(${f.skinHue} 80% 86%)`} />
              <stop offset="55%" stopColor={skin} />
              <stop offset="100%" stopColor={skinDeep} />
            </radialGradient>
            <linearGradient id={`${uid}-rim`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={rim} stopOpacity="0" />
              <stop offset="55%" stopColor={rim} />
              <stop offset="100%" stopColor={sig} />
            </linearGradient>
            <radialGradient id={`${uid}-aura`} cx="50%" cy="46%" r="55%">
              <stop offset="0%" stopColor={sig} stopOpacity="0.34" />
              <stop offset="70%" stopColor={rim} stopOpacity="0.12" />
              <stop offset="100%" stopColor={rim} stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`${uid}-cloth`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={`hsl(${f.hairHue} 62% 52%)`} />
              <stop offset="100%" stopColor={`hsl(${f.hairHue} 58% 24%)`} />
            </linearGradient>
            <clipPath id={`${uid}-face`}>
              <ellipse cx="60" cy="56" rx={27 * f.jawWidth} ry="31" />
            </clipPath>
          </defs>
        )}
        {cinematic && (
          <>
            <circle cx="60" cy="58" r="57" fill={`url(#${uid}-aura)`} />
            {/* signature glow ring: seeded dash, slow spin at full LOD,
                frozen under reduced-motion / simple LOD */}
            <circle cx="60" cy="60" r="55" fill="none" stroke={sig}
              strokeWidth="1.8" opacity="0.65" strokeLinecap="round"
              strokeDasharray={`${10 + seedHash(seed + ":dash") * 16} 7 3 9`}
              transform={`rotate(${ringSpin} 60 60)`} />
            <circle cx="60" cy="60" r="50.5" fill="none" stroke={rim}
              strokeWidth="0.9" opacity="0.35" strokeDasharray="2 11"
              transform={`rotate(${-ringSpin * 0.6} 60 60)`} />
            {[0, 1, 2].map((i) => {
              const a = seedHash(seed + `:spark${i}`) * Math.PI * 2
                + (lod === "full" && !reducedMotion ? now * 0.25 : 0);
              return (
                <circle key={i} cx={60 + Math.cos(a) * 55}
                  cy={60 + Math.sin(a) * 55} r={1.4 + i * 0.5}
                  fill={i === 1 ? rim : sig} opacity="0.9" />
              );
            })}
          </>
        )}
        {/* ground/contact shadow for depth */}
        {cinematic && (
          <ellipse cx="60" cy="116" rx="34" ry="4.5" fill="rgba(0,0,16,0.5)" />
        )}
        {/* shoulders / chest rising with breath */}
        <ellipse cx="60" cy={shoulderY + 14} rx="36" ry="20"
          fill={cinematic ? `url(#${uid}-cloth)` : `hsl(${f.hairHue} 55% 38%)`} />
        {cinematic && (
          <>
            {/* collar + seeded chest emblem */}
            <path d={`M42 ${shoulderY + 2} Q60 ${shoulderY + 16} 78 ${shoulderY + 2} L74 ${shoulderY - 2} Q60 ${shoulderY + 9} 46 ${shoulderY - 2} Z`}
              fill={sig} opacity="0.85" />
            <circle cx="60" cy={shoulderY + 13} r="4.6" fill="rgba(6,6,24,0.55)"
              stroke={rim} strokeWidth="1.4" />
            <text x="60" y={shoulderY + 16.5} fontSize="7" textAnchor="middle"
              fill="#fff7cc" aria-hidden>
              {seedHash(seed + ":emblem") > 0.66 ? "☾"
                : seedHash(seed + ":emblem") > 0.33 ? "★" : "◆"}
            </text>
          </>
        )}
        <g transform={`rotate(${p.headTilt} 60 58)`}>
          {/* ears */}
          <circle cx={60 - 27 * f.jawWidth} cy="58" r="6" fill={skinDeep} />
          <circle cx={60 + 27 * f.jawWidth} cy="58" r="6" fill={skinDeep} />
          {/* face */}
          <ellipse cx="60" cy="56" rx={27 * f.jawWidth} ry="31"
            fill={cinematic ? `url(#${uid}-skin)` : skin} />
          {cinematic && (
            <g clipPath={`url(#${uid}-face)`}>
              {/* depth shading: soft shadow side + jaw shade + key light */}
              <ellipse cx={60 + 24 * f.jawWidth} cy="58" rx="17" ry="33"
                fill="rgba(20,8,48,0.28)" />
              <ellipse cx="60" cy="88" rx="24" ry="10" fill="rgba(20,8,48,0.18)" />
              <ellipse cx="46" cy="38" rx="17" ry="13" fill="rgba(255,248,220,0.34)" />
            </g>
          )}
          {/* hair */}
          <path d={`M ${60 - 28 * f.jawWidth} 52 Q 60 ${8 + (f.hairStyle.includes("spikes") ? -4 : 6)} ${60 + 28 * f.jawWidth} 52 Q 60 30 ${60 - 28 * f.jawWidth} 52 Z`}
            fill={hair} />
          {cinematic && lod === "full" && [0, 1, 2].map((i) => (
            <path key={i}
              d={`M ${42 + i * 13} ${34 - i * 3} Q ${52 + i * 11} ${16 + seedHash(seed + `:strand${i}`) * 8} ${66 + i * 9} ${30 + i * 4}`}
              fill="none" stroke={rim} strokeWidth="1.5" strokeLinecap="round"
              opacity={0.5 - i * 0.1} />
          ))}
          {cinematic && (
            <>
              {/* rim-light arcs hugging the silhouette */}
              <path d={`M ${60 + 20 * f.jawWidth} 32 A ${27 * f.jawWidth} 31 0 0 1 ${60 + 23 * f.jawWidth} 74`}
                fill="none" stroke={`url(#${uid}-rim)`} strokeWidth="2.8"
                strokeLinecap="round" opacity="0.95" />
              <path d={`M ${60 - 24 * f.jawWidth} 44 A ${27 * f.jawWidth} 31 0 0 0 ${60 - 20 * f.jawWidth} 72`}
                fill="none" stroke={sig} strokeWidth="1.5"
                strokeLinecap="round" opacity="0.5" />
            </>
          )}
          {f.hairStyle.includes("braid") && (
            <path d="M84 44 q8 22 -2 40" stroke={hair} strokeWidth="7"
              fill="none" strokeLinecap="round" />)}
          {f.hairStyle.includes("bun") && (
            <circle cx="60" cy="18" r="9" fill={hair} />)}
          {/* brows */}
          <line x1="40" y1={44 - p.browRaise} x2="53" y2={44 - p.browRaise - p.browAngle / 3}
            stroke={hair} strokeWidth={f.browWeight} strokeLinecap="round" />
          <line x1="67" y1={44 - p.browRaise - p.browAngle / 3} x2="80" y2={44 - p.browRaise}
            stroke={hair} strokeWidth={f.browWeight} strokeLinecap="round" />
          {/* eyes: whites, iris gaze, lids via eye height, happy squint arcs */}
          {[46, 74].map((cx) => (
            <g key={cx}>
              <ellipse cx={cx} cy="54" rx="7" ry={Math.max(0.7, eyeH)} fill="#fff" />
              {eyeOpen > 0.25 && (
                <>
                  <circle cx={cx + pupilX} cy={54 + pupilY} r="3.4" fill={iris} />
                  <circle cx={cx + pupilX} cy={54 + pupilY} r="1.6" fill="#111827" />
                  <circle cx={cx + pupilX + 1.2} cy={52.6 + pupilY} r="0.9" fill="#fff" />
                </>
              )}
              {p.eyeSquint > 0.45 && (
                <path d={`M ${cx - 7} 56 Q ${cx} ${50} ${cx + 7} 56`}
                  stroke={skinDeep} strokeWidth="2" fill="none" strokeLinecap="round" />
              )}
            </g>
          ))}
          {/* nose */}
          <path d={`M60 58 q ${3 * f.noseSize} 6 0 ${8 * f.noseSize}`}
            stroke={skinDeep} strokeWidth="2.2" fill="none" strokeLinecap="round" />
          {/* cheeks */}
          <ellipse cx="42" cy={68 - p.cheekRaise * 2} rx={6 + f.cheekFullness * 3}
            ry="3.6" fill="#fb7185" opacity={0.18 + p.cheekRaise * 0.4} />
          <ellipse cx="78" cy={68 - p.cheekRaise * 2} rx={6 + f.cheekFullness * 3}
            ry="3.6" fill="#fb7185" opacity={0.18 + p.cheekRaise * 0.4} />
          {/* marking */}
          {f.marking !== "none" && lod === "full" && (
            <text x="80" y="66" fontSize="9" aria-hidden>
              {f.marking.includes("moon") ? "🌙" : f.marking.includes("star") ? "✨" : "•"}
            </text>
          )}
          {/* mouth: curve + viseme open/width/round + jaw drop */}
          <g transform={`translate(0 ${mouth.jaw * 2.4})`}>
            <path d={`M ${60 - mouthW} 76 Q 60 ${76 + curve + mouthOpenPx} ${60 + mouthW} 76
                      Q 60 ${76 + curve - mouthOpenPx * (1 - mouth.round * 0.5)} ${60 - mouthW} 76 Z`}
              fill="#7f1d3a" stroke="#9f2d4e" strokeWidth="1.4" />
            {mouth.open > 0.3 && (
              <ellipse cx="60" cy={76 + curve * 0.4} rx={mouthW * 0.45}
                ry={mouthOpenPx * 0.32} fill="#fda4af" opacity="0.85" />
            )}
          </g>
          {f.accessory !== "none" && lod === "full" && (
            <text x="88" y="34" fontSize="13" aria-hidden>
              {f.accessory.includes("glasses") ? "👓"
                : f.accessory.includes("circlet") ? "👑"
                : f.accessory.includes("moon") ? "🌙" : "⭐"}
            </text>
          )}
        </g>
      </svg>
      {showLabel && (
        <figcaption className="text-[11px] capitalize text-slate-300">
          {name} · {expression}{talking ? " · talking" : ""}
        </figcaption>
      )}
    </figure>
  );
}
