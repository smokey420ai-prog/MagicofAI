"use client";

import { useEffect, useState } from "react";
import { effectById, type ParticleMotion } from "@/lib/characters";

/**
 * Signature special effect overlay — renders on every character surface
 * (avatar preview, character cards, gallery, character sheet cells).
 *
 * Free, lightweight tech: CSS-animated particles + SVG swirl + radial
 * glow. No canvas, no paid libraries. Particle counts are small
 * (≤16) so dozens of instances on a sheet stay smooth.
 *
 * Respects `prefers-reduced-motion`: animated particles and the swirl
 * are replaced by a static glow.
 *
 * The wizard's arcane effect is #1 in the library — the reference
 * standard (aura, swirling magic, sparkles, runes, orb glow).
 */

const KEYFRAMES = `
@keyframes acol-fx-rise { 0% { transform: translateY(0) scale(1); opacity: 0; } 12% { opacity: 1; } 100% { transform: translateY(-110px) scale(0.35); opacity: 0; } }
@keyframes acol-fx-fall { 0% { transform: translateY(-14px) rotate(0deg); opacity: 0; } 12% { opacity: 0.95; } 100% { transform: translateY(120px) rotate(200deg); opacity: 0; } }
@keyframes acol-fx-drift { 0% { transform: translate(0, 0) rotate(0deg); opacity: 0; } 15% { opacity: 1; } 50% { transform: translate(14px, 46px) rotate(140deg); } 100% { transform: translate(-8px, 110px) rotate(260deg); opacity: 0; } }
@keyframes acol-fx-flicker { 0%, 100% { opacity: 0.15; transform: scale(0.6); } 50% { opacity: 1; transform: scale(1.25); } }
@keyframes acol-fx-swirl { 0% { transform: rotate(0deg) translateX(34px) rotate(0deg); opacity: 0; } 20% { opacity: 1; } 100% { transform: rotate(320deg) translateX(34px) rotate(-320deg); opacity: 0; } }
@keyframes acol-fx-spin { to { transform: rotate(360deg); } }
@keyframes acol-fx-pulse { 0%, 100% { opacity: 0.45; } 50% { opacity: 0.85; } }
`;

const MOTION_ANIMATION: Record<ParticleMotion, string> = {
  rise: "acol-fx-rise",
  fall: "acol-fx-fall",
  drift: "acol-fx-drift",
  flicker: "acol-fx-flicker",
  swirl: "acol-fx-swirl",
};

/** Deterministic pseudo-random in [0, 1) — stable across renders. */
function rnd(seed: number, i: number): number {
  const x = Math.sin(seed * 127.1 + i * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const fn = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", fn);
    return () => mq.removeEventListener("change", fn);
  }, []);
  return reduced;
}

function ensureKeyframes() {
  if (typeof document === "undefined") return;
  if (document.getElementById("acol-fx-keyframes")) return;
  const style = document.createElement("style");
  style.id = "acol-fx-keyframes";
  style.textContent = KEYFRAMES;
  document.head.appendChild(style);
}

export default function CharacterEffect({
  effectId,
  intensity = 0.7,
  className = "",
}: {
  effectId: string | undefined | null;
  /** 0..1 — particle density and glow strength. */
  intensity?: number;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const effect = effectById(effectId);
  const seed = effect.id.split("").reduce((a, c) => a + c.charCodeAt(0), 7);

  useEffect(() => {
    ensureKeyframes();
  }, []);

  const count = Math.max(4, Math.round(effect.particles.count * Math.max(0.25, Math.min(1, intensity))));
  const particles = Array.from({ length: count }, (_, i) => {
    const r1 = rnd(seed, i * 3 + 1);
    const r2 = rnd(seed, i * 3 + 2);
    const r3 = rnd(seed, i * 3 + 3);
    const color = [effect.colors.primary, effect.colors.secondary, effect.colors.aura][i % 3];
    const size =
      effect.particles.kind === "ribbon" ? 26 + r2 * 22
      : effect.particles.kind === "arc" ? 3 + r2 * 3
      : 4 + r2 * 6;
    const isRise = effect.particles.motion === "rise";
    const isFall = effect.particles.motion === "fall";
    return {
      left: `${8 + r1 * 84}%`,
      top: isRise ? `${72 + r2 * 22}%` : isFall ? `${2 + r2 * 10}%` : `${12 + r2 * 70}%`,
      size,
      color,
      duration: 3.2 + r3 * 3.4,
      delay: r1 * 3,
      shape: effect.particles.kind,
    };
  });

  const shapeStyle = (shape: string, size: number, color: string): React.CSSProperties => {
    switch (shape) {
      case "sparkle":
      case "crystal":
      case "star":
        return { width: size, height: size, backgroundColor: color, transform: "rotate(45deg)", borderRadius: 1.5, boxShadow: `0 0 ${size}px ${color}` };
      case "arc":
        return { width: 2, height: size * 3, backgroundColor: color, borderRadius: 2, boxShadow: `0 0 8px ${color}` };
      case "bubble":
        return { width: size, height: size, border: `1.5px solid ${color}`, backgroundColor: `${color}33`, borderRadius: "50%" };
      case "leaf":
      case "feather":
        return { width: size, height: size * 0.55, backgroundColor: color, borderRadius: "50% 50% 50% 0", opacity: 0.9 };
      case "ribbon":
        return { width: size, height: 3, backgroundColor: color, borderRadius: 2, boxShadow: `0 0 10px ${color}`, opacity: 0.85 };
      case "wisp":
      case "dust":
        return { width: size * 1.6, height: size * 1.6, backgroundColor: color, borderRadius: "50%", filter: "blur(2px)", opacity: 0.55 };
      default: // ember
        return { width: size, height: size, backgroundColor: color, borderRadius: "50%", boxShadow: `0 0 ${size * 1.4}px ${color}` };
    }
  };

  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {/* aura glow — always rendered (static when reduced motion) */}
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(ellipse 90% 65% at 50% 82%, ${effect.colors.aura}59 0%, ${effect.colors.glow}26 45%, transparent 72%)`,
          opacity: 0.55 + 0.45 * intensity,
          animation: reduced ? undefined : "acol-fx-pulse 4.5s ease-in-out infinite",
        }}
      />
      {/* swirling rune ring — arcane / cosmic / void */}
      {effect.swirl && !reduced && (
        <svg viewBox="0 0 100 100" className="absolute left-1/2 top-1/2 h-[86%] w-[86%] -translate-x-1/2 -translate-y-1/2 opacity-60" style={{ animation: "acol-fx-spin 16s linear infinite" }}>
          <circle cx="50" cy="50" r="46" fill="none" stroke={effect.colors.primary} strokeWidth="0.8" strokeDasharray="4 6" opacity="0.7" />
          <circle cx="50" cy="50" r="38" fill="none" stroke={effect.colors.secondary} strokeWidth="0.6" strokeDasharray="1.5 5" opacity="0.5" />
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <rect key={a} x="48.5" y="3" width="3" height="3" fill={effect.colors.secondary} transform={`rotate(${a} 50 50)`} />
          ))}
        </svg>
      )}
      {/* particles */}
      {!reduced &&
        particles.map((p, i) => (
          <span
            key={i}
            className="absolute"
            style={{
              left: p.left,
              top: p.top,
              animation: `${MOTION_ANIMATION[effect.particles.motion]} ${p.duration}s ${p.delay}s ease-in-out infinite`,
              ...shapeStyle(p.shape, p.size, p.color),
            }}
          />
        ))}
    </div>
  );
}
