"use client";

/** Mining Center — miners, workers & hashrate (honest scaffolding, V4 §21.4). */

import Link from "next/link";
import { CycleControls, MinerForm, MinerTable, useMiners } from "@/components/CloudMineClient";
import TierGate from "@/components/TierGate";

export default function MiningPage() {
  const { miners, live, notice, add, remove } = useMiners();
  return (
    <TierGate feature="mining-center" featureName="Mining Center">
      <div className="space-y-6">
        <div>
          <h1 className="page-title">⛏️ Mining Center</h1>
          <p className="page-sub">Miners, workers &amp; hashrate — Creator plan</p>
        </div>
        <div className="rounded-xl border border-amber-400/30 bg-amber-400/[0.07] p-4">
          <p className="text-sm font-semibold text-amber-200">⚠️ No verified telemetry</p>
          <p className="mt-1 text-sm text-slate-400">
            No miner is online and no telemetry has been received from a verified source. Hashrate
            below is the manufacturer&apos;s nominal rating for registered hardware — not a measured
            figure. {live === null ? "Checking the CloudMine backend…" : live ? "CloudMine backend connected." : "CloudMine backend not connected — records below are local."}
          </p>
        </div>
        <MinerForm onAdd={add} live={live} />
        {notice && <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-sm text-amber-200">{notice}</p>}
        <MinerTable miners={miners} onRemove={remove} />
        <CycleControls />
        <div className="flex flex-wrap gap-3">
          <Link href="/cloudmine" className="btn-ghost min-h-[48px]">← CloudMine dashboard</Link>
          <Link href="/pool" className="btn-ghost min-h-[48px]">Mining Pool →</Link>
        </div>
      </div>
    </TierGate>
  );
}
