import { NextResponse } from "next/server";

/**
 * RETIRED Dec 20, 2026 (NO DEMOS): this route used to simulate studio
 * generation in-memory. Real generation lives in the backend makers /
 * studios (154 AI Makers, Nebula Songforge, TV & Movie makers) via the
 * /api/backend proxy. It now answers honestly instead of faking a job.
 */
export const dynamic = "force-dynamic";

const GONE = {
  error: "gone",
  detail:
    "Simulated studio jobs were retired. Use the real AI Makers (/makers), " +
    "Nebula Songforge (/music) or TV & Movie makers — every generation is real.",
};

export async function POST() {
  return NextResponse.json(GONE, { status: 410 });
}
export async function GET() {
  return NextResponse.json(GONE, { status: 410 });
}
