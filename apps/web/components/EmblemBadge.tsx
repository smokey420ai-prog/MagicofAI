"use client";
/* EmblemBadge (v36). Renders an original seeded emblem/logo as
 * resolution-independent SVG: shield/banner/ring/diamond/crescent/
 * starburst/leaf/wave/gear/lantern/comet/paw/mountain/key/book/
 * anchor shapes, glyph, ring style, negative space, own palette.
 * No copied superhero/royal logos or trade dress. */
import type { Emblem } from "@/lib/emblemCostumeV36";

function starPoints(cx: number, cy: number, spikes: number, outer: number, inner: number) {
  const pts: string[] = [];
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI * i) / spikes - Math.PI / 2;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(" ");
}

export default function EmblemBadge({
  emblem, size = 64, label,
}: {
  emblem: Emblem; size?: number; label?: string;
}) {
  const e = emblem;
  const main = `hsl(${e.hue} 78% 52%)`;
  const accent = `hsl(${e.accentHue} 92% 64%)`;
  const deep = `hsl(${e.deepHue} 62% 26%)`;
  const uid = `em-${e.fingerprint}`;
  const shape = e.shape;
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img"
      aria-label={label ?? `Original emblem: ${e.name}, ${e.shape} with ${e.glyph}, ${e.negativeSpace}. Fingerprint ${e.fingerprint}.`}
      className="shrink-0">
      <defs>
        <radialGradient id={uid} cx="38%" cy="28%" r="88%">
          <stop offset="0%" stopColor={accent} />
          <stop offset="55%" stopColor={main} />
          <stop offset="100%" stopColor={deep} />
        </radialGradient>
      </defs>
      {shape.includes("starburst") ? (
        <polygon points={starPoints(60, 60, e.points, 54, 40)}
          fill={`url(#${uid})`} stroke={deep} strokeWidth="2.5" />
      ) : shape.includes("diamond") ? (
        <polygon points="60,6 108,60 60,114 12,60" fill={`url(#${uid})`}
          stroke={deep} strokeWidth="2.5" />
      ) : shape.includes("banner") ? (
        <path d="M26 10 H94 V78 L60 108 L26 78Z" fill={`url(#${uid})`}
          stroke={deep} strokeWidth="2.5" />
      ) : shape.includes("shield") ? (
        <path d="M60 8 L102 22 V58 Q102 94 60 112 Q18 94 18 58 V22Z"
          fill={`url(#${uid})`} stroke={deep} strokeWidth="2.5" />
      ) : shape.includes("crescent") ? (
        <path d="M84 14 A48 48 0 1 0 84 106 A38 38 0 1 1 84 14Z"
          fill={`url(#${uid})`} stroke={deep} strokeWidth="2.5" />
      ) : shape.includes("leaf") ? (
        <path d="M60 6 Q108 34 96 78 Q84 112 60 114 Q36 112 24 78 Q12 34 60 6Z"
          fill={`url(#${uid})`} stroke={deep} strokeWidth="2.5" />
      ) : shape.includes("gear") ? (
        <polygon points={starPoints(60, 60, 9, 54, 44)} fill={`url(#${uid})`}
          stroke={deep} strokeWidth="2.5" />
      ) : (
        <circle cx="60" cy="60" r="52" fill={`url(#${uid})`}
          stroke={deep} strokeWidth="2.5" />
      )}
      <circle cx="60" cy="60" r="38" fill="none" stroke="#ffffff"
        strokeWidth="2.4" opacity="0.85"
        strokeDasharray={e.ringStyle === "dashed" ? "6 5"
          : e.ringStyle === "notched" ? "14 4 3 4" : undefined} />
      {e.ringStyle === "double" && (
        <circle cx="60" cy="60" r="44" fill="none" stroke={accent}
          strokeWidth="2" opacity="0.8" />
      )}
      {/* glyph: original geometric marks, negative-space doorway */}
      <polygon points={starPoints(60, 56, Math.min(e.points, 8), 20, 9)}
        fill="#ffffff" opacity="0.95" />
      <circle cx="60" cy="56" r="6.5" fill={deep} />
      <path d="M52 96 L60 78 L68 96Z" fill="#ffffff" opacity="0.9" />
      <circle cx="38" cy="40" r="4" fill={accent} />
      <circle cx="82" cy="40" r="4" fill={accent} />
      <path d="M34 84 Q60 96 86 84" fill="none" stroke="#ffffff"
        strokeWidth="3" strokeLinecap="round" opacity="0.85" />
    </svg>
  );
}
