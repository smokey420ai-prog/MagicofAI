"use client";

import { useEffect, useState } from "react";

/* Registers /sw.js once the app mounts. Separated from the
   Install button so registration happens on every page, not
   just the auth pages. */

export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* Offline support is best-effort; the app works without it. */
    });
  }, []);
  return null;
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
