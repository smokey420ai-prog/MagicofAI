"use client";

/**
 * Gody — REALISTIC cinematic wizard (James, Dec 20, 2026: "make Gody
 * more realistic looking instead of 3D looking — take off 3D look for
 * Gody, add realistic version of himself").
 *
 * This replaces the old procedural Three.js Assistant3D figure on every
 * Gody surface (home, assistant/chat, talk-to-talk, Gody companion
 * preset). Other companions keep their 3D models — only Gody is
 * realistic. Artwork: crops of the canonical realistic wizard art
 * (public/logo-wizard.webp) with the wordmark cropped out:
 *   /brand/gody-realistic-hero.webp     (wide, home/hero)
 *   /brand/gody-realistic-portrait.webp (square portrait)
 *   /brand/gody-realistic-talking.webp  (tighter face, talk dialog)
 *
 * Motion is honest CSS, not a fake face rig: gentle idle float,
 * pointer parallax, a thinking rune-ring, speaking glow + voice bars,
 * and a sparkle burst when a reply lands. No lip-sync is claimed.
 * prefers-reduced-motion disables all movement.
 */
import { useEffect, useRef, useState } from "react";

export type AssistantState = "idle" | "thinking" | "speaking" | "working";

const STATE_LABEL: Record<AssistantState, string> = {
  idle: "ready",
  thinking: "thinking…",
  speaking: "speaking…",
  working: "working…",
};

export default function GodyRealistic({
  state = "idle",
  height = 340,
  burstKey = 0,
  variant = "hero",
  caption = true,
}: {
  state?: AssistantState;
  height?: number;
  burstKey?: number;
  variant?: "hero" | "portrait" | "talking";
  caption?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [burst, setBurst] = useState(0);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);
  useEffect(() => {
    if (burstKey > 0) setBurst(burstKey);
  }, [burstKey]);

  const src =
    variant === "portrait"
      ? "/brand/gody-realistic-portrait.webp"
      : variant === "talking"
        ? "/brand/gody-realistic-talking.webp"
        : "/brand/gody-realistic-hero.webp";

  const active = state === "speaking" || state === "working";
  return (
    <figure
      ref={ref}
      className="relative mx-auto w-full max-w-xl overflow-hidden rounded-3xl border border-violet-400/30 bg-[#0b0620]"
      style={{ height, boxShadow: "0 0 60px rgba(124,58,237,.35)" }}
      onPointerMove={(e) => {
        if (reduced || !ref.current) return;
        const r = ref.current.getBoundingClientRect();
        setTilt({
          x: ((e.clientX - r.left) / r.width - 0.5) * 10,
          y: ((e.clientY - r.top) / r.height - 0.5) * -8,
        });
      }}
      onPointerLeave={() => setTilt({ x: 0, y: 0 })}
      aria-label={`Gody, the realistic Magic of AI Multiverse wizard, ${STATE_LABEL[state]}`}
      role="img"
    >
      <style>{`
        @keyframes gody-float{0%,100%{transform:translateY(0) scale(1.06)}50%{transform:translateY(-8px) scale(1.08)}}
        @keyframes gody-ring{to{transform:rotate(360deg)}}
        @keyframes gody-bar{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}
        @keyframes gody-spark{0%{opacity:1;transform:translate(0,0) scale(1)}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(.3)}}
        .gody-img{animation:gody-float 7s ease-in-out infinite}
        @media (prefers-reduced-motion:reduce){.gody-img{animation:none}}
      `}</style>
      <div
        className="absolute inset-0 transition-transform duration-300 ease-out"
        style={{
          transform: reduced
            ? undefined
            : `perspective(900px) rotateY(${tilt.x}deg) rotateX(${tilt.y}deg)`,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt="Gody — realistic cinematic wizard with a glowing orb staff"
          className="gody-img h-full w-full object-cover object-[50%_22%]"
          draggable={false}
        />
      </div>
      {/* state glow: brighter while thinking/speaking/working */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-500"
        style={{
          opacity: state === "idle" ? 0.25 : 0.65,
          background:
            "radial-gradient(circle at 22% 38%, rgba(34,211,238,.45), transparent 42%), radial-gradient(circle at 78% 20%, rgba(232,121,249,.35), transparent 45%)",
        }}
      />
      {state === "thinking" && !reduced && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[38%] h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-cyan-300/60"
          style={{ animation: "gody-ring 6s linear infinite" }}
        />
      )}
      {burst > 0 && !reduced && (
        <div key={burst} aria-hidden="true" className="pointer-events-none absolute left-[22%] top-[38%]">
          {Array.from({ length: 14 }, (_, i) => {
            const a = (i / 14) * Math.PI * 2;
            return (
              <span
                key={i}
                className="absolute h-1.5 w-1.5 rounded-full bg-cyan-200"
                style={
                  {
                    "--dx": `${Math.cos(a) * 90}px`,
                    "--dy": `${Math.sin(a) * 90}px`,
                    animation: "gody-spark .9s ease-out forwards",
                  } as React.CSSProperties
                }
              />
            );
          })}
        </div>
      )}
      {caption && (
        <figcaption className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-4 pt-10">
          <span>
            <span className="block text-lg font-bold text-white">Gody</span>
            <span className="block text-xs text-violet-200">
              Your realistic wizard assistant · {STATE_LABEL[state]}
            </span>
          </span>
          {active && (
            <span className="flex h-6 items-end gap-1" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((i) => (
                <span
                  key={i}
                  className="w-1 rounded bg-cyan-300"
                  style={{
                    height: "100%",
                    transformOrigin: "bottom",
                    animation: reduced ? undefined : `gody-bar .7s ease-in-out ${i * 0.12}s infinite`,
                  }}
                />
              ))}
            </span>
          )}
        </figcaption>
      )}
    </figure>
  );
}
