import { NextRequest, NextResponse } from "next/server";
import {
  accountFromTokenOut,
  setRealSessionCookies,
  type BackendTokenOut,
} from "@/lib/auth";
import { serverBackendBase } from "@/lib/backend";
import { demoSigninEnabled } from "@/lib/demoSignin";
import { safeNext } from "@/lib/safeNext";

export const dynamic = "force-dynamic";

/**
 * Demo picker sign-in. GET /api/auth/demo?account=u_nova|u_owner
 * Gated by DEMO_SIGNIN_ENABLED here AND on the backend
 * (POST /auth/demo-login enforces the same gate server-side, 404
 * when disabled). Issues a real backend session for the demo
 * account so owner/user pages run on live data locally.
 */
export async function GET(request: NextRequest) {
  if (!demoSigninEnabled()) {
    return NextResponse.redirect(new URL("/sign-in?error=demo_disabled", request.url));
  }
  const account = request.nextUrl.searchParams.get("account") ?? "";
  let res: Response;
  try {
    res = await fetch(`${serverBackendBase()}/auth/demo-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ account }),
      cache: "no-store",
    });
  } catch {
    return NextResponse.redirect(new URL("/sign-in?error=backend_unreachable", request.url));
  }
  if (res.status === 404) {
    return NextResponse.redirect(new URL("/sign-in?error=demo_disabled", request.url));
  }
  const data = (await res.json().catch(() => null)) as BackendTokenOut | null;
  if (!res.ok || !data?.access_token) {
    return NextResponse.redirect(new URL("/sign-in?error=unknown_account", request.url));
  }
  const session = accountFromTokenOut(data);
  setRealSessionCookies(session, data.access_token);
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  return NextResponse.redirect(
    new URL(next ?? (session.role === "owner" ? "/owner" : "/home"), request.url)
  );
}
