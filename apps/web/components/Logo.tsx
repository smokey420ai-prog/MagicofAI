import { useId, type CSSProperties } from "react";

/* ================================================================
   Magic of AI Multiverse — original Magic Multiverse emblem.

   The mark is an inline-SVG orb-galaxy emblem: a glowing gradient
   orb wrapped in tilted orbit rings with small planets and stars.
   No character image anywhere — the public guide is the user's
   own AI assistant avatar + companion, not a fixed character.
   - `variant="mark"` (default): emblem beside the LIVE text
     wordmark "Magic of AI Multiverse" (gradient + glow).
   - `variant="lockup"`: large emblem over the live wordmark
     (hero / splash).
   Props, variants and sizes are unchanged from the previous logo.

   Animation (CSS only, no JS timers — see globals.css `.logo-*`):
   - a small orb travels left → right across the live wordmark on a
     gentle loop, bobbing as it goes;
   - its glow flares, a comet trail follows it, sparkles pop along
     its path, and a burst of stars erupts at the far end;
   - the wordmark letters light up in sequence as the orb passes.
   `animated={false}` renders the static emblem + wordmark.
   prefers-reduced-motion: the spell overlay is hidden and the
   letters stop animating (globals.css) — static emblem + wordmark
   remain.
   ================================================================ */

const WORD = "Magic of AI Multiverse";

type LogoSize = "sm" | "md" | "lg" | "xl";
type LogoVariant = "mark" | "lockup";

interface LogoProps {
  /** sm: header · md: auth cards / install · lg: hero · xl: splash */
  size?: LogoSize;
  /** "mark": emblem + live wordmark · "lockup": large emblem + wordmark */
  variant?: LogoVariant;
  /** false = static emblem + wordmark (footer, auth cards) */
  animated?: boolean;
  /** false = emblem on its own (auth card tiles) */
  withWordmark?: boolean;
  className?: string;
}

const MARK_BOX: Record<LogoSize, string> = {
  sm: "h-9 w-9",
  md: "h-12 w-12",
  lg: "h-16 w-16",
  xl: "h-20 w-20",
};

const LOCKUP_BOX: Record<LogoSize, string> = {
  sm: "w-40",
  md: "w-56",
  lg: "w-64 sm:w-80",
  xl: "w-72 sm:w-96",
};

const LOCKUP_EMBLEM_BOX: Record<LogoSize, string> = {
  sm: "h-20 w-20",
  md: "h-28 w-28",
  lg: "h-36 w-36 sm:h-44 sm:w-44",
  xl: "h-44 w-44 sm:h-52 sm:w-52",
};

const LOCKUP_WORD_SIZE: Record<LogoSize, string> = {
  sm: "1.05rem",
  md: "1.3rem",
  lg: "1.75rem",
  xl: "2.1rem",
};

/**
 * The original Magic Multiverse orb-galaxy emblem: glowing orb,
 * tilted orbit rings, orbiting planets and stars. Pure inline SVG,
 * scales to any box. Exported so the avatar-assistant surfaces can
 * reuse the exact same mark instead of any character image.
 */
