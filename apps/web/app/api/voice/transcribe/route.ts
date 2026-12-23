import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { serverBackendBase } from "@/lib/backend";

export const dynamic = "force-dynamic";

/**
 * POST /api/voice/transcribe { audio_b64, filename? }
 *
 * Proxies to the FastAPI backend POST /voice/transcribe (same cookie /
 * Authorization forwarding as the assistant chat route). The backend
 * transcribes ONLY via a real STT path — local faster-whisper, then
 * OpenAI Whisper — and returns an honest "not connected yet" stub
 * otherwise; it never fakes a transcription. When no backend is
 * configured, or the call fails, returns the honest offline stub shape.
 */
export async function POST(request: NextRequest) {
  let audioB64 = "";
  let filename = "audio.webm";
  try {
    const body = (await request.json()) as { audio_b64?: string; filename?: string };
    audioB64 = String(body.audio_b64 ?? "");
    filename = String(body.filename ?? "audio.webm");
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  if (!audioB64) {
    return NextResponse.json({ error: "empty_audio" }, { status: 400 });
  }

  const api = serverBackendBase();
  if (api) {
    try {
      // Dec 23, 2026 fix: forward the httpOnly acol_token as Bearer
      // (raw cookie forwarding never authenticated — backend session
      // cookie has a different name; same pattern as assistant chat).
      const session = getSession();
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (session.token) headers["Authorization"] = `Bearer ${session.token}`;
      const res = await fetch(`${api}/voice/transcribe`, {
        method: "POST",
        headers,
        body: JSON.stringify({ audio_b64: audioB64, filename }),
      });
      if (res.ok) {
        return NextResponse.json(await res.json());
      }
      // Pass backend errors (e.g. 403 tier gate, 422 bad audio) through
      // honestly instead of masking them as an offline stub.
      return NextResponse.json(await res.json().catch(() => ({ detail: "transcription failed" })), {
        status: res.status,
      });
    } catch {
      /* fall through to the offline shape below */
    }
  }
  return NextResponse.json({
    transcribed: false,
    text: null,
    stub: true,
    detail: "Voice input needs the backend — transcription is unavailable while offline.",
  });
}
