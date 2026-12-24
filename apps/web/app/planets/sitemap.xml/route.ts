import { NextResponse } from "next/server";
import { serverBackendBase } from "@/lib/backend";

/** Web-domain planet sitemap index (Dec 23, 2026): proxies the API's
 * dynamic shard index so every <loc> stays on the public web domain.
 * Shards list public planet previews only (200,153 base +
 * James-published additions); private/home-galaxy/owner data never
 * appears. */
export async function GET() {
  try {
    const res = await fetch(`${serverBackendBase()}/v1/planets/sitemap.xml`, {
      headers: { Accept: "application/xml" },
      next: { revalidate: 300 },
    });
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
      },
    });
  } catch {
    return new NextResponse("Sitemap temporarily unavailable", { status: 502 });
  }
}
