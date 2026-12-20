"use client";

import { useEffect, useState } from "react";
import LoadingScreen from "./LoadingScreen";

/** First-open splash: wizard flying on a dragon, once per session,
    fades out after the app is ready (max ~1.6s, never blocks longer). */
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
    const hold = reduced ? 500 : 1500;
    const t1 = setTimeout(() => setFade(true), hold);
    const t2 = setTimeout(() => setShow(false), hold + 450);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  if (!show) return null;
  return (
    <div style={{ opacity: fade ? 0 : 1, transition: "opacity 450ms ease", pointerEvents: fade ? "none" : "auto" }}>
      <LoadingScreen />
    </div>
  );
}
