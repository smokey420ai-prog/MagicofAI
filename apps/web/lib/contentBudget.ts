/* Content budget (v46, James Dec 28): per-planet CONTENT budget can
 * grow toward 1-2 GB of streamed/generated detail (visuals, audio,
 * video chunks loaded on demand over visits, LRU-cached) — but the
 * whole-app download/install on phone stays capped: PWA install shell
 * target <10 MB initial, initial planet JS lean. Total on-device
 * cache has a hard cap (default 750 MB, configurable 250 MB-1 GB)
 * with eviction; data-saver caps streamed chunks. Honest: this is a
 * streamed-content budget, never a 1-2 GB initial bundle. */
export const INSTALL_SHELL_TARGET_MB = 10;
export const PER_PLANET_CONTENT_BUDGET_GB = 2;
/* Logical cloud content capacity target across shards/object
 * storage/CDN/generated-on-demand: seeded generation makes content
 * addressable without storing a terabyte. Current free ceilings
 * (Vercel/Neon free, R2/B2 key-pending) are far below this target;
 * no paid storage without James approval. */
export const CLOUD_CONTENT_CAPACITY_TARGET_TB = 2;
export const CACHE_CAP_OPTIONS_MB = [250, 500, 750, 1024];
export const DEFAULT_CACHE_CAP_MB = 750;
const CAP_KEY = "magic-cache-cap-mb";

export function cacheCapMb(): number {
  try {
    const v = Number(localStorage.getItem(CAP_KEY));
    return CACHE_CAP_OPTIONS_MB.includes(v) ? v : DEFAULT_CACHE_CAP_MB;
  } catch { return DEFAULT_CACHE_CAP_MB; }
}
export function setCacheCapMb(mb: number): void {
  try { if (CACHE_CAP_OPTIONS_MB.includes(mb)) localStorage.setItem(CAP_KEY, String(mb)); } catch { /* device-only */ }
}
export function dataSaverOn(): boolean {
  try {
    return !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData
      || localStorage.getItem("magic-data-saver") === "1";
  } catch { return false; }
}
/** Streamed chunk ceiling for one planet visit, by data-saver. */
export function visitStreamCapMb(): number { return dataSaverOn() ? 25 : 250; }

export async function storageUsed(): Promise<{ usedMb: number; quotaMb: number | null }> {
  try {
    const est = await navigator.storage?.estimate?.();
    return {
      usedMb: Math.round(((est?.usage ?? 0) / 1048576) * 10) / 10,
      quotaMb: est?.quota ? Math.round(est.quota / 1048576) : null,
    };
  } catch { return { usedMb: 0, quotaMb: null }; }
}

/** LRU eviction: drop runtime caches (streamed planet detail) when
 * usage passes the cap; shell cache (install) is never evicted here. */
export async function enforceCacheCap(): Promise<boolean> {
  const { usedMb } = await storageUsed();
  if (usedMb <= cacheCapMb()) return false;
  try {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.includes("runtime")).map((k) => caches.delete(k)));
    return true;
  } catch { return false; }
}

export async function clearStreamedCache(): Promise<void> {
  try {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.includes("runtime")).map((k) => caches.delete(k)));
  } catch { /* best-effort */ }
}
