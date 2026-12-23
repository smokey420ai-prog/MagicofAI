"use client";

import { useState } from "react";

/**
 * Email/password auth form — Magic of AI Multiverse's own accounts
 * (Dec 16, 2026). Submits to /api/auth/email, which forwards to the
 * backend register/login endpoints; passwords are scrypt-hashed
 * server-side and never stored in the browser.
 */
export default function EmailAuthForm({
  mode,
  next,
}: {
  mode: "in" | "up";
  /** Validated same-origin post-login target (see lib/safeNext). */
  next?: string | null;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, name, email, password, next: next ?? undefined }),
      });
      const data = (await res.json()) as { ok?: boolean; redirect?: string; error?: string };
      if (data.ok && data.redirect) {
        // Server already validated; re-check same-origin before navigating.
        const { safeNext } = await import("@/lib/safeNext");
        window.location.href = safeNext(data.redirect) ?? "/home";
        return;
      }
      setError(data.error ?? "Sign-in failed.");
    } catch {
      setError("Could not reach the auth service.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="space-y-4" onSubmit={submit}>
      {mode === "up" && (
        <div>
          <label className="label" htmlFor="auth-name">Display name</label>
          <input
            id="auth-name"
            required
            className="input"
            placeholder="Nova Reyes"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
          />
        </div>
      )}
      <div>
        <label className="label" htmlFor="auth-email">Email</label>
        <input
          id="auth-email"
          required
          type="email"
          className="input"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />
      </div>
      <div>
        <label className="label" htmlFor="auth-pass">Password</label>
        <input
          id="auth-pass"
          required
          type="password"
          minLength={8}
          className="input"
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={mode === "in" ? "current-password" : "new-password"}
        />
      </div>
      {error && (
        <p className="rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-300">{error}</p>
      )}
      <button type="submit" disabled={busy} className="btn-primary w-full py-3 disabled:opacity-50">
        {busy ? "Please wait…" : mode === "in" ? "Sign in" : "Create account"}
      </button>
      <p className="text-center text-xs text-slate-500">
        {mode === "up"
          ? "Your 7-day free trial with EVERYTHING (same as Universe $70) and 15,000 credits starts right away — no card required. After the trial your account locks until you subscribe."
          : "Your password is verified securely on the server — it is never stored in your browser."}
      </p>
    </form>
  );
}
