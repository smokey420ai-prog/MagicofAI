"use client";

/*
 * Analytics — usage dashboards (jobs by studio, completions/failures),
 * cost tracking from the existing cost ledger, earnings projections
 * (owner only) and "what's working" insights. Users see their own
 * data; the owner can switch to the platform-wide view.
 */

import { useEffect, useState } from "react";
import { getDashboard, type AnalyticsDashboard } from "@/lib/nonai";
import { useIsOwner } from "@/lib/useIsOwner";

export default function AnalyticsPage() {
  const isOwner = useIsOwner();
  const [scope, setScope] = useState<"me" | "all">("me");
  const [days, setDays] = useState(30);
  const [data, setData] = useState<AnalyticsDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getDashboard(days, scope).then((r) => {
      if (!r.live) {
        setError(scope === "all" ? "Platform-wide analytics are owner-only." : "Analytics backend is not connected right now.");
        setData(null);
        return;
      }
      setError(null);
      setData(r.data);
    });
  }, [days, scope]);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="page-title">Analytics</h1>
        <p className="page-sub">What you have made, what it cost, and what is working — computed from your own records.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button className={`badge ${scope === "me" ? "badge-violet" : ""}`} onClick={() => setScope("me")}>My data</button>
        {isOwner && <button className={`badge ${scope === "all" ? "badge-violet" : ""}`} onClick={() => setScope("all")}>Platform (owner)</button>}
        {[7, 30, 90].map((d) => (
          <button key={d} className={`badge ${days === d ? "badge-violet" : ""}`} onClick={() => setDays(d)}>
            {d} days
          </button>
        ))}
      </div>

      {error && <p className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-2.5 text-sm text-red-200">{error}</p>}

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="galaxy-panel p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Jobs ({data.usage.days}d)</p>
              <p className="mt-2 text-2xl font-bold text-white">{data.usage.total_jobs}</p>
              <p className="mt-1 text-xs text-slate-400">
                {data.usage.completed} completed · {data.usage.failed} failed
                {data.usage.success_rate_pct !== null ? ` · ${data.usage.success_rate_pct}% success` : ""}
              </p>
            </div>
            <div className="galaxy-panel p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Cost ({data.costs.days}d)</p>
              <p className="mt-2 text-2xl font-bold text-white">${data.costs.total_dollars.toFixed(2)}</p>
              <p className="mt-1 text-xs text-slate-400">{data.costs.records} ledger records</p>
            </div>
            <div className="galaxy-panel p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {data.earnings ? "MRR (projected)" : "Insights"}
              </p>
              {data.earnings ? (
                <>
                  <p className="mt-2 text-2xl font-bold text-white">${data.earnings.mrr_dollars.toFixed(2)}/mo</p>
                  <p className="mt-1 text-xs text-slate-400">
                    {data.earnings.active_subscriptions.total} active subs · ${data.earnings.projected_annual_dollars.toFixed(0)}/yr run-rate
                  </p>
                </>
              ) : (
                <p className="mt-2 text-sm text-slate-300">{data.insights[0]?.detail ?? "No insights yet."}</p>
              )}
            </div>
          </div>

          <section className="galaxy-panel p-5">
            <h2 className="font-bold text-white">Jobs by studio</h2>
            {data.usage.by_studio.length === 0 && <p className="mt-2 text-sm text-slate-400">No jobs in this window.</p>}
            <ul className="mt-3 space-y-2">
              {data.usage.by_studio.map((s) => (
                <li key={s.studio} className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-slate-200">{s.studio}</span>
                  <span className="text-slate-400">
                    {s.total} jobs · {s.completed} done · {s.failed} failed
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="galaxy-panel p-5">
            <h2 className="font-bold text-white">Cost by studio</h2>
            {data.costs.by_studio.length === 0 && <p className="mt-2 text-sm text-slate-400">No cost records in this window — the ledger is empty.</p>}
            <ul className="mt-3 space-y-2">
              {data.costs.by_studio.map((s) => (
                <li key={s.studio} className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-slate-200">{s.studio}</span>
                  <span className="text-slate-400">${(s.cents / 100).toFixed(2)}</span>
                </li>
              ))}
            </ul>
          </section>

          {data.earnings && (
            <section className="galaxy-panel p-5">
              <h2 className="font-bold text-white">Earnings projection</h2>
              <p className="mt-2 text-sm text-slate-300">
                {data.earnings.active_subscriptions.starter} Starter × $5 + {data.earnings.active_subscriptions.creator} Creator × $10 = ${data.earnings.mrr_dollars.toFixed(2)}/mo MRR.
                Settled ledger revenue (30d): ${data.earnings.ledger_settled_30d_dollars.toFixed(2)}.
              </p>
              <p className="mt-1 text-xs text-slate-500">{data.earnings.note}</p>
            </section>
          )}

          <section className="galaxy-panel p-5">
            <h2 className="font-bold text-white">What&apos;s working</h2>
            <ul className="mt-3 space-y-2">
              {data.insights.map((i, idx) => (
                <li key={`${i.kind}-${idx}`} className="text-sm text-slate-300">{i.detail}</li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
