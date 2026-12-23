import type { CSSProperties } from "react";

/* ================================================================
   Magic of AI Multiverse — animated wizard logo.

   Artwork: apps/web/public/logo-wizard.webp — realistic cinematic
   wizard (wise weathered face, long grey beard, starry pointed hat,
   violet robes, wooden staff with a glowing cyan orb, violet/cyan AI
   spell with runes, galaxy nebula). The baked-in "Magic of AI Multiverse" text
   sits at the bottom of that image, so:
   - `variant="lockup"` uses the FULL artwork (hero / splash) — the
     baked-in text is the wordmark there.
   - `variant="mark"` (default) uses logo-wizard-mark.webp, a crop of
     the wizard figure with the baked-in text cut off, beside a LIVE
     text wordmark (gradient + glow, same Galaxy tokens as before).
   No stretching or distortion anywhere: square crops stay square.

   Animation (CSS only, no JS timers — see globals.css `.logo-*`):
   - the wizard travels left → right across the live wordmark on a
     gentle loop, bobbing as he goes;
   - his staff orb flares as he casts, a comet trail of magic follows
     him, sparkles pop along his path, and a burst of runes/sparkles
     erupts at the far end;
   - the wordmark letters light up in sequence as the spell passes.
   `animated={false}` renders the static wizard + wordmark.
   prefers-reduced-motion: the spell overlay is hidden and the letters
   stop animating (globals.css) — static wizard + wordmark remain.
   ================================================================ */

const WORD = "Magic of AI Multiverse";
const MARK_SRC = "/logo-wizard-mark.webp";
const LOCKUP_SRC = "/logo-wizard.webp";

type LogoSize = "sm" | "md" | "lg" | "xl";
type LogoVariant = "mark" | "lockup";

interface LogoProps {
  /** sm: header · md: auth cards / install · lg: hero · xl: splash */
  size?: LogoSize;
  /** "mark": wizard + live wordmark · "lockup": full artwork */
  variant?: LogoVariant;
  /** false = static wizard + wordmark (footer, auth cards) */
  animated?: boolean;
  /** false = wizard mark on its own (auth card tiles) */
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

/** Sparkles that pop along the wizard's path (left % of the wordmark,
    vertical offset, delay matched to the wizard's arrival there). */
const SPARKS: { left: string; top: string; delay: string; glyph: string }[] = [
  { left: "8%", top: "-0.7em", delay: "0.4s", glyph: "✦" },
  { left: "22%", top: "1.05em", delay: "0.9s", glyph: "✧" },
  { left: "36%", top: "-0.55em", delay: "1.4s", glyph: "✦" },
  { left: "50%", top: "1.1em", delay: "1.9s", glyph: "✧" },
  { left: "64%", top: "-0.65em", delay: "2.4s", glyph: "✦" },
  { left: "78%", top: "1.0em", delay: "2.9s", glyph: "✧" },
  { left: "90%", top: "-0.45em", delay: "3.3s", glyph: "✦" },
];

/** Rune/sparkle burst at the far end of the wordmark, fired as the
    wizard finishes his crossing (~3.6s into the 7s loop). */
const BURST: { x: string; y: string; delay: string; glyph: string }[] = [
  { x: "0.5em", y: "-0.9em", delay: "3.6s", glyph: "✦" },
  { x: "-0.4em", y: "-1.1em", delay: "3.65s", glyph: "ᚱ" },
  { x: "0.9em", y: "-0.3em", delay: "3.7s", glyph: "✧" },
  { x: "0.1em", y: "0.7em", delay: "3.62s", glyph: "ᚨ" },
  { x: "-0.7em", y: "0.4em", delay: "3.68s", glyph: "✺" },
];

/** The travelling wizard + trail + sparkles + rune burst, overlaid on
    the live wordmark. Pure CSS animation (see globals.css). */
function Spell() {
  return (
    <span className="logo-spell" aria-hidden="true">
      <span className="logo-traveler">
        <span className="logo-orb-flare" />
        <span className="logo-trail" />
        <img className="logo-traveler-img" src={MARK_SRC} alt="" width={384} height={384} loading="lazy" decoding="async" />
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

function Wordmark({ animated }: { animated: boolean }) {
  return (
    <span className="logo-word" role="img" aria-label="Magic of AI Multiverse">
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
      <span className={`logo-lockup ${animated ? "logo-animated" : ""} ${LOCKUP_BOX[size]} ${className}`}>
        <img src={LOCKUP_SRC} alt="Magic of AI Multiverse — the wizard" width={800} height={800} loading="eager" fetchPriority="high" decoding="async" />
        <span className="logo-lockup-glow" aria-hidden="true" />
      </span>
    );
  }

  return (
    <span className={`logo logo-${size} ${animated ? "logo-animated" : "logo-static"} ${className}`}>
      <span className={`logo-mark ${MARK_BOX[size]}`}>
        <img src={MARK_SRC} alt={withWordmark ? "" : "Magic of AI Multiverse"} width={384} height={384} decoding="async" />
      </span>
      {withWordmark && <Wordmark animated={animated} />}
    </span>
  );
}
