"use client";
/* Owner-assistant-only finance/users/withdrawal gateway cards
 * (James, Dec 23, 2026 5:52 PM EST). Rendered ONLY inside Sovereign's
 * owner assistant page. Server enforcement: finance/revenue/users/
 * withdrawal APIs require verified owner + 15-minute assistant-scope
 * token minted after explicit confirmation (core/owner_gateway.py).
 * No user assistant/agent/character/Gody path exists. Withdrawals
 * still need explicit approval + owner passkey; voice never moves
 * money. This component never displays data without a live scoped
 * API response — no fake numbers. */
import { useState } from "react";
import Card from "@/components/Card";

type Result = { label: string; status: number; body: string };

async function scopedGet(path: string, token: string): Promise<Result> {
  try {
    const res = await fetch(`/api/backend/${path}`, {
      headers: { Accept: "application/json", "X-Owner-Assistant-Scope": token },
      cache: "no-store",
    });
    const text = await res.text();
    let pretty = text;
    try { pretty = JSON.stringify(JSON.parse(text), null, 1).slice(0, 1600); } catch { /* raw */ }
    return { label: path, status: res.status, body: pretty };
  } catch (e) {
    return { label: path, status: 0, body: e instanceof Error ? e.message : "unreachable" };
  }
}

export default function OwnerGatewayClient() {
  const [token, setToken] = useState("");
  const [expires, setExpires] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const stepUp = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/backend/owner-assistant/scope", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ confirm: true, scopes: ["finance", "revenue", "users", "withdrawals"] }),
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.scope_token) {
        setToken(data.scope_token);
        setExpires(data.expires_in_seconds || 900);
        setNote("✅ Step-up confirmed with Sovereign. Finance / revenue / all-users / withdrawal cards unlocked for 15 minutes — only here, only for you. Every query is audit-logged.");
      } else {
        setNote(`🔒 Step-up denied (${res.status}): ${data?.detail || "owner sign-in required"}. Only James's verified owner account can unlock this, and only through Sovereign.`);
      }
    } catch {
      setNote("🔒 Backend unreachable — nothing unlocked, no data shown.");
    } finally { setBusy(false); }
  };

  const load = async (label: string, path: string) => {
    if (!token) { setNote("Ask Sovereign first: confirm the step-up above — direct routes stay locked."); return; }
    setBusy(true);
    const r = await scopedGet(path, token);
    setResults([{ ...r, label }, ...results].slice(0, 4));
    setBusy(false);
  };

  return (
    <Card title="👑 Sovereign Gateway — finances, revenue, all users, withdrawals (owner-assistant only)">
      <p className="text-sm text-slate-300">
        James's rule: withdrawals, finances, revenue and seeing all users happen{" "}
        <b className="text-white">only through Sovereign, his owner AI assistant</b> — no standalone
        pages, and no user hologram assistant, robot agent, companion, character or avatar assistant can access,
        query or be talked into these. The capability is absent from their toolsets server-side, not
        just hidden. Direct API calls without the assistant scope return 403 — even for the owner —
        until this step-up is confirmed here.
      </p>
      <div className="mt-3 rounded-3xl border border-amber-300/30 bg-amber-500/5 p-4">
        <p className="text-sm font-black text-white">🎙️ Say or tap — example commands for Sovereign</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs text-slate-200">
          <li>"Sovereign, show me revenue this month"</li>
          <li>"Sovereign, list new users on trial"</li>
          <li>"Sovereign, prepare a withdrawal to my business account" (prepare → your explicit approval → passkey → Stripe; voice alone never moves money)</li>
          <li>"Sovereign, review planet proposals" · "Sovereign, build a new main-multiverse planet: …" (only you + your workforce create main planets)</li>
        </ul>
        <button type="button" onClick={stepUp} disabled={busy}
          className="btn-primary mt-3 min-h-[52px] px-4 text-sm font-bold disabled:opacity-50">
          {token ? `🔓 Gateway unlocked (${Math.round(expires / 60)} min scope) — re-confirm to extend` : "🔐 Confirm step-up with Sovereign (unlock finance/users/withdrawals here)"}
        </button>
        {note && <p className="mt-2 text-xs text-slate-200" role="status">{note}</p>}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => load("Finance summary", "finance/summary")} className="btn-ghost min-h-[52px] px-4 text-sm">💰 Finance summary</button>
        <button type="button" disabled={busy} onClick={() => load("Revenue ledger", "owner/revenue?limit=20")} className="btn-ghost min-h-[52px] px-4 text-sm">📈 Revenue</button>
        <button type="button" disabled={busy} onClick={() => load("All users", "owner/users?limit=20")} className="btn-ghost min-h-[52px] px-4 text-sm">👥 All users</button>
        <button type="button" disabled={busy} onClick={() => load("Withdrawals", "owner/withdrawals")} className="btn-ghost min-h-[52px] px-4 text-sm">🏦 Withdrawals (prepare + passkey)</button>
        <button type="button" disabled={busy} onClick={() => load("Gateway policy", "owner-assistant/gateway-policy")} className="btn-ghost min-h-[52px] px-4 text-sm">🛡️ Capability policy</button>
      </div>
      <div className="mt-3 space-y-2" aria-live="polite">
        {results.map((r, i) => (
          <details key={i} open={i === 0} className="rounded-2xl border border-white/10 bg-black/50 p-3">
            <summary className="cursor-pointer text-xs font-bold text-white">{r.label} — HTTP {r.status}</summary>
            <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap text-[11px] text-slate-300">{r.body}</pre>
          </details>
        ))}
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
        Safeguards: owner identity + assistant-scope token (15-min, owner-bound, signed), per-tool
        authorization, audit log on scope mint + money actions, passkey step-up for withdrawals/
        exports/destructive user admin, data minimization (never passwords or card details; private
        content only for legitimate moderation/support with logged reason), prompt-injection resistance
        (user content/character dialogue/tool output cannot mint scope). Public copy never mentions
        these capabilities.
      </p>
    </Card>
  );
}
