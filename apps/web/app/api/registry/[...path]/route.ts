import { NextRequest, NextResponse } from "next/server";
import { serverBackendBase } from "@/lib/backend";

/**
 * Public registry BFF (Dec 23, 2026 scale wave): read-only planet
 * registry + Multiverse Network previews for shareable public planet
 * pages. Allowlist only — counts/browse/detail/audit/surprise/
 * databases/sitemap-shards and network status/events/neighbors/
 * journey/recommendations. No auth data, no directory launch URLs,
 * no owner/finance/user data can pass through here. Authenticated
 * actions (favorites sync, proposals, launcher credits) use the
 * signed-in /api/backend proxy instead.
 */
const ALLOWED = [
  "planets/counts", "planets/audit", "planets/browse",
  "planets/surprise", "planets/databases", "planets/sitemap-shards",
  "planets/taxonomy", "planets/starwire-additions",
  "planets/detail/", "network/status", "network/events",
  "network/neighbors/", "network/journey", "network/recommendations",
];
const FRESH = new Set(["planets/counts", "planets/starwire-additions",
                       "planets/taxonomy", "planets/sitemap-shards"]);

export async function GET(req: NextRequest, ctx: { params: { path: string[] } }) {
  const joined = ctx.params.path.join("/");
  const ok = ALLOWED.some((p) => joined === p || joined.startsWith(p));
  if (!ok) return NextResponse.json({ detail: "Not allowed" }, { status: 403 });
  const url = `${serverBackendBase()}/v1/${joined}${req.nextUrl.search}`;
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      next: { revalidate: FRESH.has(joined) ? 30 : 300 },
    });
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": res.headers.get("cache-control") ??
          (FRESH.has(joined)
            ? "public, s-maxage=30, stale-while-revalidate=120"
            : "public, s-maxage=300, stale-while-revalidate=3600"),
      },
    });
  } catch {
    return NextResponse.json(
      { detail: "Registry temporarily unreachable — browsing previews "
              + "will return; your account, credits and creations are safe." },
      { status: 502 });
  }
}
