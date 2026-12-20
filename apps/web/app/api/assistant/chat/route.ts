import { NextRequest, NextResponse } from "next/server";
import { lyraReply } from "@/lib/mock";

export const dynamic = "force-dynamic";

/**
 * POST /api/assistant/chat { message, history?, fast? }
 *
 * Real wizard brain when the FastAPI backend is configured
 * (NEXT_PUBLIC_API_URL): proxies to POST /assistant/chat (stream=false)
 * and returns { reply, brain } — the brain carries the wizard's plan
 * steps, RAG citations and explanation, which the chat UI renders as
 * the thinking panel. The browser's cookies / Authorization header are
 * forwarded so a real session authenticates.
 *
 * `fast` (Fast mode) is forwarded to the backend: it prefers the first
 * configured fast provider (Gemini first) when a key is set; otherwise
 * the brain reports `fast_available: false` with an honest note and the
 * answer comes from the normal route — never a fake fast path.
 *
 * When no backend is configured, or the backend call fails, falls back
 * to the local mock Gody brain (reply only, no brain payload).
 */
export async function POST(request: NextRequest) {
  let message = "";
  let fast = false;
  try {
    const body = (await request.json()) as { message?: string; fast?: boolean };
    message = String(body.message ?? "");
    fast = !!body.fast;
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  if (!message.trim()) {
    return NextResponse.json({ error: "empty_message" }, { status: 400 });
  }

  const api = process.env.NEXT_PUBLIC_API_URL || "";
  if (api) {
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const cookie = request.headers.get("cookie");
      if (cookie) headers.cookie = cookie;
      const auth = request.headers.get("authorization");
      if (auth) headers.authorization = auth;
      const res = await fetch(`${api}/assistant/chat`, {
        method: "POST",
        headers,
        body: JSON.stringify({ message, stream: false, fast }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          message?: { content?: string };
          brain?: unknown;
          conversation_id?: string;
        };
        return NextResponse.json({
          reply: data?.message?.content ?? "",
          brain: data?.brain ?? null,
          conversation_id: data?.conversation_id ?? null,
        });
      }
    } catch {
      /* fall through to the mock brain below */
    }
  }

  // Simulate a touch of latency like the prototype. The stub label
  // MUST propagate so the UI never presents this as a real model.
  await new Promise((r) => setTimeout(r, 350));
  return NextResponse.json({
    reply: lyraReply(message),
    brain: {
      stub: true, provider: null, model: null, plan_steps: [], citations: [],
      explanation: ["Backend not connected or unreachable — local demo reply, no model connected."],
      intent: "demo",
    },
    conversation_id: null,
  });
}
