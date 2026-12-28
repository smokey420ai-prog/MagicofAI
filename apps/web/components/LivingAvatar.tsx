"use client";
/* LivingAvatar (v45): an original Magic of AI Multiverse SVG character
 * that breathes, blinks, looks around, lip-syncs while talking, walks
 * with a human-like arm/leg swing, and emotes. Fully customizable from
 * the device-saved look in localStorage; no new dependencies. */
import { useEffect, useId, useState } from "react";

export const LIVING_AVATAR_STORAGE_KEY = "magic-avatar-look-v45";
export const LIVING_AVATAR_CHANGED_EVENT = "magic-avatar-look-v45-changed";

export const AVATAR_FORMS = ["human", "elf", "dragonkin", "robot", "fairy", "alien", "elemental", "beast"] as const;
export const HAIR_STYLES = ["spiky", "long", "mohawk", "buns", "bald", "curly"] as const;
export const OUTFIT_STYLES = ["robes", "armor", "casual", "formal", "fantasy", "sci-fi", "steampunk", "cyber", "neon", "royal"] as const;
export const PATTERNS = ["none", "stars", "stripes", "dots", "diamonds", "waves", "flames", "runes"] as const;
export const ACCESSORIES = ["wings", "horns", "tail", "cape", "none"] as const;
export const EMBLEMS = ["star", "moon", "heart", "bolt", "leaf", "gem", "crown", "spiral"] as const;
export const EXPRESSIONS = [
  "neutral", "happy", "sad", "angry", "surprised", "love", "wink", "sleepy",
  "excited", "thinking", "laugh", "cry", "cool", "scared", "proud", "calm",
] as const;

export type AvatarForm = (typeof AVATAR_FORMS)[number];
export type HairStyle = (typeof HAIR_STYLES)[number];
export type OutfitStyle = (typeof OUTFIT_STYLES)[number];
export type PatternStyle = (typeof PATTERNS)[number];
export type AccessoryStyle = (typeof ACCESSORIES)[number];
export type EmblemStyle = (typeof EMBLEMS)[number];
export type Expression = (typeof EXPRESSIONS)[number];
export type Emote = "wave" | "dance" | "bow" | "cheer" | "none";

export interface LivingAvatarLook {
  form: AvatarForm;
  skin: string;
  hairStyle: HairStyle;
  hairColor: string;
  outfit: OutfitStyle;
  outfitColor: string;
  pattern: PatternStyle;
  accessory: AccessoryStyle;
  aura: string;
  emblem: EmblemStyle;
  expression: Expression;
}

export const DEFAULT_LIVING_AVATAR_LOOK: LivingAvatarLook = {
  form: "human",
  skin: "#f2c9a0",
  hairStyle: "spiky",
  hairColor: "#7c3aed",
  outfit: "fantasy",
  outfitColor: "#312e81",
  pattern: "stars",
  accessory: "cape",
  aura: "#a855f7",
  emblem: "star",
  expression: "happy",
};

const oneOf = <T extends readonly string[]>(list: T, v: unknown, fallback: T[number]): T[number] =>
  typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T[number]) : fallback;
const colorOf = (v: unknown, fallback: string) =>
  typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v) ? v : fallback;

/** Merge untrusted/partial data over the defaults, field by field. */
export function normalizeLivingAvatarLook(raw: unknown): LivingAvatarLook {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_LIVING_AVATAR_LOOK;
  return {
    form: oneOf(AVATAR_FORMS, r.form, d.form),
    skin: colorOf(r.skin, d.skin),
    hairStyle: oneOf(HAIR_STYLES, r.hairStyle, d.hairStyle),
    hairColor: colorOf(r.hairColor, d.hairColor),
    outfit: oneOf(OUTFIT_STYLES, r.outfit, d.outfit),
    outfitColor: colorOf(r.outfitColor, d.outfitColor),
    pattern: oneOf(PATTERNS, r.pattern, d.pattern),
    accessory: oneOf(ACCESSORIES, r.accessory, d.accessory),
    aura: colorOf(r.aura, d.aura),
    emblem: oneOf(EMBLEMS, r.emblem, d.emblem),
    expression: oneOf(EXPRESSIONS, r.expression, d.expression),
  };
}

export function loadLivingAvatarLook(): LivingAvatarLook {
  try {
    return normalizeLivingAvatarLook(JSON.parse(localStorage.getItem(LIVING_AVATAR_STORAGE_KEY) || "null"));
  } catch {
    return { ...DEFAULT_LIVING_AVATAR_LOOK };
  }
}

export function saveLivingAvatarLook(look: LivingAvatarLook): void {
  try {
    localStorage.setItem(LIVING_AVATAR_STORAGE_KEY, JSON.stringify(look));
    window.dispatchEvent(new CustomEvent(LIVING_AVATAR_CHANGED_EVENT, { detail: look }));
  } catch { /* storage unavailable — preview still works */ }
}

