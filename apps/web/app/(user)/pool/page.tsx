"use client";

/**
 * Mining Pool — pool sessions, shares & rewards (V4 §21.5/§47.4).
 * A configured pool URL is not proof of a working pool connection.
 * Braiins endpoints are external reference strings — revalidate
 * before use. No shares, no rewards, no payouts are shown, because
 * none have been verified.
 */

import Link from "next/link";
import TierGate from "@/components/TierGate";
import { useIsOwner } from "@/lib/useIsOwner";

export default function PoolPage() {
  // Owner-exclusivity (Dec 8, 2026): the KeyForge link is owner-only —
  // non-owners never see the link (or any owner surface).
  const isOwner = useIsOwner();
  return (
    <TierGate feature="mining-pool" featureName="Mining Pool">
      <div className="space-y-6">
        <div>
          <h1 className="page-title">🏊 Mining Pool</h1>
          <p className="page-sub">Pool sessions, shares &amp; rewards — Creator plan</p>
        </div>
        <div className="rounded-xl border border-amber-400/30 bg-amber-400/[0.07] p-4">
          <p className="text-sm font-semibold text-amber-200">⚠️ No pool connection</p>
          <p className="mt-1 text-sm text-slate-300">
            No pool endpoint is connected and no shares have been validated, so there are no pool
            sessions, share records or rewards to display. A pool URL or a saved credential does
            not prove a miner is active — only accepted shares corroborated by pool records do.
          </p>
        </div>
        <section className="galaxy-panel p-5">
          <h2 className="text-lg font-bold text-white">Pool reference</h2>
          <p className="mt-1 text-sm text-slate-300">
            Reference endpoints from the blueprint (external strings, not a live connection —
            revalidate before any use): <code className="text-fuchsia-300">stratum+tcp://stratum.braiins.com:3333</code> and{" "}
            <code className="text-fuchsia-300">stratum+tcp://stratum.braiins.com:443</code>. Connecting a pool
            needs pool credentials, configured and tested with a real call.
          </p>
          <p className="mt-2 text-sm text-slate-300">
            Long-term own-pool design (Stratum server, job manager, share validation, miner auth,
            worker registry, block-template service, Bitcoin node, difficulty management, reward
            accounting, payout processor, monitoring, failover) is Phase 9 work — not built.
          </p>
        </section>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            ["Pool sessions", "None", "No sessions recorded."],
            ["Shares (accepted / rejected / stale)", "0 / 0 / 0", "Shares are validated before any reward is credited."],
            ["Pool rewards (reconciled)", "None", "Rewards reconcile to reward batches before allocation."],
          ].map(([label, value, note]) => (
            <div key={label} className="galaxy-panel p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
              <p className="mt-2 text-lg font-bold text-white">{value}</p>
              <p className="mt-1 text-xs text-slate-500">{note}</p>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/cloudmine" className="btn-ghost min-h-[48px]">← CloudMine dashboard</Link>
          <Link href="/mining" className="btn-ghost min-h-[48px]">Mining Center →</Link>
          {isOwner && <Link href="/owner/keyforge" className="btn-ghost min-h-[48px]">Connect a pool via KeyForge (owner) →</Link>}
        </div>
      </div>
    </TierGate>
  );
}
