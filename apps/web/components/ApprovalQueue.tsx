"use client";

/**
 * Approval Buttons (owner-only) — every action an agent or AI
 * assistant wants to take that needs James's word: Idea Agent
 * pitches (kind=idea), bug fixes, upgrade proposals, promo
 * publishing, money movements and more. Each card shows what /
 * who / why / risk and a payload-or-diff summary, with big
 * Approve / Reject buttons. Approve executes ONLY that item;
 * Reject discards it. Every decision is audit-logged and shown
 * in the history below.
 *
 * Sources (both through the signed-in /api/backend proxy):
 *   GET rd/approvals?limit=50   pending queue incl. upgrade proposals
 *   GET owner/approvals         all items — requested_by/decided
 *                               fields + decided history (audit)
 * Decisions:
 *   upgrade proposals -> POST  rd/approvals/{id}/decide {decision}
 *   everything else   -> PATCH owner/approvals/{id} {status}
 *                        (executes on approve; falls back to the
 *                        queue decide endpoint if PATCH is absent)
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import EmptyState from "@/components/EmptyState";
import { summarizeResult } from "@/lib/workforce";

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
  requested_by?: string | null;
  decided_by?: string | null;
  decided_at?: string | null;
  proposal: Proposal | null;
  payload: Record<string, unknown> | null;
  execution?: unknown;
  // Computed tier/bulk/expiry/pipeline truth from the backend.
  risk_tier?: string | null; // low | medium | high | blocked
  hard_bound?: boolean;
  bulk_eligible?: boolean;
  bulk_reasons?: string[];
  expires_at?: string | null;
  expired?: boolean;
  days_left?: number | null;
  pipeline?: {
    status?: string;
    steps?: { step: string; status: string; note?: string }[];
    rollback?: { type?: string; note?: string };
  } | null;
}

interface AuditEvent {
  id: string;
  action: string;
  status: string | null;
  approval_item_id: string | null;
  title: string | null;
  details: Record<string, unknown>;
  created_at: string | null;
}

interface ApprovalSummary {
  pending_total: number;
  pending_by_tier: Record<string, number>;
  pending_hard_bound: number;
  bulk_eligible: number;
  expiring_within_3d: number;
  expired_pending: number;
}

async function proxy<T>(
  path: string,
  init?: RequestInit
): Promise<{ ok: boolean; data: T | null; status: number }> {
  try {
    const res = await fetch(`/api/backend/${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
      cache: "no-store",
    });
    const data = (await res.json().catch(() => null)) as T | null;
    return { ok: res.ok, data, status: res.status };
  } catch {
    return { ok: false, data: null, status: 0 };
  }
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : null;
}

function pretty(v: string): string {
  return v.replaceAll("_", " ");
}

function fmtDate(value?: string | null): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function riskBadge(risk: string): string {
  const r = risk.toLowerCase();
  if (r.includes("blocked") || r.includes("high") || r.includes("critical"))
    return "badge badge-red";
  if (r.includes("med")) return "badge badge-amber";
  if (r.includes("low")) return "badge badge-green";
  return "badge badge-violet";
}

function expiryLabel(item: QueueItem): string | null {
  if (item.expired) return "⌛ expired — will not execute";
  if (typeof item.days_left === "number") {
    if (item.days_left < 1) return "⏳ expires today";
    if (item.days_left <= 3) return `⏳ expires in ${Math.ceil(item.days_left)}d`;
    return `expires in ${Math.round(item.days_left)}d`;
  }
  return item.expires_at ? `expires ${fmtDate(item.expires_at)}` : null;
}

function kindLabel(item: QueueItem): string {
  const p = item.payload ?? {};
  switch (item.kind) {
    case "idea":
      return "💡 idea — approve to build it";
    case "upgrade_proposal":
      return "🔬 upgrade proposal";
    case "promo_publish":
      return p.ad_format
        ? `📣 ad approval · ${pretty(String(p.ad_format))}`
        : "📣 promo post approval";
    default:
      return /bug|fix|error|repair/.test(item.kind)
        ? `🐞 ${pretty(item.kind)}`
        : pretty(item.kind);
  }
}

function who(item: QueueItem): string | null {
  const p = item.payload ?? {};
  return (
    item.requested_by ??
    str(p.requested_by) ??
    str(p.agent) ??
    str(p.by) ??
    (item.kind === "idea" ? "Idea Agent" : null)
  );
}

/** Human rows summarising the payload (where / how much / effort…). */
function payloadRows(item: QueueItem): [string, string][] {
  const p = item.payload ?? {};
  const rows: [string, string][] = [];
  const push = (label: string, v: unknown) => {
    const s = str(v);
    if (s) rows.push([label, pretty(s)]);
  };
  push("Where", p.channel ?? p.platform ?? p.destination ?? p.where);
  if (typeof p.amount_cents === "number")
    rows.push(["Amount", `$${(p.amount_cents / 100).toFixed(2)}`]);
  else if (typeof p.amount === "number") rows.push(["Amount", `$${p.amount.toFixed(2)}`]);
  else push("Amount", p.amount);
  push("Pitch", item.kind === "idea" ? p.pitch ?? p.summary : null);
  push("Effort", p.effort);
  push("Impact", p.impact);
  if (typeof p.score === "number") rows.push(["Score", String(p.score)]);
  push("Section", p.section);
  push("Action", p.action);
  push("Reason", p.reason ?? p.why);
  return rows;
}

