"use client";
/* v48 layered 2D character — realistic detail + expressive animation.
 * Pure SVG/CSS, resolution-independent (sharp at any size, adaptive
 * HD/4K-where-measured honest labels elsewhere). Breathing, blinking,
 * subtle squash/stretch idle, painted rim light/shadow, detailed
 * face/hair/clothing/species trait/emblem. Reduced-motion safe via
 * globals.css media query killing .v48-anim animations. */
import { useId } from "react";
import type { V48Character } from "@/lib/v48TwoD";

const MOUTH: Record<string, string> = {
  neutral: "M42 66 Q50 69 58 66", happy: "M40 64 Q50 74 60 64",
  excited: "M40 63 Q50 76 60 63 Q50 70 40 63", curious: "M44 67 Q52 65 58 68",
  thoughtful: "M43 68 Q50 66 57 68", surprised: "M46 64 Q50 72 54 64 Q50 61 46 64",
  worried: "M42 69 Q50 64 58 69", sad: "M42 70 Q50 64 58 70",
  determined: "M42 67 L58 67", playful: "M40 64 Q52 75 61 62",
  proud: "M41 65 Q50 72 59 65", embarrassed: "M44 68 Q50 71 56 68",
  scared: "M44 65 Q50 73 56 65 Q50 62 44 65", angry: "M42 69 Q50 65 58 69",
  sleepy: "M45 67 Q50 70 55 67", laughing: "M39 62 Q50 78 61 62 Q50 68 39 62",
};

