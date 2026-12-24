/* Living Faces engine (Dec 23, 2026, James: avatars/characters/
 * citizens show facial expressions + features matching personality
 * and feelings, facial movement while talking, and blink + breathe
 * like a human even when not talking — same for every character and
 * citizen in the whole app and website).
 *
 * Pure deterministic math, CPU SVG/CSS friendly:
 * - Distinct facial features per identity seed (skin/hair/eye hues,
 *   eye shape, brow weight, nose, jaw, cheeks, markings, accessory).
 * - 16 expressions with blendable parameters, driven by personality
 *   baseline, mood/story context, dialogue sentiment, avatar state,
 *   and how the user is acting in text/voice conversation. NO camera
 *   or biometric emotion inference — text/voice-tone keywords only,
 *   and the UI labels the current expression in words.
 * - Talking lip-sync: viseme mouth shapes from the spoken text's
 *   letters (phoneme approximation) + amplitude envelope, jaw/cheek/
 *   brow/head movement synced to the words.
 * - Idle alive: seeded natural blinking (varied 2.4–5.8s intervals,
 *   occasional double-blink), breathing chest/shoulder rise, micro
 *   gaze + head shifts, personality idle quirks.
 * LOD honesty: near characters animate fully; mid crowds simplify
 * to blink/breath/expression; far crowds are silhouettes. Nobody
 * claims a billion citizens animate simultaneously — faces wake
 * when you meet them. Ambient facial/idle life is free; talking and
 * meaningful actions keep shown-first credit costs, owner free.
 * Original designs only, no real-person likeness or lookalikes. */

export type Expression =
  | "neutral" | "happy" | "excited" | "curious" | "thoughtful"
  | "surprised" | "worried" | "sad" | "determined" | "playful"
  | "proud" | "embarrassed" | "scared" | "angry" | "sleepy"
  | "laughing";

export interface FaceParams {
  browAngle: number;   // degrees, + = inner brows up (worried), - = angled down (angry/determined)
  browRaise: number;   // px up
  eyeOpen: number;     // 0..1
  eyeSquint: number;   // 0..1 happy-cheek squint
  mouthCurve: number;  // -1 frown .. 1 smile
  mouthOpen: number;   // 0..1
  cheekRaise: number;  // 0..1
  headTilt: number;    // degrees
  gazeX: number;       // -1..1
  gazeY: number;       // -1..1
}

