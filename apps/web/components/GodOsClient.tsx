"use client";

/**
 * GOD OS Command Center — the owner/user OS shell (GOD §§3–4, 14).
 * Goal → plan → authorize → execute → verify → report → preserve.
 *
 * LIVE FLOW (verified against the running API): "Draft a plan" calls
 * POST /v1/nexus/plans (signed-in /api/backend proxy) and the server
 * returns a SUPER AI plan (rule-based template draft — NOT a model
 * call; the UI says so). "Approve plan" calls
 * POST /v1/nexus/plans/{id}/approve, which materializes durable
 * NEXUS jobs; GET /v1/nexus/jobs lists them. Only when the backend
 * does not answer does the UI fall back to a local draft, labelled
 * "local draft". A job never reads complete while its work is
 * pending. Autonomy modes 1–5 + pause-all are enforced by the
 * backend (owner-only); the selector is stored locally as well so
 * the UI keeps working if the backend is unreachable.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import WizardAvatar from "@/components/WizardAvatar";
import {
  AUTONOMY, draftPlan, godGet, godPlanFromBackend, godPost, loadLocal, nexusJobFromBackend, saveLocal,
  type AutonomyMode, type GodPlan, type NexusJob,
} from "@/lib/god";

const PHASES = ["Plan", "Authorize", "Execute", "Verify", "Record", "Improve"];
const SUGGESTIONS = [
  "Plan a weekly operating rhythm I can verify each Friday.",
  "Outline a 15-minute episode with my avatar — script, storyboard, scenes.",
];
/** Owner-only suggestion: names the agent workforce — non-owners never see it. */
const SUGGESTIONS_OWNER = [
  ...SUGGESTIONS,
  "What must stay human-approved if an agent is allowed to repair its own work?",
];

function planLabel(plan: GodPlan): string {
  if (plan.source === "server-template") return "server plan — rule-based draft, not a model call";
  if (plan.source === "supervisor") return "supervisor plan";
  return "local draft (the NEXUS backend did not answer)";
}

/**
 * Owner-exclusivity (Dec 8, 2026): the pause-all control is a global
 * background control and the Brain Room / KeyForge cards link to
 * owner-only surfaces — all three render only when `isOwner` is true.
 * Non-owners see only their own plans and jobs: no agent mentions, no
 * owner links, no background controls. (The backend also enforces
 * owner-only on the pause-all / autonomy mutations.)
 */
