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
import { useEffect, useMemo, useRef, useState } from "react";
import {
  EXPRESSIONS, Expression, FaceParams, blendParams, blinkFactor,
  breathFactor, faceFeatures, gazeDrift, talkingMouth,
} from "@/lib/livingFace";

export default function LivingFace({
  seed, name, expression = "neutral", talkingText = "",
  size = 96, lod = "full", reducedMotion = false, showLabel = false,
}: {
  seed: string; name: string; expression?: Expression;
  talkingText?: string; size?: number;
  lod?: "full" | "simple" | "silhouette";
  reducedMotion?: boolean; showLabel?: boolean;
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
  const label = `${name}: ${expression}${talking ? ", talking" : ""}, ` +
    `${f.hairStyle}, ${f.marking !== "none" ? f.marking + ", " : ""}` +
    `idle quirk ${f.idleQuirk}. Original living face.`;

  if (lod === "silhouette") {
    return (
      <svg width={size} height={size} viewBox="0 0 120 120" role="img"
        aria-label={`${name} (far crowd silhouette)`}>
        <circle cx="60" cy="46" r="26" fill={`hsl(${f.skinHue} 40% 30%)`} />
        <ellipse cx="60" cy="104" rx="34" ry="20" fill={`hsl(${f.hairHue} 45% 26%)`} />
      </svg>
    );
  }

  return (
    <figure className="inline-flex flex-col items-center gap-1">
      <svg width={size} height={size} viewBox="0 0 120 120" role="img"
        aria-label={label} className="shrink-0">
        {/* shoulders / chest rising with breath */}
        <ellipse cx="60" cy={shoulderY + 14} rx="36" ry="20"
          fill={`hsl(${f.hairHue} 55% 38%)`} />
        <g transform={`rotate(${p.headTilt} 60 58)`}>
          {/* ears */}
          <circle cx={60 - 27 * f.jawWidth} cy="58" r="6" fill={skinDeep} />
          <circle cx={60 + 27 * f.jawWidth} cy="58" r="6" fill={skinDeep} />
          {/* face */}
          <ellipse cx="60" cy="56" rx={27 * f.jawWidth} ry="31" fill={skin} />
          {/* hair */}
          <path d={`M ${60 - 28 * f.jawWidth} 52 Q 60 ${8 + (f.hairStyle.includes("spikes") ? -4 : 6)} ${60 + 28 * f.jawWidth} 52 Q 60 30 ${60 - 28 * f.jawWidth} 52 Z`}
            fill={hair} />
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
