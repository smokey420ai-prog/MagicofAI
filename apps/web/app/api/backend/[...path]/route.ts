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

// Round 2 (Dec 19, 2026): allowlist completed against every frontend
// call site (contract test: scripts/check-proxy-contract.mjs). User
// prefixes are user-scoped server-side (own rows / tier gates in the
// routers); owner-only prefixes never reach a regular session here,
// and the backend require_owner checks remain the hard boundary.
const USER_PREFIXES = [
  "v1/nexus/", "v1/cloudmine/", "characters/", "v1/worlds/", "v1/stories/",
  "v1/consent", "v1/episodes/", "v1/scenes/", "v1/support/",
  "v1/wallpapers/", "v1/backgrounds/", "v1/makers/", "products",
  "marketplace/", "subscriptions/", "v1/credits", "v1/companions/", "creator-commission/",
  "v1/tv-movie/", "v1/theater/", // Magic Theater Planet catalog/publish/watch "voice/", "assistant/", "users/", "users", "posts/",
  "posts", "v1/account/", "v1/notifications", "v1/social/",
  // Round 2 additions (were 403 through the proxy / direct no-auth):
  "v1/crypto-agents/", // paper trading only, tier-gated server-side
  "v1/ai-network/", // owner subpaths guarded below
  "v1/my-agents", "v1/my-assistants", "v1/my-memory", "v1/learning-sets", "v1/phone/",
  // Dec 22, 2026 fix-everything sweep: these frontend calls were 403
  // through the proxy (Companion Forge, MCP user page, storage reads).
  "mcp/catalog", "mcp/server", "storage/capacity", "storage/adapters",
  "storage/connectors",
  "v1/speech/", "v1/universe",
  "search", "recommendations", "graph/", "planning/", "analytics/",
  "tools/", "blueprint", "blueprint/", "rag/", "pipeline/", "studios/", "vision/",
  "v1/share/", "v1/tools/", "v1/studios/", "v1/messages", "v1/music/", "v1/weather/", "v1/news/", "v1/services/",
  "v1/planets/", "v1/network/", "v1/media/", // registry sync/proposals (studio owner-only below)
  "v1/loot/", "v1/story/", // v41 server-validated loot claim + monotonic story progress (user-scoped server-side)
  "v1/realtime/", "v1/narration/", "v1/starphone/", "v1/royale/", // v42.1 hotfix: Starphone/party/Royale were missing from allowlist (403 through proxy for every role since v38/v40); routers enforce auth/membership/credits server-side // v42 Starstream (Apinator) rooms/auth + Rewind narration (user-scoped server-side; key-pending labelled, never faked)
  "v1/runtime/", "v1/trading/", "v1/learning/", "billing/", "gateway/jobs",
  "gateway/text", "gateway/acceptance/", "cost/", "evals/runs",
  "evals/prompts", "evals/results",
];

// Owner-only: brain/agents/cores/financials/controls stay invisible
// to regular users (standing owner rule), enforced here AND server-side.
const OWNER_ONLY_PREFIXES = [
  "rd/", "owner/", "owner-assistant/", "gateway/health", "gateway/routes", "gateway/providers",
  "gateway/free-models", "evals/suggestions", "v1/keyforge/", "v1/brain/",
  "v1/self-repair/", "v1/agents/factory", "v1/code/", "agents/",
  "rules", "promo/", "finance/", "v1/owner/", "v1/mfa/",
  "v1/ai-network/owner/", "v1/services/commission",
  "analytics/earnings",
  // Dec 22, 2026 fix-everything sweep: owner catalog/status pages were
  // 403 through the proxy. Backend require_owner remains the boundary;
  // catalog endpoints are get_current_user server-side but only linked
  // from owner pages, so keep them owner-only here.
  "cerebras/", "qwen/", "kimi/", "free-ai/", "mcp/owner/",
  "n8n/owner/", "sap/owner/", "storage/owner/",
  "v1/planets/studio/", // James main-creation studio: Sovereign scope server-side
];

const OWNER_PREFIXES = [...USER_PREFIXES, ...OWNER_ONLY_PREFIXES];

function matches(joined: string, prefixes: string[]): boolean {
  return prefixes.some((p) => {
    const base = p.endsWith("/") ? p.slice(0, -1) : p;
    return joined === base || joined.startsWith(base + "/");
  });
}

function allowed(joined: string, role: string): boolean {
  if (role !== "owner" && matches(joined, OWNER_ONLY_PREFIXES)) return false;
  const prefixes = role === "owner" ? OWNER_PREFIXES : USER_PREFIXES;
  // Match the bare collection path ("characters", "v1/worlds") as well
  // as any sub-path ("characters/<id>", "v1/worlds/<id>/check").
  return matches(joined, prefixes);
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
  // Owner-assistant gateway: forward the short-lived scope token only
  // for the verified owner session (backend verifies it server-side;
  // finance/revenue/users/withdrawals require it — Dec 23, 2026).
  const scopeHeader = req.headers.get("x-owner-assistant-scope");
  if (scopeHeader && session.role === "owner") {
    headers["X-Owner-Assistant-Scope"] = scopeHeader;
  }
  // v42 Starstream: the Apinator SDK auth call carries the
  // server-issued room token in this one header — forward only
  // it (no other client headers pass through this proxy).
  const starstreamRoom = req.headers.get("x-starstream-room");
  if (starstreamRoom) {
    headers["X-Starstream-Room"] = starstreamRoom;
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
  if (contentType.startsWith("image/") || contentType.startsWith("audio/") || contentType.startsWith("application/octet-stream") || contentType.startsWith("text/csv") || contentType.startsWith("application/yaml") || contentType.startsWith("text/x-python") || contentType.startsWith("text/plain")) {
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