export default function TwoDCharacter({ c, label, size = 120 }: {
  c: V48Character; label: string; size?: number;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const robot = c.kind === "robot";
  const holo = c.kind === "hologram";
  return (
    <figure className="m-0 text-center" style={{ width: size }}>
      <svg viewBox="0 0 100 118" width={size} height={size * 1.18} role="img"
        aria-label={`${label}: 2D ${c.kind}, ${c.outfit}, ${c.hairStyle} hair, ${c.trait}, ${c.expression} expression`}
        style={{ filter: holo ? "drop-shadow(0 0 6px rgba(110,220,255,.8))" : "drop-shadow(0 6px 10px rgba(0,0,0,.45))", opacity: holo ? 0.88 : 1 }}>
        <defs>
          <linearGradient id={`skin${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={c.skin} /><stop offset="70%" stopColor={c.skin} />
            <stop offset="100%" stopColor="#00000055" />
          </linearGradient>
          <linearGradient id={`cloth${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={c.cloth} /><stop offset="100%" stopColor="#14101f" />
          </linearGradient>
          <radialGradient id={`glow${uid}`} cx="0.5" cy="0.35" r="0.65">
            <stop offset="0%" stopColor={c.accent} stopOpacity="0.5" />
            <stop offset="100%" stopColor={c.accent} stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="50" cy="52" rx="46" ry="48" fill={`url(#glow${uid})`} />
        {/* species traits behind body */}
        {c.trait === "wings" && <path d="M28 62 Q4 40 10 18 Q30 30 36 52 Z M72 62 Q96 40 90 18 Q70 30 64 52 Z" fill={c.accent} opacity="0.75" />}
        {c.trait === "tail" && <path d="M70 104 Q94 100 90 78" stroke={c.cloth} strokeWidth="6" fill="none" strokeLinecap="round" />}
        <g className="v48-anim v48-breathe" style={{ transformOrigin: "50px 112px", animationDuration: `${c.breathSeconds}s` }}>
          {/* layered outfit: cloak, torso, sash, trim, emblem */}
          <path d="M26 116 Q22 78 38 68 L62 68 Q78 78 74 116 Z" fill={`url(#cloth${uid})`} />
          <path d="M38 68 L50 92 L62 68 L58 66 L50 82 L42 66 Z" fill="#ffffff22" />
          <path d="M30 96 Q50 88 70 96 L70 102 Q50 94 30 102 Z" fill={c.accent} opacity="0.9" />
          <circle cx="50" cy="86" r="6" fill="#14101f" stroke={c.accent} strokeWidth="1.6" />
          <text x="50" y="89.5" textAnchor="middle" fontSize="7" fill={c.accent}>
            {c.emblem === "moon" ? "☾" : c.emblem === "star" ? "★" : c.emblem === "leaf" ? "❧" : c.emblem === "wave" ? "≋" : c.emblem === "flame" ? "♨" : "●"}
          </text>
          {/* arms with subtle idle sway */}
          <path d="M34 72 Q22 88 26 104" stroke={c.cloth} strokeWidth="9" fill="none" strokeLinecap="round" />
          <path d="M66 72 Q78 88 74 104" stroke={c.cloth} strokeWidth="9" fill="none" strokeLinecap="round" />
          <circle cx="26" cy="106" r="4.5" fill={robot ? "#9fb6c9" : c.skin} />
          <circle cx="74" cy="106" r="4.5" fill={robot ? "#9fb6c9" : c.skin} />
          {/* head */}
          {c.trait === "horns" && <path d="M34 30 Q26 12 34 6 Q40 16 40 28 Z M66 30 Q74 12 66 6 Q60 16 60 28 Z" fill="#e8dcc0" />}
          {c.trait === "antlers" && <path d="M36 26 Q28 8 20 6 M32 16 L24 12 M64 26 Q72 8 80 6 M68 16 L76 12" stroke="#c9a86a" strokeWidth="3" fill="none" strokeLinecap="round" />}
          {c.trait === "long-ears" && <path d="M32 40 Q16 30 14 14 Q30 20 36 34 Z M68 40 Q84 30 86 14 Q70 20 64 34 Z" fill={c.skin} />}
          {c.trait === "antennae" && <path d="M42 24 Q38 10 32 8 M58 24 Q62 10 68 8" stroke={c.accent} strokeWidth="2.4" fill="none" />}
          {c.trait === "halo-ring" && <ellipse cx="50" cy="12" rx="16" ry="4.5" fill="none" stroke="#ffe9a8" strokeWidth="2.6" opacity="0.95" />}
          {robot
            ? <rect x="30" y="22" width="40" height="42" rx="14" fill="#b9c9d6" stroke="#5a6b7a" strokeWidth="2" />
            : <ellipse cx="50" cy="44" rx="21" ry="24" fill={`url(#skin${uid})`} />}
          {/* hair styles */}
          {!robot && c.hairStyle !== "shaved-pattern" && (
            <path d={c.hairStyle === "mohawk" || c.hairStyle === "spikes" || c.hairStyle === "crest"
              ? "M38 30 L44 8 L50 24 L56 6 L62 30 Q50 20 38 30 Z"
              : c.hairStyle === "long" || c.hairStyle === "mane"
                ? "M28 44 Q26 16 50 15 Q74 16 72 44 L76 78 Q66 70 68 44 Q50 30 32 44 Q34 70 24 78 Z"
                : c.hairStyle === "bun"
                  ? "M30 40 Q32 18 50 18 Q68 18 70 40 Q58 28 50 30 Q42 28 30 40 Z M50 10 m-7 0 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0"
                  : "M29 42 Q30 17 50 16 Q70 17 71 42 Q62 27 50 29 Q38 27 29 42 Z"}
              fill={c.hair} />)}
          {c.trait === "crystal" && <path d="M50 4 L56 18 L50 26 L44 18 Z" fill={c.accent} opacity="0.9" />}
          {c.trait === "feather-crest" && <path d="M50 18 Q44 2 34 0 Q46 8 48 16 Q52 2 62 0 Q54 10 52 18 Z" fill={c.accent} />}
          {/* face: brows, blinking eyes, nose, cheeks, mouth (16 expressions) */}
          <path d="M36 42 Q41 39 46 42 M54 42 Q59 39 64 42" stroke="#3a2a1c" strokeWidth="2" fill="none" strokeLinecap="round" />
          <g className="v48-anim v48-blink" style={{ transformOrigin: "50px 48px", animationDuration: `${c.blinkSeconds}s` }}>
            <ellipse cx="41" cy="48" rx="3.6" ry="4.4" fill="#fff" />
            <ellipse cx="59" cy="48" rx="3.6" ry="4.4" fill="#fff" />
            <circle cx="41" cy="48.6" r="2.1" fill={`hsl(${c.hue} 70% 32%)`} />
            <circle cx="59" cy="48.6" r="2.1" fill={`hsl(${c.hue} 70% 32%)`} />
            <circle cx="41.8" cy="47.6" r="0.7" fill="#fff" /><circle cx="59.8" cy="47.6" r="0.7" fill="#fff" />
          </g>
          <path d="M50 50 Q48 57 51 58" stroke="#00000044" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <ellipse cx="36" cy="59" rx="4.6" ry="2.8" fill="#ff9d9d" opacity="0.35" />
          <ellipse cx="64" cy="59" rx="4.6" ry="2.8" fill="#ff9d9d" opacity="0.35" />
          <path d={MOUTH[c.expression] ?? MOUTH.neutral} stroke="#7a3a3a" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          {/* sparkle jewelry + glowing skin sparkles (dreamy cinematic) */}
          <circle cx="50" cy="72" r="2.6" fill="#ffe9ff" stroke={c.accent} strokeWidth="1" />
          <path d="M38 34 l1.6 3.6 3.6 1.6 -3.6 1.6 -1.6 3.6 -1.6 -3.6 -3.6 -1.6 3.6 -1.6 Z" fill="#fff0fa" opacity="0.9" />
          <path d="M63 56 l1.2 2.8 2.8 1.2 -2.8 1.2 -1.2 2.8 -1.2 -2.8 -2.8 -1.2 2.8 -1.2 Z" fill="#fff0fa" opacity="0.8" />
          {c.trait === "glow-markings" && <path d="M34 54 q3 3 0 6 M66 54 q-3 3 0 6" stroke={c.accent} strokeWidth="1.8" fill="none" />}
          {/* painted rim light */}
          <path d="M71 34 Q76 58 70 84" stroke={c.accent} strokeWidth="2.4" fill="none" opacity="0.8" strokeLinecap="round" />
        </g>
        <ellipse cx="50" cy="114" rx="26" ry="3.6" fill="#000" opacity="0.35" />
      </svg>
      <figcaption className="text-xs opacity-85">{label} · {c.expression}</figcaption>
    </figure>
  );
}