export const EXPRESSIONS: Record<Expression, FaceParams> = {
  neutral:    { browAngle: 0,   browRaise: 0, eyeOpen: 1,    eyeSquint: 0,   mouthCurve: 0.1,  mouthOpen: 0.04, cheekRaise: 0.1, headTilt: 0,  gazeX: 0,    gazeY: 0 },
  happy:      { browAngle: 4,   browRaise: 1, eyeOpen: 0.92, eyeSquint: 0.45, mouthCurve: 0.85, mouthOpen: 0.22, cheekRaise: 0.8, headTilt: 2,  gazeX: 0,    gazeY: -0.1 },
  excited:    { browAngle: 8,   browRaise: 3, eyeOpen: 1.05, eyeSquint: 0.3,  mouthCurve: 1,    mouthOpen: 0.55, cheekRaise: 0.9, headTilt: -3, gazeX: 0,    gazeY: -0.2 },
  curious:    { browAngle: 6,   browRaise: 2, eyeOpen: 1.02, eyeSquint: 0,    mouthCurve: 0.25, mouthOpen: 0.12, cheekRaise: 0.2, headTilt: 7,  gazeX: 0.4,  gazeY: -0.1 },
  thoughtful: { browAngle: -4,  browRaise: 0, eyeOpen: 0.82, eyeSquint: 0.15, mouthCurve: -0.05, mouthOpen: 0.03, cheekRaise: 0.05, headTilt: -5, gazeX: 0.55, gazeY: 0.35 },
  surprised:  { browAngle: 12,  browRaise: 4, eyeOpen: 1.18, eyeSquint: 0,    mouthCurve: 0,    mouthOpen: 0.6,  cheekRaise: 0.1, headTilt: -2, gazeX: 0,    gazeY: -0.15 },
  worried:    { browAngle: 16,  browRaise: 2, eyeOpen: 0.95, eyeSquint: 0.1,  mouthCurve: -0.55, mouthOpen: 0.1,  cheekRaise: 0,   headTilt: 3,  gazeX: -0.3, gazeY: 0.2 },
  sad:        { browAngle: 14,  browRaise: 1, eyeOpen: 0.72, eyeSquint: 0.05, mouthCurve: -0.8, mouthOpen: 0.05, cheekRaise: 0,   headTilt: 5,  gazeX: 0,    gazeY: 0.5 },
  determined: { browAngle: -14, browRaise: -1, eyeOpen: 0.88, eyeSquint: 0.25, mouthCurve: 0.15, mouthOpen: 0.05, cheekRaise: 0.15, headTilt: 0, gazeX: 0,    gazeY: -0.05 },
  playful:    { browAngle: 6,   browRaise: 2, eyeOpen: 0.9,  eyeSquint: 0.55, mouthCurve: 0.9,  mouthOpen: 0.35, cheekRaise: 0.85, headTilt: 8, gazeX: -0.35, gazeY: -0.1 },
  proud:      { browAngle: 2,   browRaise: 1, eyeOpen: 0.94, eyeSquint: 0.2,  mouthCurve: 0.65, mouthOpen: 0.1,  cheekRaise: 0.5, headTilt: -4, gazeX: 0,    gazeY: -0.25 },
  embarrassed:{ browAngle: 10,  browRaise: 1, eyeOpen: 0.8,  eyeSquint: 0.3,  mouthCurve: 0.3,  mouthOpen: 0.08, cheekRaise: 0.7, headTilt: 9,  gazeX: 0.6,  gazeY: 0.45 },
  scared:     { browAngle: 18,  browRaise: 4, eyeOpen: 1.2,  eyeSquint: 0,    mouthCurve: -0.4, mouthOpen: 0.5,  cheekRaise: 0,   headTilt: -3, gazeX: 0.3,  gazeY: -0.2 },
  angry:      { browAngle: -20, browRaise: -2, eyeOpen: 0.85, eyeSquint: 0.4,  mouthCurve: -0.65, mouthOpen: 0.18, cheekRaise: 0.1, headTilt: 0, gazeX: 0,    gazeY: 0 },
  sleepy:     { browAngle: 2,   browRaise: -1, eyeOpen: 0.42, eyeSquint: 0.1,  mouthCurve: 0.05, mouthOpen: 0.16, cheekRaise: 0.05, headTilt: 6, gazeX: 0,    gazeY: 0.4 },
  laughing:   { browAngle: 8,   browRaise: 2, eyeOpen: 0.55, eyeSquint: 0.9,  mouthCurve: 1,    mouthOpen: 0.75, cheekRaise: 1,   headTilt: -6, gazeX: 0,    gazeY: -0.1 },
};

export function blendParams(a: FaceParams, b: FaceParams, t: number): FaceParams {
  const k = Math.min(1, Math.max(0, t));
  const out = {} as FaceParams;
  (Object.keys(a) as (keyof FaceParams)[]).forEach((key) => {
    out[key] = a[key] + (b[key] - a[key]) * k;
  });
  return out;
}

/** Deterministic hash so every identity blinks/breathes on its own
 * rhythm and keeps distinct features across portrait and scene. */
export function seedHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

export interface FaceFeatures {
  skinHue: number; hairHue: number; eyeHue: number;
  eyeShape: "round" | "almond" | "bright" | "sleepy" | "star";
  browWeight: number; noseSize: number; jawWidth: number;
  cheekFullness: number; hairStyle: string; marking: string;
  accessory: string; blinkInterval: number; breathRate: number;
  idleQuirk: string;
}

