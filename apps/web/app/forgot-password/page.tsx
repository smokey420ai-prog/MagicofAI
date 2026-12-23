"use client";

import { useState } from "react";
import Link from "next/link";
import { PublicHeader, PublicFooter } from "@/components/Public";
import Logo from "@/components/Logo";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const res = await fetch("/api/auth/password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        detail?: string;
        error?: string;
        emailDeliveryConfigured?: boolean;
      };
      if (data.ok && data.emailDeliveryConfigured) {
        setResult({ ok: true, text: data.detail ?? "If an account exists for that email, a reset link is on its way." });
      } else if (data.ok) {
        // Honest state: no email provider configured yet.
        setResult({
          ok: false,
          text: "Email delivery needs setup, so we can't send a reset link yet — nothing was sent. The owner needs to configure email (SMTP) for password reset to work.",
        });
      } else {
        setResult({ ok: false, text: data.error ?? "Password reset failed." });
      }
    } catch {
      setResult({ ok: false, text: "Could not reach the auth service." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PublicHeader animatedLogo={false} />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-md px-4 py-16 sm:px-6">
        <div className="galaxy-panel glass-strong p-8">
          <div className="text-center">
            <Logo size="md" withWordmark={false} animated={false} />
            <h1 className="mt-4 text-2xl font-bold text-white">Reset password</h1>
            <p className="mt-1 text-sm text-slate-400">
              Enter your account email and we&apos;ll send a reset link.
            </p>
          </div>
          {result ? (
            <div className="py-6 text-center">
              <p className="text-4xl">{result.ok ? "✉️" : "⚠️"}</p>
              <p className="mt-3 font-semibold text-white">
                {result.ok ? "Check your inbox" : "Reset email not available yet"}
              </p>
              <p className="mt-1 text-sm text-slate-400">{result.text}</p>
            </div>
          ) : (
            <form className="mt-6 space-y-4" onSubmit={submit}>
              <div>
                <label className="label" htmlFor="femail">Email</label>
                <input
                  id="femail"
                  required
                  type="email"
                  className="input"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </div>
              <button type="submit" disabled={busy} className="btn-primary w-full py-3 disabled:opacity-50">
                {busy ? "Please wait…" : "Send reset link"}
              </button>
            </form>
          )}
          <p className="mt-6 text-center text-sm text-slate-400">
            <Link href="/sign-in" className="font-medium text-fuchsia-300 hover:text-fuchsia-200">← Back to sign in</Link>
          </p>
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
