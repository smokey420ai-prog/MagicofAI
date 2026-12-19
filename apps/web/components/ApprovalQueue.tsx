"use client";

/**
 * Approval queue (owner-only) — every pending agent proposal and every
 * other pending approval item (promo publishing, money movements, ...)
 * from the shared approval_items table, with Approve / Reject buttons.
 * Each proposal shows its research sources, what it changes, and its
 * test results before the owner decides. Approval alone never applies
 * anything — apply is a separate step in the Research & Upgrades panel.
 */

import { useCallback, useEffect, useState } from "react";
import Card from "@/components/Card";
import EmptyState from "@/components/EmptyState";

interface Proposal {
  id: string;
  title: string;
  summary: string | null;
  category: string;
  section: string;
  status: string;
  sources: { title: string; url: string }[];
  files: { path: string; action: string; lines: number }[];
  diff_summary: string | null;
  test_results: Record<string, unknown>;
  version: number | null;
}

interface QueueItem {
  id: string;
  kind: string;
  title: string;
  detail: string | null;
  risk: string | null;
  status: string;
  created_at: string | null;
  proposal: Proposal | null;
  payload: Record<string, unknown> | null;
}

async function proxy<T>(path: string, init?: RequestInit): Promise<{ ok: boolean; data: T | null; status: number }> {
  try {
    const res = await fetch(`/api/backend/${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
    const data = (await res.json().catch(() => null)) as T | null;
    return { ok: res.ok, data, status: res.status };
  } catch {
    return { ok: false, data: null, status: 0 };
  }
}

export default function ApprovalQueue({ onChanged }: { onChanged?: () => void }) {
  const [items, setItems] = useState<QueueItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const r = await proxy<QueueItem[]>("rd/approvals?limit=50");
    if (r.ok && r.data) setItems(r.data);
    else setError("Backend not connected — approval queue unavailable.");
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function decide(item: QueueItem, decision: "approved" | "rejected") {
    setBusy(item.id + decision);
    setError(null);
    const r = await proxy<unknown>(`rd/approvals/${item.id}/decide`, {
      method: "POST",
      body: JSON.stringify({ decision }),
    });
    setBusy(null);
    if (!r.ok) {
      const detail = (r.data as { detail?: string } | null)?.detail;
      setError(detail ?? `Decision failed (HTTP ${r.status || "unreachable"})`);
      return;
    }
    await refresh();
    onChanged?.();
  }

  if (!items) return <p className="text-sm text-slate-400">Loading approval queue…</p>;

  return (
    <div className="space-y-4">
      {error && <p className="badge badge-red">{error}</p>}
      {items.length === 0 ? (
        <EmptyState icon="✅" title="All caught up" sub="Nothing is waiting for your decision right now." />
      ) : (
        items.map((item) => (
          <Card key={item.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-white">{item.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-400">{item.detail}</p>
                <p className="mt-2 flex flex-wrap gap-2 text-xs">
                  <span className="badge badge-violet">
                    {item.kind === "upgrade_proposal"
                      ? "upgrade proposal"
                      : item.kind === "promo_publish"
                        ? item.payload?.ad_format
                          ? `ad approval · ${String(item.payload.ad_format).replaceAll("_", " ")}`
                          : "promo post approval"
                        : item.kind.replaceAll("_", " ")}
                  </span>
                  {item.payload?.channel != null && (
                    <span className="badge badge-violet">where: {String(item.payload.channel)}</span>
                  )}
                  {item.payload?.agent != null && (
                    <span className="badge badge-violet">by agent: {String(item.payload.agent)}</span>
                  )}
                  {item.proposal && <span className="badge badge-violet">{item.proposal.section}</span>}
                  {item.risk && <span className="badge badge-amber">risk: {item.risk}</span>}
                </p>
                {item.proposal && (
                  <div className="mt-3 space-y-2 text-xs text-slate-400">
                    {item.proposal.sources.length > 0 && (
                      <p>
                        Research:{" "}
                        {item.proposal.sources.slice(0, 4).map((s, i) => (
                          <span key={i}>
                            {i > 0 && " · "}
                            <a className="text-fuchsia-300 underline" href={s.url} target="_blank" rel="noreferrer">
                              {s.title}
                            </a>
                          </span>
                        ))}
                      </p>
                    )}
                    <pre className="whitespace-pre-wrap rounded-lg bg-black/30 p-2 text-xs text-slate-300">
                      {item.proposal.diff_summary ?? "—"}
                    </pre>
                    <p>
                      Test gate:{" "}
                      {item.proposal.test_results.ok === true
                        ? "passed"
                        : item.proposal.test_results.ok === false
                          ? "FAILED — cannot be approved until the gate passes"
                          : "not run"}
                    </p>
                  </div>
                )}
              </div>
            </div>
            <div className="mt-4 flex gap-2 border-t divider pt-4">
              <button
                className="btn-primary btn-sm flex-1 sm:flex-none sm:px-8"
                disabled={busy !== null}
                onClick={() => decide(item, "approved")}
              >
                ✓ Approve — run only this
              </button>
              <button
                className="btn-sm flex-1 rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-1.5 text-sm font-medium text-red-300 hover:bg-red-400/20 sm:flex-none sm:px-8"
                disabled={busy !== null}
                onClick={() => decide(item, "rejected")}
              >
                ✕ Reject — discard
              </button>
            </div>
            {item.proposal && item.proposal.status === "approved" && (
              <p className="mt-3 text-xs text-slate-400">
                Approved — apply it from the Research &amp; Upgrades panel below (backed up, gate re-run).
              </p>
            )}
          </Card>
        ))
      )}
    </div>
  );
}
