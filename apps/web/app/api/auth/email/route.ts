import { NextRequest, NextResponse } from "next/server";
import {
  accountFromTokenOut,
  setRealSessionCookies,
  type BackendTokenOut,
} from "@/lib/auth";
import { serverBackendBase } from "@/lib/backend";
import { safeNext } from "@/lib/safeNext";

export const dynamic = "force-dynamic";

/**
 * Magic of AI Multiverse's own email+password auth (Dec 16, 2026 — Google
 * sign-in removed). POST /api/auth/email { mode, name?, email, password }
 * forwards server-side to the backend (POST /auth/register or
 * /auth/login), which hashes/verifies the password (scrypt) and
 * issues the session token. The token lands in the httpOnly
 * acol_token cookie; it is never exposed to browser JS.
 */
export async function POST(request: NextRequest) {
  let body: { mode?: string; name?: string; email?: string; password?: string; next?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }

  const mode = body.mode === "up" ? "up" : "in";
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const name = String(body.name ?? "").trim();
  if (!email || password.length < 8) {
    return NextResponse.json(
      { ok: false, error: "Enter an email and a password of at least 8 characters." },
      { status: 400 }
    );
  }

  let res: Response;
  try {
    res = await fetch(
      `${serverBackendBase()}/auth/${mode === "up" ? "register" : "login"}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(mode === "up" ? { email, password, name } : { email, password }),
        cache: "no-store",
      }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not reach the auth service. Please try again." },
      { status: 502 }
    );
  }

  const data = (await res.json().catch(() => null)) as
    | (BackendTokenOut & { detail?: string })
    | null;
  if (!res.ok || !data?.access_token) {
    const detail =
      typeof data?.detail === "string"
        ? data.detail
        : mode === "up"
          ? "Could not create your account."
          : "Invalid email or password.";
    return NextResponse.json({ ok: false, error: detail }, { status: res.status });
  }

  const account = accountFromTokenOut(data);
  setRealSessionCookies(account, data.access_token);
  return NextResponse.json({
    ok: true,
    redirect: safeNext(body.next) ?? (account.role === "owner" ? "/owner" : "/choose-plan"),
    role: account.role,
  });
}
