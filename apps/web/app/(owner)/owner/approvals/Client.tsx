"use client";
/* Approval Buttons + Owner Evolution (Dec 21, 2026): one button
   audits connectivity, approves provably low-risk items (hard
   bounds stay pending), and runs the evolution cycle. */
import { useState } from "react";
import ApprovalQueue from "@/components/ApprovalQueue";

export default function ApprovalsClient() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string>("");
  async function runEvolution() {
    setBusy(true); setResult("");
    try {
      const res = await fetch("/api/backend/owner/evolution/run", {
        method: "POST", headers: { "Content-Type": "application/json" },
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) { setResult("Evolution run failed — check API deploy."); return; }
      const approved = data.approvals_sweep?.approved?.length ?? 0;
      const pending = data.approvals_sweep?.still_pending?.length ?? 0;
      const ev = data.evolution_cycle?.eval;
      setResult(`Approved low-risk: ${approved}. Stay pending (hard-bound/policy): ${pending}.` +
        (ev ? ` Eval ${ev.passed}/${ev.total}.` : "") +
        ` Providers env-present: ${data.connectivity?.providers?.env_present}/${data.connectivity?.providers?.total}.`);
    } catch { setResult("Evolution run failed — network error."); }
    finally { setBusy(false); }
  }
  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <button onClick={runEvolution} disabled={busy}
          style={{ padding: "10px 18px", borderRadius: 12, fontWeight: 700 }}>
          {busy ? "Running evolution…" : "🌌 Run Owner Evolution (approve low-risk + audit + evolve)"}
        </button>
        {result && <p style={{ marginTop: 8 }}>{result}</p>}
        <p style={{ opacity: 0.75, fontSize: 13 }}>
          Hard bounds (spending, credentials, auth/billing/security/financial,
          deletion, public publishing, pricing, money) stay pending for your
          explicit per-item approval — never bulk, never auto. Approving an
          item triggers its build/update/upgrade pipeline within bounds
          (low-risk verify/checklist steps auto-queue, deploy gates behind
          its own approval, rollback in Decision history).
        </p>
      </div>
      <ApprovalQueue />
    </div>
  );
}
