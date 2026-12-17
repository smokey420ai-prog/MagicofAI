"use client";

/*
 * Proof pipeline — story → character sheet → image → saved project.
 * Each step runs through the model gateway (real when providers are
 * connected, labelled stub otherwise) and must pass its acceptance gate.
 * Uses only the shared Galaxy theme tokens (glass, galaxy-panel,
 * btn-primary, input, badges) — no local theme of its own.
 */

import { useEffect, useState } from "react";
import ShaderBackground from "@/components/ShaderBackground";
import WizardAvatar from "@/components/WizardAvatar";
import {
  pipelineProjects,
  runPipeline,
  type PipelineRun,
  type Project,
} from "@/lib/intelligence";

const EXAMPLE_BRIEF =
  "A lighthouse keeper on Mars finds a door that was not there yesterday, and behind it a floating market sells bottled dawn.";

export default function PipelinePage() {
  const [brief, setBrief] = useState("");
  const [title, setTitle] = useState("");
  const [running, setRunning] = useState(false);
  const [run, setRun] = useState<PipelineRun | null>(null);
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [backendDown, setBackendDown] = useState(false);

  useEffect(() => {
    pipelineProjects().then((r) => {
      if (r.live) setProjects(r.data ?? []);
      else setBackendDown(true);
    });
  }, []);

  async function startRun() {
    if (!brief.trim() || running) return;
    setRunning(true);
    setError(null);
    setRun(null);
    const r = await runPipeline(brief.trim(), title.trim() || undefined);
    setRunning(false);
    if (!r.live || !r.data) {
      setError(
        r.status === 429
          ? "Daily proof-pipeline cap reached on your plan — Creator ($10/mo) raises the cap."
          : "The pipeline backend is not connected right now — check that the API is running and try again."
      );
      return;
    }
    setRun(r.data);
    const refreshed = await pipelineProjects();
    if (refreshed.live) setProjects(refreshed.data ?? []);
  }

  return (
    <div className="relative mx-auto max-w-4xl px-4 py-8">
      <ShaderBackground variant="studio" className="rounded-3xl" />
      <div className="relative">
        <div className="flex items-start gap-4">
          <WizardAvatar size="lg" />
          <div>
            <h1 className="page-title">
              Proof pipeline <span className="galaxy-heading">story → character → image → project</span>
            </h1>
            <p className="page-sub">
              One brief runs four steps through the model gateway. Each step must pass its acceptance
              check before the next starts, and the final step saves a real project.
            </p>
          </div>
        </div>
        {backendDown && (
          <p className="badge badge-amber mt-4">
            Backend not connected — this page shows live results only when the API is reachable.
          </p>
        )}

        <div className="glass-strong mt-6 p-5">
          <label className="label" htmlFor="pipeline-brief">Story brief</label>
          <textarea
            id="pipeline-brief"
            className="input min-h-24"
            placeholder={EXAMPLE_BRIEF}
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
          />
          <div className="mt-3 flex flex-wrap gap-3">
            <input
              className="input max-w-xs"
              placeholder="Project title (optional)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <button className="btn-primary" onClick={startRun} disabled={running || brief.trim().length < 10}>
              {running ? "Running pipeline…" : "Run pipeline"}
            </button>
            <button className="btn-ghost" onClick={() => setBrief(EXAMPLE_BRIEF)} disabled={running}>
              Use example brief
            </button>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Starter: 3 pipeline runs/day · Creator: 50/day · Owner: unlimited. Stub results are
            labelled — add a fal.ai key to render real images.
          </p>
          {error && <p className="badge badge-red mt-3">{error}</p>}
        </div>

        {running && (
          <div className="galaxy-skeleton mt-6 h-40 w-full" aria-label="Pipeline running" />
        )}

        {run && (
          <div className="galaxy-panel mt-6 p-5">
            <div className="flex flex-wrap items-center gap-3">
              <WizardAvatar size="md" />
              <h2 className="text-lg font-bold text-white">{run.title}</h2>
              {run.stub ? (
                <span className="badge badge-amber">STUB — no real generation yet</span>
              ) : (
                <span className="badge badge-green">Live generation</span>
              )}
              <span className="badge badge-violet">Project saved · {run.project_id.slice(0, 8)}…</span>
            </div>
            <ol className="mt-4 space-y-4">
              {run.steps.map((s) => (
                <li key={s.step} className="glass p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="hud-chip">Step {s.step}</span>
                    <b className="text-slate-100">{s.name.replace("_", " ")}</b>
                    {s.provider && <span className="text-xs text-slate-400">{s.provider}</span>}
                    {s.acceptance?.passed === true && <span className="badge badge-green">acceptance passed</span>}
                    {s.acceptance?.passed === false && <span className="badge badge-red">acceptance failed</span>}
                    {s.stub && <span className="badge badge-amber">stub</span>}
                  </div>
                  {s.output && (
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
                      {s.output.length > 600 ? s.output.slice(0, 600) + "…" : s.output}
                    </p>
                  )}
                  {s.note && <p className="mt-2 text-xs text-slate-500">{s.note}</p>}
                </li>
              ))}
            </ol>
          </div>
        )}

        {projects && projects.length > 0 && (
          <div className="mt-8">
            <h2 className="text-lg font-bold text-white">Saved projects</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {projects.map((p) => (
                <div key={p.id} className="glass p-4">
                  <p className="font-semibold text-white">{p.title}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    {p.kind} · {p.status} · {p.created_at?.slice(0, 10)}
                  </p>
                  {p.brief && <p className="mt-2 text-sm text-slate-300">{p.brief}</p>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
