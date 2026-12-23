"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PublicHeader, PublicFooter } from "@/components/Public";
import Logo from "@/components/Logo";

function ResetForm() {
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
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
        body: JSON.stringify({ token, password }),
      });
      const data = (await res.json()) as { ok?: boolean; detail?: string; error?: string };
      setResult(
        data.ok
          ? { ok: true, text: data.detail ?? "Password updated. Sign in with your new password." }
          : { ok: false, text: data.error ?? "This reset link is invalid or expired." }
      );
    } catch {
      setResult({ ok: false, text: "Could not reach the auth service." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="galaxy-panel glass-strong p-8">
      <div className="text-center">
        <Logo size="md" withWordmark={false} animated={false} />
        <h1 className="mt-4 text-2xl font-bold text-white">Choose a new password</h1>
        <p className="mt-1 text-sm text-slate-400">At least 8 characters. This signs you out everywhere.</p>
      </div>
      {result ? (
        <div className="py-6 text-center">
          <p className="text-4xl">{result.ok ? "✅" : "⚠️"}</p>
          <p className="mt-3 text-sm text-slate-300">{result.text}</p>
          <Link href="/sign-in" className="btn-primary mt-5 inline-block px-6 py-3">Sign in</Link>
        </div>
      ) : (
        <form className="mt-6 space-y-4" onSubmit={submit}>
          <div>
            <label className="label" htmlFor="new-pass">New password</label>
            <input
              id="new-pass"
              required
              type="password"
              minLength={8}
              className="input"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
            />
          </div>
          <button type="submit" disabled={busy || !token} className="btn-primary w-full py-3 disabled:opacity-50">
            {busy ? "Please wait…" : "Update password"}
          </button>
          {!token && (
            <p className="text-center text-xs text-slate-500">
              This page needs the reset link from your email.
            </p>
          )}
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <>
      <PublicHeader animatedLogo={false} />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-md px-4 py-16 sm:px-6">
        <Suspense>
          <ResetForm />
        </Suspense>
      </main>
      <PublicFooter />
    </>
  );
}
