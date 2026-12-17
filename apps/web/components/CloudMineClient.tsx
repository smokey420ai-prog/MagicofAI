"use client";

/**
 * CloudMine dashboard / Mining Center / Pool — honest scaffolding
 * (V4 §§13, 21, 47; delta §4 truthfulness rules).
 *
 * - Registration ≠ online ≠ hashing. A miner is "registered" until
 *   accepted pool shares prove otherwise.
 * - No fake hashrate, earnings, balances or payouts. Telemetry is
 *   labelled with source + freshness; empty states say so.
 * - BTC and USDT are separate ledger assets; ASICs mine BTC only.
 * - The 12-hour cycle is a durable-job status/schedule only — it
 *   starts/stops no hardware (no tested, authorized adapter exists).
 * - Mining plan prices ($129–$3,999) are planning examples, not
 *   prices — they are never shown as offers.
 */

import { useEffect, useState } from "react";
import {
  godGet, godPost, loadLocal, minerFromBackend, saveLocal, type MinerRecord,
} from "@/lib/god";

export function useMiners() {
  const [miners, setMiners] = useState<MinerRecord[]>([]);
  const [live, setLive] = useState<boolean | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    setMiners(loadLocal<MinerRecord[]>("cloudmine.miners", []));
    // Backend contract: GET /v1/cloudmine/miners (rows carry
    // worker_identity, nominal_hashrate_ths, status, …). Read through
    // the /api/backend proxy — direct browser calls carry no auth.
    godGet<Record<string, unknown>[]>("v1/cloudmine/miners", true).then((r) => {
      setLive(r.live);
      if (r.live && Array.isArray(r.data)) setMiners(r.data.map(minerFromBackend));
    });
  }, []);
  function add(m: Omit<MinerRecord, "id" | "registered_at" | "state">) {
    if (live) {
      // Backend contract: POST /v1/cloudmine/miners (MinerIn).
      // Owner-only server-side: a non-owner gets 403, which we report
      // instead of silently dropping the registration or faking it.
      godPost<Record<string, unknown>>("v1/cloudmine/miners", {
        manufacturer: m.manufacturer, model: m.model, serial: m.serial,
        worker_identity: m.worker, nominal_hashrate_ths: m.nominal_hashrate_ths,
        power_watts: m.power_watts, pool_endpoint: m.pool_endpoint || null,
      }, true).then((r) => {
        if (r.live && r.data) setMiners((ms) => [minerFromBackend(r.data as Record<string, unknown>), ...ms]);
        else setNotice(r.status === 403 ? "Only the owner can register miners — your registration was not saved." : `Miner registration failed (${r.error ?? "backend error"}). Nothing was saved.`);
      });
      return;
    }
    const rec: MinerRecord = { ...m, id: `miner_${Date.now().toString(36)}`, registered_at: new Date().toISOString(), state: "registered" };
    const next = [...miners, rec];
    setMiners(next);
    saveLocal("cloudmine.miners", next);
  }
  function remove(id: string) {
    const next = miners.filter((m) => m.id !== id);
    setMiners(next);
    saveLocal("cloudmine.miners", next);
  }
  return { miners, live, notice, add, remove };
}

export function MinerForm({ onAdd, live }: { onAdd: (m: Omit<MinerRecord, "id" | "registered_at" | "state">) => void; live?: boolean | null }) {
  const [manufacturer, setManufacturer] = useState("");
  const [model, setModel] = useState("");
  const [serial, setSerial] = useState("");
  const [worker, setWorker] = useState("");
  const [hashrate, setHashrate] = useState("110");
  const [power, setPower] = useState("3250");
  const [pool, setPool] = useState("");
  return (
    <form
      className="galaxy-panel space-y-3 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!manufacturer.trim() || !model.trim() || !serial.trim()) return;
        onAdd({ manufacturer: manufacturer.trim(), model: model.trim(), serial: serial.trim(), worker: worker.trim() || "worker-01", nominal_hashrate_ths: Number(hashrate) || 0, power_watts: Number(power) || 0, pool_endpoint: pool.trim() });
        setManufacturer(""); setModel(""); setSerial(""); setWorker(""); setPool("");
      }}
    >
      <p className="font-semibold text-white">Register a miner</p>
      <p className="text-sm text-slate-400">Registration records the hardware. It does <b className="text-slate-200">not</b> mean the miner is online or hashing — only accepted pool shares prove that.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <input className="input min-h-[48px]" placeholder="Manufacturer (e.g. Bitmain)" value={manufacturer} onChange={(e) => setManufacturer(e.target.value)} aria-label="Manufacturer" />
        <input className="input min-h-[48px]" placeholder="Model (e.g. Antminer S21)" value={model} onChange={(e) => setModel(e.target.value)} aria-label="Model" />
        <input className="input min-h-[48px]" placeholder="Serial number" value={serial} onChange={(e) => setSerial(e.target.value)} aria-label="Serial number" />
        <input className="input min-h-[48px]" placeholder="Worker identity (e.g. worker-01)" value={worker} onChange={(e) => setWorker(e.target.value)} aria-label="Worker identity" />
        <input className="input min-h-[48px]" type="number" min={0} placeholder="Nominal hashrate (TH/s)" value={hashrate} onChange={(e) => setHashrate(e.target.value)} aria-label="Nominal hashrate TH/s" />
        <input className="input min-h-[48px]" type="number" min={0} placeholder="Power rating (W)" value={power} onChange={(e) => setPower(e.target.value)} aria-label="Power rating watts" />
        <input className="input min-h-[48px] sm:col-span-2" placeholder="Pool endpoint (e.g. stratum+tcp://…:3333) — a URL is not proof of a connection" value={pool} onChange={(e) => setPool(e.target.value)} aria-label="Pool endpoint" />
      </div>
      <button className="btn-primary min-h-[48px]" type="submit" disabled={!manufacturer.trim() || !model.trim() || !serial.trim()}>{live ? "Register miner" : "Register miner (local record)"}</button>
    </form>
  );
}

