"use client";

import { useEffect, useState } from "react";
import LoadingScreen from "./LoadingScreen";

/** First-open splash: wizard flying on a dragon, once per session.
 *  No-flash: an inline script in the root layout adds `splash-seen`
 *  to <html> before first paint on repeat visits, and CSS hides this
 *  wrapper instantly — the session check no longer waits for hydration.
 *  Timing: shows at least 1.6s (so the dragon flight reads), fades once
 *  the window has loaded, hard cap 2.4s — never blocks the app longer.
 *  Reduced motion: brief 400ms static hold. */
export default function InitialSplash() {
  const [show, setShow] = useState(true);
  const [fade, setFade] = useState(false);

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
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const minHold = reduced ? 400 : 1600;
    const maxHold = reduced ? 700 : 2400;
    const started = performance.now();
    let fadeTimer: ReturnType<typeof setTimeout>;
    let hideTimer: ReturnType<typeof setTimeout>;
    const beginFade = () => {
      setFade(true);
      hideTimer = setTimeout(() => setShow(false), 450);
    };
    const schedule = () => {
      const wait = Math.max(0, minHold - (performance.now() - started));
      fadeTimer = setTimeout(beginFade, wait);
    };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
    const cap = setTimeout(beginFade, maxHold);
    return () => {
      window.removeEventListener("load", schedule);
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
      clearTimeout(cap);
    };
  }, []);

  if (!show) return null;
  return (
    <div
      className="initial-splash"
      aria-hidden="true"
      style={{
        opacity: fade ? 0 : 1,
        transition: "opacity 450ms ease",
        pointerEvents: fade ? "none" : "auto",
      }}
    >
      <LoadingScreen />
    </div>
  );
}
