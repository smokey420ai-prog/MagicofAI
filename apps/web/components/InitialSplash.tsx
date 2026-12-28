"use client";

import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";

type SequenceProps = { onSkip: () => void; onComplete: () => void };

/** First-open splash: the VrLoadingSequence cinematic montage, once
 *  per session. The sequence component is lazy-loaded (code-split) so
 *  it never weighs down the main bundle; until its chunk arrives a
 *  light poster with its own Skip button stands in.
 *  No-flash: an inline script in the root layout adds `splash-seen`
 *  to <html> before first paint on repeat visits, and CSS hides this
 *  wrapper instantly — the session check no longer waits for hydration.
 *  Timing: the sequence runs its 8 scenes (~4.5s; a still poster for
 *  ~0.9s under reduced motion / data saver), then fades once the
 *  window has loaded. Skip fades immediately. A 7s hard cap means the
 *  splash can never block the app, even if the chunk stalls. */
export default function InitialSplash() {
  const [show, setShow] = useState(true);
  const [fade, setFade] = useState(false);
  const [Sequence, setSequence] = useState<ComponentType<SequenceProps> | null>(null);
  const fadingRef = useRef(false);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const beginFade = useCallback(() => {
    if (fadingRef.current) return;
    fadingRef.current = true;
    setFade(true);
    timersRef.current.push(setTimeout(() => setShow(false), 450));
  }, []);

  /* Sequence finished: fade now if the page is loaded, else on load,
   * with a short cap so a slow asset can't hold the splash hostage. */
  const handleComplete = useCallback(() => {
    if (document.readyState === "complete") { beginFade(); return; }
    window.addEventListener("load", beginFade, { once: true });
    timersRef.current.push(setTimeout(beginFade, 2500));
  }, [beginFade]);

  useEffect(() => {
    try {
      if (sessionStorage.getItem("moa-splash-seen")) {
        setShow(false);
        return;
      }
      sessionStorage.setItem("moa-splash-seen", "1");
    } catch {
      /* private mode — still show briefly */
    }
    let cancelled = false;
    import("./VrLoadingSequence")
      .then((mod) => { if (!cancelled) setSequence(() => mod.default); })
      .catch(() => { if (!cancelled) beginFade(); });
    const cap = setTimeout(beginFade, 7000);
    timersRef.current.push(cap);
    const timers = timersRef.current;
    return () => {
      cancelled = true;
      window.removeEventListener("load", beginFade);
      timers.forEach(clearTimeout);
    };
  }, [beginFade]);

  if (!show) return null;
  return (
    <div
      className="initial-splash"
      style={{
        opacity: fade ? 0 : 1,
        transition: "opacity 450ms ease",
        pointerEvents: fade ? "none" : "auto",
      }}
    >
      {Sequence ? (
        <Sequence onSkip={beginFade} onComplete={handleComplete} />
      ) : (
        <div className="fixed inset-0 z-[90] grid place-items-center bg-[#070313] px-4 text-center text-white"
          role="dialog" aria-modal="false" aria-label="Entering Magic of AI Multiverse">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-cyan-200">
              Magic of AI Multiverse
            </p>
            <p aria-live="polite" className="mt-2 text-sm text-slate-300">
              Entering your universe…
            </p>
            <button type="button" onClick={beginFade}
              className="mt-4 min-h-[48px] min-w-[120px] rounded-full border border-white/40 bg-black/50 px-6 font-semibold text-white hover:bg-black/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300">
              Skip intro
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