/** Lighten (amt > 0) or darken (amt < 0) a #rrggbb color. */
function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(amt > 0 ? c + (255 - c) * amt : c * (1 + amt))));
  return `#${[f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

const BROWS: Record<Expression, [string, string]> = {
  neutral: ["M70 62 Q79 58 88 62", "M112 62 Q121 58 130 62"],
  happy: ["M70 60 Q79 55 88 60", "M112 60 Q121 55 130 60"],
  sad: ["M70 58 Q79 64 88 60", "M112 60 Q121 64 130 58"],
  angry: ["M70 56 L88 65", "M130 56 L112 65"],
  surprised: ["M70 54 Q79 50 88 54", "M112 54 Q121 50 130 54"],
  love: ["M70 59 Q79 54 88 59", "M112 59 Q121 54 130 59"],
  wink: ["M70 58 Q79 53 88 58", "M112 62 Q121 58 130 62"],
  sleepy: ["M70 63 Q79 61 88 63", "M112 63 Q121 61 130 63"],
  excited: ["M70 55 Q79 50 88 55", "M112 55 Q121 50 130 55"],
  thinking: ["M70 56 Q79 52 88 57", "M112 63 Q121 60 130 63"],
  laugh: ["M70 58 Q79 53 88 58", "M112 58 Q121 53 130 58"],
  cry: ["M70 57 Q79 63 88 59", "M112 59 Q121 63 130 57"],
  cool: ["M70 61 Q79 58 88 61", "M112 61 Q121 58 130 61"],
  scared: ["M70 54 Q79 49 88 55", "M112 55 Q121 49 130 54"],
  proud: ["M70 59 Q79 55 88 60", "M112 60 Q121 55 130 59"],
  calm: ["M70 61 Q79 58 88 61", "M112 61 Q121 58 130 61"],
};

const MOUTHS: Record<Expression, string> = {
  neutral: "M90 104 Q100 107 110 104",
  happy: "M88 102 Q100 114 112 102",
  sad: "M89 110 Q100 101 111 110",
  angry: "M90 108 L110 106",
  surprised: "M100 103 m-5 0 a5 6 0 1 0 10 0 a5 6 0 1 0 -10 0",
  love: "M88 101 Q100 115 112 101",
  wink: "M89 104 Q102 112 112 102",
  sleepy: "M100 105 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0",
  excited: "M87 101 Q100 118 113 101 Q100 108 87 101 Z",
  thinking: "M92 107 Q101 104 109 108",
  laugh: "M86 100 Q100 120 114 100 Q100 107 86 100 Z",
  cry: "M89 111 Q94 105 100 110 Q106 105 111 111",
  cool: "M90 105 Q103 110 111 103",
  scared: "M88 107 Q93 102 98 107 Q103 112 108 107 Q111 104 113 107",
  proud: "M89 103 Q100 112 111 103",
  calm: "M90 103 Q100 110 110 103",
};

function emblemPath(emblem: EmblemStyle, cx: number, cy: number, s: number): string {
  const p = (pts: [number, number][]) =>
    pts.map(([x, y], i) => `${i ? "L" : "M"}${cx + x * s} ${cy + y * s}`).join(" ") + " Z";
  switch (emblem) {
    case "moon": return `M${cx + 6 * s} ${cy - 9 * s} A10 ${10 * s} 0 1 0 ${cx + 6 * s} ${cy + 9 * s} A8 ${8 * s} 0 1 1 ${cx + 6 * s} ${cy - 9 * s} Z`;
    case "heart": return `M${cx} ${cy + 9 * s} C${cx - 13 * s} ${cy - 1 * s} ${cx - 7 * s} ${cy - 11 * s} ${cx} ${cy - 4 * s} C${cx + 7 * s} ${cy - 11 * s} ${cx + 13 * s} ${cy - 1 * s} ${cx} ${cy + 9 * s} Z`;
    case "bolt": return p([[3, -11], [-6, 2], [-1, 2], [-3, 11], [7, -3], [1, -3]]);
    case "leaf": return `M${cx - 8 * s} ${cy + 8 * s} Q${cx - 9 * s} ${cy - 9 * s} ${cx + 9 * s} ${cy - 9 * s} Q${cx + 9 * s} ${cy + 8 * s} ${cx - 8 * s} ${cy + 8 * s} Z`;
    case "gem": return p([[-8, -4], [-3, -10], [4, -10], [9, -4], [0, 11]]);
    case "crown": return p([[-10, 8], [-10, -6], [-4, 1], [0, -10], [4, 1], [10, -6], [10, 8]]);
    case "spiral": return `M${cx} ${cy} m-2 0 a2 ${2 * s} 0 1 1 4 0 a5 ${5 * s} 0 1 1 -10 0 a9 ${9 * s} 0 1 1 18 0`;
    default: return p([[0, -11], [3, -3], [11, -3], [5, 2], [7, 10], [0, 5], [-7, 10], [-5, 2], [-11, -3], [-3, -3]]);
  }
}

export interface LivingAvatarProps {
  size?: number;
  talking?: boolean;
  moving?: boolean;
  /** Gait speed multiplier when moving (1 = walk, ~1.9 = run). */
  speed?: number;
  emote?: Emote;
  lookOverride?: Partial<LivingAvatarLook>;
  label?: string;
  /** Show the glowing Multiverse wrist-phone on the avatar's wrist. */
  wristPhone?: boolean;
}

const CSS = `
.la45 *{transform-box:fill-box}
.la45-sway{transform-origin:50% 92%;animation:la45Sway 4.6s ease-in-out infinite}
.la45-breathe{transform-origin:50% 100%;animation:la45Breathe 3.4s ease-in-out infinite}
.la45-head{transform-origin:50% 88%;animation:la45Head 5.2s ease-in-out infinite}
.la45-lids{transform-origin:50% 0%;animation:la45Blink 4.4s ease-in-out infinite}
.la45-gaze{animation:la45Gaze 7s ease-in-out infinite}
.la45-talk{transform-origin:50% 50%;animation:la45Talk .32s ease-in-out infinite alternate}
.la45-aura{transform-origin:50% 50%;animation:la45Aura 3.8s ease-in-out infinite}
.la45-bob{animation:la45Bob var(--la45-gait,.9s) ease-in-out infinite}
.la45-armL{transform-origin:78% 8%}.la45-armR{transform-origin:22% 8%}
.la45-legL{transform-origin:50% 4%}.la45-legR{transform-origin:50% 4%}
.la45-moving .la45-armL{animation:la45Swing var(--la45-gait,.9s) ease-in-out infinite}
.la45-moving .la45-armR{animation:la45Swing var(--la45-gait,.9s) ease-in-out infinite reverse}
.la45-moving .la45-legL{animation:la45Swing var(--la45-gait,.9s) ease-in-out infinite reverse}
.la45-moving .la45-legR{animation:la45Swing var(--la45-gait,.9s) ease-in-out infinite}
.la45-wingL{transform-origin:96% 70%;animation:la45Flap 2.6s ease-in-out infinite}
.la45-wingR{transform-origin:4% 70%;animation:la45Flap 2.6s ease-in-out infinite reverse}
.la45-tail{transform-origin:8% 12%;animation:la45Wag 1.8s ease-in-out infinite}
.la45-cape{transform-origin:50% 0%;animation:la45Cape 3.6s ease-in-out infinite}
.la45-emote-wave .la45-armR{animation:la45Wave 1s ease-in-out infinite}
.la45-emote-cheer .la45-armL{animation:la45CheerL .7s ease-in-out infinite alternate}
.la45-emote-cheer .la45-armR{animation:la45CheerR .7s ease-in-out infinite alternate}
.la45-emote-cheer .la45-bob{animation:la45Jump .7s ease-in-out infinite alternate}
.la45-emote-dance .la45-bob{animation:la45Dance .8s ease-in-out infinite}
.la45-emote-dance .la45-armL{animation:la45CheerL .8s ease-in-out infinite alternate}
.la45-emote-dance .la45-armR{animation:la45CheerR .8s ease-in-out infinite alternate-reverse}
.la45-emote-bow .la45-upper{transform-origin:50% 96%;animation:la45Bow 2.2s ease-in-out infinite}
.la45-wristphone{transform-origin:50% 50%;animation:la45WristPulse 2.6s ease-in-out infinite}
@keyframes la45Sway{0%,100%{transform:rotate(-1.1deg)}50%{transform:rotate(1.1deg)}}
@keyframes la45Breathe{0%,100%{transform:scaleY(1) translateY(0)}50%{transform:scaleY(1.025) translateY(-1.6px)}}
@keyframes la45Head{0%,100%{transform:rotate(-1.6deg)}50%{transform:rotate(1.6deg) translateY(-.8px)}}
@keyframes la45Blink{0%,92%,100%{transform:scaleY(0)}95.5%{transform:scaleY(1)}}
@keyframes la45Gaze{0%,22%,100%{transform:translate(0,0)}32%,48%{transform:translate(2.6px,.4px)}58%,74%{transform:translate(-2.6px,-.6px)}84%,92%{transform:translate(0,1.2px)}}
@keyframes la45Talk{from{transform:scaleY(.25)}to{transform:scaleY(1.15)}}
@keyframes la45Aura{0%,100%{transform:scale(1);opacity:.75}50%{transform:scale(1.06);opacity:1}}
@keyframes la45Bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
@keyframes la45Swing{0%,100%{transform:rotate(17deg)}50%{transform:rotate(-17deg)}}
@keyframes la45Flap{0%,100%{transform:rotate(0deg)}50%{transform:rotate(-7deg)}}
@keyframes la45Wag{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(9deg)}}
@keyframes la45Cape{0%,100%{transform:rotate(-1.4deg)}50%{transform:rotate(1.8deg)}}
@keyframes la45Wave{0%,100%{transform:rotate(-148deg)}50%{transform:rotate(-122deg)}}
@keyframes la45CheerL{from{transform:rotate(24deg)}to{transform:rotate(158deg)}}
@keyframes la45CheerR{from{transform:rotate(-24deg)}to{transform:rotate(-158deg)}}
@keyframes la45Jump{from{transform:translateY(0)}to{transform:translateY(-11px)}}
@keyframes la45Dance{0%,100%{transform:translateY(0) rotate(-3deg)}50%{transform:translateY(-7px) rotate(3deg)}}
@keyframes la45Bow{0%,100%{transform:rotate(0deg)}42%,62%{transform:rotate(15deg) translateY(5px)}}
@keyframes la45WristPulse{0%,100%{opacity:.82;transform:scale(1)}50%{opacity:1;transform:scale(1.05)}}
@media (prefers-reduced-motion: reduce){.la45 *{animation:none !important}}
`;

export default function LivingAvatar({
  size = 220, talking = false, moving = false, speed = 1,
  emote = "none", lookOverride, label = "Your living avatar", wristPhone = true,
}: LivingAvatarProps) {
  const [stored, setStored] = useState<LivingAvatarLook>(DEFAULT_LIVING_AVATAR_LOOK);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  useEffect(() => {
    setStored(loadLivingAvatarLook());
    const onChange = () => setStored(loadLivingAvatarLook());
    window.addEventListener(LIVING_AVATAR_CHANGED_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(LIVING_AVATAR_CHANGED_EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);
  const look = normalizeLivingAvatarLook({ ...stored, ...lookOverride });
  const { form, skin, hairStyle, hairColor, outfit, outfitColor, pattern, accessory, aura, emblem, expression } = look;
  const skinDark = shade(skin, -0.22);
  const clothDark = shade(outfitColor, -0.32);
  const clothLight = shade(outfitColor, 0.28);
  const hairDark = shade(hairColor, -0.3);
  const robot = form === "robot";
  const longOutfit = outfit === "robes" || outfit === "royal" || outfit === "formal";
  const gait = `${(0.95 / Math.max(0.3, speed)).toFixed(2)}s`;

  const eye = (cx: number, side: "L" | "R") => {
    const closed = expression === "sleepy" || expression === "laugh" || (expression === "wink" && side === "R");
    if (expression === "love")
      return <path d={emblemPath("heart", cx, 76, 0.62)} fill="#f43f5e" />;
    if (closed)
      return <path d={`M${cx - 8} 76 Q${cx} ${expression === "sleepy" ? 81 : 70} ${cx + 8} 76`}
        stroke="#241b33" strokeWidth="3" fill="none" strokeLinecap="round" />;
    const wide = form === "alien" || expression === "scared" || expression === "surprised";
    const iris = robot || form === "elemental" ? aura : "#4c2a85";
    return (
      <g>
        <ellipse cx={cx} cy="76" rx={wide ? 9.5 : 8} ry={wide ? 11 : 9} fill="#fff" />
        <g className="la45-gaze">
          <circle cx={cx} cy="77" r={expression === "scared" ? 3 : 4.6} fill={iris} />
          <circle cx={cx} cy="77" r="2.1" fill="#171126" />
          <circle cx={cx + 1.8} cy="74.8" r="1.5" fill="#fff" />
        </g>
        <path d={`M${cx - 8} 71 Q${cx} 66 ${cx + 8} 71`} stroke="#241b33" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      </g>
    );
  };

  const patternMarks = () => {
    const fill = shade(outfitColor, 0.45);
    const spots: [number, number][] = [[78, 150], [100, 140], [122, 150], [86, 172], [114, 172], [100, 190]];
    switch (pattern) {
      case "stars": return spots.map(([x, y]) => <path key={`${x}-${y}`} d={emblemPath("star", x, y, 0.45)} fill={fill} opacity=".8" />);
      case "dots": return spots.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="4" fill={fill} opacity=".8" />);
      case "diamonds": return spots.map(([x, y]) => <path key={`${x}-${y}`} d={`M${x} ${y - 7} L${x + 6} ${y} L${x} ${y + 7} L${x - 6} ${y} Z`} fill={fill} opacity=".8" />);
      case "stripes": return [146, 162, 178, 194].map((y) => <rect key={y} x="58" y={y} width="84" height="6" fill={fill} opacity=".55" />);
      case "waves": return [148, 166, 184].map((y) => <path key={y} d={`M58 ${y} Q79 ${y - 9} 100 ${y} Q121 ${y + 9} 142 ${y}`} stroke={fill} strokeWidth="4" fill="none" opacity=".7" />);
      case "flames": return spots.slice(0, 4).map(([x, y]) => <path key={`${x}-${y}`} d={`M${x} ${y + 8} Q${x - 7} ${y} ${x} ${y - 11} Q${x + 8} ${y - 1} ${x} ${y + 8} Z`} fill={aura} opacity=".75" />);
      case "runes": return spots.map(([x, y], i) => <text key={`${x}-${y}`} x={x - 4} y={y + 5} fontSize="13" fill={fill} opacity=".9">{["✦", "☾", "✧", "♆", "✩", "☀"][i]}</text>);
      default: return null;
    }
  };

  const outfitDetail = () => {
    switch (outfit) {
      case "armor": return (<g>
        <path d="M72 138 Q100 128 128 138 L124 168 Q100 178 76 168 Z" fill={clothLight} stroke={clothDark} strokeWidth="2" />
        <circle cx="68" cy="132" r="13" fill={clothLight} stroke={clothDark} strokeWidth="2" />
        <circle cx="132" cy="132" r="13" fill={clothLight} stroke={clothDark} strokeWidth="2" />
        <rect x="74" y="182" width="52" height="9" rx="4" fill={clothDark} />
      </g>);
      case "casual": return (<g>
        <path d="M82 126 Q100 140 118 126 L114 142 Q100 150 86 142 Z" fill={clothDark} />
        <rect x="84" y="176" width="32" height="20" rx="6" fill="none" stroke={clothLight} strokeWidth="3" />
        <path d="M92 140 L90 154 M108 140 L110 154" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      </g>);
      case "formal": return (<g>
        <path d="M84 124 L100 158 L116 124 L108 122 L100 134 L92 122 Z" fill="#f8fafc" />
        <path d="M100 134 L95 146 L100 168 L105 146 Z" fill={aura} />
        <path d="M78 124 L92 160 L84 196 M122 124 L108 160 L116 196" stroke={clothDark} strokeWidth="3" fill="none" />
      </g>);
      case "sci-fi": case "cyber": return (<g>
        <circle cx="100" cy="152" r="11" fill="none" stroke={aura} strokeWidth="3.5" />
        <path d="M70 140 L88 148 M130 140 L112 148 M78 186 L94 172 M122 186 L106 172" stroke={aura} strokeWidth="3" strokeLinecap="round" />
        <rect x="80" y="124" width="40" height="8" rx="4" fill={clothDark} />
      </g>);
      case "steampunk": return (<g>
        <path d="M84 124 L100 150 L116 124" stroke="#d97706" strokeWidth="4" fill="none" />
        {[158, 172, 186].map((y) => <circle key={y} cx="100" cy={y} r="3.4" fill="#fbbf24" />)}
        <circle cx="80" cy="166" r="9" fill="none" stroke="#d97706" strokeWidth="4" strokeDasharray="4 3" />
        <rect x="72" y="192" width="56" height="9" rx="4" fill="#78350f" />
      </g>);
      case "neon": return (<g>
        <path d="M66 146 Q100 160 134 146 M68 176 Q100 190 132 176" stroke={aura} strokeWidth="5" fill="none" strokeLinecap="round" />
        <path d="M84 126 L100 146 L116 126" stroke={aura} strokeWidth="4" fill="none" />
      </g>);
      case "royal": return (<g>
        <path d="M76 122 Q100 142 124 122 L118 108 Q100 120 82 108 Z" fill="#f8fafc" />
        <path d="M68 196 Q100 184 132 196" stroke="#fbbf24" strokeWidth="5" fill="none" />
        {[84, 100, 116].map((x) => <circle key={x} cx={x} cy="150" r="3.4" fill="#fbbf24" />)}
      </g>);
      case "robes": return (<g>
        <path d="M80 124 L100 164 L120 124" stroke={aura} strokeWidth="4" fill="none" />
        <rect x="72" y="178" width="56" height="9" rx="4" fill={aura} opacity=".85" />
        <path d="M76 210 Q100 200 124 210" stroke={clothLight} strokeWidth="4" fill="none" />
      </g>);
      default: return (<g>{/* fantasy */}
        <path d="M80 124 Q100 140 120 124 L114 142 Q100 150 86 142 Z" fill={clothDark} />
        <rect x="72" y="184" width="56" height="10" rx="5" fill={clothDark} />
        <circle cx="100" cy="189" r="6" fill={aura} />
        <path d="M70 140 L84 184 M130 140 L116 184" stroke={clothLight} strokeWidth="3" opacity=".7" />
      </g>);
    }
  };

  const hair = () => {
    if (hairStyle === "bald")
      return <ellipse cx="84" cy="42" rx="13" ry="6" fill="#fff" opacity=".45" transform="rotate(-18 84 42)" />;
    switch (hairStyle) {
      case "long": return (<g fill={hairColor}>
        <path d="M60 92 Q52 30 100 28 Q148 30 140 92 L146 158 Q132 166 128 150 L126 84 Q112 58 100 58 Q88 58 74 84 L72 150 Q68 166 54 158 Z" />
        <path d="M66 70 Q100 44 134 70 Q118 52 100 54 Q82 52 66 70 Z" fill={hairDark} />
      </g>);
      case "mohawk": return <path d="M88 52 Q84 8 100 4 Q116 8 112 52 Q106 40 100 42 Q94 40 88 52 Z" fill={hairColor} />;
      case "buns": return (<g fill={hairColor}>
        <circle cx="64" cy="40" r="15" /><circle cx="136" cy="40" r="15" />
        <path d="M62 78 Q62 34 100 32 Q138 34 138 78 Q124 54 100 54 Q76 54 62 78 Z" />
        <circle cx="64" cy="40" r="6" fill={hairDark} /><circle cx="136" cy="40" r="6" fill={hairDark} />
      </g>);
      case "curly": return (<g fill={hairColor}>
        {[[70, 52], [84, 38], [100, 33], [116, 38], [130, 52], [64, 68], [136, 68]].map(([x, y]) =>
          <circle key={`${x}-${y}`} cx={x} cy={y} r="14" />)}
        <path d="M64 74 Q100 50 136 74 Q120 58 100 59 Q80 58 64 74 Z" fill={hairDark} />
      </g>);
      default: return (<g fill={hairColor}>{/* spiky */}
        <path d="M60 80 L58 44 L74 58 L76 30 L92 50 L100 24 L110 50 L126 30 L128 58 L143 44 L140 80 Q124 56 100 56 Q76 56 60 80 Z" />
        <path d="M74 62 Q100 48 126 62 Q112 54 100 55 Q88 54 74 62 Z" fill={hairDark} opacity=".65" />
      </g>);
    }
  };

  const ears = () => {
    if (form === "elf" || form === "fairy") return (<g fill={skin} stroke={skinDark} strokeWidth="1.5">
      <path d="M63 72 L34 46 L58 96 Z" /><path d="M137 72 L166 46 L142 96 Z" />
      <path d="M60 74 L46 58 L58 88 Z" fill="#f9a8d4" stroke="none" />
      <path d="M140 74 L154 58 L142 88 Z" fill="#f9a8d4" stroke="none" />
    </g>);
    if (form === "beast" || form === "dragonkin") return (<g fill={skin} stroke={skinDark} strokeWidth="1.5">
      <path d="M68 48 L60 18 L88 36 Z" /><path d="M132 48 L140 18 L112 36 Z" />
      <path d="M69 42 L65 27 L80 37 Z" fill="#f9a8d4" stroke="none" />
      <path d="M131 42 L135 27 L120 37 Z" fill="#f9a8d4" stroke="none" />
    </g>);
    if (robot) return (<g>
      <rect x="50" y="64" width="13" height="26" rx="6" fill={clothDark} />
      <rect x="137" y="64" width="13" height="26" rx="6" fill={clothDark} />
      <circle cx="56" cy="77" r="4" fill={aura} /><circle cx="144" cy="77" r="4" fill={aura} />
    </g>);
    return (<g fill={skin} stroke={skinDark} strokeWidth="1.5">
      <ellipse cx="61" cy="80" rx="8" ry="11" /><ellipse cx="139" cy="80" rx="8" ry="11" />
      <path d="M59 76 Q64 80 59 85 M141 76 Q136 80 141 85" stroke={skinDark} fill="none" />
    </g>);
  };

  return (
    <svg
      width={size} height={size * 1.2} viewBox="0 0 200 240" role="img" aria-label={label}
      className={`la45 ${moving ? "la45-moving" : ""} ${emote !== "none" ? `la45-emote-${emote}` : ""}`}
      style={{ ["--la45-gait" as string]: gait, maxWidth: "100%", height: "auto", flexShrink: 0 }}
    >
      <style>{CSS}</style>
      <defs>
        <radialGradient id={`la45aura${uid}`} cx="50%" cy="42%">
          <stop offset="0%" stopColor={aura} stopOpacity=".55" />
          <stop offset="65%" stopColor={aura} stopOpacity=".18" />
          <stop offset="100%" stopColor={aura} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`la45cloth${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={clothLight} />
          <stop offset="100%" stopColor={outfitColor} />
        </linearGradient>
        <clipPath id={`la45torso${uid}`}>
          <path d={longOutfit ? "M66 128 Q100 112 134 128 L146 224 Q100 236 54 224 Z" : "M66 128 Q100 112 134 128 L138 204 Q100 214 62 204 Z"} />
        </clipPath>
      </defs>

      <ellipse className="la45-aura" cx="100" cy="118" rx="94" ry="112" fill={`url(#la45aura${uid})`} />
      <ellipse cx="100" cy="232" rx="46" ry="6" fill="#000" opacity=".28" />
      {[[30, 60], [170, 48], [24, 150], [178, 140], [52, 24], [152, 96]].map(([x, y]) => (
        <path key={`${x}-${y}`} d={emblemPath("star", x, y, 0.42)} fill={aura} opacity=".8" />
      ))}

      <g className="la45-sway">
        <g className={moving || emote === "cheer" || emote === "dance" ? "la45-bob" : undefined}>
          {/* behind-body accessory */}
          {accessory === "wings" && (<g opacity=".92">
            <path className="la45-wingL" d="M74 140 Q18 128 10 66 Q48 74 66 104 Q34 96 26 70 Q58 92 78 122 Z"
              fill={aura} opacity=".75" />
            <path className="la45-wingR" d="M126 140 Q182 128 190 66 Q152 74 134 104 Q166 96 174 70 Q142 92 122 122 Z"
              fill={aura} opacity=".75" />
          </g>)}
          {accessory === "cape" && (
            <path className="la45-cape" d="M70 122 Q44 180 52 228 Q100 214 148 228 Q156 180 130 122 Q100 136 70 122 Z"
              fill={clothDark} opacity=".95" />
          )}
          {accessory === "tail" && (
            <path className="la45-tail" d="M128 196 Q172 200 176 162 Q186 196 150 214 Q132 218 124 208 Z" fill={skinDark} />
          )}

          {/* legs + shoes (gait swing when moving) */}
          {!longOutfit && (<>
            <g className="la45-legL">
              <path d="M78 198 L76 226 L94 226 L94 200 Z" fill={clothDark} />
              <path d="M72 226 h26 q6 0 6 5 q0 4 -6 4 h-26 Z" fill={aura} />
            </g>
            <g className="la45-legR">
              <path d="M106 200 L106 226 L124 226 L122 198 Z" fill={clothDark} />
              <path d="M102 226 h26 q6 0 6 5 q0 4 -6 4 h-26 Z" fill={aura} />
            </g>
          </>)}

          <g className="la45-upper">
            {/* arms: sleeve + hand, swing opposite the legs */}
            <g className="la45-armL">
              <path d="M70 132 Q48 150 44 184" stroke={outfitColor} strokeWidth="19" strokeLinecap="round" fill="none" />
              <path d="M70 132 Q56 144 50 160" stroke={clothLight} strokeWidth="19" strokeLinecap="round" fill="none" opacity=".55" />
              <circle cx="44" cy="190" r="9.5" fill={skin} stroke={skinDark} strokeWidth="1.5" />
              {form === "beast" && <path d="M38 196 l-3 7 M44 198 l0 7 M50 196 l3 7" stroke="#e7e5e4" strokeWidth="2.4" strokeLinecap="round" />}
            </g>
            <g className="la45-armR">
              <path d="M130 132 Q152 150 156 184" stroke={outfitColor} strokeWidth="19" strokeLinecap="round" fill="none" />
              <path d="M130 132 Q144 144 150 160" stroke={clothLight} strokeWidth="19" strokeLinecap="round" fill="none" opacity=".55" />
              <circle cx="156" cy="190" r="9.5" fill={skin} stroke={skinDark} strokeWidth="1.5" />
              {form === "beast" && <path d="M150 196 l-3 7 M156 198 l0 7 M162 196 l3 7" stroke="#e7e5e4" strokeWidth="2.4" strokeLinecap="round" />}
              {wristPhone && (
                <g transform="rotate(-10 155.5 169.5)">
                  <title>Multiverse wrist-phone</title>
                  <rect x="143.5" y="165.5" width="24" height="7" rx="3.5" fill={clothDark} opacity=".92" />
                  <g className="la45-wristphone" style={{ filter: "drop-shadow(0 0 5px #22d3ee)" }}>
                    <rect x="147" y="157" width="17" height="24" rx="4.5" fill="#0b1b33" stroke="#67e8f9" strokeWidth="1.6" />
                    <rect x="149.5" y="160.5" width="12" height="15" rx="2" fill="#22d3ee" opacity=".9" />
                    <circle cx="155.5" cy="164.5" r="2.1" fill="#ecfeff" />
                    <path d="M151.5 169.5 h8 M151.5 172.8 h5.5" stroke="#ecfeff" strokeWidth="1.5" strokeLinecap="round" />
                    <circle cx="155.5" cy="178.6" r="1.3" fill="#a5f3fc" />
                  </g>
                </g>
              )}
            </g>

            {/* torso: breathing chest */}
            <g className="la45-breathe">
              <path d={longOutfit ? "M66 128 Q100 112 134 128 L146 224 Q100 236 54 224 Z" : "M66 128 Q100 112 134 128 L138 204 Q100 214 62 204 Z"}
                fill={`url(#la45cloth${uid})`} stroke={clothDark} strokeWidth="2" />
              <g clipPath={`url(#la45torso${uid})`}>{patternMarks()}</g>
              {outfitDetail()}
              <path d={emblemPath(emblem, 100, outfit === "formal" ? 178 : 160, 0.85)}
                fill={aura} stroke="#fff" strokeWidth="1.4" opacity=".95"
                style={{ filter: `drop-shadow(0 0 4px ${aura})` }} />
            </g>

            {/* neck + head */}
            <rect x="90" y="104" width="20" height="22" rx="7" fill={skinDark} />
            <g className="la45-head">
              {ears()}
              {accessory === "horns" && (<g fill={aura}>
                <path d="M72 44 Q52 22 44 6 Q70 14 82 36 Z" />
                <path d="M128 44 Q148 22 156 6 Q130 14 118 36 Z" />
              </g>)}
              {form === "alien" && (<g stroke={skinDark} strokeWidth="3.5" strokeLinecap="round">
                <path d="M82 36 Q74 16 62 10" fill="none" /><path d="M118 36 Q126 16 138 10" fill="none" />
                <circle cx="60" cy="10" r="6" fill={aura} stroke="none" />
                <circle cx="140" cy="10" r="6" fill={aura} stroke="none" />
              </g>)}
              {robot && (<g>
                <path d="M100 34 L100 14" stroke={clothDark} strokeWidth="4" strokeLinecap="round" />
                <circle cx="100" cy="11" r="6.5" fill={aura} style={{ filter: `drop-shadow(0 0 5px ${aura})` }} />
              </g>)}
              {form === "elemental" && (
                <path d="M100 4 Q112 22 104 34 Q124 24 120 44 Q100 32 80 44 Q76 24 96 34 Q88 22 100 4 Z"
                  fill={aura} opacity=".9" />
              )}

              {robot
                ? <rect x="60" y="34" width="80" height="82" rx="24" fill={skin} stroke={skinDark} strokeWidth="2.5" />
                : <ellipse cx="100" cy="76" rx={form === "alien" ? 43 : 40} ry="44" fill={skin} stroke={skinDark} strokeWidth="1.5" />}
              {robot && <rect x="68" y="48" width="64" height="56" rx="16" fill="#171126" opacity=".88" />}

              {/* form markings */}
              {(form === "dragonkin" || form === "beast") && (<g fill={skinDark} opacity=".55">
                <path d="M78 52 q6 -6 12 0 q-6 5 -12 0 M110 52 q6 -6 12 0 q-6 5 -12 0 M94 44 q6 -6 12 0 q-6 5 -12 0" />
              </g>)}
              {form === "elemental" && (<g stroke={aura} strokeWidth="2.4" fill="none" opacity=".9">
                <path d="M70 92 q6 6 0 12 M130 92 q-6 6 0 12" />
                <circle cx="100" cy="50" r="4" fill={aura} stroke="none" />
              </g>)}
              {form === "fairy" && [[72, 58], [128, 58], [100, 46]].map(([x, y]) => (
                <path key={`${x}-${y}`} d={emblemPath("star", x, y, 0.34)} fill={aura} />
              ))}
              {(form === "beast" || form === "dragonkin") && (
                <ellipse cx="100" cy="99" rx="17" ry="12" fill={shade(skin, 0.32)} opacity=".9" />
              )}

              {hair()}

              {/* brows */}
              <path d={BROWS[expression][0]} stroke={robot ? aura : hairDark} strokeWidth="3.4" fill="none" strokeLinecap="round" />
              <path d={BROWS[expression][1]} stroke={robot ? aura : hairDark} strokeWidth="3.4" fill="none" strokeLinecap="round" />

              {/* eyes + blinking eyelids */}
              {expression === "cool" ? (<g>
                <path d="M64 70 h30 l-4 16 q-11 5 -22 0 Z M106 70 h30 l-4 16 q-11 5 -22 0 Z" fill="#171126" />
                <path d="M64 72 L52 66 M136 72 L148 66 M94 74 h12" stroke="#171126" strokeWidth="4" />
                <path d="M70 74 l12 8 M112 74 l12 8" stroke="#fff" strokeWidth="3" opacity=".55" strokeLinecap="round" />
              </g>) : (<>
                {eye(79, "L")}{eye(121, "R")}
                <g className="la45-lids" fill={robot ? "#171126" : skin}>
                  <rect x="68" y="63" width="22" height="24" rx="9" />
                  <rect x="110" y="63" width="22" height="24" rx="9" />
                </g>
              </>)}

              {/* nose, cheeks, freckles */}
              {form === "beast" || form === "dragonkin"
                ? <path d="M93 94 Q100 89 107 94 Q104 100 100 100 Q96 100 93 94 Z" fill="#7f1d3d" />
                : <path d="M100 82 Q104 90 99 94 Q102 96 105 95" stroke={skinDark} strokeWidth="2.4" fill="none" strokeLinecap="round" />}
              <circle cx="70" cy="94" r="7" fill="#f9a8d4" opacity={expression === "love" || expression === "happy" ? ".75" : ".45"} />
              <circle cx="130" cy="94" r="7" fill="#f9a8d4" opacity={expression === "love" || expression === "happy" ? ".75" : ".45"} />
              {[[76, 90], [82, 93], [118, 93], [124, 90]].map(([x, y]) => (
                <circle key={`${x}-${y}`} cx={x} cy={y} r="1.3" fill={skinDark} opacity=".65" />
              ))}
              {expression === "cry" && (<g fill="#38bdf8">
                <path d="M72 88 q-5 12 0 16 q5 -4 0 -16 M128 88 q-5 12 0 16 q5 -4 0 -16" />
              </g>)}
              {expression === "sleepy" && <text x="140" y="52" fontSize="17" fontWeight="bold" fill={aura}>z</text>}
              {expression === "thinking" && <text x="142" y="50" fontSize="19" fontWeight="bold" fill={aura}>?</text>}

              {/* mouth: lip-sync while talking, expression shape otherwise */}
              {talking ? (
                <g>
                  <ellipse className="la45-talk" cx="100" cy="106" rx="8" ry="7" fill="#7f1d3d" />
                  <ellipse cx="100" cy="109" rx="4.6" ry="2.6" fill="#fb7185" />
                  <path d="M92 101 Q100 98 108 101" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
                </g>
              ) : (
                <g>
                  <path d={MOUTHS[expression]}
                    fill={["excited", "laugh", "surprised", "sleepy"].includes(expression) ? "#7f1d3d" : "none"}
                    stroke="#7f1d3d" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
                  {(expression === "laugh" || expression === "excited") &&
                    <path d="M91 103 Q100 108 109 103 L107 108 Q100 112 93 108 Z" fill="#fff" />}
                  {form === "dragonkin" && <path d="M92 107 l3 6 l3 -6 M104 107 l3 6 l3 -6" fill="#fff" />}
                </g>
              )}
            </g>
          </g>
        </g>
      </g>
    </svg>
  );
}
