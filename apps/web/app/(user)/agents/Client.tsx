"use client";

/*
 * Agent workforce — planner → writer → critic → editor, orchestrated with
 * LangGraph, with a self-evaluation loop and an eval report per run.
 * Uses only the shared Galaxy theme tokens (glass, galaxy-panel,
 * btn-primary, input, badges).
 *
 * OWNER-ONLY (owner decision Dec 7, 2026): rendered only when the server
 * page (page.tsx) verified the owner role. Non-owners are redirected
 * before this component ever mounts, and the API denies them (403).
 */

import { useEffect, useState } from "react";
import ShaderBackground from "@/components/ShaderBackground";
import WizardAvatar from "@/components/WizardAvatar";
import {
  agentRoles,
  agentRuns,
  runAgent,
  type AgentRun,
} from "@/lib/intelligence";

const DEPARTMENTS = ["story", "image", "music", "voice", "comic", "character", "world", "code", "learning", "business"];

export default function AgentsPageClient() {
  const [task, setTask] = useState("");
  const [department, setDepartment] = useState("story");
  const [running, setRunning] = useState(false);
  const [runs, setRuns] = useState<AgentRun[] | null>(null);
  const [roles, setRoles] = useState<{ role: string; description: string }[] | null>(null);
  const [selected, setSelected] = useState<AgentRun | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [backendDown, setBackendDown] = useState(false);

  useEffect(() => {
    agentRuns().then((r) => {
      if (r.live) setRuns(r.data ?? []);
      else setBackendDown(true);
    });
    agentRoles().then((r) => {
      if (r.live && r.data) setRoles(r.data.roles);
    });
  }, []);

  async function startRun() {
    if (!task.trim() || running) return;
    setRunning(true);
    setError(null);
    setSelected(null);
    const r = await runAgent(task.trim(), department, 3);
    setRunning(false);
    if (!r.live || !r.data) {
      setError(
        r.status === 403
          ? "Agent workforce is owner-only."
          : "The agent backend is not connected right now — check that the API is running and try again."
      );
      return;
    }
    setSelected(r.data);
    const refreshed = await agentRuns();
    if (refreshed.live) setRuns(refreshed.data ?? []);
  }

  return (
    <div className="relative mx-auto max-w-4xl px-4 py-8">
      <ShaderBackground variant="studio" className="rounded-3xl" />
      <div className="relative">
        <div className="flex items-start gap-4">
          <WizardAvatar size="lg" />
          <div>
            <h1 className="page-title">
              Agent workforce <span className="galaxy-heading">four minds, one job</span>
            </h1>
            <p className="page-sub">
              A planner, writer, critic and editor work your task in a loop — generating, scoring
              against acceptance criteria, and revising until it passes or runs out of attempts.
            </p>
          </div>
        </div>
        {backendDown && (
          <p className="badge badge-amber mt-4">
            Backend not connected — this page shows live results only when the API is reachable.
          </p>
        )}

        {roles && (
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {roles.map((r) => (
              <div key={r.role} className="glass p-4">
                <p className="font-semibold capitalize text-white">{r.role}</p>
                <p className="mt-1 text-sm text-slate-400">{r.description}</p>
              </div>
            ))}
          </div>
        )}

        <div className="glass-strong mt-6 p-5">
          <label className="label" htmlFor="agent-task">Task for the workforce</label>
          <textarea
            id="agent-task"
            className="input min-h-24"
            placeholder="e.g. Write the opening of a story about Gody, a lighthouse keeper on Mars"
            value={task}
            onChange={(e) => setTask(e.target.value)}
          />
          <div className="mt-3 flex flex-wrap gap-3">
            <select className="input max-w-48" value={department} onChange={(e) => setDepartment(e.target.value)}>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            <button className="btn-primary" onClick={startRun} disabled={running || !task.trim()}>
              {running ? "Agents working…" : "Run agents"}
            </button>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Owner-only workforce — unlimited runs. Results are gateway
            stubs until a real provider is connected.
          </p>
          {error && <p className="badge badge-red mt-3">{error}</p>}
        </div>

        {running && <div className="galaxy-skeleton mt-6 h-40 w-full" aria-label="Agents working" />}

        {selected && (
          <div className="galaxy-panel mt-6 p-5">
            <div className="flex flex-wrap items-center gap-3">
              <WizardAvatar size="md" />
              <h2 className="text-lg font-bold text-white">Best attempt</h2>
              <span className="badge badge-violet">score {selected.best_score ?? "—"} / 100</span>
              {selected.eval_report?.passed ? (
                <span className="badge badge-green">passed</span>
              ) : (
                <span className="badge badge-amber">below threshold — best attempt kept</span>
              )}
              {selected.eval_report?.stub && <span className="badge badge-amber">stub</span>}
            </div>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
              {selected.result?.draft}
            </p>
            <ol className="mt-4 space-y-2">
              {selected.steps.map((s) => (
                <li key={s.id} className="glass p-3">
                  <p className="text-sm">
                    <b className="capitalize text-slate-100">{s.role}</b>
                    {s.score !== null && s.score !== undefined && (
                      <span className="ml-2 text-xs text-slate-400">score {s.score}</span>
                    )}
                  </p>
                  <p className="mt-1 text-sm text-slate-400">{s.content.slice(0, 300)}{s.content.length > 300 ? "…" : ""}</p>
                </li>
              ))}
            </ol>
          </div>
        )}

        {runs && runs.length > 0 && (
          <div className="mt-8">
            <h2 className="text-lg font-bold text-white">Recent runs</h2>
            <div className="mt-3 space-y-3">
              {runs.map((r) => (
                <button
                  key={r.id}
                  className="glass block w-full p-4 text-left transition-colors hover:bg-white/5"
                  onClick={() => setSelected(r)}
                >
                  <p className="font-semibold text-white">{r.task.slice(0, 120)}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    {r.department} · {r.attempts} attempt(s) · score {r.best_score ?? "—"} ·{" "}
                    {r.created_at?.slice(0, 10)}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
