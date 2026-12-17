import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * GET /api/assistant/status
 *
 * Proxies to the FastAPI backend GET /assistant/status (same cookie /
 * Authorization forwarding as the chat route) and returns the wizard's
 * honest capability report — including the Fast-mode block
 * (`fast.available`, fast-provider-connected or not). When no backend is
 * configured, or the call fails, returns the honest offline shape:
 * Fast mode unavailable.
 */
export async function GET(request: NextRequest) {
  const api = process.env.NEXT_PUBLIC_API_URL || "";
  if (api) {
    try {
      const headers: Record<string, string> = {};
      const cookie = request.headers.get("cookie");
      if (cookie) headers.cookie = cookie;
      const auth = request.headers.get("authorization");
      if (auth) headers.authorization = auth;
      const res = await fetch(`${api}/assistant/status`, { headers });
      if (res.ok) {
        return NextResponse.json(await res.json());
      }
    } catch {
      /* fall through to the offline shape below */
    }
  }
  return NextResponse.json({
    wizard: "Gody",
    real_model_connected: false,
    fast: {
      available: false,
      provider: "gemini",
      model: "gemini-2.5-flash",
      note: "Fast mode needs the backend — and a Gemini key once it is connected.",
    },
    detail: "Wizard brain offline — the backend is not reachable.",
  });
}
