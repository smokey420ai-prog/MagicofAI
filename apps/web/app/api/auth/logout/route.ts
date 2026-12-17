import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookies, getSession } from "@/lib/auth";
import { serverBackendBase } from "@/lib/backend";

export const dynamic = "force-dynamic";

/** Sign out: revoke the backend session, clear cookies, go home. */
export async function GET(request: NextRequest) {
  const { token } = getSession();
  if (token) {
    try {
      await fetch(`${serverBackendBase()}/auth/logout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
    } catch {
      // Cookies still clear below; the token expires on its own.
    }
  }
  clearSessionCookies();
  return NextResponse.redirect(new URL("/", request.url));
}