export function MagicOrbEmblem({ className = "" }: { className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const orbId = `magic-orb-${uid}`;
  const ringId = `magic-ring-${uid}`;
  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      aria-hidden="true"
      focusable="false"
      role="presentation"
    >
      <defs>
        <radialGradient id={orbId} cx="38%" cy="32%" r="75%">
          <stop offset="0%" stopColor="#ecfeff" />
          <stop offset="28%" stopColor="#67e8f9" />
          <stop offset="58%" stopColor="#818cf8" />
          <stop offset="82%" stopColor="#a855f7" />
          <stop offset="100%" stopColor="#d946ef" />
        </radialGradient>
        <linearGradient id={ringId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="55%" stopColor="#a78bfa" />
          <stop offset="100%" stopColor="#e879f9" />
        </linearGradient>
      </defs>
      {/* soft halo */}
      <circle cx="60" cy="60" r="34" fill="#7c3aed" opacity="0.22" />
      {/* back orbit ring */}
      <ellipse
        cx="60"
        cy="60"
        rx="52"
        ry="19"
        fill="none"
        stroke={`url(#${ringId})`}
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.55"
        transform="rotate(-18 60 60)"
      />
      {/* the orb */}
      <circle cx="60" cy="60" r="27" fill={`url(#${orbId})`} />
      {/* galaxy swirl + highlight on the orb */}
      <path
        d="M40 68 Q55 52 72 60 Q84 66 80 74 Q66 84 50 78 Q40 74 40 68 Z"
        fill="#ffffff"
        opacity="0.22"
      />
      <ellipse cx="49" cy="47" rx="10" ry="6" fill="#ffffff" opacity="0.55" transform="rotate(-24 49 47)" />
      {/* front orbit ring */}
      <path
        d="M12.6 75.2 A52 19 -18 0 0 107.4 44.8"
        fill="none"
        stroke={`url(#${ringId})`}
        strokeWidth="3.5"
        strokeLinecap="round"
        opacity="0.95"
      />
      {/* second, steeper orbit */}
      <ellipse
        cx="60"
        cy="60"
        rx="46"
        ry="15"
        fill="none"
        stroke="#67e8f9"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="1 7"
        opacity="0.7"
        transform="rotate(24 60 60)"
      />
      {/* orbiting planets */}
      <circle cx="107" cy="45" r="5" fill="#22d3ee" />
      <circle cx="105.5" cy="43.5" r="1.6" fill="#ecfeff" />
      <circle cx="15" cy="73" r="4" fill="#e879f9" />
      <circle cx="88" cy="24" r="3.2" fill="#fbbf24" />
      {/* stars */}
      <path d="M26 24 l1.8 4.6 4.6 1.8 -4.6 1.8 -1.8 4.6 -1.8 -4.6 -4.6 -1.8 4.6 -1.8 Z" fill="#fef9c3" />
      <path d="M96 84 l1.4 3.6 3.6 1.4 -3.6 1.4 -1.4 3.6 -1.4 -3.6 -3.6 -1.4 3.6 -1.4 Z" fill="#e9d5ff" />
      <path d="M84 14 l1.1 2.9 2.9 1.1 -2.9 1.1 -1.1 2.9 -1.1 -2.9 -2.9 -1.1 2.9 -1.1 Z" fill="#a5f3fc" />
      <circle cx="34" cy="96" r="1.8" fill="#e9d5ff" />
      <circle cx="102" cy="64" r="1.5" fill="#fef9c3" />
      <circle cx="18" cy="48" r="1.5" fill="#a5f3fc" />
    </svg>
  );
}

/** Sparkles that pop along the orb's path (left % of the wordmark,
    vertical offset, delay matched to the orb's arrival there). */
const SPARKS: { left: string; top: string; delay: string; glyph: string }[] = [
  { left: "8%", top: "-0.7em", delay: "0.4s", glyph: "✦" },
  { left: "22%", top: "1.05em", delay: "0.9s", glyph: "✧" },
  { left: "36%", top: "-0.55em", delay: "1.4s", glyph: "✦" },
  { left: "50%", top: "1.1em", delay: "1.9s", glyph: "✧" },
  { left: "64%", top: "-0.65em", delay: "2.4s", glyph: "✦" },
  { left: "78%", top: "1.0em", delay: "2.9s", glyph: "✧" },
  { left: "90%", top: "-0.45em", delay: "3.3s", glyph: "✦" },
];

/** Star burst at the far end of the wordmark, fired as the orb
    finishes its crossing (~3.6s into the 7s loop). */
const BURST: { x: string; y: string; delay: string; glyph: string }[] = [
  { x: "0.5em", y: "-0.9em", delay: "3.6s", glyph: "✦" },
  { x: "-0.4em", y: "-1.1em", delay: "3.65s", glyph: "✧" },
  { x: "0.9em", y: "-0.3em", delay: "3.7s", glyph: "✺" },
  { x: "0.1em", y: "0.7em", delay: "3.62s", glyph: "✦" },
  { x: "-0.7em", y: "0.4em", delay: "3.68s", glyph: "✧" },
];

/** The travelling orb + trail + sparkles + star burst, overlaid on
    the live wordmark. Pure CSS animation (see globals.css). */
function Spell() {
  return (
    <span className="logo-spell" aria-hidden="true">
      <span className="logo-traveler">
        <span className="logo-orb-flare" />
        <span className="logo-trail" />
        <span className="logo-traveler-img">
          <MagicOrbEmblem className="block h-full w-full" />
        </span>
      </span>
      {SPARKS.map((s, i) => (
        <span
          key={i}
          className="logo-spark"
          style={{ left: s.left, top: s.top, "--sd": s.delay } as CSSProperties}
        >
          {s.glyph}
        </span>
      ))}
      <span className="logo-burst">
        {BURST.map((b, i) => (
          <span
            key={i}
            className="logo-burst-bit"
            style={{ "--bx": b.x, "--by": b.y, "--bd": b.delay } as CSSProperties}
          >
            {b.glyph}
          </span>
        ))}
      </span>
    </span>
  );
}

function Wordmark({ animated, fontSize }: { animated: boolean; fontSize?: string }) {
  return (
    <span
      className="logo-word"
      role="img"
      aria-label="Magic of AI Multiverse"
      style={fontSize ? { fontSize } : undefined}
    >
      {WORD.split("").map((ch, i) => (
        <span
          key={i}
          className="logo-letter"
          aria-hidden="true"
          style={{ "--i": i } as CSSProperties}
        >
          {ch === " " ? " " : ch}
        </span>
      ))}
      {animated && <Spell />}
    </span>
  );
}

export default function Logo({
  size = "md",
  variant = "mark",
  animated = true,
  withWordmark = true,
  className = "",
}: LogoProps) {
  if (variant === "lockup") {
    return (
      <span
        className={`logo-lockup ${animated ? "logo-animated" : ""} ${LOCKUP_BOX[size]} ${className}`}
        role="img"
        aria-label="Magic of AI Multiverse — orb-galaxy emblem"
      >
        <span
          aria-hidden="true"
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "0.75rem",
            padding: "1.5rem 1rem",
            textAlign: "center",
            background:
              "radial-gradient(circle at 50% 32%, rgba(124,58,237,.38), transparent 62%), radial-gradient(circle at 82% 12%, rgba(34,211,238,.22), transparent 45%), #0b0620",
          }}
        >
          <span className={LOCKUP_EMBLEM_BOX[size]}>
            <MagicOrbEmblem className="block h-full w-full" />
          </span>
          <Wordmark animated={animated} fontSize={LOCKUP_WORD_SIZE[size]} />
        </span>
        <span className="logo-lockup-glow" aria-hidden="true" />
      </span>
    );
  }

  return (
    <span className={`logo logo-${size} ${animated ? "logo-animated" : "logo-static"} ${className}`}>
      <span
        className={`logo-mark ${MARK_BOX[size]}`}
        {...(withWordmark
          ? { "aria-hidden": true }
          : { role: "img", "aria-label": "Magic of AI Multiverse — orb-galaxy emblem" })}
        style={{ background: "radial-gradient(circle at 50% 42%, rgba(124,58,237,.4), #0b0620 78%)" }}
      >
        <MagicOrbEmblem className="block h-full w-full" />
      </span>
      {withWordmark && <Wordmark animated={animated} />}
    </span>
  );
}
