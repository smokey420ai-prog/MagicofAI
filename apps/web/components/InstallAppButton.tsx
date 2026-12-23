"use client";

import { useEffect, useState } from "react";
import {
  installPromptAvailable,
  isIOS,
  onInstallPromptReady,
  triggerInstallPrompt,
} from "./ServiceWorkerRegister";

/**
 * Visible "Install app" button.
 * - When the browser fires `beforeinstallprompt`, clicking opens the real install prompt.
 * - Otherwise (already installed, or a browser without the event such as iOS Safari),
 *   clicking shows honest manual install instructions instead of pretending to install.
 * Renders on both auth pages (and anywhere else it is dropped in).
 */
export default function InstallAppButton({ className = "" }: { className?: string }) {
  const [ready, setReady] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(display-mode: standalone)").matches ||
        (window.navigator as { standalone?: boolean }).standalone) setInstalled(true);
    if (installPromptAvailable()) setReady(true);
    const off = onInstallPromptReady(() => setReady(true));
    const onInstalled = () => setInstalled(true);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      off();
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const onClick = async () => {
    if (installed) return;
    if (installPromptAvailable()) {
      setBusy(true);
      try { await triggerInstallPrompt(); }
      catch { setShowHelp(true); }
      finally { setReady(false); setBusy(false); }
      return;
    }
    setShowHelp((v) => !v);
  };

  return (
    <div className={className}>
      <button type="button" onClick={onClick} disabled={installed || busy} aria-expanded={showHelp} className="btn-ghost min-h-12 w-full py-3">
        <img src="/logo-wizard-mark.webp" alt="" width={1200} height={1200} className="h-5 w-5 rounded-full object-cover" />
        {installed ? "✅ App installed" : busy ? "Opening install prompt…" : "📲 Install app"}
      </button>
      {showHelp && !installed && (
        <p role="status" className="mt-2 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-center text-xs leading-relaxed text-slate-400">
          {isIOS()
            ? "On iPhone/iPad: tap Share in Safari, then “Add to Home Screen”."
            : "Your browser hasn't offered the install prompt yet — use your browser menu → “Install Magic of AI Multiverse” (Chrome: ⋮ → Install app; Edge: … → Apps → Install). The app is installable once the service worker is active; reload the page if you just opened it."}
        </p>
      )}
      {!ready && !showHelp && !installed && (
        <p className="mt-2 text-center text-[11px] text-slate-500">
          Installable as a PWA — the prompt appears when your browser is ready.
        </p>
      )}
    </div>
  );
}
