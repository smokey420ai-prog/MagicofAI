import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ROLE_COOKIE, VIEW_COOKIE, getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/view { view: "user" | "owner" }
 * Lets an owner flip between the User App and the Control Center.
 * Only the actual `owner` role may select the owner view.
 */
export async function POST(request: NextRequest) {
  const session = getSession();
  if (!session.role) {
    return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  }
  let view: string | undefined;
  try {
    const body = (await request.json()) as { view?: string };
    view = body.view;
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  if (view !== "user" && view !== "owner") {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  if (view === "owner" && session.role !== "owner") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  cookies().set(VIEW_COOKIE, view, { path: "/", maxAge: 60 * 60 * 24 * 30, sameSite: "lax" });
  // Keep the true role cookie intact for the middleware guard.
  if (!request.cookies.get(ROLE_COOKIE)) {
    cookies().set(ROLE_COOKIE, session.role, { path: "/", maxAge: 60 * 60 * 24 * 30, sameSite: "lax" });
  }
  return NextResponse.json({ ok: true, view });
}
