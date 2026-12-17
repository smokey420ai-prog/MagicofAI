"use client";

/*
 * The Magic of AI wizard — the face of the on-screen AI assistant
 * everywhere in the app (confirmed Dec 7, 2026). Use this component for
 * the assistant's avatar in chat views, agent run views, pipeline status
 * and voice UI — never a generic avatar or a different character.
 * The animated 3D wizard component itself is owned by a parallel worker;
 * this is the same artwork as a still image.
 */

const SIZES = {
  sm: "h-10 w-10",
  md: "h-14 w-14",
  lg: "h-20 w-20",
} as const;

export default function WizardAvatar({
  size = "md",
  label = "Magic of AI wizard assistant",
}: {
  size?: keyof typeof SIZES;
  label?: string;
}) {
  return (
    <img
      src="/logo-wizard.webp"
      alt={label}
      width={80}
      height={80}
      className={`${SIZES[size]} shrink-0 rounded-full border border-violet-400/40 object-cover`}
      style={{ boxShadow: "var(--acol-glow-violet)" }}
    />
  );
}
