"use client";

import { useState } from "react";
import Card from "@/components/Card";
import EmptyState from "@/components/EmptyState";
import { approvals as seed } from "@/lib/mock";

type Item = (typeof seed)[number] & { decision?: "approved" | "rejected" };

const RISK_BADGE: Record<string, string> = {
  High: "badge-red",
  Medium: "badge-amber",
  Low: "badge-green",
};

export default function ApprovalsPage() {
  const [items, setItems] = useState<Item[]>(seed);
  const pending = items.filter((i) => !i.decision);

  const decide = (id: string, decision: "approved" | "rejected") =>
    setItems((q) => q.map((i) => (i.id === id ? { ...i, decision } : i)));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Approval Board</h1>
        <p className="page-sub">
          Nothing destructive or external ships without your sign-off · {pending.length} pending
        </p>
      </div>

      {pending.length === 0 ? (
        <EmptyState
          icon="✅"
          title="All caught up"
          sub="Every gated action has a decision. The fleet waits for your word."
        />
      ) : (
        <div className="space-y-4">
          {pending.map((a) => (
            <Card key={a.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-white">{a.title}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{a.detail}</p>
                  <p className="mt-2 text-xs text-slate-500">
                    Proposed by <b className="text-slate-300">{a.by}</b> · {a.time} ago
                  </p>
                </div>
                <span className={`badge shrink-0 ${RISK_BADGE[a.risk]}`}>Risk: {a.risk}</span>
              </div>
              <div className="mt-4 flex gap-2 border-t divider pt-4">
                <button onClick={() => decide(a.id, "approved")} className="btn-primary btn-sm flex-1 sm:flex-none sm:px-8">
                  ✓ Approve
                </button>
                <button
                  onClick={() => decide(a.id, "rejected")}
                  className="btn-sm flex-1 rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-1.5 text-sm font-medium text-red-300 transition-colors hover:bg-red-400/20 sm:flex-none sm:px-8"
                >
                  ✕ Reject
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {items.some((i) => i.decision) && (
        <Card title="Decisions" sub="Audit trail for this session">
          <ul className="space-y-2 text-sm">
            {items
              .filter((i) => i.decision)
              .map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 text-slate-300">
                  <span className="truncate">{i.title}</span>
                  <span className={`badge shrink-0 ${i.decision === "approved" ? "badge-green" : "badge-red"}`}>
                    {i.decision}
                  </span>
                </li>
              ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
