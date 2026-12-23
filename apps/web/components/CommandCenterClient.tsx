"use client";

/**
 * Owner Control Panel — the owner home / command center (owner-only).
 *
 * Server-side, every control here is owner-gated: the proxy
 * (/api/backend/*) requires the owner session, and the FastAPI
 * endpoints require the owner role (403 for anyone else). This client
 * only renders state and sends the owner's explicit decisions.
 *
 * Sections: system status · pre-approval window · financials (read-only
 * summary + links — the finance surface itself lives on its own pages)
 * · approval queue · research & upgrades · change log · upgrade controls
 * (migrations, rebuilds).
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import DemoBanner from "@/components/DemoBanner";
import ApprovalQueue from "@/components/ApprovalQueue";
import { BrainCoreSummary } from "@/components/BrainCoreClient";
import GodOsStatus from "@/components/GodOsStatus";
import RdPanel from "@/components/RdPanel";

interface SystemStatus {
  app_version: string;
  api_env: string;
  research_mode: string;
  tavily_configured: boolean;
  migration_head: string | null;
  migration_applied: string | null;
  migration_current: boolean | null;
  providers: { name: string; configured: boolean; models?: string[] }[];
  providers_configured: number;
  studio_jobs_running: number;
  latest_eval_run: { status: string; passed: number; failed: number; regressions: number } | null;
  latest_upgrade_version: number | null;
  preapproval: Preapproval;
}

interface Preapproval {
  active: boolean;
  state: string;
  start: string;
  end: string;
  revoked: boolean;
  days_remaining: number;
}

interface Overview {
  total_users: number;
  active_subscriptions: number;
  total_revenue_cents: number;
  pending_approvals: number;
  pending_moderation: number;
  pending_withdrawals_cents: number;
  studio_jobs_running: number;
}

interface ChangeEntry {
  kind: string;
  version?: number | null;
  title?: string | null;
  section?: string | null;
  summary?: string | null;
  status?: string | null;
  auto_applied?: boolean | null;
  applied_at?: string | null;
  rolled_back_at?: string | null;
  can_rollback?: boolean | null;
  action?: string | null;
  details?: Record<string, unknown> | null;
  created_at?: string | null;
}

async function proxy<T>(path: string, init?: RequestInit, timeoutMs = 30000): Promise<{ ok: boolean; data: T | null; status: number }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`/api/backend/${path}`, {
      ...init,
      signal: ctrl.signal,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
    const data = (await res.json().catch(() => null)) as T | null;
    return { ok: res.ok, data, status: res.status };
  } catch {
    return { ok: false, data: null, status: 0 };
  } finally {
    clearTimeout(timer);
  }
}

export default function CommandCenterClient() {
  const [sys, setSys] = useState<SystemStatus | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [pre, setPre] = useState<Preapproval | null>(null);
  const [log, setLog] = useState<ChangeEntry[] | null>(null);
  const [backendDown, setBackendDown] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<string | null>(null);
  const [renewDate, setRenewDate] = useState("");

  const refresh = useCallback(async () => {
    const s = await proxy<SystemStatus>("rd/system-status");
    if (s.ok && s.data) {
      setSys(s.data);
      setPre(s.data.preapproval);
    } else {
      setBackendDown(true);
    }
    const o = await proxy<Overview>("owner/overview");
    if (o.ok && o.data) setOverview(o.data);
    const p = await proxy<Preapproval>("rd/preapproval");
    if (p.ok && p.data) setPre(p.data);
    const c = await proxy<ChangeEntry[]>("rd/changelog?limit=20");
    if (c.ok && c.data) setLog(c.data);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function act(label: string, path: string, body?: unknown, timeoutMs = 300000) {
    setBusy(label);
    setNotice(null);
    setError(null);
    setOutput(null);
    const r = await proxy<{ ok?: boolean; output_tail?: string; mode?: string } & Record<string, unknown>>(
      path,
      { method: "POST", body: JSON.stringify(body ?? {}) },
      timeoutMs
    );
    setBusy(null);
    if (!r.ok) {
      const detail = (r.data as { detail?: string } | null)?.detail;
      setError(detail ?? `Action failed (HTTP ${r.status || "unreachable"})`);
      return;
    }
    if (typeof r.data?.output_tail === "string") setOutput(r.data.output_tail);
    setNotice("Done.");
    await refresh();
  }

  const cents = (c: number) => `$${(c / 100).toFixed(2)}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">🧠 Owner Control Panel</h1>
        <p className="page-sub">
          System status, upgrades, approvals, research &amp; financials — owner-only, enforced server-side
        </p>
      </div>

      {backendDown && <DemoBanner what="the live control panel data" />}
      {notice && <p className="badge badge-green">{notice}</p>}
      {error && <p className="badge badge-red">{error}</p>}

      {/* System status */}
      <div>
        <h2 className="text-lg font-bold text-white">System status</h2>
        {!sys ? (
          <p className="mt-2 text-sm text-slate-400">Loading…</p>
        ) : (
          <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ["App version", `v${sys.app_version} · API ${sys.api_env}`],
              ["Providers", `${sys.providers_configured}/${sys.providers.length} configured${sys.tavily_configured ? " · Tavily on" : " · Tavily off"}`],
              ["Migrations", sys.migration_head ? `head ${sys.migration_head.slice(0, 12)} · applied ${sys.migration_applied ? sys.migration_applied.slice(0, 12) : "not stamped"}${sys.migration_current === false ? " — behind" : ""}` : "unknown"],
              ["Jobs / evals", `${sys.studio_jobs_running} running · latest eval ${sys.latest_eval_run ? `${sys.latest_eval_run.status} (${sys.latest_eval_run.passed} passed, ${sys.latest_eval_run.failed} failed)` : "none"}`],
            ].map(([label, value]) => (
              <Card key={label} className="!p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
                <p className="mt-2 text-sm font-bold leading-snug text-white">{value}</p>
              </Card>
            ))}
          </div>
        )}
        {sys && sys.providers.length > 0 && (
          <p className="mt-2 text-xs text-slate-500">
            Providers: {sys.providers.map((p) => `${p.name}${p.configured ? " ✓" : " —"}`).join(" · ")}
          </p>
        )}
      </div>

      {/* GOD OS status — NEXUS, KeyForge health, Self-Repair, Evolution (one queue) */}
      <div>
        <h2 className="text-lg font-bold text-white">GOD OS status</h2>
        <p className="mt-1 text-sm text-slate-400">
          NEXUS jobs, KeyForge health, Self-Repair incidents and the single Evolution queue.
        </p>
        <div className="mt-3">
          <GodOsStatus />
        </div>
      </div>

      {/* Brain Core — the app's brain (three coding engines + Build me X) */}
      <div>
        <h2 className="text-lg font-bold text-white">Brain Core</h2>
        <p className="mt-1 text-sm text-slate-400">
          The &ldquo;Build me X&rdquo; interface, with live progress and full task history — plus the
          one big AI brain: all seventy-two subsystems (front door, 3 engines, 68 cores #5-72) in one panel,
          and the 2-hour self-update cycle.
        </p>
        <div className="mt-3">
          <BrainCoreSummary />
        </div>
      </div>

      {/* Pre-approval window */}
      {pre && (
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-semibold text-white">⏳ Upgrade pre-approval window</p>
              <p className="mt-1 text-sm text-slate-400">
                {pre.active
                  ? `Active — passing upgrades auto-apply until ${pre.end} (${pre.days_remaining} days left). Hard-bound changes (spending, credentials, auth/billing/financial code, data deletion, public publishing) still need your explicit approval each time.`
                  : pre.state === "revoked"
                    ? "Revoked — the per-item approval gate is back on. Renew below to re-enable auto-apply."
                    : `Expired ${pre.end} — the per-item approval gate is back on. Renew below to re-enable auto-apply.`}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Window: {pre.start} → {pre.end} · state: {pre.state}
              </p>
            </div>
            <span className={`badge shrink-0 ${pre.active ? "badge-green" : "badge-red"}`}>
              {pre.active ? "active" : pre.state}
            </span>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t divider pt-4">
            {pre.active && (
              <button
                className="btn-sm rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-1.5 text-sm font-medium text-red-300 hover:bg-red-400/20"
                disabled={busy !== null}
                onClick={() => act("revoke", "rd/preapproval/revoke")}
              >
                ✕ Revoke pre-approval
              </button>
            )}
            <input
              className="input max-w-48"
              type="date"
              value={renewDate}
              onChange={(e) => setRenewDate(e.target.value)}
              aria-label="New end date (YYYY-MM-DD)"
            />
            <button
              className="btn-primary btn-sm"
              disabled={busy !== null}
              onClick={() => act("renew", "rd/preapproval/renew", { end_date: renewDate || null })}
            >
              ↻ Renew window{renewDate ? ` to ${renewDate}` : " (+3 months)"}
            </button>
          </div>
        </Card>
      )}

      {/* Financials — read-only summary + links (finance surface lives on its own pages) */}
      <Card>
        <p className="font-semibold text-white">💰 Financials — owner only</p>
        <p className="mt-1 text-sm text-slate-400">
          Read-only summary. Money never moves without your approval; the full finance surface
          (revenue, payouts, ledger, reports) lives on the finance pages.
        </p>
        {overview ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-4">
            {[
              ["Total revenue", cents(overview.total_revenue_cents)],
              ["Active subscriptions", String(overview.active_subscriptions)],
              ["Pending withdrawals", cents(overview.pending_withdrawals_cents)],
              ["Pending approvals", String(overview.pending_approvals)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-black/30 p-3">
                <p className="text-xs text-slate-500">{label}</p>
                <p className="mt-1 text-lg font-bold text-white">{value}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-400">Financial summary unavailable (backend not connected).</p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {[
            ["/owner/earnings", "Owner earnings"],
            ["/owner/revenue", "Revenue"],
            ["/owner/withdrawals", "Withdrawals"],
            ["/owner/payments", "Payments"],
          ].map(([href, label]) => (
            <Link key={href} href={href} className="btn-sm rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-sm font-medium text-slate-200 hover:bg-white/10">
              {label} →
            </Link>
          ))}
        </div>
      </Card>

      {/* Approval queue */}
      <div>
        <h2 className="text-lg font-bold text-white">Approval queue</h2>
        <p className="mt-1 text-sm text-slate-400">
          Every pending upgrade proposal and approval item. Inside the pre-approval window, applied
          upgrades move to the change log below.
        </p>
        <div className="mt-3">
          <ApprovalQueue onChanged={refresh} />
        </div>
      </div>

      {/* Research & upgrades */}
      <div>
        <h2 className="text-lg font-bold text-white">Research &amp; upgrades</h2>
        <div className="mt-3">
          <RdPanel />
        </div>
      </div>

      {/* Change log */}
      <div>
        <h2 className="text-lg font-bold text-white">Change log</h2>
        <p className="mt-1 text-sm text-slate-400">
          Every applied upgrade (auto-applied or manual) with its research and test results, plus
          pre-approval events. Roll back any applied version from here.
        </p>
        {!log ? (
          <p className="mt-2 text-sm text-slate-400">Loading…</p>
        ) : log.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">No upgrades applied yet.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {log.map((e, i) =>
              e.kind === "upgrade" ? (
                <Card key={`u-${e.version}-${i}`} className="!p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm text-white">
                      <b>v{e.version}</b> · {e.title} <span className="text-slate-400">({e.section})</span>{" "}
                      <span className={`badge ${e.status === "applied" ? "badge-green" : "badge-red"}`}>{e.status}</span>{" "}
                      {e.auto_applied && <span className="badge badge-violet">auto-applied</span>}
                      <span className="text-slate-400"> · {e.applied_at?.slice(0, 10)}</span>
                    </p>
                    {e.can_rollback && (
                      <button
                        className="btn-sm rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-sm font-medium text-amber-300 hover:bg-amber-400/20"
                        disabled={busy !== null}
                        onClick={() => act(`rollback-v${e.version}`, `rd/versions/${e.version}/rollback`)}
                      >
                        ↩ Roll back
                      </button>
                    )}
                  </div>
                  {e.summary && <p className="mt-1 text-xs text-slate-400">{e.summary}</p>}
                </Card>
              ) : (
                <Card key={`e-${i}`} className="!p-4">
                  <p className="text-sm text-slate-300">
                    {e.action === "upgrade.preapproval_revoked" ? "✕ Pre-approval revoked" : "↻ Pre-approval renewed"}
                    <span className="text-slate-500"> · {e.created_at?.slice(0, 10)}</span>
                    {e.details?.new_end ? <span> → new end {String(e.details.new_end)}</span> : null}
                  </p>
                </Card>
              )
            )}
          </div>
        )}
      </div>

      {/* Upgrade controls */}
      <Card>
        <p className="font-semibold text-white">🛠️ Upgrade controls</p>
        <p className="mt-1 text-sm text-slate-400">
          Run migrations and rebuilds from here. Migrations stamp or upgrade the database to the
          latest head; rebuilds re-verify the API (smoke suite) or run the web production build.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn-primary btn-sm" disabled={busy !== null} onClick={() => act("migrate", "rd/system/migrate")}>
            {busy === "migrate" ? "Migrating…" : "Run migrations"}
          </button>
          <button className="btn-primary btn-sm" disabled={busy !== null} onClick={() => act("rebuild-api", "rd/system/rebuild", { mode: "api" })}>
            {busy === "rebuild-api" ? "Rebuilding…" : "Rebuild API (smoke suite)"}
          </button>
          <button className="btn-primary btn-sm" disabled={busy !== null} onClick={() => act("rebuild-web", "rd/system/rebuild", { mode: "web" }, 600000)}>
            {busy === "rebuild-web" ? "Building…" : "Rebuild web (next build)"}
          </button>
        </div>
        {output && (
          <pre className="mt-4 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-black/40 p-3 text-xs text-slate-300">
            {output}
          </pre>
        )}
        <p className="mt-3 text-xs text-slate-500">
          Current migration head: {sys?.migration_head?.slice(0, 12) ?? "unknown"} · applied:{" "}
          {sys?.migration_applied?.slice(0, 12) ?? "not stamped"} · latest upgrade version:{" "}
          {sys?.latest_upgrade_version ?? "none"}
        </p>
      </Card>
    </div>
  );
}
