import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { serverBackendBase } from "@/lib/backend";

/**
 * Backend proxy (server route handler).
 *
 * Real sessions (own email+password auth): the web app holds the backend's
 * itsdangerous-signed session token in the httpOnly `acol_token`
 * cookie, and this proxy forwards it as `Authorization: Bearer …`
 * — the backend verifies the token and resolves the user from it.
 * Demo sessions have no token: the proxy falls back to the dev-only
 * `X-User-Role` / `X-User-Email` headers the FastAPI backend honors
 * when ENV != "prod" (disabled server-side in production).
 *
 * Role scoping: the owner may reach every allowlisted prefix. A regular
 * user may reach only the user-scoped read/write paths (NEXUS jobs,
 * CloudMine, characters, worlds, stories) — and even there the backend
 * enforces owner-only on admin mutations (miner registration, telemetry
 * ingest, autonomy, pause-all), so a user can never act as owner through
 * this proxy.
 */

const OWNER_PREFIXES = [
  "rd/",
  "owner/overview",
  "gateway/health",
  "cost/usage",
  "evals/runs",
  // V4 + GOD AI delta (§6 items 1–7): GOD OS / NEXUS, KeyForge,
  // Self-Repair, Evolution. All mounted in the API (main.py) and
  // reachable here; the UI shows "backend not connected" only when
  // the backend is actually unreachable or returns an error.
  "v1/nexus/",
  "v1/keyforge/",
  "v1/brain/",
  "v1/self-repair/",
  "v1/agents/factory",
  "v1/code/",
  "v1/cloudmine/",
  // Support tickets are user-scoped server-side (users see only their
  // own tickets; the owner sees all), so they are allowlisted for
  // owners and users alike. The contact page creates tickets here;
  // the /support page lists them.
  "v1/support/",
  // Owner user management (GET /owner/users) — owner-only; the
  // Users page reads real platform users through the proxy.
  "owner/users",
  // Worlds / stories / characters are user-scoped resources (the
  // backend filters every read by user_id and enforces tier gates
  // server-side), so they are allowlisted for owners and users alike.
  // The /v1/worlds + /v1/stories routers land with migration 0010
  // (delta doc §6.9); until then these paths 404 and the UI says so.
  "characters/",
  "v1/worlds/",
  "v1/stories/",
  "v1/consent",
  "v1/episodes/",
  "v1/scenes/",
  // AI wallpapers + custom backgrounds (Dec 11, 2026): user-scoped
  // server-side (own rows only, tier gates enforced in the router),
  // so allowlisted for owners and users alike. Image/download
  // responses are binary — see the passthrough in forward().
  "v1/wallpapers/",
  "v1/backgrounds/",
  // AI Makers (Dec 11, 2026 — continue-build 5): user-scoped
  // server-side (own creations only, tier gates in the router).
  "v1/makers/",
  // Marketplace (real backend products/orders; checkout creates a
  // real pending order — payment stays gated until Stripe is live).
  "products",
  "marketplace/",
  // Subscriptions/entitlements: user-scoped server-side (own plan,
  // checkout, cancel/reactivate/change-plan; owner free forever).
  "subscriptions/",
  "v1/credits",
  "v1/companions/",
  "v1/tv-movie/",
  "voice/",
  "assistant/",
  // Social/profile (real backend routers users.py + feed.py, user-scoped
  // server-side): own profile read/update, member list, follow graph,
  // public posts + likes. Account export + notifications + social safety
  // (v11_gaps.py, own rows only). Backend enforces auth/ownership.
  "users/",
  "users",
  "posts/",
  "posts",
  "v1/account/",
  "v1/notifications",
  "v1/social/",
];

