"use client";

/**
 * Your AI assistant avatar — LivingAvatar-style assistant orb.
 *
 * Latest-wins (v45): there is no fixed public character. The guide
 * on every assistant surface (home, assistant/chat, talk-to-talk,
 * companion preset) is the user's own AI assistant avatar +
 * companion, shown here as a living orb-galaxy emblem: a glowing
 * orb with orbit rings and stars, a gentle breathing/blinking
 * face, and state glow. No character image is rendered.
 *
 * Exports and props are unchanged for existing importers: default
 * export + `AssistantState`, with state/height/burstKey/variant/
 * caption. Variant only changes orb scale (hero wide, portrait
 * square-ish, talking tighter/larger face).
 *
 * Motion is honest CSS: gentle idle float, pointer parallax, a
 * thinking orbit-ring, speaking glow + voice bars, and a sparkle
 * burst when a reply lands. No lip-sync is claimed.
 * prefers-reduced-motion disables all movement.
 */
import { useEffect, useId, useRef, useState } from "react";
import { MagicOrbEmblem } from "./Logo";

export type AssistantState = "idle" | "thinking" | "speaking" | "working";

const STATE_LABEL: Record<AssistantState, string> = {
  idle: "ready",
  thinking: "thinking…",
  speaking: "speaking…",
  working: "working…",
};

/** Orb scale per variant, as a share of the panel height. */
const ORB_SCALE: Record<"hero" | "portrait" | "talking", number> = {
  hero: 0.72,
  portrait: 0.8,
  talking: 0.92,
};

/**
 * The living assistant orb itself: gradient sphere, orbit rings,
 * stars, blinking eyes and a state-aware mouth. Inline SVG only.
 */