const HAIR = ["nebula waves", "star spikes", "moon braid", "comet curls",
  "orbit bun", "crystal fringe", "aurora sweep", "planet rings hair"];
const MARKINGS = ["none", "star freckles", "moon cheek mark", "glow stripe",
  "constellation dots", "comet swirl"];
const ACCESSORIES = ["none", "star earring", "moon pin", "crystal circlet",
  "tiny planet charm", "glow glasses"];
const QUIRKS = ["occasional smile", "glances at the sky", "hums and sways",
  "raises one brow", "looks around curiously", "gentle head bob"];

export function faceFeatures(seed: string): FaceFeatures {
  const r = (salt: string) => seedHash(seed + ":" + salt);
  const pick = <T,>(arr: T[], salt: string) =>
    arr[Math.floor(r(salt) * arr.length) % arr.length];
  return {
    skinHue: Math.floor(r("skin") * 360),
    hairHue: Math.floor(r("hair") * 360),
    eyeHue: Math.floor(r("eye") * 360),
    eyeShape: pick(["round", "almond", "bright", "sleepy", "star"] as const, "eyeshape"),
    browWeight: 2 + r("brow") * 2.4,
    noseSize: 0.7 + r("nose") * 0.7,
    jawWidth: 0.82 + r("jaw") * 0.4,
    cheekFullness: r("cheek"),
    hairStyle: pick(HAIR, "hairstyle"),
    marking: pick(MARKINGS, "marking"),
    accessory: pick(ACCESSORIES, "accessory"),
    blinkInterval: 2.4 + r("blink") * 3.4, // 2.4–5.8s, human-like varied
    breathRate: 0.22 + r("breath") * 0.12, // ~13–20 breaths/min
    idleQuirk: pick(QUIRKS, "quirk"),
  };
}

/** Eyelid openness multiplier at time t (seconds): natural blinks
 * with seeded interval, occasional double-blink, 140ms close/open. */
export function blinkFactor(seed: string, t: number): number {
  const f = faceFeatures(seed);
  const offset = seedHash(seed + ":blink-offset") * f.blinkInterval;
  const cycle = (t + offset) % f.blinkInterval;
  const blink = (at: number) => {
    const d = Math.abs(cycle - at);
    return d < 0.14 ? Math.max(0.06, d / 0.14) : 1;
  };
  let v = blink(0.14);
  if (seedHash(seed + ":double") > 0.72) v = Math.min(v, blink(0.52));
  return v;
}

/** Breathing: 0..1 chest/shoulder rise, seeded rate + phase. */
export function breathFactor(seed: string, t: number): number {
  const f = faceFeatures(seed);
  const phase = seedHash(seed + ":breath-phase") * Math.PI * 2;
  return 0.5 + 0.5 * Math.sin(t * f.breathRate * Math.PI * 2 + phase);
}

/** Micro gaze drift while idle: slow seeded wander, never staring. */
export function gazeDrift(seed: string, t: number): { x: number; y: number } {
  const a = seedHash(seed + ":gaze-a") * Math.PI * 2;
  const b = seedHash(seed + ":gaze-b") * Math.PI * 2;
  return {
    x: Math.sin(t * 0.35 + a) * 0.45 + Math.sin(t * 0.13 + b) * 0.25,
    y: Math.cos(t * 0.27 + b) * 0.3,
  };
}

/** Viseme mouth shape for a letter (phoneme approximation):
 * width/roundness/open drive the talking mouth. */
