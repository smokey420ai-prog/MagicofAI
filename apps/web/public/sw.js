/* Magic of AI — service worker.
   Offline-first PWA cache (dependency-free, no paid tooling).
   Privacy rules (audit fix):
   - NEVER cache /api/* (includes /api/backend/* signed-in proxy and
     /api/auth/*) — API responses can be per-user; always network.
   - NEVER cache authenticated pages (everything outside the public
     list below) — navigations there are network-only, so one user's
     pages can never be served to the next user of this device.
   - Public pages: stale-while-revalidate. Static assets: cache-first.
   - Logout clears the runtime cache (message from the page, and the
     SW also clears it when it sees the /api/auth/logout request). */

const SHELL_CACHE = "acol-shell-v3";
const RUNTIME_CACHE = "acol-runtime-v3";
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
      .then((cache) => cache.addAll(SHELL))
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

/* Page asks us to wipe per-session cache on logout. */
self.addEventListener("message", (event) => {
  if (event.data && (event.data.type === "LOGOUT" || event.data.type === "CLEAR_RUNTIME_CACHE")) {
    event.waitUntil(clearRuntimeCache());
  }
});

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
    url.pathname === "/manifest.webmanifest" ||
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
    // Public pages: stale-while-revalidate.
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
          network.catch(() => {});
          return cached;
        }
        const res = await network;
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
