import { NextResponse } from "next/server";
import { serverBackendBase } from "@/lib/backend";

/** Web-domain planet sitemap shard: /planets/sitemap/{shard}.xml
 * proxies the matching API shard (5,000 public planet preview URLs
 * per shard; james-published-1 appears only when James has published
 * additions). Unknown shards 404 from the API unchanged. */
export async function GET(
  _req: Request,
  ctx: { params: { shard: string } },
) {
  const shard = ctx.params.shard.replace(/[^a-z0-9_.-]/gi, "");
  if (!shard.endsWith(".xml")) {
    return new NextResponse("Not found", { status: 404 });
  }
  try {
    const res = await fetch(
      `${serverBackendBase()}/v1/planets/sitemap/${encodeURIComponent(shard)}`,
      {
        headers: { Accept: "application/xml" },
        next: { revalidate: 300 },
      },
    );
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
      },
    });
  } catch {
    return new NextResponse("Sitemap shard temporarily unavailable", {
      status: 502,
    });
  }
}