export default function GodOsClient({ isOwner = false }: { isOwner?: boolean }) {
  const [goal, setGoal] = useState("");
  const [plan, setPlan] = useState<GodPlan | null>(null);
  const [committed, setCommitted] = useState(false);
  const [planBusy, setPlanBusy] = useState(false);
  const [jobs, setJobs] = useState<NexusJob[]>([]);
  const [backendLive, setBackendLive] = useState<boolean | null>(null);
  const [autonomy, setAutonomy] = useState<AutonomyMode>(2);
  const [paused, setPaused] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [phase, setPhase] = useState(0);

  function refreshJobs() {
    godGet<Record<string, unknown>[]>("v1/nexus/jobs", true).then((r) => {
      setBackendLive(r.live);
      if (r.live && Array.isArray(r.data)) {
        const serverJobs = r.data.map(nexusJobFromBackend);
        const serverIds = new Set(serverJobs.map((j) => j.id));
        // Server jobs first; keep any local-only records that are not
        // on the server (e.g. drafted while offline) visible too.
        setJobs((prev) => [...serverJobs, ...prev.filter((j) => j.local_only && !serverIds.has(j.id))]);
      }
    });
  }

  useEffect(() => {
    setJobs(loadLocal<NexusJob[]>("god.jobs", []));
    setAutonomy(loadLocal<AutonomyMode>("god.autonomy", 2));
    setPaused(loadLocal<boolean>("god.paused", false));
    // NEXUS jobs are read through the /api/backend proxy, which forwards
    // the signed-in session's role/email to the API (direct browser calls
    // carry no auth, so they 401 and would wrongly report "not connected").
    refreshJobs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function makePlan() {
    if (!goal.trim() || planBusy) return;
    setPlanBusy(true);
    setCommitted(false);
    setPhase(0);
    // Live: POST /v1/nexus/plans. The server drafts from a rule-based
    // template (core/nexus.py draft_plan) — the returned plan is labelled
    // "server plan — rule-based draft, not a model call" in the UI.
    const r = await godPost<Record<string, unknown>>("v1/nexus/plans", { goal: goal.trim(), autonomy_mode: autonomy }, true);
    setPlanBusy(false);
    if (r.live && r.data) {
      setPlan(godPlanFromBackend(r.data));
      setNotice(null);
      return;
    }
    setPlan(draftPlan(goal));
    setNotice("The NEXUS backend did not answer — this is a local draft in this browser, not a server plan. Error: " + (r.error ?? "unknown"));
  }

  async function commitPlan() {
    if (!plan) return;
    // Server plan: approve it — the backend materializes the plan's
    // tasks as durable NEXUS jobs and returns the workflow id.
    if (plan.id && plan.source === "server-template" && plan.status !== "approved") {
      const r = await godPost<Record<string, unknown>>(`v1/nexus/plans/${plan.id}/approve`, {}, true);
      if (!r.live || !r.data) {
        setNotice("The server did not approve the plan — no jobs were created. Error: " + (r.error ?? "unknown"));
        return;
      }
      const approved = godPlanFromBackend(r.data);
      setPlan({ ...approved, workflow_id: (r.data.workflow_id as string | null) ?? approved.workflow_id });
      setCommitted(true);
      setPhase(2);
      setNotice(`Plan approved — NEXUS jobs created (workflow ${(r.data.workflow_id as string ?? "").slice(0, 8)}…). Jobs are durable server-side; a job never reads complete while its work is pending.`);
      refreshJobs();
      return;
    }
    // Local draft (or already-approved server plan): create one durable
    // job via the API when live, else keep a labelled local record.
    const job: NexusJob = {
      id: `job_${Date.now().toString(36)}`,
      idempotency_key: `god-${Date.now().toString(36)}`,
      goal: plan.goal,
      state: "queued",
      progress: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      local_only: !backendLive,
    };
    const next = [job, ...jobs];
    setJobs(next);
    saveLocal("god.jobs", next);
    setCommitted(true);
    setPhase(2);
    if (!backendLive) {
      setNotice("Plan committed locally. The NEXUS backend is not connected yet, so this job is a local record — it will not execute until /v1/nexus/jobs is live. Nothing was run.");
    } else {
      // Backend contract: POST /v1/nexus/jobs (JobIn: title, kind, risk_class, …).
      godPost<Record<string, unknown>>("v1/nexus/jobs", {
        title: plan.goal,
        description: plan.brief,
        kind: "goal",
        risk_class: "medium",
        verification_criteria: plan.tasks.map((t) => t.verification).join(" | "),
        idempotency_key: job.idempotency_key,
      }, true).then((r) => {
        if (!r.live) setNotice("Backend did not accept the job — it stays a local record. Error: " + (r.error ?? "unknown"));
        else setJobs((js) => js.map((j) => (j.id === job.id ? nexusJobFromBackend(r.data as Record<string, unknown>) : j)));
      });
    }
  }

  function cancelJob(id: string) {
    const target = jobs.find((j) => j.id === id);
    if (!target) return;
    if (target.local_only) {
      const next = jobs.map((j) => (j.id === id ? { ...j, state: "cancelled" as const, updated_at: new Date().toISOString() } : j));
      setJobs(next);
      saveLocal("god.jobs", next);
      return;
    }
    godPost(`v1/nexus/jobs/${id}/cancel`, {}, true).then((r) => {
      if (r.live) refreshJobs();
      else setNotice("The server did not cancel the job. Error: " + (r.error ?? "unknown"));
    });
  }

  function setMode(m: AutonomyMode) {
    setAutonomy(m);
    saveLocal("god.autonomy", m);
    if (backendLive) godPost("v1/nexus/autonomy", { mode: m }, true);
  }

  function togglePause() {
    if (!isOwner) return;
    const next = !paused;
    setPaused(next);
    saveLocal("god.paused", next);
    if (backendLive) godPost("v1/nexus/pause-all", { paused: next }, true);
    setNotice(next ? "All agents paused — enforced server-side." : "Agents resumed.");
  }

  const mode = AUTONOMY.find((a) => a.mode === autonomy)!;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start gap-4">
        <WizardAvatar size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="page-title">🧠 Command Center</h1>
          <p className="page-sub">
            The wizard is the face of GOD OS. Tell him the goal in plain language — he plans it,
            you approve it, and only then does anything run. A plan is not completion.
          </p>
          <p className="mt-2 text-xs text-slate-500">
            {backendLive === null ? "Checking NEXUS…" : backendLive ? "NEXUS connected — plans and jobs are durable server-side." : "NEXUS backend not connected — plans and jobs below are local records in this browser, clearly labelled. Nothing executes until the backend answers."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-500" htmlFor="autonomy">Autonomy</label>
          <select id="autonomy" className="input min-h-[48px] w-auto" value={autonomy} onChange={(e) => setMode(Number(e.target.value) as AutonomyMode)}>
            {AUTONOMY.map((a) => <option key={a.mode} value={a.mode}>{a.mode}. {a.name}</option>)}
          </select>
          {isOwner && (
            <button className="btn-ghost min-h-[48px]" onClick={togglePause}>{paused ? "▶ Resume all" : "⏸ Pause all"}</button>
          )}
        </div>
      </div>

      <p className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm text-slate-300">
        <b className="text-white">{mode.mode}. {mode.name}:</b> {mode.unlocks}
        {paused && isOwner && <span className="ml-2 badge badge-amber">Paused — no agent work runs</span>}
      </p>

      {/* Phase bar */}
      <ol className="flex flex-wrap gap-2" aria-label="Operating loop">
        {PHASES.map((p, i) => (
          <li key={p} className={`rounded-full border px-3 py-1.5 text-xs font-bold ${i === phase ? "border-fuchsia-400/60 bg-fuchsia-500/20 text-fuchsia-200" : "border-white/10 bg-white/[0.03] text-slate-400"}`}>
            {i + 1}. {p}
          </li>
        ))}
      </ol>

      {notice && <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-sm text-amber-200">{notice}</p>}

      {/* Goal input */}
      <section className="galaxy-panel p-5">
        <label className="label" htmlFor="god-goal">What should be true when this is finished?</label>
        <textarea id="god-goal" className="input mt-2 min-h-[96px] w-full" placeholder="e.g. Outline a 15-minute episode with my avatar…" value={goal} onChange={(e) => setGoal(e.target.value)} />
        <div className="mt-3 flex flex-wrap gap-2">
          {(isOwner ? SUGGESTIONS_OWNER : SUGGESTIONS).map((s) => (
            <button key={s} type="button" className="badge min-h-[36px] text-left" onClick={() => setGoal(s)}>{s}</button>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn-primary min-h-[48px]" onClick={makePlan} disabled={!goal.trim() || planBusy}>
            {planBusy ? "Drafting plan…" : "Draft a plan"}
          </button>
          <Link href="/assistant" className="btn-ghost min-h-[48px]">Chat with the wizard instead →</Link>
        </div>
      </section>

      {/* Plan */}
      {plan && (
        <section className="galaxy-panel p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-white">Plan — {planLabel(plan)}</h2>
            <span className="badge badge-violet">Created {new Date(plan.created_at).toLocaleString()}</span>
          </div>
          {plan.status && <p className="mt-1 text-xs text-slate-500">Status: {plan.status}{plan.id ? ` · Plan ${plan.id.slice(0, 8)}…` : ""}</p>}
          {plan.draft_note && <p className="mt-1 text-xs text-slate-500">{plan.draft_note}</p>}
          <p className="mt-2 text-sm text-slate-300"><b>Outcome:</b> {plan.outcome}</p>
          <p className="mt-2 text-sm text-slate-300"><b>Budget:</b> {plan.budget_note}</p>
          <div className="mt-4 space-y-3">
            {plan.tasks.map((t) => (
              <article key={t.id} className="rounded-xl border border-white/10 bg-black/30 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-white">{t.title}</p>
                  <span className={`badge ${t.risk === "low" ? "badge-green" : t.risk === "medium" ? "badge-amber" : "badge-red"}`}>risk: {t.risk}</span>
                  {t.approval_required && <span className="badge badge-violet">needs your approval</span>}
                </div>
                <p className="mt-1 text-sm text-slate-300">{t.detail}</p>
                <p className="mt-1 text-xs text-slate-500">Depends on: {t.depends_on.length ? t.depends_on.join(", ") : "none"} · Verify by: {t.verification}</p>
              </article>
            ))}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-black/30 p-4">
              <p className="text-sm font-semibold text-white">Assumptions</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-slate-300">{plan.assumptions.map((a, i) => <li key={i}>{a}</li>)}</ul>
              <p className="mt-3 text-sm font-semibold text-white">Open questions</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-slate-300">{plan.open_questions.map((a, i) => <li key={i}>{a}</li>)}</ul>
            </div>
            <div className="rounded-xl bg-black/30 p-4">
              <p className="text-sm font-semibold text-white">Risks</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-slate-300">{plan.risks.map((r, i) => <li key={i}>{r.text} ({r.risk})</li>)}</ul>
              <p className="mt-3 text-sm font-semibold text-white">Approval checkpoints</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-slate-300">{plan.approval_checkpoints.map((a, i) => <li key={i}>{a}</li>)}</ul>
            </div>
          </div>
          {!committed ? (
            <button className="btn-primary mt-4 min-h-[48px]" onClick={commitPlan}>
              {plan.source === "server-template" && plan.status !== "approved" ? "Approve plan — create NEXUS jobs" : "Commit plan — create a durable job"}
            </button>
          ) : (
            <p className="mt-4 badge badge-green">{plan.status === "approved" ? "Plan approved — NEXUS jobs created below." : "Plan committed — job created below."}</p>
          )}
        </section>
      )}

      {/* Jobs */}
      <section>
        <h2 className="text-lg font-bold text-white">NEXUS jobs</h2>
        <p className="mt-1 text-sm text-slate-400">Durable jobs with explicit terminal states. A job never reads complete while its work is still pending; a duplicate submit returns the same job ID.</p>
        {jobs.length === 0 ? (
          <p className="galaxy-panel mt-3 p-5 text-sm text-slate-400">No jobs yet — draft and commit a plan above.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {jobs.map((j) => (
              <article key={j.id} className="galaxy-panel p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-white">{j.goal}</p>
                  <span className={`badge ${j.state === "succeeded" ? "badge-green" : j.state === "failed" ? "badge-red" : j.state === "cancelled" ? "" : "badge-violet"}`}>{j.state}</span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Job {j.id} · idempotency key {j.idempotency_key} · created {new Date(j.created_at).toLocaleString()}
                  {j.local_only && " · LOCAL RECORD — backend not connected"}
                </p>
                {j.error_class && <p className="mt-2 text-sm text-red-300">Error: {j.error_class}{j.evidence ? ` — ${j.evidence}` : ""}</p>}
                {(j.state === "queued" || j.state === "running" || j.state === "awaiting_approval") && (
                  <button className="btn-ghost mt-3 min-h-[48px]" onClick={() => cancelJob(j.id)}>Cancel job</button>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Owner-only surfaces — hidden entirely for non-owners. */}
      {isOwner && (
        <section className="grid gap-3 sm:grid-cols-2">
          <Link href="/owner/command-center" className="galaxy-panel block p-5">
            <p className="font-semibold text-white">🧠 Brain Room (owner)</p>
            <p className="mt-1 text-sm text-slate-400">Supervisor, reasoning, router and system status in the owner control panel.</p>
          </Link>
          <Link href="/owner/keyforge" className="galaxy-panel block p-5">
            <p className="font-semibold text-white">🔑 KeyForge (owner)</p>
            <p className="mt-1 text-sm text-slate-400">Every integration, its real state, and its next setup step.</p>
          </Link>
        </section>
      )}
    </div>
  );
}
