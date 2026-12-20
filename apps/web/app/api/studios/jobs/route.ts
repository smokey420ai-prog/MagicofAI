import { NextRequest, NextResponse } from "next/server";
import type { JobStatus } from "@/lib/api";

export const dynamic = "force-dynamic";

interface ServerJob {
  id: string;
  type: string;
  prompt: string;
  status: JobStatus;
  progress: number;
  result?: unknown;
  demo: boolean;
}

/** In-memory job store (mock). The real backend persists these in Postgres + a render queue. */
const jobs = new Map<string, ServerJob>();

function resultFor(type: string, prompt: string): unknown {
  const p = prompt || "Untitled creation";
  switch (type) {
    case "text":
      return {
        title: "“Starlight Rebellion” — draft",
        body: `Logline: ${p}\n\nBeat 1 — We open on a drifting observatory above a violet storm. Our cartographer finds a star that isn't on any chart.\nBeat 2 — The crew debates: log it, or follow it? The signal answers in a voice like wind chimes.\nBeat 3 — They follow. The nebula unfolds like a paper flower, and inside is a map of every story ever told — with one blank page.\nBeat 4 — Someone has to draw the next one. (That's you.)`,
      };
    case "image":
      return {
        svg: `data:image/svg+xml,${encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><defs><radialGradient id="g" cx="30%" cy="20%"><stop offset="0%" stop-color="#7c3aed"/><stop offset="60%" stop-color="#1e1b4b"/><stop offset="100%" stop-color="#05060f"/></radialGradient></defs><rect width="640" height="360" fill="url(#g)"/><circle cx="180" cy="90" r="46" fill="#e879f9" opacity="0.85"/><circle cx="470" cy="240" r="70" fill="#22d3ee" opacity="0.35"/><g fill="#fff" opacity="0.8"><circle cx="120" cy="200" r="2"/><circle cx="300" cy="120" r="1.5"/><circle cx="520" cy="80" r="2.5"/><circle cx="420" cy="300" r="1.5"/><circle cx="80" cy="60" r="1.5"/><circle cx="590" cy="180" r="2"/></g><text x="32" y="330" fill="#fff" font-size="22" font-family="sans-serif" opacity="0.9">${p.slice(0, 48)}</text></svg>`
        )}`,
      };
    case "music":
      return { title: `${p} (demo mix)`, duration: "2:47", bpm: 92 };
    case "voice":
      return { script: p, voice: "Velvet Voice", duration: "0:18", languages: 32 };
    case "audiobook":
      return { title: p, chapters: 3, duration: "14:32", narrator: "Oracle Voice" };
    case "avatar":
      return { name: p, personality: "Creative partner", traits: ["Remembers your projects", "Voice + text"] };
    default:
      return { note: "Mock result" };
  }
}

function advance(job: ServerJob) {
  job.progress = Math.min(100, job.progress + 15 + Math.random() * 20);
  if (job.progress >= 100) {
    job.status = "completed";
    job.result = resultFor(job.type, job.prompt);
  } else {
    setTimeout(() => advance(job), 600);
  }
}

/**
 * POST /api/studios/jobs { type, prompt } → creates a generation job.
 * GET /api/studios/jobs?id=… → polls job status.
 */
export async function POST(request: NextRequest) {
  let body: { type?: string; prompt?: string };
  try {
    body = (await request.json()) as { type?: string; prompt?: string };
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const type = String(body.type ?? "");
  const prompt = String(body.prompt ?? "");
  if (!type) return NextResponse.json({ error: "missing_type" }, { status: 400 });

  const job: ServerJob = {
    id: `job_${Date.now()}_${Math.floor(Math.random() * 1e6)}`,
    type,
    prompt,
    status: "running",
    progress: 5,
    demo: true, // simulated generation — not a real model call
  };
  jobs.set(job.id, job);
  setTimeout(() => advance(job), 600);
  return NextResponse.json(job, { status: 201 });
}

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "missing_id" }, { status: 400 });
  const job = jobs.get(id);
  if (!job) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(job);
}
