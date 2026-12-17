import { NextRequest, NextResponse } from "next/server";
import { serverBackendBase } from "@/lib/backend";

export const dynamic = "force-dynamic";

/**
 * Password reset, forwarded to the backend's signed-token flow.
 * POST { email }            -> request a reset link
 * POST { token, password }  -> confirm with the emailed token
 * The backend answers honestly when email delivery is not set up —
 * nothing is ever faked as sent.
 */
export async function POST(request: NextRequest) {
  let body: { email?: string; token?: string; password?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }
  const confirm = Boolean(body.token);
  let res: Response;
  try {
    res = await fetch(
      `${serverBackendBase()}/auth/password-reset/${confirm ? "confirm" : "request"}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(
          confirm
            ? { token: body.token, password: body.password ?? "" }
            : { email: String(body.email ?? "").trim().toLowerCase() }
        ),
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
    | { ok?: boolean; detail?: string; email_delivery_configured?: boolean }
    | null;
  if (!res.ok) {
    return NextResponse.json(
      { ok: false, error: data?.detail ?? "Password reset failed." },
      { status: res.status }
    );
  }
  return NextResponse.json({
    ok: true,
    detail: data?.detail ?? "Done.",
    emailDeliveryConfigured: data?.email_delivery_configured ?? confirm,
  });
}