export function visemeFor(ch: string): { width: number; round: number; open: number } {
  const c = ch.toLowerCase();
  if ("aei".includes(c)) return { width: 1, round: 0.1, open: 0.55 };
  if ("ou".includes(c)) return { width: 0.45, round: 1, open: 0.5 };
  if ("bmp".includes(c)) return { width: 0.8, round: 0.2, open: 0.02 }; // lips closed
  if ("fv".includes(c)) return { width: 0.85, round: 0.1, open: 0.16 };
  if ("szc".includes(c)) return { width: 0.95, round: 0, open: 0.2 };
  if ("ltdn".includes(c)) return { width: 0.8, round: 0.15, open: 0.34 };
  if ("kg".includes(c)) return { width: 0.7, round: 0.3, open: 0.42 };
  if (c === " ") return { width: 0.75, round: 0.2, open: 0.08 };
  return { width: 0.8, round: 0.25, open: 0.3 };
}

/** Talking mouth at progress 0..1 through `text`, with amplitude
 * envelope so jaw/cheeks move with the words, pauses at spaces. */
export function talkingMouth(
  text: string, progress: number,
): { width: number; round: number; open: number; jaw: number } {
  if (!text) return { width: 0.8, round: 0.2, open: 0.04, jaw: 0 };
  const idx = Math.min(text.length - 1,
    Math.max(0, Math.floor(progress * text.length)));
  const cur = visemeFor(text[idx]);
  const next = visemeFor(text[Math.min(text.length - 1, idx + 1)]);
  const frac = progress * text.length - idx;
  const mix = (a: number, b: number) => a + (b - a) * Math.min(1, frac * 1.6);
  const open = mix(cur.open, next.open);
  return { width: mix(cur.width, next.width), round: mix(cur.round, next.round),
           open, jaw: open * 0.8 };
}

/** Expression from dialogue/user text sentiment (keywords only —
 * no camera/biometric inference). Context overrides in the UI. */
export function expressionForText(text: string): Expression {
  const t = text.toLowerCase();
  // Word-boundary matching so "crystal" doesn't trigger "cry" (sad)
  // and "class" doesn't trigger "ass"-style substring accidents.
  const has = (...w: string[]) => w.some((x) =>
    new RegExp(`\\b${x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(t));
  if (has("haha", "lol", "funny", "laugh")) return "laughing";
  if (has("scared", "terrified", "horror", "haunted", "ghost", "dark room")) return "scared";
  if (has("angry", "furious", "rival", "villain", "battle", "boss")) return "angry";
  if (has("sad", "sorry", "lost", "cry", "miss you", "goodbye")) return "sad";
  if (has("worried", "danger", "careful", "help!", "trapped")) return "worried";
  if (has("wow", "amazing", "incredible", "surprise", "whoa")) return "surprised";
  if (has("quest", "challenge", "determined", "never give up", "mythic")) return "determined";
  if (has("won", "victory", "collected", "secured", "proud", "level up")) return "proud";
  if (has("excited", "let's go", "adventure", "treasure", "crystal")) return "excited";
  if (has("why", "how", "what is", "curious", "mystery", "clue")) return "curious";
  if (has("think", "plan", "maybe", "hmm", "consider")) return "thoughtful";
  if (has("sleep", "tired", "yawn", "night")) return "sleepy";
  if (has("oops", "embarrass", "blush", "sorry about that")) return "embarrassed";
  if (has("play", "game", "dance", "celebrate", "party")) return "playful";
  if (has("happy", "great", "love", "thank", "beautiful", "wonderful")) return "happy";
  return "neutral";
}

/** Personality baseline expression offset: cheerful people rest
 * smiling, stoic rest neutral, etc. Blend factor toward baseline. */
export function personalityBaseline(personality: string): Expression {
  const p = personality.toLowerCase();
  if (/cheerful|joyful|warm|kind|playful|funny/.test(p)) return "happy";
  if (/curious|inventor|explorer|scholar/.test(p)) return "curious";
  if (/brave|hero|guardian|determined|champion/.test(p)) return "determined";
  if (/wise|calm|mentor|keeper|thoughtful/.test(p)) return "thoughtful";
  if (/shy|gentle|quiet/.test(p)) return "embarrassed";
  if (/mischievous|trickster|sly/.test(p)) return "playful";
  if (/grumpy|rival|stern/.test(p)) return "angry";
  return "neutral";
}
