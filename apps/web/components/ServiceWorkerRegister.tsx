"use client";

import { useEffect, useState } from "react";

/* Registers /sw.js once the app mounts. Separated from the
   Install button so registration happens on every page, not
   just the auth pages.

   Update flow (Dec 23, 2026 v5 force-takeover — James still saw
   the old shell after v4): register with updateViaCache "none",
   registration.update() immediately on load + refocus + hourly;
   the v5 worker skipWaiting/claims and navigates windows once
   (?updated=<ver> loop guard). If that navigate did not happen,
   controllerchange reloads once here (sessionStorage guard);
   banner is the final fallback. /update rescue page is skipped
   so registration cannot race its unregister. */

export default function ServiceWorkerRegister() {
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    if (window.location.pathname === "/update") return;
    let registration: ServiceWorkerRegistration | null = null;
    let hadController = Boolean(navigator.serviceWorker.controller);

    const onControllerChange = () => {
      // First-ever install also fires this — only act when an older
      // worker was already controlling the page. v5 normally
      // navigates the window itself (?updated=…); if we are still
      // here, reload once (guarded) instead of waiting for a tap.
      if (hadController) {
        try {
          const already = new URL(window.location.href).searchParams.has("updated");
          const key = "acol-sw-force-reloaded";
          if (!already && !window.sessionStorage.getItem(key)) {
            window.sessionStorage.setItem(key, "1");
            window.location.reload();
            return;
          }
        } catch { /* fall through to banner */ }
        setUpdateReady(true);
      }
      hadController = true;
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    const checkForUpdate = () => {
      registration?.update().catch(() => {});
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") checkForUpdate();
    };
    document.addEventListener("visibilitychange", onVisible);
    const interval = window.setInterval(checkForUpdate, 60 * 60 * 1000);

    navigator.serviceWorker
      .register("/sw.js", { updateViaCache: "none" })
      .then((reg) => {
        registration = reg;
        // Immediate update check on load (v5), not just refocus/hourly.
        reg.update().catch(() => {});
        checkForUpdate();
        reg.addEventListener("updatefound", () => {
          const worker = reg.installing;
          if (!worker) return;
          worker.addEventListener("statechange", () => {
            if (worker.state === "installed" && navigator.serviceWorker.controller) {
              setUpdateReady(true);
            }
          });
        });
      })
      .catch(() => {
        /* Offline support is best-effort; the app works without it. */
      });

    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(interval);
    };
  }, []);

  if (!updateReady) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-3 z-[100] mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-fuchsia-400/40 bg-[#14102e]/95 px-4 py-3 shadow-2xl backdrop-blur"
    >
      <p className="text-sm text-white">
        ✨ New version of Magic of AI Multiverse is ready
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="shrink-0 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2 text-sm font-semibold text-white"
      >
        Tap to refresh
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */

/** The deferred install prompt, captured once per page load. */
let deferredPrompt: Event & { prompt: () => Promise<void> } | null = null;
let promptListeners: Array<() => void> = [];

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e as Event & { prompt: () => Promise<void> };
    promptListeners.forEach((fn) => fn());
  });
}

export function onInstallPromptReady(fn: () => void): () => void {
  promptListeners.push(fn);
  return () => {
    promptListeners = promptListeners.filter((f) => f !== fn);
  };
}

export function installPromptAvailable(): boolean {
  return deferredPrompt !== null;
}

export async function triggerInstallPrompt(): Promise<boolean> {
  if (!deferredPrompt) return false;
  await deferredPrompt.prompt();
  deferredPrompt = null;
  return true;
}

/** iOS Safari has no beforeinstallprompt — install via Share → Add to Home Screen. */
export function isIOS(): boolean {
  if (typeof window === "undefined") return false;
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent) && !(window as unknown as { MSStream?: unknown }).MSStream;
}

/** Wipe the SW runtime cache (per-session content) before logout
 *  navigation, so nothing signed-in survives on a shared device. */
export async function clearRuntimeCacheOnLogout(): Promise<void> {
  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      (reg?.active ?? navigator.serviceWorker.controller)?.postMessage({ type: "LOGOUT" });
    }
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.includes("runtime")).map((k) => caches.delete(k)));
    }
  } catch { /* best-effort; SW also clears on the logout request itself */ }
}
