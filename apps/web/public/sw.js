/* Magic of AI — service worker.
   Offline-first PWA cache (dependency-free, no paid tooling).
   Strategies:
   - App shell (public pages + /offline + icons): precached at install.
   - Navigations: stale-while-revalidate — serve the cached page
     instantly, refresh it in the background; if both network and
     cache miss, fall back to /offline. Only same-URL (non-redirect)
     responses are cached, so a logged-out redirect to /sign-in is
     never stored under an authed URL.
   - GET reads (same-origin /api/* route handlers and cross-origin
     API reads): stale-while-revalidate, so non-AI features
     (search, planning, canon/project reads, creator tools) keep
     working offline from cache. Only `ok` (CORS) responses cached.
   - Static assets (/_next/static, icons, logos): cache-first.
   - Never cached: non-GET requests, /api/auth/* callbacks,
     /subscriptions/* (checkout), or anything that isn't a plain
     successful GET. AI generation/voice/gateway calls are POSTs,
     so they are never cached — offline they surface the honest
     offline banner instead of a fake result. */

const SHELL_CACHE = "acol-shell-v2";
const RUNTIME_CACHE = "acol-runtime-v2";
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

const MAX_RUNTIME_ENTRIES = 120;

async function trimCache(cache) {
  try {
    const keys = await cache.keys();
    if (keys.length > MAX_RUNTIME_ENTRIES) {
      await Promise.all(keys.slice(0, keys.length - MAX_RUNTIME_ENTRIES).map((k) => cache.delete(k)));
    }
  } catch {
    /* Cache trimming is best-effort. */
  }
}

async function putRuntime(request, response) {
  try {
    const cache = await caches.open(RUNTIME_CACHE);
    await cache.put(request, response.clone());
    await trimCache(cache);
  } catch {
    /* Caching is best-effort; the response is still returned. */
  }
}

/** Same final URL as requested (i.e. the fetch was not redirected). */
function sameUrl(request, response) {
  try {
    return new URL(response.url).pathname === new URL(request.url).pathname;
  } catch {
    return false;
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
      .catch(() => {
        /* Shell pre-cache is best-effort; the app still works online. */
      })
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== SHELL_CACHE && k !== RUNTIME_CACHE).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.protocol !== "http:" && url.protocol !== "https:") return;

  // Never cache auth callbacks or checkout flows.
  if (url.pathname.startsWith("/api/auth/") || url.pathname.startsWith("/subscriptions/")) {
    return;
  }

  const sameOrigin = url.origin === self.location.origin;
  const isStatic =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/favicon.ico" ||
    url.pathname.startsWith("/logo-");
  const isApiRead =
    url.pathname.startsWith("/api/") || (!sameOrigin && url.pathname.startsWith("/api/"));

  // Static assets: cache-first (immutable hashed Next.js assets + icons).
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

  // Navigations + API reads: stale-while-revalidate.
  if (request.mode === "navigate" || isApiRead) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request);
        const network = fetch(request)
          .then((res) => {
            if (res && res.ok && sameUrl(request, res)) putRuntime(request, res);
            return res;
          })
          .catch(() => null);
        if (cached) {
          // Refresh in the background; never block on it.
          network.catch(() => {});
          return cached;
        }
        const res = await network;
        if (res) return res;
        if (request.mode === "navigate") {
          const offline = await caches.match("/offline");
          if (offline) return offline;
        }
        return new Response("Offline — this content is not cached yet.", {
          status: 503,
          headers: { "Content-Type": "text/plain" },
        });
      })()
    );
  }
});
