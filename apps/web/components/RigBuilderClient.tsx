"use client";

/**
 * Rig Builder — pure estimate calculator (V4 §21.8/§47.8).
 * Every output is a LABELLED estimate with its assumptions.
 * Hardware prices are historical planning examples, never live
 * stock or offers. No earnings are modelled here.
 */

import { useMemo, useState } from "react";
import { rigEstimate } from "@/lib/god";

export default function RigBuilderClient() {
  const [asicCount, setAsicCount] = useState(1);
  const [asicPrice, setAsicPrice] = useState(4200);
  const [hashrate, setHashrate] = useState(200);
  const [power, setPower] = useState(3550);
  const [electricity, setElectricity] = useState(10);
  const [cooling, setCooling] = useState(0);

  const est = useMemo(
    () => rigEstimate({ asicCount, asicPrice, asicHashrateThs: hashrate, asicPowerW: power, electricityCentsKwh: electricity, coolingMonthly: cooling }),
    [asicCount, asicPrice, hashrate, power, electricity, cooling]
  );

  const field = (label: string, value: number, set: (n: number) => void, suffix: string) => (
    <label className="block">
      <span className="text-sm font-semibold text-slate-300">{label}</span>
      <span className="mt-1 flex items-center gap-2">
        <input className="input min-h-[48px] w-full" type="number" min={0} value={value} onChange={(e) => set(Number(e.target.value) || 0)} aria-label={label} />
        <span className="text-xs text-slate-500">{suffix}</span>
      </span>
    </label>
  );

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-amber-400/30 bg-amber-400/[0.07] p-4">
        <p className="text-sm font-semibold text-amber-200">⚠️ Estimates only — not prices, not earnings</p>
        <p className="mt-1 text-sm text-slate-300">
          Everything below is an estimate from your own inputs. Hardware prices shown are historical
          planning examples (V4 §21.8), not live stock, not offers, and not a promise of availability.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="galaxy-panel space-y-4 p-5">
          <h2 className="text-lg font-bold text-white">Your rig (inputs)</h2>
          {field("ASIC units", asicCount, setAsicCount, "units")}
          {field("Price per ASIC (historical example)", asicPrice, setAsicPrice, "USD")}
          {field("Nominal hashrate per ASIC", hashrate, setHashrate, "TH/s")}
          {field("Power draw per ASIC", power, setPower, "W")}
          {field("Electricity price", electricity, setElectricity, "¢/kWh")}
          {field("Cooling / facility cost", cooling, setCooling, "USD/mo")}
          <p className="text-xs text-slate-500">Presets (historical examples only): S21-class ≈ $4,200 · T21-class ≈ $3,100 · GPU card ≈ $899 · CPU node ≈ $699 · 5,000 W PSU ≈ $399 · 360 mm liquid cooling ≈ $189.</p>
        </div>

        <div className="galaxy-panel space-y-3 p-5">
          <h2 className="text-lg font-bold text-white">Estimated results</h2>
          {[
            ["Total nominal hashrate (estimate)", `${est.totalHashrateThs.toLocaleString()} TH/s`],
            ["Total power draw (estimate)", `${est.totalPowerKw.toLocaleString()} kW`],
            ["Energy use (estimate)", `${est.dailyKwh.toLocaleString()} kWh/day`],
            ["Electricity cost (estimate)", `$${est.dailyElectricity.toLocaleString()}/day · $${est.monthlyElectricity.toLocaleString()}/mo`],
            ["Hardware budget (estimate)", `$${est.hardwareBudget.toLocaleString()}`],
            ["Cooling / facility (your assumption)", `$${cooling.toLocaleString()}/mo`],
          ].map(([label, value]) => (
            <div key={label} className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-black/30 p-3">
              <span className="text-sm text-slate-400">{label}</span>
              <span className="text-sm font-bold text-white">{value}</span>
            </div>
          ))}
          <p className="text-xs text-slate-500">No earnings, block rewards, pool payouts or conversion rates are modelled — this tool estimates cost only.</p>
        </div>
      </div>

      <section className="galaxy-panel p-5">
        <h2 className="text-lg font-bold text-white">Assumptions behind these estimates</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">
          {est.assumptions.map((a, i) => <li key={i}>{a}</li>)}
        </ul>
        <p className="mt-3 text-sm text-slate-400">
          Save a config by bookmarking this page — saved rig configs sync to the CloudMine backend
          once /cloudmine endpoints land.
        </p>
      </section>
    </div>
  );
}
