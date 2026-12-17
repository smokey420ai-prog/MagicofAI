"use client";

import { useState } from "react";
import Card from "@/components/Card";
import EmptyState from "@/components/EmptyState";
import { moderation as seed } from "@/lib/mock";

type Item = (typeof seed)[number] & { decision?: "kept" | "removed" };

export default function ModerationPage() {
  const [queue, setQueue] = useState<Item[]>(seed);
  const pending = queue.filter((i) => !i.decision);

  const decide = (id: string, decision: "kept" | "removed") =>
    setQueue((q) => q.map((i) => (i.id === id ? { ...i, decision } : i)));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Moderation Queue</h1>
        <p className="page-sub">AI-flagged + user-reported content awaiting review · {pending.length} pending</p>
      </div>

      {pending.length === 0 ? (
        <EmptyState
          icon="🛡️"
          title="Queue clear"
          sub="Every flagged item has been reviewed. Sentinel keeps watching."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {pending.map((m) => (
            <Card key={m.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 font-semibold text-white">
                    {m.target}
                  </p>
                  <p className="mt-1 text-sm text-slate-400">
                    <span className="badge mr-2">{m.type}</span>
                    {m.reason}
                  </p>
                  <p className="mt-2 text-xs text-slate-500">
                    Reporter: {m.reporter} · {m.time} ago
                  </p>
                </div>
                <span
                  className={`badge shrink-0 ${m.severity === "High" ? "badge-red" : "badge-amber"}`}
                >
                  {m.severity}
                </span>
              </div>
              <div className="mt-4 flex gap-2 border-t divider pt-4">
                <button onClick={() => decide(m.id, "kept")} className="btn-ghost btn-sm flex-1">
                  ✓ Keep
                </button>
                <button
                  onClick={() => decide(m.id, "removed")}
                  className="btn-sm flex-1 rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-1.5 text-sm font-medium text-red-300 transition-colors hover:bg-red-400/20"
                >
                  ✕ Remove
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {queue.some((i) => i.decision) && (
        <Card title="Reviewed" sub="Your decisions this session">
          <ul className="space-y-2 text-sm">
            {queue
              .filter((i) => i.decision)
              .map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 text-slate-300">
                  <span className="truncate">{i.target}</span>
                  <span className={`badge shrink-0 ${i.decision === "kept" ? "badge-green" : "badge-red"}`}>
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
