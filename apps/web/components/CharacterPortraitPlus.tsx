"use client";
/* CharacterPortraitPlus (v28 Detail + Graphics, Dec 23, 2026).
 * Original deterministic SVG portraits: every citizen/character
 * seed renders a different body, face, hair/headgear, outfit,
 * accessory, pattern and signature effect. No lookalikes of any
 * existing character, no external assets, CPU-only. Decorative
 * preview; talking to characters follows existing speech-to-
 * speech credit rules (shown first, success-only, owner free). */
import { useMemo, type CSSProperties } from "react";
import { characterVisual } from "@/lib/planetVisuals";

/* v45: local deterministic hash (no new deps/files) so clothing
 * layers, emblem, hairstyle extras and signature particles are
 * seeded per character and stable across renders/devices. */
function hash01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

const EFFECT_GLYPH: Record<string, string> = {
  fire: "🔥", ice: "❄️", lightning: "⚡", nature: "🌿", shadow: "🌑",
  gold: "✨", water: "💧", earth: "🪨", cosmic: "🌌", starlight: "⭐",
};

export default function CharacterPortraitPlus({
  seedKey, name, role, size = 96, cinematic = true,
}: {
  seedKey: string; name: string; role?: string; size?: number;
  /* v45 additive: layered species-fit outfit, emblem, rim/depth,
     signature glow. Defaults on; static SVG, reduced-motion safe. */
  cinematic?: boolean;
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
  /* v45 seeded cinematic detail */
  const r = (salt: string) => hash01(`${seedKey}|v45|${salt}`);
  const rimHue = Math.floor((v.accentHue + 40 + r("rim") * 80) % 360);
  const rim = `hsl(${rimHue} 95% 76%)`;
  const clothDeep = `hsl(${v.outfitHue} 72% 30%)`;
  const clothLight = `hsl(${v.outfitHue} 88% 68%)`;
  const collar = Math.floor(r("collar") * 4); // 0 scarf 1 high 2 hood-trim 3 cape clasp
  const emblem = ["★", "☾", "◆", "◎", "✦"][Math.floor(r("emblem") * 5) % 5];
  const sashSide = r("sash") > 0.5 ? 1 : -1;
  const speciesKind = v.body === "robot" || v.species.includes("robot") ? "robot"
    : /fox|cat|deer|dragon|turtle/.test(v.species) ? "creature"
    : /owl|moth|crane/.test(v.species) ? "winged"
    : /ocean|tide|pearl/.test(v.species) ? "tide"
    : /forest|mushroom|leaf/.test(v.species) ? "forest"
    : /crystal/.test(v.species) ? "crystal"
    : /lantern|keeper|sage|shepherd/.test(v.species) ? "keeper" : "wanderer";
  const particles = Array.from({ length: cinematic ? 9 : 0 }, (_, i) => {
    const a = r(`p${i}a`) * Math.PI * 2;
    const d = 44 + r(`p${i}d`) * 12;
    return { x: 60 + Math.cos(a) * d, y: 60 + Math.sin(a) * d,
      s: 1 + r(`p${i}s`) * 2.1, o: 0.35 + r(`p${i}o`) * 0.6 };
  });
  const label = `${name}${role ? `, ${role}` : ""}: original ${v.species} character, ` +
    `${v.hairStyle}, ${v.expression}, wearing ${v.outfit}, holding ${v.accessory}, ` +
    `${v.effect} signature effect. Portrait fingerprint ${v.fingerprint}.`;

  return (
    <figure className="inline-flex flex-col items-center gap-1 text-center">
      <svg width={size} height={size} viewBox="0 0 120 120" role="img"
        aria-label={label}
        className={cinematic ? "rim-glow shrink-0" : "shrink-0"}
        style={cinematic
          ? ({ "--rim-glow-color": `hsl(${v.accentHue} 95% 62% / 0.5)` } as CSSProperties)
          : undefined}>
        <defs>
          <radialGradient id={uid} cx="38%" cy="28%" r="85%">
            <stop offset="0%" stopColor={`hsl(${v.accentHue} 95% 84%)`} />
            <stop offset="55%" stopColor={cloth} />
            <stop offset="100%" stopColor={deep} />
          </radialGradient>
          {cinematic && (
            <>
              <radialGradient id={`${uid}-skin`} cx="36%" cy="26%" r="85%">
                <stop offset="0%" stopColor={`hsl(${v.skinHue} 82% 88%)`} />
                <stop offset="55%" stopColor={skin} />
                <stop offset="100%" stopColor={deep} />
              </radialGradient>
              <linearGradient id={`${uid}-cloth`} x1="0" y1="0" x2="0.4" y2="1">
                <stop offset="0%" stopColor={clothLight} />
                <stop offset="52%" stopColor={cloth} />
                <stop offset="100%" stopColor={clothDeep} />
              </linearGradient>
              <linearGradient id={`${uid}-rim`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={rim} stopOpacity="0" />
                <stop offset="58%" stopColor={rim} />
                <stop offset="100%" stopColor={accent} />
              </linearGradient>
              <radialGradient id={`${uid}-aura`} cx="50%" cy="44%" r="56%">
                <stop offset="0%" stopColor={accent} stopOpacity="0.36" />
                <stop offset="72%" stopColor={rim} stopOpacity="0.12" />
                <stop offset="100%" stopColor={rim} stopOpacity="0" />
              </radialGradient>
              <clipPath id={`${uid}-h`}>
                <circle cx="60" cy="46" r={headR} />
              </clipPath>
            </>
          )}
          <clipPath id={`${uid}-b`}>
            <ellipse cx="60" cy="96" rx={bodyRx} ry="30" />
          </clipPath>
        </defs>
        <circle cx="60" cy="60" r="56" fill={`url(#${uid})`} opacity="0.28" />
        {cinematic && <circle cx="60" cy="58" r="57" fill={`url(#${uid}-aura)`} />}
        <circle cx="60" cy="60" r="56" fill="none" stroke={accent}
          strokeWidth="2" strokeDasharray="4 6" opacity="0.7" />
        {cinematic && (
          <>
            <circle cx="60" cy="60" r="52.5" fill="none" stroke={rim}
              strokeWidth="1.1" opacity="0.55" strokeLinecap="round"
              strokeDasharray={`${12 + r("dash") * 18} 8 3 10`}
              transform={`rotate(${r("ring") * 360} 60 60)`} />
            <ellipse cx="60" cy="115" rx="34" ry="4.5" fill="rgba(0,0,16,0.5)" />
            {particles.map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r={p.s}
                fill={i % 3 === 0 ? rim : accent} opacity={p.o} />
            ))}
          </>
        )}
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
        {/* v45 layered outfit: cape/shoulders behind, then body */}
        {cinematic && (
          <>
            <path d={`M${60 - bodyRx - 7} 118 Q${60 - bodyRx - 4} 70 60 66 Q${60 + bodyRx + 4} 70 ${60 + bodyRx + 7} 118 Q60 108 ${60 - bodyRx - 7} 118 Z`}
              fill={clothDeep} opacity="0.92" />
            <path d={`M${60 + bodyRx + 5} 116 Q${60 + bodyRx + 2} 74 66 68`}
              fill="none" stroke={rim} strokeWidth="2.2" strokeLinecap="round" opacity="0.8" />
            <ellipse cx={60 - bodyRx + 4} cy="80" rx="10" ry="7" fill={clothLight}
              stroke="rgba(5,5,20,0.4)" transform={`rotate(-18 ${60 - bodyRx + 4} 80)`} />
            <ellipse cx={60 + bodyRx - 4} cy="80" rx="10" ry="7" fill={clothLight}
              stroke="rgba(5,5,20,0.4)" transform={`rotate(18 ${60 + bodyRx - 4} 80)`} />
          </>
        )}
        {/* body / outfit */}
        <ellipse cx="60" cy="96" rx={bodyRx} ry="30"
          fill={cinematic ? `url(#${uid}-cloth)` : cloth}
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
          {cinematic && (
            <>
              {/* inner tunic, depth shade, sash/belt, trim + buttons */}
              <polygon points="50,74 70,74 60,94" fill="rgba(255,251,235,0.88)" />
              <ellipse cx={60 + bodyRx * 0.62} cy="98" rx={bodyRx * 0.55} ry="30"
                fill="rgba(12,4,40,0.30)" />
              <path d={`M${60 - sashSide * bodyRx} 104 L${60 + sashSide * bodyRx} 86 L${60 + sashSide * bodyRx} 96 L${60 - sashSide * bodyRx} 114 Z`}
                fill={accent} opacity="0.75" />
              <path d="M34 112 Q60 102 86 112" fill="none" stroke={rim}
                strokeWidth="2" opacity="0.75" />
              {[88, 98, 108].map((y) => (
                <circle key={y} cx="60" cy={y} r="2.1" fill="#fff7cc"
                  stroke="rgba(90,60,0,0.55)" strokeWidth="0.8" />
              ))}
              {/* species-fit clothing detail */}
              {speciesKind === "robot" && (
                <>
                  <rect x="44" y="82" width="32" height="22" rx="6" fill="rgba(8,10,28,0.55)"
                    stroke={rim} strokeWidth="1.4" />
                  <circle cx="60" cy="93" r="6" fill={accent} />
                  {[48, 72].map((x) => [86, 100].map((y) => (
                    <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" fill="#e2e8f0" />
                  )))}
                </>
              )}
              {speciesKind === "creature" && (
                <path d="M38 78 Q46 88 54 78 Q60 90 66 78 Q74 88 82 78 L82 70 Q60 80 38 70 Z"
                  fill={`hsl(${v.hairHue} 70% 62%)`} opacity="0.95" />
              )}
              {speciesKind === "winged" && [0, 1, 2].map((i) => (
                <path key={i} d={`M${40 + i * 4} ${86 + i * 8} Q60 ${96 + i * 8} ${80 - i * 4} ${86 + i * 8}`}
                  fill="none" stroke={rim} strokeWidth="2" opacity={0.75 - i * 0.15} />
              ))}
              {speciesKind === "tide" && (
                <path d="M34 96 Q44 86 54 96 T74 96 T94 96" fill="none"
                  stroke="#a5f3fc" strokeWidth="3.4" opacity="0.9" />
              )}
              {speciesKind === "forest" && [44, 60, 76].map((x, i) => (
                <path key={x} d={`M${x} 104 Q${x - 7} 92 ${x} 84 Q${x + 7} 92 ${x} 104`}
                  fill={`hsl(${130 + i * 18} 65% 48%)`} opacity="0.9" />
              ))}
              {speciesKind === "crystal" && (
                <>
                  <polygon points="44,84 60,76 76,84 68,106 52,106" fill="rgba(190,242,255,0.34)"
                    stroke="#cffafe" strokeWidth="1.4" />
                  <path d="M60 76 L60 106 M44 84 L76 84" stroke="#ecfeff" strokeWidth="1" opacity="0.8" />
                </>
              )}
              {speciesKind === "keeper" && (
                <>
                  <rect x="36" y="100" width="48" height="5" rx="2.5" fill="rgba(30,16,4,0.65)" />
                  <rect x="55" y="99" width="10" height="7" rx="2" fill="hsl(45 95% 62%)" />
                </>
              )}
            </>
          )}
        </g>
        {cinematic && (
          <>
            {/* collar variant + chest emblem (seeded) */}
            {collar === 0 && (
              <path d="M42 74 Q60 86 78 74 L74 66 Q60 76 46 66 Z" fill={accent} opacity="0.95" />
            )}
            {collar === 1 && (
              <path d="M46 72 L46 62 Q60 70 74 62 L74 72 Q60 80 46 72 Z" fill={clothDeep}
                stroke={rim} strokeWidth="1.4" />
            )}
            {collar === 2 && (
              <path d="M40 76 Q60 62 80 76" fill="none" stroke={rim}
                strokeWidth="4" strokeLinecap="round" opacity="0.9" />
            )}
            {collar === 3 && (
              <>
                <path d="M42 72 Q60 84 78 72" fill="none" stroke={clothDeep} strokeWidth="5" />
                <circle cx="60" cy="79" r="4" fill="hsl(45 95% 62%)" stroke="rgba(90,60,0,0.6)" />
              </>
            )}
            <circle cx="60" cy="92" r="8.5" fill="rgba(6,6,24,0.62)"
              stroke={`url(#${uid}-rim)`} strokeWidth="2" />
            <text x="60" y="96.5" fontSize="10" textAnchor="middle"
              fill="#fff7cc" aria-hidden>{emblem}</text>
          </>
        )}
        {/* head */}
        {v.body !== "robot" && (
          <>
            <circle cx="60" cy="46" r={headR}
              fill={cinematic ? `url(#${uid}-skin)` : skin}
              stroke="rgba(5,5,20,0.45)" strokeWidth="2" />
            {cinematic && (
              <g clipPath={`url(#${uid}-h)`}>
                <ellipse cx={60 + headR * 0.72} cy="48" rx={headR * 0.62} ry={headR * 1.1}
                  fill="rgba(20,8,48,0.26)" />
                <ellipse cx="48" cy="34" rx="14" ry="10" fill="rgba(255,248,220,0.32)" />
              </g>
            )}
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
            {cinematic && (
              <>
                {/* v45 hairstyle variety beyond the base cap */}
                {v.hairStyle.includes("curls") && [40, 50, 60, 70, 80].map((x, i) => (
                  <circle key={x} cx={x} cy={26 - (i % 2) * 5} r={7 - (i % 2)}
                    fill={hair} stroke={rim} strokeWidth="0.8" opacity="0.96" />
                ))}
                {v.hairStyle.includes("afro") && [42, 52, 62, 72, 80].map((x, i) => (
                  <circle key={x} cx={x} cy={24 - (i % 2) * 7} r="10" fill={hair} opacity="0.96" />
                ))}
                {v.hairStyle.includes("spikes") && (
                  <polygon points="38,34 44,12 52,30 60,8 68,30 76,13 82,34 70,26 60,30 48,26"
                    fill={hair} stroke={rim} strokeWidth="1" />
                )}
                {v.hairStyle.includes("braid") && [0, 1, 2, 3].map((i) => (
                  <circle key={i} cx={86 - i * 2} cy={44 + i * 11} r={6 - i * 0.7}
                    fill={hair} stroke={accent} strokeWidth="1" />
                ))}
                {v.hairStyle.includes("bob") && (
                  <>
                    <path d="M35 34 Q32 62 40 72 L48 66 Q42 48 44 32 Z" fill={hair} />
                    <path d="M85 34 Q88 62 80 72 L72 66 Q78 48 76 32 Z" fill={hair} />
                  </>
                )}
                {v.hairStyle.includes("cap") && (
                  <>
                    <path d="M36 32 A25 25 0 0 1 84 32 L84 28 Q60 16 36 28 Z" fill={cloth} />
                    <ellipse cx="88" cy="33" rx="12" ry="4" fill={accent} />
                    <circle cx="60" cy="20" r="3.4" fill="#fff7cc" />
                  </>
                )}
                {v.hairStyle.includes("mushroom") && (
                  <>
                    <path d="M30 34 Q60 2 90 34 Q60 44 30 34 Z" fill={cloth} stroke={rim} />
                    {[46, 62, 76].map((x) => (
                      <circle key={x} cx={x} cy={24 + (x % 7)} r="3" fill="#fff7ed" opacity="0.9" />
                    ))}
                  </>
                )}
                {v.hairStyle.includes("swoop") && (
                  <path d="M34 40 Q52 12 88 30 Q64 26 48 44 Q38 50 34 40 Z" fill={hair} />
                )}
                {/* seeded fringe scallops + side locks when no headgear covers them */}
                {!/hood|crown|cap|mushroom/.test(v.hairStyle) && [44, 54, 64, 74].map((x) => (
                  <circle key={x} cx={x} cy={31 + r(`fringe${x}`) * 4} r="5.5" fill={hair} />
                ))}
                {/* rim-light arcs */}
                <path d={`M ${60 + headR * 0.62} ${46 - headR * 0.72} A ${headR} ${headR} 0 0 1 ${60 + headR * 0.78} ${46 + headR * 0.62}`}
                  fill="none" stroke={`url(#${uid}-rim)`} strokeWidth="2.8"
                  strokeLinecap="round" opacity="0.95" />
                <path d={`M ${60 - headR * 0.86} 40 A ${headR} ${headR} 0 0 0 ${60 - headR * 0.66} ${46 + headR * 0.7}`}
                  fill="none" stroke={accent} strokeWidth="1.5"
                  strokeLinecap="round" opacity="0.5" />
              </>
            )}
          </>
        )}
        {cinematic && v.body === "robot" && (
          <>
            <path d="M82 26 A26 26 0 0 1 84 56" fill="none" stroke={rim}
              strokeWidth="2.6" strokeLinecap="round" opacity="0.9" />
            <rect x="40" y="54" width="40" height="4" rx="2" fill={accent} opacity="0.8" />
            {[42, 78].map((x) => (
              <circle key={x} cx={x} cy="40" r="3" fill={rim} opacity="0.9" />
            ))}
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
        {cinematic && (
          <>
            <circle cx="94" cy="88" r="17" fill={accent} opacity="0.22" />
            <circle cx="94" cy="88" r="14" fill="none" stroke={rim}
              strokeWidth="1.4" strokeDasharray="4 5" opacity="0.85"
              transform={`rotate(${r("orb") * 360} 94 88)`} />
          </>
        )}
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
