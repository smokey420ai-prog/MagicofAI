/* Server-side owner data fetching (server components only).
   Calls the FastAPI backend directly WITH the signed-in session's
   auth (real token, or the dev-only demo headers the backend
   honors when ENV != "prod") so owner endpoints return live
   records instead of 401 -> mock. Returns `null` when the
   backend is unreachable or auth fails — callers render an
   honest labeled demo/not-connected state in that case. */

import { getSession } from "./auth";
import { serverBackendGet } from "./backend";

function authHeaders(): Record<string, string> {
  const session = getSession();
  if (session.token) return { Authorization: `Bearer ${session.token}` };
  if (session.role) {
    return {
      "X-User-Role": session.role,
      "X-User-Email":
        session.user?.email ??
        (session.role === "owner" ? "smokey420ai@gmail.com" : "dev-user@example.com"),
    };
  }
  return {};
}

/** Fetch one owner endpoint's JSON, or null when unavailable. */
export async function fetchOwnerJson<T = unknown>(path: string): Promise<T | null> {
  return serverBackendGet<T>(path, 4000, authHeaders());
}

/** Fetch several owner endpoints in parallel; each may be null. */
export async function fetchOwnerMany(
  paths: string[]
): Promise<Record<string, unknown | null>> {
  const headers = authHeaders();
  const entries = await Promise.all(
    paths.map(async (p) => [p, await serverBackendGet<unknown>(p, 4000, headers)] as const)
  );
  return Object.fromEntries(entries);
}