// Prefixes a regular (non-owner) session may reach. Reads are scoped to
// the session user by the backend; admin mutations on these paths stay
// owner-only server-side (require_owner → 403).
const USER_PREFIXES = ["v1/nexus/", "v1/cloudmine/", "characters/", "v1/worlds/", "v1/stories/", "v1/consent", "v1/episodes/", "v1/scenes/", "v1/support/", "v1/wallpapers/", "v1/backgrounds/", "v1/makers/", "products", "marketplace/", "subscriptions/", "v1/credits", "v1/companions/",
  "v1/tv-movie/", "voice/", "assistant/", "users/", "users", "posts/", "posts", "v1/account/", "v1/notifications", "v1/social/"];

function allowed(joined: string, role: string): boolean {
  const prefixes = role === "owner" ? OWNER_PREFIXES : USER_PREFIXES;
  // Match the bare collection path ("characters", "v1/worlds") as well
  // as any sub-path ("characters/<id>", "v1/worlds/<id>/check").
  return prefixes.some((p) => {
    const base = p.endsWith("/") ? p.slice(0, -1) : p;
    return joined === base || joined.startsWith(base + "/");
  });
}

async function forward(req: NextRequest, path: string[]) {
  const session = getSession();
  if (!session.role) {
    return NextResponse.json({ detail: "Sign in required" }, { status: 401 });
  }
  const joined = path.join("/");
  if (!allowed(joined, session.role)) {
    return NextResponse.json({ detail: "Not allowed" }, { status: 403 });
  }
  const url = `${serverBackendBase()}/${joined}${req.nextUrl.search}`;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (session.token) {
    // Real session: forward the backend's signed session token.
    headers["Authorization"] = `Bearer ${session.token}`;
  } else {
    // Demo session: dev-only header fallback (disabled server-side in
    // production). Never send both — the token path is authoritative.
    headers["X-User-Role"] = session.role;
    headers["X-User-Email"] =
      session.user?.email ?? (session.role === "owner" ? "smokey420ai@gmail.com" : "dev-user@example.com");
  }
  let res: Response;
  try {
    if (req.method === "POST" || req.method === "PATCH" || req.method === "PUT" || req.method === "DELETE") {
      const body = await req.text();
      headers["Content-Type"] = "application/json";
      res = await fetch(url, {
        method: req.method,
        headers,
        body: body || undefined,
        cache: "no-store",
      });
    } else {
      res = await fetch(url, { headers, cache: "no-store" });
    }
  } catch {
    return NextResponse.json({ detail: "Backend unreachable" }, { status: 502 });
  }
  // Binary passthrough (wallpaper image/download): stream the bytes
  // with the backend's content type + disposition untouched. JSON
  // keeps the text path below exactly as before.
  const contentType = res.headers.get("content-type") ?? "";
  if (contentType.startsWith("image/") || contentType.startsWith("application/octet-stream")) {
    const bytes = await res.arrayBuffer();
    const outHeaders: Record<string, string> = { "Content-Type": contentType };
    const disposition = res.headers.get("content-disposition");
    if (disposition) outHeaders["Content-Disposition"] = disposition;
    const cacheControl = res.headers.get("cache-control");
    if (cacheControl) outHeaders["Cache-Control"] = cacheControl;
    return new NextResponse(bytes, { status: res.status, headers: outHeaders });
  }
  const text = await res.text();
  // 204 No Content must not carry a body — constructing a Response
  // with one throws, so return an empty 204 (DELETE success path).
  if (res.status === 204) {
    return new NextResponse(null, { status: 204 });
  }
  return new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": "application/json" },
  });
}

export async function GET(req: NextRequest, ctx: { params: { path: string[] } }) {
  return forward(req, ctx.params.path);
}

export async function POST(req: NextRequest, ctx: { params: { path: string[] } }) {
  return forward(req, ctx.params.path);
}

export async function PATCH(req: NextRequest, ctx: { params: { path: string[] } }) {
  return forward(req, ctx.params.path);
}

export async function PUT(req: NextRequest, ctx: { params: { path: string[] } }) {
  return forward(req, ctx.params.path);
}

export async function DELETE(req: NextRequest, ctx: { params: { path: string[] } }) {
  return forward(req, ctx.params.path);
}