function sourcesOf(item: QueueItem): { title: string; url?: string }[] {
  const raw = item.proposal?.sources ?? item.payload?.sources;
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((s) => {
    if (typeof s === "string") return [{ title: s }];
    if (s && typeof s === "object") {
      const o = s as Record<string, unknown>;
      const title = str(o.title) ?? str(o.name) ?? str(o.url);
      if (title) return [{ title, url: str(o.url) ?? undefined }];
    }
    return [];
  });
}

function executionOf(data: Record<string, unknown> | null): unknown {
  if (!data) return null;
  const payload = (data.payload ?? null) as Record<string, unknown> | null;
  return (
    data.execution_result ??
    data.execution ??
    data.result ??
    payload?.execution_result ??
    payload?.execution ??
    null
  );
}

export default function ApprovalQueue({ onChanged }: { onChanged?: () => void }) {
  const [items, setItems] = useState<QueueItem[] | null>(null);
  const [history, setHistory] = useState<QueueItem[]>([]);
  const [sessionDecided, setSessionDecided] = useState<QueueItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ id: string; decision: "approved" | "rejected" } | null>(
    null
  );
  const [showHistory, setShowHistory] = useState(true);
  const [search, setSearch] = useState("");
  const [tierFilter, setTierFilter] = useState("all");
  const [kindFilter, setKindFilter] = useState("all");
  const [sort, setSort] = useState("risk");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkConfirm, setBulkConfirm] = useState<"selected" | "all-low" | null>(null);
  const [audit, setAudit] = useState<AuditEvent[]>([]);
  const [showAudit, setShowAudit] = useState(false);
  const [summary, setSummary] = useState<ApprovalSummary | null>(null);

  const refresh = useCallback(async () => {
    const [queue, all, auditRes, summaryRes] = await Promise.all([
      proxy<QueueItem[]>("rd/approvals?limit=200"),
      proxy<QueueItem[]>("owner/approvals?limit=500"),
      proxy<{ events: AuditEvent[] }>("owner/approvals/audit?limit=50"),
      proxy<ApprovalSummary>("owner/approvals/summary"),
    ]);
    if (auditRes.ok && auditRes.data?.events) setAudit(auditRes.data.events);
    if (summaryRes.ok && summaryRes.data) setSummary(summaryRes.data);
    const ownerRows = all.ok && Array.isArray(all.data) ? all.data : null;
    const byId = new Map((ownerRows ?? []).map((r) => [r.id, r]));

    if (queue.ok && Array.isArray(queue.data)) {
      setItems(
        queue.data.map((item) => {
          const row = byId.get(item.id);
          return row
            ? {
                ...item,
                requested_by: item.requested_by ?? row.requested_by ?? null,
                payload: item.payload ?? row.payload,
                risk_tier: row.risk_tier ?? item.risk_tier,
                hard_bound: row.hard_bound ?? item.hard_bound,
                bulk_eligible: row.bulk_eligible ?? item.bulk_eligible,
                bulk_reasons: row.bulk_reasons,
                expires_at: row.expires_at ?? item.expires_at,
                expired: row.expired ?? item.expired,
                days_left: row.days_left ?? item.days_left,
                pipeline: row.pipeline ?? item.pipeline,
              }
            : item;
        })
      );
      setError(null);
    } else if (ownerRows) {
      setItems(
        ownerRows
          .filter((r) => r.status === "pending")
          .map((r) => ({ ...r, proposal: r.proposal ?? null }))
      );
      setError(null);
    } else {
      setItems((prev) => prev ?? []);
      setError("Backend not connected — approval queue unavailable.");
    }

    if (ownerRows) {
      setHistory(
        ownerRows
          .filter((r) => r.status && r.status !== "pending")
          .sort((a, b) =>
            (b.decided_at ?? b.created_at ?? "").localeCompare(a.decided_at ?? a.created_at ?? "")
          )
          .slice(0, 30)
      );
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const auditTrail = useMemo(() => {
    const seen = new Set<string>();
    return [...sessionDecided, ...history].filter((i) => {
      if (seen.has(i.id)) return false;
      seen.add(i.id);
      return true;
    });
  }, [sessionDecided, history]);

  const kinds = useMemo(
    () => Array.from(new Set((items ?? []).map((i) => i.kind))).sort(),
    [items]
  );
  const lowRiskItems = useMemo(
    () => (items ?? []).filter((i) => i.bulk_eligible),
    [items]
  );
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const tierOrder: Record<string, number> = { blocked: 0, high: 1, medium: 2, low: 3 };
    const rows = (items ?? []).filter((i) => {
      if (tierFilter === "hard" && !i.hard_bound) return false;
      if (tierFilter === "bulk" && !i.bulk_eligible) return false;
      if (tierFilter === "expiring" && !(typeof i.days_left === "number" && i.days_left <= 3))
        return false;
      if (!["all", "hard", "bulk", "expiring"].includes(tierFilter) && i.risk_tier !== tierFilter)
        return false;
      if (kindFilter !== "all" && i.kind !== kindFilter) return false;
      if (!q) return true;
      return [i.title, i.detail ?? "", i.kind, i.requested_by ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
    rows.sort((a, b) => {
      if (sort === "oldest")
        return (a.created_at ?? "").localeCompare(b.created_at ?? "");
      if (sort === "expiring")
        return (a.days_left ?? 9999) - (b.days_left ?? 9999);
      if (sort === "risk")
        return (
          (tierOrder[a.risk_tier ?? "medium"] ?? 2) -
            (tierOrder[b.risk_tier ?? "medium"] ?? 2) ||
          (b.created_at ?? "").localeCompare(a.created_at ?? "")
        );
      return (b.created_at ?? "").localeCompare(a.created_at ?? "");
    });
    return rows;
  }, [items, search, tierFilter, kindFilter, sort]);

  async function bulkApprove(mode: "selected" | "all-low") {
    setBulkBusy(true);
    setError(null);
    setNotice(null);
    const r =
      mode === "selected"
        ? await proxy<{ decided: unknown[]; skipped: { title: string; reasons: string[] }[] }>(
            "owner/approvals/bulk",
            {
              method: "POST",
              body: JSON.stringify({ ids: Array.from(selected), decision: "approved" }),
            }
          )
        : await proxy<{ approved: unknown[]; still_pending: unknown[]; expired: unknown[] }>(
            "owner/approvals/approve-low-risk",
            { method: "POST" }
          );
    setBulkBusy(false);
    setBulkConfirm(null);
    if (!r.ok || !r.data) {
      setError("Bulk approve failed — nothing was decided. Try Refresh.");
      return;
    }
    if (mode === "selected") {
      const d = r.data as { decided: unknown[]; skipped: { title: string }[] };
      setNotice(
        `✅ Bulk approved ${d.decided.length} low-risk item(s) — build pipeline queued for each.` +
          (d.skipped.length
            ? ` Skipped ${d.skipped.length} (hard-bound / not low-risk stay pending).`
            : "")
      );
    } else {
      const d = r.data as { approved: unknown[]; still_pending: unknown[]; expired: unknown[] };
      setNotice(
        `✅ Approved ${d.approved.length} low-risk item(s). ${d.still_pending.length} stay pending (hard-bound/policy)` +
          (d.expired.length ? `, ${d.expired.length} expired.` : ".")
      );
    }
    setSelected(new Set());
    await refresh();
    onChanged?.();
  }

  async function rollback(item: QueueItem) {
    setBusy(item.id + "rollback");
    const r = await proxy<{ rolled_back: boolean; note?: string; actions: unknown[] }>(
      `owner/approvals/${item.id}/rollback`,
      { method: "POST" }
    );
    setBusy(null);
    if (!r.ok || !r.data) {
      setError(`Rollback failed for “${item.title}”.`);
      return;
    }
    setNotice(
      r.data.rolled_back
        ? `↩ Rolled back “${item.title}” (${r.data.actions.length} action(s)).`
        : `↩ Nothing auto-rollbackable for “${item.title}”. ${r.data.note ?? ""}`
    );
    await refresh();
    onChanged?.();
  }

  async function decide(item: QueueItem, decision: "approved" | "rejected") {
    setBusy(item.id + decision);
    setError(null);
    setNotice(null);
    const isProposal = item.kind === "upgrade_proposal" || Boolean(item.proposal);
    let ok = false;
    let viaQueue = false;
    let data: Record<string, unknown> | null = null;
    let failDetail: string | null = null;

    if (isProposal) {
      const r = await proxy<Record<string, unknown>>(`rd/approvals/${item.id}/decide`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      ok = r.ok;
      data = r.data;
      failDetail = str(r.data?.detail) ?? `Decision failed (HTTP ${r.status || "unreachable"})`;
    } else {
      // PATCH executes only this item on approve (backend contract).
      const r = await proxy<Record<string, unknown>>(`owner/approvals/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: decision }),
      });
      ok = r.ok;
      data = r.data;
      failDetail = str(r.data?.detail) ?? `Decision failed (HTTP ${r.status || "unreachable"})`;
      if (!ok && (r.status === 404 || r.status === 405)) {
        const q = await proxy<Record<string, unknown>>(`rd/approvals/${item.id}/decide`, {
          method: "POST",
          body: JSON.stringify({ decision }),
        });
        ok = q.ok;
        viaQueue = q.ok;
        data = q.data;
        if (!ok)
          failDetail =
            str(q.data?.detail) ?? `Decision failed (HTTP ${q.status || "unreachable"})`;
      }
    }

    setBusy(null);
    setConfirm(null);
    if (!ok) {
      setError(failDetail ?? "That decision did not go through.");
      return;
    }

    const execution = executionOf(data);
    const execSummary = summarizeResult(execution);
    setNotice(
      decision === "approved"
        ? `✅ Approved — “${item.title}”${item.kind === "idea" ? " is being built" : " ran"}.${execSummary ? ` ${execSummary}` : ""}${viaQueue ? " (Recorded via the approval queue; no execution result returned yet.)" : ""}${isProposal ? " Apply it from Research & Upgrades (backed up, gate re-run)." : ""}`
        : `✕ Rejected — “${item.title}” discarded. Nothing ran.`
    );
    setSessionDecided((prev) => [
      { ...item, status: decision, decided_at: new Date().toISOString(), execution },
      ...prev.filter((i) => i.id !== item.id),
    ]);
    setItems((prev) => (prev ?? []).filter((i) => i.id !== item.id));
    await refresh();
    onChanged?.();
  }

  if (!items)
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="galaxy-skeleton h-40 rounded-2xl" />
        <div className="galaxy-skeleton h-40 rounded-2xl" />
        <p className="text-sm text-slate-400">Loading approval queue…</p>
      </div>
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <span className={items.length ? "badge badge-amber" : "badge badge-green"}>
          {items.length ? `${items.length} waiting on you` : "All clear"}
        </span>
        {summary && (
          <>
            <span className="badge badge-green">low {summary.pending_by_tier.low ?? 0}</span>
            <span className="badge badge-amber">medium {summary.pending_by_tier.medium ?? 0}</span>
            <span className="badge badge-red">
              high {summary.pending_by_tier.high ?? 0} · blocked {summary.pending_by_tier.blocked ?? 0}
            </span>
            <span className="badge badge-violet">🔒 hard-bound {summary.pending_hard_bound}</span>
            {summary.expiring_within_3d > 0 && (
              <span className="badge badge-amber">⏳ expiring ≤3d {summary.expiring_within_3d}</span>
            )}
          </>
        )}
        <button className="btn-ghost" onClick={() => void refresh()}>
          ↻ Refresh
        </button>
        <Link href="/owner/workforce" className="btn-ghost">
          🤖 Agent Workforce
        </Link>
      </div>

      {/* Filters / search / sort */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search title, detail, kind, requester…"
          aria-label="Search approvals"
          className="min-w-52 flex-1 rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-white"
        />
        <select
          value={tierFilter}
          onChange={(e) => setTierFilter(e.target.value)}
          aria-label="Risk tier filter"
          className="rounded-lg border border-white/15 bg-black/30 px-2 py-2 text-sm text-white"
        >
          <option value="all">All tiers</option>
          <option value="low">Low (bulk-eligible)</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="blocked">Blocked</option>
          <option value="hard">🔒 Hard-bound only</option>
          <option value="bulk">Bulk-eligible only</option>
          <option value="expiring">⏳ Expiring ≤3d</option>
        </select>
        <select
          value={kindFilter}
          onChange={(e) => setKindFilter(e.target.value)}
          aria-label="Kind filter"
          className="rounded-lg border border-white/15 bg-black/30 px-2 py-2 text-sm text-white"
        >
          <option value="all">All kinds</option>
          {kinds.map((k) => (
            <option key={k} value={k}>
              {pretty(k)}
            </option>
          ))}
        </select>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          aria-label="Sort approvals"
          className="rounded-lg border border-white/15 bg-black/30 px-2 py-2 text-sm text-white"
        >
          <option value="risk">Sort: risk first</option>
          <option value="newest">Sort: newest</option>
          <option value="oldest">Sort: oldest</option>
          <option value="expiring">Sort: expiring soonest</option>
        </select>
      </div>

      {/* Bulk low-risk — hard bounds can never be bulk-approved */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-emerald-400/25 bg-emerald-400/5 p-3">
        <span className="text-sm text-emerald-200">
          Bulk low-risk: {lowRiskItems.length} eligible · {selected.size} selected.
          Hard-bound items (spending, credentials, auth/billing/security/financial,
          deletion, publishing, pricing, money) are never bulk-approved.
        </span>
        <button
          className="btn-ghost"
          disabled={!lowRiskItems.length}
          onClick={() => setSelected(new Set(lowRiskItems.map((i) => i.id)))}
        >
          Select all low-risk
        </button>
        {bulkConfirm ? (
          <>
            <button
              className="btn-primary px-4 py-2"
              disabled={bulkBusy}
              onClick={() => void bulkApprove(bulkConfirm)}
            >
              {bulkBusy
                ? "Working…"
                : bulkConfirm === "selected"
                  ? `✓ Yes — approve ${selected.size} selected`
                  : `✓ Yes — approve all ${lowRiskItems.length} low-risk`}
            </button>
            <button className="btn-ghost" disabled={bulkBusy} onClick={() => setBulkConfirm(null)}>
              Cancel
            </button>
          </>
        ) : (
          <>
            <button
              className="btn-primary px-4 py-2"
              disabled={!selected.size}
              onClick={() => setBulkConfirm("selected")}
            >
              ✓ Approve selected low-risk
            </button>
            <button
              className="btn-ghost"
              disabled={!lowRiskItems.length}
              onClick={() => setBulkConfirm("all-low")}
            >
              Approve all low-risk
            </button>
          </>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-300">
          {error}{" "}
          <button className="font-semibold underline" onClick={() => void refresh()}>
            Try again
          </button>
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-sm text-emerald-200">
          {notice}
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState
          icon="✅"
          title="All caught up"
          sub="Nothing is waiting for your decision right now. When an agent needs your word — an idea to build, a bug fix, a post to publish, money to move — it lands here."
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="🔎"
          title="No matches"
          sub="No pending approvals match the current search/filters. Clear them to see the whole queue."
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => {
            const rows = payloadRows(item);
            const sources = sourcesOf(item);
            const requester = who(item);
            const confirming = confirm?.id === item.id ? confirm.decision : null;
            const isBusy = busy === item.id + "approved" || busy === item.id + "rejected";
            return (
              <Card key={item.id}>
                {item.bulk_eligible && (
                  <label className="mb-2 flex cursor-pointer items-center gap-2 text-sm text-emerald-200">
                    <input
                      type="checkbox"
                      checked={selected.has(item.id)}
                      onChange={(e) =>
                        setSelected((prev) => {
                          const next = new Set(prev);
                          if (e.target.checked) next.add(item.id);
                          else next.delete(item.id);
                          return next;
                        })
                      }
                    />
                    Select for bulk low-risk approval
                  </label>
                )}
                <p className="text-lg font-semibold leading-snug text-white">{item.title}</p>
                {item.detail && (
                  <p className="mt-1 text-sm leading-relaxed text-slate-400">{item.detail}</p>
                )}
                <p className="mt-2.5 flex flex-wrap gap-1.5 text-xs">
                  <span className="badge badge-violet">{kindLabel(item)}</span>
                  {requester && <span className="badge badge-violet">who: {requester}</span>}
                  {item.proposal && (
                    <span className="badge badge-violet">{item.proposal.section}</span>
                  )}
                  {item.risk_tier ? (
                    <span className={riskBadge(item.risk_tier)}>
                      tier: {item.risk_tier}
                    </span>
                  ) : (
                    item.risk && (
                      <span className={riskBadge(item.risk)}>risk: {pretty(item.risk)}</span>
                    )
                  )}
                  {item.hard_bound && (
                    <span className="badge badge-red">🔒 hard bound — explicit only</span>
                  )}
                  {item.bulk_eligible && (
                    <span className="badge badge-green">bulk-eligible</span>
                  )}
                  {expiryLabel(item) && (
                    <span
                      className={
                        item.expired || (item.days_left ?? 99) <= 3
                          ? "badge badge-amber"
                          : "badge badge-violet"
                      }
                    >
                      {expiryLabel(item)}
                    </span>
                  )}
                  {item.created_at && (
                    <span className="badge badge-violet">{fmtDate(item.created_at)}</span>
                  )}
                </p>

                {rows.length > 0 && (
                  <dl className="mt-3 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
                    {rows.map(([label, value]) => (
                      <div key={label} className="flex gap-2">
                        <dt className="shrink-0 font-medium text-slate-500">{label}:</dt>
                        <dd className="min-w-0 text-slate-300">{value}</dd>
                      </div>
                    ))}
                  </dl>
                )}

                {sources.length > 0 && (
                  <p className="mt-2 text-xs leading-relaxed text-slate-500">
                    Sources:{" "}
                    {sources.slice(0, 4).map((s, i) => (
                      <span key={i}>
                        {i > 0 && " · "}
                        {s.url ? (
                          <a
                            className="text-fuchsia-300 underline"
                            href={s.url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {s.title}
                          </a>
                        ) : (
                          s.title
                        )}
                      </span>
                    ))}
                  </p>
                )}

                {item.proposal && (
                  <div className="mt-3 space-y-2 text-xs text-slate-400">
                    <pre className="max-h-44 overflow-auto whitespace-pre-wrap rounded-lg bg-black/30 p-2 text-xs text-slate-300">
                      {item.proposal.diff_summary ?? "—"}
                    </pre>
                    {item.proposal.files.length > 0 && (
                      <p>
                        Files:{" "}
                        {item.proposal.files
                          .slice(0, 6)
                          .map((f) => `${f.path} (${f.action}, ${f.lines} lines)`)
                          .join(" · ")}
                      </p>
                    )}
                    <p>
                      Test gate:{" "}
                      {item.proposal.test_results.ok === true
                        ? "passed ✓"
                        : item.proposal.test_results.ok === false
                          ? "FAILED — cannot be approved until the gate passes"
                          : "not run"}
                    </p>
                  </div>
                )}

                {item.payload && Object.keys(item.payload).length > 0 && (
                  <details className="mt-3">
                    <summary className="cursor-pointer text-xs text-fuchsia-300">
                      Full payload
                    </summary>
                    <pre className="mt-1 max-h-44 overflow-auto whitespace-pre-wrap rounded-lg bg-black/30 p-2 text-xs text-slate-300">
                      {JSON.stringify(item.payload, null, 1).slice(0, 3000)}
                    </pre>
                  </details>
                )}

                {confirming ? (
                  <div className="mt-4 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3">
                    <p className="text-sm text-amber-200">
                      {confirming === "approved"
                        ? item.risk_tier === "blocked"
                          ? "⛔ Blocked by risk policy — approving will be refused and nothing will execute."
                          : item.hard_bound
                            ? "🔒 Hard-bound item: this explicit approval runs only this item. No bulk/auto path exists for it, and the follow-up pipeline stays gated."
                            : item.kind === "idea"
                              ? "Build this idea? Approving runs only this one and queues the build/verify pipeline."
                              : "Approve and run only this item? Low-risk pipeline follow-ups (verify, checklist draft) queue automatically."
                        : "Reject this item? It will be discarded and nothing runs."}
                    </p>
                    <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                      <button
                        className={
                          confirming === "approved"
                            ? "btn-primary flex-1 px-6 py-3 text-base"
                            : "flex-1 rounded-lg border border-red-400/40 bg-red-400/15 px-6 py-3 text-base font-semibold text-red-200 hover:bg-red-400/25"
                        }
                        disabled={isBusy}
                        onClick={() => void decide(item, confirming)}
                      >
                        {isBusy
                          ? "Working…"
                          : confirming === "approved"
                            ? item.kind === "idea"
                              ? "✓ Yes — build it"
                              : "✓ Yes — approve & run this"
                            : "✕ Yes — reject it"}
                      </button>
                      <button
                        className="btn-ghost px-6 py-3"
                        disabled={isBusy}
                        onClick={() => setConfirm(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 flex flex-col gap-2 border-t divider pt-4 sm:flex-row">
                    <button
                      className="btn-primary flex-1 px-6 py-3.5 text-base sm:flex-none sm:px-10"
                      disabled={busy !== null}
                      onClick={() => setConfirm({ id: item.id, decision: "approved" })}
                    >
                      {item.kind === "idea" ? "✓ Approve — build it" : "✓ Approve — run only this"}
                    </button>
                    <button
                      className="flex-1 rounded-lg border border-red-400/30 bg-red-400/10 px-6 py-3.5 text-base font-medium text-red-300 hover:bg-red-400/20 sm:flex-none sm:px-10"
                      disabled={busy !== null}
                      onClick={() => setConfirm({ id: item.id, decision: "rejected" })}
                    >
                      ✕ Reject — discard
                    </button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Audit / history */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-white">🧾 Decision history</h2>
          <button className="btn-ghost" onClick={() => setShowHistory((v) => !v)}>
            {showHistory ? "Hide" : `Show (${auditTrail.length})`}
          </button>
        </div>
        {showHistory &&
          (auditTrail.length === 0 ? (
            <p className="text-sm text-slate-500">
              No decisions yet. Every Approve / Reject you make is audit-logged and shows here.
            </p>
          ) : (
            <div className="space-y-2">
              {auditTrail.map((item) => {
                const execSummary =
                  summarizeResult(item.execution) ??
                  summarizeResult(executionOf(item as unknown as Record<string, unknown>));
                const requester = who(item);
                return (
                  <div key={item.id} className="rounded-2xl border border-white/10 bg-black/30 p-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="min-w-0 flex-1 text-sm font-medium text-white">{item.title}</p>
                      <span
                        className={
                          item.status === "approved" ? "badge badge-green" : "badge badge-red"
                        }
                      >
                        {item.status === "approved" ? "✓ approved" : `✕ ${pretty(item.status)}`}
                      </span>
                    </div>
                    <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-500">
                      <span>{kindLabel(item)}</span>
                      {requester && <span>who: {requester}</span>}
                      {item.decided_by && <span>decided by {item.decided_by}</span>}
                      {(item.decided_at ?? item.created_at) && (
                        <span>{fmtDate(item.decided_at ?? item.created_at)}</span>
                      )}
                    </p>
                    {execSummary && (
                      <p className="mt-1.5 text-sm text-slate-400">Result: {execSummary}</p>
                    )}
                    {item.pipeline && (
                      <p className="mt-1.5 text-sm text-slate-400">
                        Pipeline: {pretty(item.pipeline.status ?? "queued")}
                        {item.pipeline.steps?.length
                          ? ` — ${item.pipeline.steps
                              .map((s) => `${pretty(s.step)} (${pretty(s.status)})`)
                              .join(" · ")}`
                          : ""}
                      </p>
                    )}
                    {item.status === "approved" && item.pipeline && (
                      <button
                        className="btn-ghost mt-2"
                        disabled={busy !== null}
                        onClick={() => void rollback(item)}
                      >
                        {busy === item.id + "rollback"
                          ? "Rolling back…"
                          : "↩ Roll back pipeline"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
      </section>

      {/* Audit log */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-white">📜 Audit log</h2>
          <button className="btn-ghost" onClick={() => setShowAudit((v) => !v)}>
            {showAudit ? "Hide" : `Show (${audit.length})`}
          </button>
        </div>
        {showAudit &&
          (audit.length === 0 ? (
            <p className="text-sm text-slate-500">
              No audit events yet — creation, decisions, expiry, pipeline and
              rollback events land here.
            </p>
          ) : (
            <div className="space-y-1.5">
              {audit.map((event) => (
                <div
                  key={event.id}
                  className="flex flex-wrap items-baseline gap-x-3 rounded-xl border border-white/10 bg-black/30 px-3.5 py-2 text-sm"
                >
                  <span
                    className={
                      event.status === "failure" ? "badge badge-red" : "badge badge-violet"
                    }
                  >
                    {pretty(event.action.replace("approval.", ""))}
                  </span>
                  <span className="min-w-0 flex-1 text-slate-300">
                    {event.title ?? event.approval_item_id ?? ""}
                    {typeof event.details.risk_tier === "string" &&
                      ` · tier ${event.details.risk_tier}`}
                    {event.details.hard_bound === true && " · 🔒 hard bound"}
                    {typeof event.details.via === "string" &&
                      ` · via ${pretty(event.details.via)}`}
                  </span>
                  {event.created_at && (
                    <span className="text-xs text-slate-500">{fmtDate(event.created_at)}</span>
                  )}
                </div>
              ))}
            </div>
          ))}
      </section>
    </div>
  );
}
