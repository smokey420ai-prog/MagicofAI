"use client";

/*
 * The Magic of AI Multiverse wizard — the face of the on-screen AI assistant
 * everywhere in the app (confirmed Dec 7, 2026). Use this component for
 * the assistant's avatar in chat views, agent run views, pipeline status
 * and voice UI — never a generic avatar or a different character.
 * Dec 20, 2026 (James): Gody is REALISTIC, not 3D — this uses the
 * text-free realistic portrait crop everywhere (chat, talk, nav).
 */

const SIZES = {
  sm: "h-10 w-10",
  md: "h-14 w-14",
  lg: "h-20 w-20",
} as const;

export default function WizardAvatar({
  size = "md",
  label = "Gody, the realistic Magic of AI Multiverse wizard",
}: {
  size?: keyof typeof SIZES;
  label?: string;
}) {
  return (
    <img
      src="/brand/gody-realistic-portrait.webp"
      alt={label}
      width={80}
      height={80}
      className={`${SIZES[size]} shrink-0 rounded-full border border-violet-400/40 object-cover object-[50%_20%]`}
      style={{ boxShadow: "var(--acol-glow-violet)" }}
    />
  );
}
