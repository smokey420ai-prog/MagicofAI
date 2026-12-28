"use client";
/* OnboardingAvatarAgents (v45): guided first-run card for new users —
 * 1) make your avatar, 2) make your agents/companion, 3) enter the
 * world. Shows only when the device flag moa-onboarded-v45 is absent
 * and the user is not the owner (owner James goes straight in, never
 * sees this). "Enter the world", "Skip to defaults", the ✕ and Esc all
 * set the flag and close instantly — no animation, no blocking modal:
 * the card floats above the page so the creator behind it stays usable.
 * Family-safe copy throughout. */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";

export const ONBOARDED_STORAGE_KEY = "moa-onboarded-v45";

const STEPS = [
  {
    title: "🧑‍🚀 Step 1 of 3 — Make your avatar",
    body: "Design how you look in the Multiverse: form, outfit, hairstyle, colors, aura and a living face that breathes and blinks. It travels with you across every planet.",
    linkLabel: "Open the Avatar Creator",
    href: "/avatar-creator",
  },
  {
    title: "🤖 Step 2 of 3 — Make your agents & companion",
    body: "Create companion agents in any style — Fantasy, Sci-Fi, family-safe Horror, Funny, Crazy, Epic and more — with their own look, personality, voice, brain and skills. Swap your companion anytime from the Menu.",
    linkLabel: "Make / edit / swap agents",
    href: "/avatar-creator",
  },
  {
    title: "🌌 Step 3 of 3 — Enter the world",
    body: "Your avatar and companion are ready to explore 1,000,153 planets with you. You can change either of them anytime through the Menu button — nothing here is locked in.",
    linkLabel: null,
    href: null,
  },
] as const;

export default function OnboardingAvatarAgents({ isOwner }: { isOwner: boolean }) {
  const [show, setShow] = useState(false);
  const [step, setStep] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (isOwner) return; // owner goes straight in — never show
    try {
      if (!localStorage.getItem(ONBOARDED_STORAGE_KEY)) setShow(true);
    } catch { /* storage unavailable — don't block entry */ }
  }, [isOwner]);

  const finish = () => {
    try { localStorage.setItem(ONBOARDED_STORAGE_KEY, "1"); } catch { /* ignore */ }
    setShow(false); // instant close
  };

  useEffect(() => {
    if (!show) return;
    headingRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") finish(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // finish is stable enough for this listener's lifetime
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, step]);

  if (isOwner || !show) return null;

  const current = STEPS[step];
  const last = step === STEPS.length - 1;

  return (
    <div className="fixed inset-x-3 bottom-24 z-50 flex justify-center sm:inset-x-auto sm:right-4 sm:justify-end">
      <section role="dialog" aria-modal="false" aria-labelledby="moa-onboarding-title"
        aria-describedby="moa-onboarding-body"
        className="w-full max-w-md rounded-3xl border border-fuchsia-300/40 bg-[#160b33]/95 p-4 text-white shadow-2xl backdrop-blur">
        <div className="flex items-start justify-between gap-2">
          <h2 id="moa-onboarding-title" ref={headingRef} tabIndex={-1}
            className="text-base font-bold outline-none">
            ✨ Welcome to Magic of AI Multiverse
          </h2>
          <button type="button" onClick={finish}
            aria-label="Close welcome guide and use defaults"
            className="grid min-h-[48px] min-w-[48px] shrink-0 place-items-center rounded-full bg-white/10 text-lg hover:bg-white/20">
            ✕
          </button>
        </div>

        <ol aria-label="Welcome guide progress" className="mt-1 flex gap-1.5">
          {STEPS.map((s, i) => (
            <li key={s.title} aria-current={i === step ? "step" : undefined}
              className={`h-2 flex-1 rounded-full ${i <= step ? "bg-fuchsia-400" : "bg-white/15"}`}>
              <span className="sr-only">{s.title}{i === step ? " (current)" : ""}</span>
            </li>
          ))}
        </ol>

        <h3 className="mt-3 font-bold">{current.title}</h3>
        <p id="moa-onboarding-body" className="mt-1 text-sm leading-relaxed text-slate-200">
          {current.body}
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          {current.href && current.linkLabel && (
            <Link href={current.href}
              className="flex min-h-[48px] items-center rounded-full bg-fuchsia-600 px-4 text-sm font-bold text-white hover:bg-fuchsia-500">
              {current.linkLabel}
            </Link>
          )}
          {step > 0 && (
            <button type="button" onClick={() => setStep(step - 1)}
              className="min-h-[48px] rounded-full bg-white/10 px-4 text-sm font-bold text-white hover:bg-white/20">
              ← Back
            </button>
          )}
          {!last ? (
            <button type="button" onClick={() => setStep(step + 1)}
              className="min-h-[48px] rounded-full bg-white/10 px-4 text-sm font-bold text-white hover:bg-white/20">
              Next →
            </button>
          ) : (
            <button type="button" onClick={finish}
              className="min-h-[48px] rounded-full bg-amber-400 px-5 text-sm font-black text-black hover:bg-amber-300">
              🌌 Enter the world
            </button>
          )}
          <button type="button" onClick={finish}
            className="min-h-[48px] rounded-full px-4 text-sm font-semibold text-slate-300 underline hover:text-white">
            Skip to defaults
          </button>
        </div>
        <p className="mt-2 text-[11px] text-slate-400">
          Family-safe by design. This guide shows once on this device; skipping keeps the
          friendly defaults, and you can remake your avatar and agents anytime from the Menu.
        </p>
      </section>
    </div>
  );
}
