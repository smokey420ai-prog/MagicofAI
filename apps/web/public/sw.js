/* Magic of AI Multiverse — service worker.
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
   - v5 FORCE TAKEOVER (Dec 23, 2026, James still saw old shell
     after v4): skipWaiting immediately on install (never sit in
     "waiting" behind an old shell with no banner), claim clients,
     delete every old cache, and navigate each controlled window
     ONCE to a fresh network copy (loop-guarded by ?updated=<ver>).
     /update is a public rescue page, always network-only, that
     unregisters workers + wipes Cache Storage (login untouched).
   - Static hashed assets: cache-first. Manifest: network-first.
   - Cache version bumps every release that changes the shell, so
     activate() deletes the previous release's caches outright.
   - Logout clears the runtime cache (message from the page, and the
     SW also clears it when it sees the /api/auth/logout request). */

const SW_VERSION = "v42-2026-12-24-starstream-rewind-keypending-hotfix1";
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
  "/planets",
  "/network",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

const PUBLIC_PATHS = [
  "/", "/features", "/pricing", "/faq", "/contact", "/legal",
  "/sign-in", "/register", "/login", "/signup",
  "/forgot-password", "/reset-password", "/offline", "/update",
  "/planets", "/network", // public previews only; API/auth never cached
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
  // Take over immediately — never wait behind an old shell that has
  // no update banner (that is how phones stayed on the old release).
  self.skipWaiting();
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) =>
        cache.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))
      )
      .catch(() => { /* shell pre-cache is best-effort */ })
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // Delete ALL old caches (every previous release), keep only v5's.
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k !== SHELL_CACHE && k !== RUNTIME_CACHE).map((k) => caches.delete(k))
      );
      await self.clients.claim();
      // Reload each controlled window ONCE onto a fresh network copy.
      // Loop guard: skip windows already carrying ?updated=<this version>
      // and never bounce the /update rescue page itself.
      try {
        const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
        await Promise.all(clients.map(async (client) => {
          try {
            const u = new URL(client.url);
            if (u.origin !== self.location.origin) return;
            if (u.pathname === "/update") return;
            if (u.searchParams.get("updated") === SW_VERSION) return;
            u.searchParams.set("updated", SW_VERSION);
            if ("navigate" in client) await client.navigate(u.href);
            else client.postMessage({ type: "FORCE_RELOAD", version: SW_VERSION });
          } catch { /* a client that cannot navigate keeps the banner path */ }
        }));
      } catch { /* best-effort */ }
    })()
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
  // v5: when the device says it is online, give the network real time
  // before falling back to cache — the old 3.5s race served the stale
  // shell on slow mobile connections, which read as "update not live".
  const online = !self.navigator || self.navigator.onLine !== false;
  const waitMs = online ? Math.max(timeoutMs, 8000) : timeoutMs;
  const winner = await Promise.race([
    network,
    new Promise((resolve) => setTimeout(() => resolve("timeout"), waitMs)),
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

  // Rescue page: ALWAYS network, never cache — it must load fresh
  // even when an old worker/shell is controlling the session.
  if (url.pathname === "/update") {
    event.respondWith(fetch(request, { cache: "no-store" }));
    return;
  }

  const isStatic = url.pathname.startsWith("/_next/static/");
  const isBrandAsset =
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

  if (isBrandAsset) {
    // Unhashed brand/icon files can change between releases — network
    // first so a new logo/icon is never masked by the old cache.
    event.respondWith(
      networkFirst(request, 2500).then(
        (res) => res || caches.match(request)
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