function AssistantOrb({ state, reduced }: { state: AssistantState; reduced: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const orbId = `assistant-orb-${uid}`;
  const ringId = `assistant-ring-${uid}`;
  const mouth =
    state === "speaking"
      ? "M104 132 Q120 146 136 132 Q120 140 104 132 Z"
      : state === "thinking"
        ? "M110 138 Q120 134 130 138"
        : state === "working"
          ? "M106 134 Q120 144 134 134"
          : "M106 132 Q120 144 134 132";
  return (
    <svg
      viewBox="0 0 240 240"
      className="assistant-orb-svg block h-full w-full"
      aria-hidden="true"
      focusable="false"
      role="presentation"
    >
      <defs>
        <radialGradient id={orbId} cx="38%" cy="30%" r="78%">
          <stop offset="0%" stopColor="#ecfeff" />
          <stop offset="26%" stopColor="#67e8f9" />
          <stop offset="56%" stopColor="#818cf8" />
          <stop offset="82%" stopColor="#a855f7" />
          <stop offset="100%" stopColor="#d946ef" />
        </radialGradient>
        <linearGradient id={ringId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="55%" stopColor="#a78bfa" />
          <stop offset="100%" stopColor="#e879f9" />
        </linearGradient>
      </defs>
      <circle cx="120" cy="120" r="72" fill="#7c3aed" opacity="0.22" />
      <ellipse
        cx="120"
        cy="120"
        rx="108"
        ry="38"
        fill="none"
        stroke={`url(#${ringId})`}
        strokeWidth="5"
        strokeLinecap="round"
        opacity="0.5"
        transform="rotate(-18 120 120)"
      />
      <circle cx="120" cy="120" r="58" fill={`url(#${orbId})`} />
      <path
        d="M78 138 Q106 106 142 120 Q166 130 158 148 Q130 168 98 156 Q78 150 78 138 Z"
        fill="#ffffff"
        opacity="0.2"
      />
      <ellipse cx="97" cy="92" rx="20" ry="11" fill="#ffffff" opacity="0.5" transform="rotate(-24 97 92)" />
      {/* living face: blinking eyes, cheeks, state mouth */}
      <g className={reduced ? undefined : "assistant-orb-eyes"}>
        <ellipse cx="98" cy="116" rx="7" ry="10" fill="#1e1b4b" />
        <ellipse cx="142" cy="116" rx="7" ry="10" fill="#1e1b4b" />
        <circle cx="100.5" cy="112" r="2.4" fill="#ffffff" />
        <circle cx="144.5" cy="112" r="2.4" fill="#ffffff" />
      </g>
      <circle cx="82" cy="134" r="8" fill="#f9a8d4" opacity="0.55" />
      <circle cx="158" cy="134" r="8" fill="#f9a8d4" opacity="0.55" />
      <path d={mouth} fill={state === "speaking" ? "#1e1b4b" : "none"} stroke="#1e1b4b" strokeWidth="4" strokeLinecap="round" />
      <path
        d="M18 152 A108 38 -18 0 0 222 88"
        fill="none"
        stroke={`url(#${ringId})`}
        strokeWidth="6"
        strokeLinecap="round"
        opacity="0.95"
      />
      <ellipse
        cx="120"
        cy="120"
        rx="96"
        ry="30"
        fill="none"
        stroke="#67e8f9"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeDasharray="1 12"
        opacity="0.7"
        transform="rotate(24 120 120)"
      />
      <circle cx="220" cy="88" r="9" fill="#22d3ee" />
      <circle cx="217" cy="85" r="3" fill="#ecfeff" />
      <circle cx="24" cy="148" r="7" fill="#e879f9" />
      <circle cx="180" cy="42" r="6" fill="#fbbf24" />
      <path d="M48 44 l3 7.6 7.6 3 -7.6 3 -3 7.6 -3 -7.6 -7.6 -3 7.6 -3 Z" fill="#fef9c3" />
      <path d="M196 172 l2.4 6 6 2.4 -6 2.4 -2.4 6 -2.4 -6 -6 -2.4 6 -2.4 Z" fill="#e9d5ff" />
      <circle cx="62" cy="196" r="3" fill="#e9d5ff" />
      <circle cx="210" cy="132" r="2.6" fill="#fef9c3" />
    </svg>
  );
}

export default function AvatarAssistantOrb({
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

  const active = state === "speaking" || state === "working";
  const orbSize = Math.round(height * ORB_SCALE[variant]);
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
      aria-label={`Your AI assistant avatar, ${STATE_LABEL[state]}`}
      role="img"
    >
      <style>{`
        @keyframes assistant-float{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-8px) scale(1.02)}}
        @keyframes assistant-ring{to{transform:rotate(360deg)}}
        @keyframes assistant-bar{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}
        @keyframes assistant-spark{0%{opacity:1;transform:translate(0,0) scale(1)}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(.3)}}
        @keyframes assistant-blink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.12)}}
        .assistant-orb{animation:assistant-float 7s ease-in-out infinite}
        .assistant-orb-eyes{transform-origin:120px 116px;animation:assistant-blink 4.6s ease-in-out infinite}
        @media (prefers-reduced-motion:reduce){.assistant-orb,.assistant-orb-eyes{animation:none}}
      `}</style>
      {/* galaxy backdrop stars */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 18% 24%, rgba(165,243,252,.8) 0 1.5px, transparent 2.5px), radial-gradient(circle at 84% 18%, rgba(233,213,255,.9) 0 1.5px, transparent 2.5px), radial-gradient(circle at 68% 78%, rgba(254,249,195,.8) 0 1.5px, transparent 2.5px), radial-gradient(circle at 30% 84%, rgba(165,243,252,.7) 0 1.5px, transparent 2.5px), radial-gradient(circle at 50% 42%, rgba(124,58,237,.4), transparent 62%)",
        }}
      />
      <div
        className="absolute inset-0 flex items-center justify-center transition-transform duration-300 ease-out"
        style={{
          transform: reduced
            ? undefined
            : `perspective(900px) rotateY(${tilt.x}deg) rotateX(${tilt.y}deg)`,
          paddingBottom: caption ? 56 : 0,
        }}
      >
        <div className="assistant-orb" style={{ width: orbSize, height: orbSize }} aria-hidden="true">
          <AssistantOrb state={state} reduced={reduced} />
        </div>
      </div>
      {/* state glow: brighter while thinking/speaking/working */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-500"
        style={{
          opacity: state === "idle" ? 0.25 : 0.65,
          background:
            "radial-gradient(circle at 50% 42%, rgba(34,211,238,.4), transparent 46%), radial-gradient(circle at 78% 20%, rgba(232,121,249,.32), transparent 45%)",
        }}
      />
      {state === "thinking" && !reduced && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[42%] h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-cyan-300/60"
          style={{ animation: "assistant-ring 6s linear infinite" }}
        />
      )}
      {burst > 0 && !reduced && (
        <div key={burst} aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[42%]">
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
                    animation: "assistant-spark .9s ease-out forwards",
                  } as React.CSSProperties
                }
              />
            );
          })}
        </div>
      )}
      {caption && (
        <figcaption className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-4 pt-10">
          <span className="flex items-center gap-3">
            <span className="h-10 w-10 shrink-0" aria-hidden="true">
              <MagicOrbEmblem className="block h-full w-full" />
            </span>
            <span>
              <span className="block text-lg font-bold text-white">Your AI assistant avatar</span>
              <span className="block text-xs text-violet-200">
                Your own AI assistant avatar + companion · {STATE_LABEL[state]}
              </span>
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
                    animation: reduced ? undefined : `assistant-bar .7s ease-in-out ${i * 0.12}s infinite`,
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
