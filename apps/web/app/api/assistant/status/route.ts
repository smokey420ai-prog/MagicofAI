import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { serverBackendBase } from "@/lib/backend";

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
export async function GET(_request: NextRequest) {
  {
    try {
      const session = getSession();
      const headers: Record<string, string> = {};
      if (session.token) headers["Authorization"] = `Bearer ${session.token}`;
      else if (session.role) {
        headers["X-User-Role"] = session.role;
        headers["X-User-Email"] = session.user?.email ?? "dev-user@example.com";
      }
      const res = await fetch(`${serverBackendBase()}/assistant/status`, { headers, cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data && typeof data === "object" && "wizard" in data) {
          data.wizard = "Your avatar assistant";
        }
        return NextResponse.json(data);
      }
    } catch {
      /* fall through to the offline shape below */
    }
  }
  return NextResponse.json({
    wizard: "Your avatar assistant",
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
