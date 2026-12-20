import { NextRequest, NextResponse } from "next/server";
import { lyraReply } from "@/lib/mock";
import { getSession } from "@/lib/auth";
import { serverBackendBase } from "@/lib/backend";

export const dynamic = "force-dynamic";

/**
 * POST /api/assistant/chat { message, history?, fast?, conversation_id? }
 *
 * Real wizard brain: proxies to POST /assistant/chat (stream=false)
 * with the session forwarded as a Bearer token (the httpOnly
 * acol_token cookie — forwarding the raw cookie header never worked,
 * the backend session cookie has a different name) and returns
 * { reply, brain, conversation_id }.
 *
 * Round 2 (Dec 19, 2026): conversation_id + history are threaded
 * through — before, both were dropped here and in lib/api.ts, so
 * every message started a brand-new backend conversation and Gody
 * had no memory of the chat. A stale conversation_id (404) retries
 * once as a new conversation seeded with the client history.
 *
 * When the backend call fails, falls back to the local mock Gody
 * brain (reply only, stub-labelled, conversation_id null).
 */
export async function POST(request: NextRequest) {
  let message = "";
  let fast = false;
  let conversationId: string | null = null;
  let history: { role: string; text: string }[] = [];
  try {
    const body = (await request.json()) as {
      message?: string;
      fast?: boolean;
      conversation_id?: string | null;
      history?: { role?: string; text?: string }[];
    };
    message = String(body.message ?? "");
    fast = !!body.fast;
    conversationId = body.conversation_id ? String(body.conversation_id) : null;
    history = (Array.isArray(body.history) ? body.history : [])
      .slice(-20)
      .map((h) => ({ role: String(h?.role ?? "user"), text: String(h?.text ?? "").slice(0, 4000) }))
      .filter((h) => h.text.trim());
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  if (!message.trim()) {
    return NextResponse.json({ error: "empty_message" }, { status: 400 });
  }

  const session = getSession();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (session.token) {
    headers["Authorization"] = `Bearer ${session.token}`;
  } else if (session.role) {
    // Demo session: dev-only header fallback (disabled in prod server-side).
    headers["X-User-Role"] = session.role;
    headers["X-User-Email"] =
      session.user?.email ?? (session.role === "owner" ? "smokey420ai@gmail.com" : "dev-user@example.com");
  }

  const callBackend = (convId: string | null) =>
    fetch(`${serverBackendBase()}/assistant/chat`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        message,
        stream: false,
        fast,
        conversation_id: convId,
        history: convId ? [] : history,
      }),
      cache: "no-store",
    });

  try {
    let res = await callBackend(conversationId);
    if (res.status === 404 && conversationId) {
      // Stale/foreign conversation id: start fresh, seeded by history.
      res = await callBackend(null);
    }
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
