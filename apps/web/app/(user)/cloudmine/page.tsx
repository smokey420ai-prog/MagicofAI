"use client";

/**
 * CloudMine dashboard — honest scaffolding (V4 §§13, 21, 47).
 * Correct status: the CloudMine tables (miner_telemetry,
 * pool_servers, pool_sessions, wallets) exist in the database, but
 * live mining is NOT connected — there is no pool endpoint, no
 * verified telemetry, and no hardware online. This page shows
 * registered miners (durable backend records when the CloudMine
 * backend answers, local records only while it is unreachable),
 * telemetry labelled with source + freshness, and the reward
 * accounting structure. No fake hashrate, earnings or payouts.
 */

import Link from "next/link";
import { CycleControls, LedgerStructure, MinerForm, MinerTable, useMiners } from "@/components/CloudMineClient";
import TierGate from "@/components/TierGate";
import { useIsOwner } from "@/lib/useIsOwner";

export default function CloudMinePage() {
  const { miners, live, notice, add, remove } = useMiners();
  // Owner-exclusivity (Dec 8, 2026): the KeyForge link is owner-only —
  // non-owners never see the link (or any owner surface).
  const isOwner = useIsOwner();
  return (
    <TierGate feature="cloudmine" featureName="CloudMine dashboard">
      <div className="space-y-6">
        <div>
          <h1 className="page-title">⛏️ CloudMine</h1>
          <p className="page-sub">Your mining dashboard — Creator plan</p>
        </div>

        <div className="rounded-xl border border-amber-400/30 bg-amber-400/[0.07] p-4">
          <p className="text-sm font-semibold text-amber-200">⚠️ Live mining not connected</p>
          <p className="mt-1 text-sm text-slate-300">
            The CloudMine tables exist in the database, but no pool endpoint is connected and no
            hardware is online — so there is no verified telemetry, no hashrate and no rewards to
            show. A pool URL or a saved credential would not prove a miner is active; only accepted
            pool shares do. {live === null ? "Checking the CloudMine backend…" : live ? "CloudMine backend connected." : "CloudMine backend not connected — miners below are local records in this browser."}
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {[
            ["Registered miners", String(miners.length), "Local records — registration is not proof of hashing."],
            ["Verified telemetry", "None received", "Source: none · freshness: n/a"],
            ["Confirmed rewards (BTC)", "None verified", "BTC and USDT are separate ledger assets."],
          ].map(([label, value, note]) => (
            <div key={label} className="galaxy-panel p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
              <p className="mt-2 text-lg font-bold text-white">{value}</p>
              <p className="mt-1 text-xs text-slate-500">{note}</p>
            </div>
          ))}
        </div>

        <MinerForm onAdd={add} live={live} />
        {notice && <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-sm text-amber-200">{notice}</p>}
        <MinerTable miners={miners} onRemove={remove} />
        <CycleControls />
        <LedgerStructure />

        <div className="flex flex-wrap gap-3">
          <Link href="/mining" className="btn-ghost min-h-[48px]">Mining Center →</Link>
          <Link href="/pool" className="btn-ghost min-h-[48px]">Mining Pool →</Link>
          <Link href="/rig-builder" className="btn-ghost min-h-[48px]">Rig Builder →</Link>
          {isOwner && <Link href="/owner/keyforge" className="btn-ghost min-h-[48px]">KeyForge (owner) →</Link>}
        </div>
      </div>
    </TierGate>
  );
}
