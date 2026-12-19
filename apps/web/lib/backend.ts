/* ============================================================
   Backend fetch helpers (server + client safe).

   The FastAPI backend mounts its routers at the root
   (e.g. GET /subscriptions/plans, GET /owner/overview) — NOT
   under /api. The Next.js app's own mock routes live under
   /api/* on this same origin.

   Every helper degrades gracefully: when the backend is not
   running, not configured, or returns an error, the call
   resolves to `null` so the UI can show an honest
   "not connected yet" state instead of pretending the data
   is live. Never silently mock a backend response as real.
   ============================================================ */

/** Base URL of the FastAPI backend, e.g. http://localhost:8000. Empty = not configured. */
export function backendBase(): string {
  return process.env.NEXT_PUBLIC_API_URL || "";
}

/** Server-side base: NEXT_PUBLIC_API_URL, else local dev default. */
export function serverBackendBase(): string {
  return process.env.NEXT_PUBLIC_API_URL || process.env.API_URL || "http://localhost:8000";
}

export interface BackendResult<T> {
  live: boolean;
  data: T | null;
  status?: number;
}

/**
 * GET a JSON resource from the backend. Returns { live: true, data }
 * on 2xx, otherwise { live: false, data: null }. Never throws.
 */
export async function backendGet<T>(
  path: string,
  opts: { timeoutMs?: number; headers?: Record<string, string> } = {}
): Promise<BackendResult<T>> {
  const base = backendBase();
  if (!base) return { live: false, data: null };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 5000);
  try {
    const res = await fetch(`${base}${path}`, {
      signal: ctrl.signal,
      headers: { Accept: "application/json", ...(opts.headers ?? {}) },
      cache: "no-store",
    });
    if (!res.ok) return { live: false, data: null, status: res.status };
    const data = (await res.json()) as T;
    return { live: true, data };
  } catch {
    return { live: false, data: null };
  } finally {
    clearTimeout(timer);
  }
}

/** POST JSON to the backend. Returns parsed JSON on 2xx, else null. Never throws. */
export async function backendPost<T>(
  path: string,
  body: unknown,
  opts: { timeoutMs?: number; headers?: Record<string, string> } = {}
): Promise<BackendResult<T>> {
  const base = backendBase();
  if (!base) return { live: false, data: null };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 8000);
  try {
    const res = await fetch(`${base}${path}`, {
      method: "POST",
      signal: ctrl.signal,
      headers: { "Content-Type": "application/json", Accept: "application/json", ...(opts.headers ?? {}) },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    if (!res.ok) return { live: false, data: null, status: res.status };
    const data = (await res.json()) as T;
    return { live: true, data };
  } catch {
    return { live: false, data: null };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Server-side GET (used by server components / route handlers).
 * Uses the server base and never throws — returns null when the
 * backend is unreachable or the endpoint is not implemented yet.
 */
export async function serverBackendGet<T>(
  path: string,
  timeoutMs = 4000,
  headers: Record<string, string> = {}
): Promise<T | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${serverBackendBase()}${path}`, {
      signal: ctrl.signal,
      headers: { Accept: "application/json", ...headers },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** PUT JSON to the backend. Same honest-degrade contract as backendPost. */
export async function backendPut<T>(
  path: string,
  body: unknown,
  opts: { timeoutMs?: number; headers?: Record<string, string> } = {}
): Promise<BackendResult<T>> {
  const base = backendBase();
  if (!base) return { live: false, data: null };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 8000);
  try {
    const res = await fetch(`${base}${path}`, {
      method: "PUT",
      signal: ctrl.signal,
      headers: { "Content-Type": "application/json", Accept: "application/json", ...(opts.headers ?? {}) },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    if (!res.ok) return { live: false, data: null, status: res.status };
    const data = (await res.json()) as T;
    return { live: true, data };
  } catch {
    return { live: false, data: null };
  } finally {
    clearTimeout(timer);
  }
}
