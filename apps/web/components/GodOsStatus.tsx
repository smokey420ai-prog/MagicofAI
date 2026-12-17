"use client";

/**
 * GOD OS status for the owner control panel (delta §6 items 1–7).
 * One section, four panels:
 *  - GOD OS / NEXUS: autonomy mode, pause-all, live job counts.
 *  - KeyForge health: integration states from /keyforge (owner proxy).
 *  - Self-Repair incidents: from /self-repair/incidents.
 *  - Evolution queue: ONE queue — the R&D proposals queue
 *    (RdPanel). Scores (1–5, eight dimensions) arrive with the
 *    backend's evolution scoring; until then the queue is shown
 *    as unscored.
 * Every panel degrades to "backend not connected" honestly.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import { AUTONOMY, capabilityFromBackend, godGet, loadLocal, nexusJobFromBackend, type AutonomyMode, type NexusJob } from "@/lib/god";

interface Incident { id: string; title?: string; severity?: string; status?: string; risk_class?: string; }

export default function GodOsStatus() {
  const [autonomy, setAutonomy] = useState<AutonomyMode>(2);
  const [paused, setPaused] = useState(false);
  const [jobs, setJobs] = useState<NexusJob[]>([]);
  const [nexusLive, setNexusLive] = useState<boolean | null>(null);
  const [keyforgeLive, setKeyforgeLive] = useState<boolean | null>(null);
  const [keyforgeSummary, setKeyforgeSummary] = useState<string | null>(null);
  const [incidents, setIncidents] = useState<Incident[] | null>(null);
  const [incidentsLive, setIncidentsLive] = useState<boolean | null>(null);

  useEffect(() => {
    setAutonomy(loadLocal<AutonomyMode>("god.autonomy", 2));
    setPaused(loadLocal<boolean>("god.paused", false));
    setJobs(loadLocal<NexusJob[]>("god.jobs", []));
    godGet<Record<string, unknown>[]>("v1/nexus/jobs", true).then((r) => {
      setNexusLive(r.live);
      if (r.live && Array.isArray(r.data)) setJobs(r.data.map(nexusJobFromBackend));
    });
    godGet<{ capability_state?: string }[]>("v1/keyforge/integrations", true).then((r) => {
      setKeyforgeLive(r.live);
      if (r.live && Array.isArray(r.data)) {
        const states = r.data.map((x) => capabilityFromBackend(x.capability_state));
        const available = states.filter((s) => s === "available").length;
        setKeyforgeSummary(`${r.data.length} integrations · ${available} available (tested) · ${states.filter((s) => s === "needs-setup").length} need setup`);
      }
    });
    godGet<Incident[]>("v1/self-repair/incidents", true).then((r) => {
      setIncidentsLive(r.live);
      if (r.live && Array.isArray(r.data)) setIncidents(r.data);
    });
  }, []);

  const activeJobs = jobs.filter((j) => j.state === "queued" || j.state === "running" || j.state === "awaiting_approval").length;
  const mode = AUTONOMY.find((a) => a.mode === autonomy)!;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Card>
        <p className="font-semibold text-white">🧠 GOD OS / NEXUS</p>
        <p className="mt-1 text-sm text-slate-400">
          Autonomy <b className="text-slate-200">{mode.mode}. {mode.name}</b> — {mode.unlocks}
          {paused && <span className="badge badge-amber ml-2">Paused</span>}
        </p>
        <p className="mt-2 text-sm text-slate-400">
          Jobs: {jobs.length} total · {activeJobs} active · {jobs.filter((j) => j.state === "failed").length} failed.
          {nexusLive === null ? " Checking NEXUS…" : nexusLive ? " NEXUS connected." : " NEXUS backend not connected — jobs are local records."}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/command-center" className="btn-sm rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-sm font-medium text-slate-200 hover:bg-white/10">Open Command Center →</Link>
        </div>
      </Card>

      <Card>
        <p className="font-semibold text-white">🔑 KeyForge health</p>
        <p className="mt-1 text-sm text-slate-400">
          {keyforgeLive === null ? "Checking KeyForge…" : keyforgeLive ? keyforgeSummary ?? "Connected." : "KeyForge backend not connected — health states are the documented catalog defaults on the KeyForge page."}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/owner/keyforge" className="btn-sm rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-sm font-medium text-slate-200 hover:bg-white/10">Open KeyForge →</Link>
        </div>
      </Card>

      <Card>
        <p className="font-semibold text-white">🩺 Self-Repair incidents</p>
        <p className="mt-1 text-sm text-slate-400">
          {incidentsLive === null ? "Checking the Self-Repair backend…" : incidentsLive
            ? incidents && incidents.length > 0
              ? `${incidents.length} open incident(s). High/Critical repairs always need your explicit approval.`
              : "No open incidents."
            : "Self-Repair backend not connected — no incidents can be detected yet. Risk classes: Low / Medium may auto-apply inside the pre-approval window when tests pass; High / Critical always need explicit approval."}
        </p>
        {incidentsLive && incidents && incidents.length > 0 && (
          <ul className="mt-2 space-y-1">
            {incidents.slice(0, 5).map((i) => (
              <li key={i.id} className="text-sm text-slate-300">{i.title ?? i.id} · {i.risk_class ?? i.severity ?? "?"} · {i.status ?? "open"}</li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <p className="font-semibold text-white">🧬 Evolution queue — one queue</p>
        <p className="mt-1 text-sm text-slate-400">
          There is one improvement queue: the R&amp;D proposals below (Research &amp; upgrades).
          Evolution scoring (1–5 on user value, reliability, security, performance, cost savings,
          urgency, implementation effort, regression risk — with explained scores) arrives with the
          backend; high-risk proposals never auto-apply on projected benefit alone. Until then the
          queue is shown unscored.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/owner/upgrades" className="btn-sm rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-sm font-medium text-slate-200 hover:bg-white/10">Open the queue →</Link>
        </div>
      </Card>
    </div>
  );
}
