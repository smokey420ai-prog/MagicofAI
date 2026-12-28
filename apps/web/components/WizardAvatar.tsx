"use client";

/*
 * Your AI assistant avatar — the orb-galaxy emblem mark for the
 * on-screen assistant everywhere in the app (chat views, agent run
 * views, pipeline status and voice UI). Latest-wins (v45): there is
 * no fixed public character; the guide is the user's own AI
 * assistant avatar + companion, so this renders the original Magic
 * Multiverse orb-galaxy emblem (inline SVG, no character image).
 * File name, default export and props are unchanged for importers.
 */

import { MagicOrbEmblem } from "./Logo";

const SIZES = {
  sm: "h-10 w-10",
  md: "h-14 w-14",
  lg: "h-20 w-20",
} as const;

export default function WizardAvatar({
  size = "md",
  label = "Your AI assistant avatar",
}: {
  size?: keyof typeof SIZES;
  label?: string;
}) {
  return (
    <span
      role="img"
      aria-label={label}
      className={`${SIZES[size]} inline-block shrink-0 overflow-hidden rounded-full border border-violet-400/40`}
      style={{
        boxShadow: "var(--acol-glow-violet)",
        background: "radial-gradient(circle at 50% 42%, rgba(124,58,237,.45), #0b0620 80%)",
      }}
    >
      <MagicOrbEmblem className="block h-full w-full" />
    </span>
  );
}
