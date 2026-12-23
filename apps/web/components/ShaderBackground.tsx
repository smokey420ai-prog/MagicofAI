"use client";

/*
 * Galaxy shader background — MIT-licensed `shaders` package
 * (shader-effects-inc/shaders, npm `shaders` v5.0.1, shaders/react).
 * Renders a WebGPU nebula (MeshGradient + Aurora + CursorTrail) when the
 * browser supports WebGPU; otherwise falls back to the shared Galaxy
 * theme's static nebula wash (var(--acol-nebula), var(--acol-gradient-soft)).
 * The fallback is always rendered underneath, so the page never shows a
 * blank or broken canvas. Uses only the shared Galaxy tokens — no new theme.
 */

import { useEffect, useState, type ComponentType } from "react";

type ShadersReact = typeof import("shaders/react");

interface ShaderBackgroundProps {
  /** "hero" = full-bleed landing hero; "studio" = subtler panel backdrop. */
  variant?: "hero" | "studio";
  className?: string;
}

const FALLBACK_STYLE: React.CSSProperties = {
  backgroundImage: "var(--acol-nebula), var(--acol-gradient-soft)",
  backgroundColor: "var(--acol-bg)",
};

export default function ShaderBackground({ variant = "hero", className = "" }: ShaderBackgroundProps) {
  const [mods, setMods] = useState<ShadersReact | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // Reduced-motion / data-saver / low-power phones: static nebula only.
    const conn = (navigator as { connection?: { saveData?: boolean } }).connection;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || conn?.saveData) {
      setUnavailable(true);
      return;
    }
    // WebGPU is required; without it the static nebula fallback stands.
    if (typeof navigator === "undefined" || !("gpu" in navigator)) {
      setUnavailable(true);
      return;
    }
    import("shaders/react")
      .then((m) => {
        if (!cancelled) setMods(m);
      })
      .catch(() => {
        if (!cancelled) setUnavailable(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const Shader = mods?.Shader as ComponentType<{
    children?: React.ReactNode;
    onUnavailable?: (reason?: unknown) => void;
    className?: string;
    style?: React.CSSProperties;
  }> | null;
  const MeshGradient = mods?.MeshGradient as ComponentType<Record<string, unknown>> | null;
  const Aurora = mods?.Aurora as ComponentType<Record<string, unknown>> | null;
  const CursorTrail = mods?.CursorTrail as ComponentType<Record<string, unknown>> | null;
  const FilmGrain = mods?.FilmGrain as ComponentType<Record<string, unknown>> | null;

  const showShader = Shader && MeshGradient && !unavailable;
  const opacity = variant === "hero" ? 0.9 : 0.55;

  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {/* Static Galaxy nebula fallback — always present underneath. */}
      <div className="absolute inset-0" style={FALLBACK_STYLE} />
      {showShader && Shader && MeshGradient && (
        <Shader
          className="absolute inset-0 h-full w-full"
          style={{ opacity }}
          onUnavailable={() => setUnavailable(true)}
        >
          <MeshGradient colorA="#1a0533" colorB="#7c3aed" opacity={0.9} />
          {Aurora && <Aurora colorA="#a855f7" colorB="#22d3ee" colorC="#3b82f6" opacity={variant === "hero" ? 0.55 : 0.35} />}
          {variant === "hero" && CursorTrail && typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches && <CursorTrail colorA="#22d3ee" colorB="#d946ef" opacity={0.7} />}
          {FilmGrain && <FilmGrain opacity={0.12} />}
        </Shader>
      )}
    </div>
  );
}