export function MinerTable({ miners, onRemove }: { miners: MinerRecord[]; onRemove: (id: string) => void }) {
  if (miners.length === 0) {
    return <p className="galaxy-panel p-5 text-sm text-slate-400">No miners registered. Register one above — or wait for the CloudMine backend, which will list the miners it knows about.</p>;
  }
  return (
    <div className="space-y-3">
      {miners.map((m) => (
        <article key={m.id} className="galaxy-panel p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-white">{m.manufacturer} {m.model} <span className="text-sm font-normal text-slate-400">· {m.serial} · worker {m.worker}</span></p>
            <span className="badge badge-amber">Registered — not verified online</span>
          </div>
          <p className="mt-1 text-sm text-slate-300">Nominal hashrate {m.nominal_hashrate_ths} TH/s (manufacturer rating, not measured) · Power {m.power_watts} W · Pool: {m.pool_endpoint || "none configured"}</p>
          <p className="mt-1 text-xs text-slate-500">Registered {new Date(m.registered_at).toLocaleString()} · Telemetry: none received — source: none · freshness: n/a</p>
          <button className="btn-ghost btn-sm mt-3 min-h-[48px]" onClick={() => onRemove(m.id)}>Remove local record</button>
        </article>
      ))}
    </div>
  );
}

/** 12-hour cycle controls — durable-job status only, no hardware control. */
export function CycleControls() {
  const [cycles, setCycles] = useState<{ id: string; started_at: string; state: string }[]>([]);
  const [live, setLive] = useState<boolean | null>(null);
  useEffect(() => {
    setCycles(loadLocal("cloudmine.cycles", []));
    // Backend contract: GET /v1/cloudmine/cycles (via the proxy — see useMiners).
    godGet<{ id: string; created_at?: string; status?: string }[]>("v1/cloudmine/cycles", true).then((r) => {
      setLive(r.live);
      if (r.live && Array.isArray(r.data)) {
        setCycles(r.data.map((c) => ({ id: String(c.id), started_at: String(c.created_at ?? new Date().toISOString()), state: `${c.status ?? "scheduled"} — no hardware control` })));
      }
    });
  }, []);
  function schedule() {
    if (live) {
      // Backend contract: POST /v1/cloudmine/cycles {duration_hours, auto_restart}
      // (owner-only; creates a durable NEXUS job — schedules only, no hardware control).
      godPost<{ id: string; status?: string }>("v1/cloudmine/cycles", { duration_hours: 12, auto_restart: false }, true).then((r) => {
        if (r.live && r.data) setCycles((cs) => [{ id: String(r.data!.id), started_at: new Date().toISOString(), state: `${r.data!.status ?? "scheduled"} — no hardware control` }, ...cs]);
      });
      return;
    }
    const c = { id: `cycle_${Date.now().toString(36)}`, started_at: new Date().toISOString(), state: "scheduled — no hardware control" };
    const next = [c, ...cycles];
    setCycles(next);
    saveLocal("cloudmine.cycles", next);
  }
  return (
    <section className="galaxy-panel p-5">
      <h2 className="text-lg font-bold text-white">⏱ 12-hour mining cycle</h2>
      <p className="mt-1 text-sm text-slate-400">
        Default 12-hour cycle, configurable duration, countdown, schedule and start/stop history.
        This scheduler is a <b className="text-slate-200">durable-job status record only</b> — a scheduler alone
        starts or stops no real miner. Remote control needs a tested, authorized hardware adapter,
        explicit approval, an emergency stop and a maintenance lockout. None of those exist yet.
      </p>
      <p className="mt-2 text-xs text-slate-500">{live === null ? "Checking cycle backend…" : live ? "Cycle backend connected." : "Cycle backend not connected — schedules below are local records."}</p>
      <button className="btn-primary mt-3 min-h-[48px]" onClick={schedule}>Schedule a 12-hour cycle (record only)</button>
      {cycles.length > 0 && (
        <ul className="mt-3 space-y-2">
          {cycles.map((c) => (
            <li key={c.id} className="rounded-xl bg-black/30 p-3 text-sm text-slate-300">
              {c.id} · {new Date(c.started_at).toLocaleString()} · {c.state}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Reward / ledger accounting structure — separate assets, no invented figures. */
export function LedgerStructure() {
  return (
    <section className="galaxy-panel p-5">
      <h2 className="text-lg font-bold text-white">Reward &amp; ledger accounting</h2>
      <p className="mt-1 text-sm text-slate-400">
        BTC and USDT are <b className="text-slate-200">separate ledger assets</b>. SHA-256 ASICs mine BTC only;
        USDT appears only as a reporting / payout denomination via an authorized conversion route.
        Customer balances, company balances, unconfirmed rewards and pending settlements are kept apart —
        never one combined number.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {[
          ["Customer balances (BTC)", "No verified rewards yet — nothing is credited until pool reward records are reconciled."],
          ["Company balances (BTC)", "No verified rewards yet."],
          ["Unconfirmed rewards", "No pool reward records received. Simulated rewards are never credited as real funds."],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl bg-black/30 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
            <p className="mt-2 text-sm text-slate-300">{value}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-slate-500">
        Payouts: a withdrawal request is not a payout, and a payout is not complete until the provider
        confirms settlement. No payout endpoint exists yet — requests are recorded, never marked paid.
      </p>
    </section>
  );
}
