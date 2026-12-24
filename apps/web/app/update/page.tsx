"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Logo from "@/components/Logo";
import { APP_VERSION_LABEL, SW_VERSION } from "@/lib/version";

/* Rescue / force-update page (Dec 23, 2026).
   James still saw the old shell after the v4 network-first fix: an
   old service worker can keep controlling an installed PWA session,
   and the old shell has no update banner. This page is public and
   no-auth; the old worker treats /update as network-only (it is not
   in its public list), so this fresh page always loads. It then
   unregisters every service worker and deletes all Cache Storage —
   WITHOUT touching cookies, localStorage, login, or any account
   data — and lands on the fresh home page, where the new worker
   registers cleanly. ServiceWorkerRegister skips /update so it
   cannot race the unregister. */

const STEPS = [
  "Removing the old saved app shell…",
  "Clearing saved page copies…",
  "Loading the newest Magic of AI Multiverse…",
];

export default function UpdatePage() {
  const [step, setStep] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const timers: number[] = [];
    const goHome = () => {
      if (cancelled) return;
      window.location.replace(`/?updated=${encodeURIComponent(SW_VERSION)}`);
    };
    // Hard fallback: never strand anyone on this screen.
    timers.push(window.setTimeout(goHome, 6000));

    (async () => {
      try {
        if ("serviceWorker" in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
        }
        if (!cancelled) setStep(1);
        if ("caches" in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k).catch(() => false)));
        }
        if (!cancelled) setStep(2);
        timers.push(window.setTimeout(goHome, 700));
      } catch {
        if (!cancelled) setFailed(true);
        timers.push(window.setTimeout(goHome, 2500));
      }
    })();

    return () => {
      cancelled = true;
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 py-10 text-center"
    >
      <Logo variant="lockup" size="xl" />
      <div className="galaxy-panel glass-strong w-full max-w-md p-8">
        <h1 className="galaxy-heading text-3xl font-bold">Updating Magic of AI Multiverse…</h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          Clearing the old saved copy from this phone and loading the newest
          version — <strong className="text-white">{APP_VERSION_LABEL}</strong>,
          all 250,153 app/tool planets (200,614 run/open inside, 49,539 launch-only), My Realm,
          Multiverse $100. Your account, login, creations and credits are
          not touched.
        </p>
        <div
          className="mx-auto mt-6 h-2 w-full overflow-hidden rounded-full bg-white/10"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={STEPS.length}
          aria-valuenow={step + 1}
          aria-label="Update progress"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all duration-500"
            style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
          />
        </div>
        <p className="mt-4 text-sm text-fuchsia-200" role="status">
          {failed ? "Almost there — taking you to the new home page…" : STEPS[step]}
        </p>
        <p className="mt-6 text-xs leading-relaxed text-slate-500">
          If this screen does not move after a few seconds, tap below. If you
          still see the old version after landing, fully close the app and
          reopen it once — no uninstall, no clearing data.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <a href={`/?updated=${SW_VERSION}`} className="btn-primary px-5 py-3">
            Open the new Magic of AI Multiverse
          </a>
          <Link href="/sign-in" className="btn-ghost px-5 py-3">
            Sign in
          </Link>
        </div>
      </div>
      <p className="text-xs text-slate-500">{APP_VERSION_LABEL}</p>
    </main>
  );
}
