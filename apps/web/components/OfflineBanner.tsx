"use client";

import { useEffect, useState } from "react";

/**
 * Honest offline banner. Appears at the top of every page (it lives in
 * the root layout) whenever the device loses connectivity.
 * AI features need a connection, so the banner says so plainly instead
 * of letting them fail with fake errors; cached pages and non-AI tools
 * keep working underneath it.
 */
export default function OfflineBanner() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const update = () => setOffline(!window.navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-0 top-0 z-[60] border-b border-amber-400/30 bg-amber-500/95 px-4 pb-2.5 pt-[calc(env(safe-area-inset-top,0px)+0.625rem)] text-center text-[13px] font-medium leading-snug text-amber-950"
    >
      You&rsquo;re offline — AI features need a connection. Saved pages, projects and
      creator tools keep working from cache.
    </div>
  );
}
