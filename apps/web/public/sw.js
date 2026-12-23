/* Magic of AI — service worker.
   Offline-first PWA cache (dependency-free, no paid tooling).
   Privacy rules (audit fix):
   - NEVER cache /api/* (includes /api/backend/* signed-in proxy and
     /api/auth/*) — API responses can be per-user; always network.
   - NEVER cache authenticated pages (everything outside the public
     list below) — navigations there are network-only, so one user's
     pages can never be served to the next user of this device.
   - Public pages: NETWORK-FIRST (Dec 23, 2026 fix — stale-while-
     revalidate served the previous release's home/pricing/sign-in
     on first open after every deploy, so updates looked "not live"
     on phones; cache is now only an offline/slow-network fallback).
   - Static hashed assets: cache-first. Manifest: network-first.
   - Cache version bumps every release that changes the shell, so
     activate() deletes the previous release's caches outright.
   - Logout clears the runtime cache (message from the page, and the
     SW also clears it when it sees the /api/auth/logout request). */

const SW_VERSION = "v4-2026-12-23";
const SHELL_CACHE = "acol-shell-" + SW_VERSION;
const RUNTIME_CACHE = "acol-runtime-" + SW_VERSION;
const SHELL = [
  "/",
  "/offline",
  "/sign-in",
  "/register",
  "/pricing",
  "/features",
  "/faq",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

const PUBLIC_PATHS = [
  "/", "/features", "/pricing", "/faq", "/contact", "/legal",
  "/sign-in", "/register", "/login", "/signup",
  "/forgot-password", "/reset-password", "/offline",
];

function isPublicPath(pathname) {
  if (pathname === "/") return true;
  return PUBLIC_PATHS.some(
    (p) => p !== "/" && (pathname === p || pathname.startsWith(p + "/"))
  );
}

const MAX_RUNTIME_ENTRIES = 120;

async function trimCache(cache) {
  try {
    const keys = await cache.keys();
    if (keys.length > MAX_RUNTIME_ENTRIES) {
      await Promise.all(keys.slice(0, keys.length - MAX_RUNTIME_ENTRIES).map((k) => cache.delete(k)));
    }
  } catch { /* best-effort */ }
}

async function putRuntime(request, response) {
  try {
    const cache = await caches.open(RUNTIME_CACHE);
    await cache.put(request, response.clone());
    await trimCache(cache);
  } catch { /* best-effort */ }
}

function sameUrl(request, response) {
  try {
    return new URL(response.url).pathname === new URL(request.url).pathname;
  } catch {
    return false;
  }
}

async function clearRuntimeCache() {
  try { await caches.delete(RUNTIME_CACHE); } catch { /* best-effort */ }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) =>
        cache.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))
      )
      .then(() => self.skipWaiting())
      .catch(() => { /* shell pre-cache is best-effort */ })
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== SHELL_CACHE && k !== RUNTIME_CACHE).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

/* Page asks us to wipe per-session cache on logout, or to activate
   a waiting update immediately when the user taps "refresh". */
self.addEventListener("message", (event) => {
  if (!event.data) return;
  if (event.data.type === "LOGOUT" || event.data.type === "CLEAR_RUNTIME_CACHE") {
    event.waitUntil(clearRuntimeCache());
  }
  if (event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

/* Network-first with a short timeout: fresh HTML whenever the
   network answers; cached copy only when offline or very slow
   (the background fetch still refreshes the cache either way). */
async function networkFirst(request, timeoutMs) {
  const cached = await caches.match(request);
  const network = fetch(request)
    .then((res) => {
      if (res && res.ok && sameUrl(request, res)) putRuntime(request, res);
      return res;
    })
    .catch(() => null);
  if (!cached) return network;
  const winner = await Promise.race([
    network,
    new Promise((resolve) => setTimeout(() => resolve("timeout"), timeoutMs)),
  ]);
  if (winner && winner !== "timeout") return winner;
  network.catch(() => {});
  return cached;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.protocol !== "http:" && url.protocol !== "https:") return;

  // Logout: wipe runtime cache, then let the network handle it.
  if (url.pathname === "/api/auth/logout") {
    event.waitUntil(clearRuntimeCache());
    return;
  }

  // Never cache any API response (signed-in proxy, auth, studios, …).
  if (url.pathname.startsWith("/api/")) return;

  const sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin) return;

  const isStatic =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/brand/") ||
    url.pathname === "/favicon.ico" ||
    url.pathname === "/favicon.svg" ||
    url.pathname.startsWith("/logo-") ||
    url.pathname === "/og-image.png";

  if (isStatic) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
            if (res && res.ok) putRuntime(request, res);
            return res;
          })
      )
    );
    return;
  }

  // Manifest drives install name/icons/start_url — never serve a
  // stale one cache-first; network-first with cache fallback.
  if (url.pathname === "/manifest.webmanifest") {
    event.respondWith(
      networkFirst(request, 2500).then(
        (res) => res || new Response("{}", { status: 503, headers: { "Content-Type": "application/manifest+json" } })
      )
    );
    return;
  }

  if (request.mode === "navigate") {
    // Authenticated pages: network-only, never cached. Offline gets
    // the public /offline page instead of a stale signed-in page.
    if (!isPublicPath(url.pathname)) {
      event.respondWith(
        fetch(request).catch(async () => {
          const offline = await caches.match("/offline");
          return offline || new Response("Offline.", { status: 503, headers: { "Content-Type": "text/plain" } });
        })
      );
      return;
    }
    // Public pages: NETWORK-FIRST (see header note). Fresh release
    // HTML on first open after a deploy; cache only as fallback.
    event.respondWith(
      (async () => {
        const res = await networkFirst(request, 3500);
        if (res) return res;
        const offline = await caches.match("/offline");
        if (offline) return offline;
        return new Response("Offline — this content is not cached yet.", {
          status: 503,
          headers: { "Content-Type": "text/plain" },
        });
      })()
    );
  }
});
