import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { serverBackendBase } from "@/lib/backend";

export const dynamic = "force-dynamic";

/**
 * POST /api/marketplace/checkout { productId }
 * Forwards to the real backend (POST /marketplace/checkout),
 * which creates a real pending order. Payment stays gated until
 * Stripe is live — this route never fabricates a receipt.
 * (The marketplace UI calls the backend proxy directly; this
 * route remains for compatibility.)
 */
export async function POST(request: NextRequest) {
  const session = getSession();
  if (!session.role) {
    return NextResponse.json({ error: "sign_in_required" }, { status: 401 });
  }
  let productId = "";
  try {
    const body = (await request.json()) as { productId?: string; product_id?: string };
    productId = String(body.productId ?? body.product_id ?? "");
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (session.token) headers["Authorization"] = `Bearer ${session.token}`;
  else {
    headers["X-User-Role"] = session.role;
    headers["X-User-Email"] =
      session.user?.email ?? (session.role === "owner" ? "smokey420ai@gmail.com" : "dev-user@example.com");
  }
  try {
    const res = await fetch(`${serverBackendBase()}/marketplace/checkout`, {
      method: "POST",
      headers,
      body: JSON.stringify({ product_id: productId }),
      cache: "no-store",
    });
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: { "Content-Type": "application/json" },
    });
  } catch {
    return NextResponse.json({ error: "backend_unreachable" }, { status: 502 });
  }
}
