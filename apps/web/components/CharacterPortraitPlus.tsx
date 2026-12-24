"use client";
/* CharacterPortraitPlus (v28 Detail + Graphics, Dec 23, 2026).
 * Original deterministic SVG portraits: every citizen/character
 * seed renders a different body, face, hair/headgear, outfit,
 * accessory, pattern and signature effect. No lookalikes of any
 * existing character, no external assets, CPU-only. Decorative
 * preview; talking to characters follows existing speech-to-
 * speech credit rules (shown first, success-only, owner free). */
import { useMemo } from "react";
import { characterVisual } from "@/lib/planetVisuals";

const EFFECT_GLYPH: Record<string, string> = {
  fire: "🔥", ice: "❄️", lightning: "⚡", nature: "🌿", shadow: "🌑",
  gold: "✨", water: "💧", earth: "🪨", cosmic: "🌌", starlight: "⭐",
};

export default function CharacterPortraitPlus({
  seedKey, name, role, size = 96,
}: {
  seedKey: string; name: string; role?: string; size?: number;
}) {
  const v = useMemo(() => characterVisual(seedKey), [seedKey]);
  const skin = `hsl(${v.skinHue} 72% 72%)`;
  const deep = `hsl(${v.skinHue} 62% 36%)`;
  const hair = `hsl(${v.hairHue} 78% 46%)`;
  const cloth = `hsl(${v.outfitHue} 80% 52%)`;
  const accent = `hsl(${v.accentHue} 92% 66%)`;
  const uid = `cp-${v.fingerprint}`;
  const bodyRx = v.body === "round" ? 34 : v.body === "tall" ? 24
    : v.body === "small" ? 26 : v.body === "sturdy" ? 36 : 28;
  const headR = v.body === "small" ? 21 : 25;
  const label = `${name}${role ? `, ${role}` : ""}: original ${v.species} character, ` +
    `${v.hairStyle}, ${v.expression}, wearing ${v.outfit}, holding ${v.accessory}, ` +
    `${v.effect} signature effect. Portrait fingerprint ${v.fingerprint}.`;

  return (
    <figure className="inline-flex flex-col items-center gap-1 text-center">
      <svg width={size} height={size} viewBox="0 0 120 120" role="img"
        aria-label={label} className="shrink-0">
        <defs>
          <radialGradient id={uid} cx="38%" cy="28%" r="85%">
            <stop offset="0%" stopColor={`hsl(${v.accentHue} 95% 84%)`} />
            <stop offset="55%" stopColor={cloth} />
            <stop offset="100%" stopColor={deep} />
          </radialGradient>
          <clipPath id={`${uid}-b`}>
            <ellipse cx="60" cy="96" rx={bodyRx} ry="30" />
          </clipPath>
        </defs>
        <circle cx="60" cy="60" r="56" fill={`url(#${uid})`} opacity="0.28" />
        <circle cx="60" cy="60" r="56" fill="none" stroke={accent}
          strokeWidth="2" strokeDasharray="4 6" opacity="0.7" />
        {/* ears / species silhouettes */}
        {(v.body === "fox" || v.species.includes("fox") || v.species.includes("cat")) && (
          <>
            <polygon points="38,34 46,12 54,32" fill={hair} />
            <polygon points="82,34 74,12 66,32" fill={hair} />
          </>
        )}
        {(v.body === "owl" || v.species.includes("owl") || v.species.includes("moth")) && (
          <>
            <ellipse cx="24" cy="72" rx="13" ry="24" fill={cloth} opacity="0.85"
              transform="rotate(18 24 72)" />
            <ellipse cx="96" cy="72" rx="13" ry="24" fill={cloth} opacity="0.85"
              transform="rotate(-18 96 72)" />
          </>
        )}
        {v.body === "robot" && (
          <>
            <rect x="34" y="18" width="52" height="46" rx="12" fill={skin}
              stroke={deep} strokeWidth="2.5" />
            <line x1="60" y1="18" x2="60" y2="6" stroke={accent} strokeWidth="3" />
            <circle cx="60" cy="6" r="4" fill={accent} />
          </>
        )}
        {/* body / outfit */}
        <ellipse cx="60" cy="96" rx={bodyRx} ry="30" fill={cloth}
          stroke="rgba(5,5,20,0.5)" strokeWidth="2" />
        <g clipPath={`url(#${uid}-b)`}>
          {v.pattern === "stripes" && [76, 88, 100, 112].map((y) => (
            <rect key={y} x="20" y={y} width="80" height="5" fill={accent} opacity="0.75" />
          ))}
          {v.pattern === "dots" && [38, 54, 70, 84].map((x) => [84, 98, 110].map((y) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="3" fill={accent} opacity="0.8" />
          )))}
          {v.pattern === "stars" && [42, 60, 78].map((x) => (
            <text key={x} x={x} y="98" fontSize="13" textAnchor="middle" fill="#fff7cc">★</text>
          ))}
          {v.pattern === "moons" && [44, 62, 80].map((x) => (
            <text key={x} x={x} y="100" fontSize="13" textAnchor="middle" fill="#e8ecff">☾</text>
          ))}
          {v.pattern === "waves" && (
            <path d="M20 92 Q 35 82 50 92 T 80 92 T 110 92" fill="none"
              stroke={accent} strokeWidth="4" opacity="0.8" />
          )}
          <polygon points="48,72 72,72 60,92" fill={accent} opacity="0.9" />
        </g>
        {/* head */}
        {v.body !== "robot" && (
          <>
            <circle cx="60" cy="46" r={headR} fill={skin}
              stroke="rgba(5,5,20,0.45)" strokeWidth="2" />
            <path d={`M ${60 - headR} 44 A ${headR} ${headR} 0 0 1 ${60 + headR} 44 ` +
              `L ${60 + headR - 4} 34 Q 60 ${20 - (v.hairStyle.includes("spikes") ? 8 : 0)} ${60 - headR + 4} 34 Z`}
              fill={hair} />
            {v.hairStyle.includes("bun") && <circle cx="60" cy="18" r="9" fill={hair} />}
            {v.hairStyle.includes("hood") && (
              <path d="M32 52 A30 30 0 0 1 88 52 L82 30 Q60 12 38 30 Z"
                fill={cloth} opacity="0.92" />
            )}
            {v.hairStyle.includes("antennae") && (
              <>
                <line x1="48" y1="26" x2="40" y2="10" stroke={accent} strokeWidth="3" />
                <line x1="72" y1="26" x2="80" y2="10" stroke={accent} strokeWidth="3" />
                <circle cx="40" cy="10" r="4" fill={accent} />
                <circle cx="80" cy="10" r="4" fill={accent} />
              </>
            )}
            {v.hairStyle.includes("crown") && (
              <polygon points="42,26 48,12 56,24 62,10 68,24 76,14 78,28"
                fill="hsl(45 95% 60%)" stroke="rgba(90,60,0,0.6)" />
            )}
          </>
        )}
        {/* eyes + expression */}
        {v.eyes.includes("wink") ? (
          <>
            <circle cx="50" cy="48" r="3.2" fill="#17172b" />
            <path d="M65 48 Q70 45 75 48" stroke="#17172b" strokeWidth="2.6"
              fill="none" strokeLinecap="round" />
          </>
        ) : v.eyes.includes("crescent") ? (
          <>
            <path d="M44 48 Q50 43 56 48" stroke="#17172b" strokeWidth="2.6"
              fill="none" strokeLinecap="round" />
            <path d="M64 48 Q70 43 76 48" stroke="#17172b" strokeWidth="2.6"
              fill="none" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx="50" cy="48" r={v.eyes.includes("wide") ? 4.4 : 3.4} fill="#17172b" />
            <circle cx="70" cy="48" r={v.eyes.includes("wide") ? 4.4 : 3.4} fill="#17172b" />
            <circle cx="51.4" cy="46.6" r="1.2" fill="#ffffff" />
            <circle cx="71.4" cy="46.6" r="1.2" fill="#ffffff" />
          </>
        )}
        <path d={v.expression.includes("determination")
          ? "M50 62 Q60 58 70 62"
          : "M48 60 Q60 70 72 60"}
          stroke="#7c2d4e" strokeWidth="3" fill="none" strokeLinecap="round" />
        <circle cx="42" cy="58" r="4.5" fill="#ff9db8" opacity="0.65" />
        <circle cx="78" cy="58" r="4.5" fill="#ff9db8" opacity="0.65" />
        {/* accessory orb + effect */}
        <circle cx="94" cy="88" r="11" fill={accent} opacity="0.9"
          stroke="#ffffff" strokeWidth="2" />
        <text x="94" y="93" fontSize="12" textAnchor="middle" aria-hidden>
          {EFFECT_GLYPH[v.effect] ?? "✨"}
        </text>
        <circle cx="26" cy="30" r="3" fill={accent} opacity="0.9" />
        <circle cx="18" cy="52" r="2.2" fill={accent} opacity="0.7" />
        <circle cx="100" cy="40" r="2.6" fill={accent} opacity="0.8" />
      </svg>
      <figcaption className="max-w-[9rem] text-[11px] leading-tight text-slate-300">
        <b className="block text-xs text-white">{name}</b>
        {role && <span className="block">{role}</span>}
        <span>{v.species} · {v.outfit} · {v.effect}</span>
      </figcaption>
    </figure>
  );
}
