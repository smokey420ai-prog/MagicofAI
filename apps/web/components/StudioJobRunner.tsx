"use client";

import { useEffect, useRef, useState } from "react";
import Card from "@/components/Card";
import CharacterEffect from "@/components/CharacterEffect";
import WizardAvatar from "@/components/WizardAvatar";
import { createStudioJob, getStudioJob, type StudioJob } from "@/lib/api";

export function ResultView({ job }: { job: StudioJob }) {
  const r = job.result as Record<string, unknown> | undefined;
  if (!r) return null;
  if (job.type === "image" && typeof r.svg === "string") {
    return (
      <div className="overflow-hidden rounded-xl border border-white/10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={r.svg} alt={job.prompt || "Generated art"} className="h-auto w-full" />
      </div>
    );
  }
  if (job.type === "text" && typeof r.body === "string") {
    return (
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
        <p className="font-semibold text-white">{String(r.title ?? "")}</p>
        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-300">{r.body}</p>
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <dl className="grid grid-cols-2 gap-3 text-sm">
        {Object.entries(r).map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs uppercase tracking-wider text-slate-500">{k}</dt>
            <dd className="mt-0.5 text-slate-200">{Array.isArray(v) ? v.join(" · ") : String(v)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/**
 * Prompt → generation job runner for a single studio.
 * Jobs run through POST /api/studios/jobs (the Next.js mock route
 * today; the real backend persists them in Postgres + a render
 * queue). Results are DEMO generations — a simulated render, not
 * a real model call. No paid provider is called.
 */
export default function StudioJobRunner({
  jobType,
  title,
  placeholder,
  note,
}: {
  jobType: string;
  title: string;
  placeholder: string;
  note?: string;
}) {
  const [prompt, setPrompt] = useState("");
  const [jobs, setJobs] = useState<StudioJob[]>([]);
  const [error, setError] = useState<string | null>(null);
  const timers = useRef<Record<string, ReturnType<typeof setInterval>>>({});

  useEffect(() => () => Object.values(timers.current).forEach(clearInterval), []);

  const poll = (id: string) => {
    timers.current[id] = setInterval(async () => {
      try {
        const job = await getStudioJob(id);
        setJobs((js) => js.map((j) => (j.id === id ? job : j)));
        if (job.status === "completed" || job.status === "failed") {
          clearInterval(timers.current[id]);
          delete timers.current[id];
        }
      } catch (e) {
        clearInterval(timers.current[id]);
        delete timers.current[id];
        setError(`Lost track of a generation job (${e instanceof Error ? e.message : "poll failed"}).`);
      }
    }, 1000);
  };

  const generate = async () => {
    if (!prompt.trim()) return;
    try {
      const job = await createStudioJob(jobType, prompt.trim());
      setJobs((js) => [job, ...js]);
      setPrompt("");
      poll(job.id);
    } catch (e) {
      setError(`Generation failed to start (${e instanceof Error ? e.message : "unknown error"}). Nothing was charged.`);
    }
  };

  const running = jobs.some((j) => j.status === "running" || j.status === "queued");
  const delivered = jobs.some((j) => j.status === "completed");

  return (
    <Card title={title} sub="Demo generation — simulated render, not a real model call">
      {/* Gody, the Magic of AI wizard, runs this studio — same face as the
          on-screen 3D assistant, so he is recognizable in every studio. */}
      <div className="relative mb-4 flex items-center gap-3 overflow-hidden rounded-xl border border-violet-500/25 bg-violet-500/[0.07] px-3 py-2.5">
        <CharacterEffect effectId="arcane" intensity={0.5} />
        <div className={`relative ${running ? "animate-pulse" : ""}`}>
          <WizardAvatar size="sm" label="Gody, the Magic of AI wizard" />
        </div>
        <div className="relative min-w-0">
          <p className="text-sm font-semibold text-white">
            Gody <span className="font-normal text-violet-300">· the Magic of AI wizard</span>
          </p>
          <p className="truncate text-xs text-slate-400">
            {running
              ? "Casting… his staff orb is glowing — your result is on its way."
              : delivered
                ? "✦ Result delivered — the wizard has cast your generation."
                : "Describe what to make — Gody casts it for you."}
          </p>
        </div>
        {running && <span className="relative ml-auto h-2.5 w-2.5 shrink-0 animate-ping rounded-full bg-cyan-400" />}
      </div>
      <div className="flex gap-2">
        <input
          className="input"
          placeholder={placeholder}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && generate()}
        />
        <button onClick={generate} disabled={!prompt.trim()} className="btn-primary shrink-0 disabled:opacity-50">
          Generate
        </button>
      </div>
      {note && <p className="mt-2 text-xs text-amber-300/80">{note}</p>}
      {error && <p className="mt-3 rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-300">{error}</p>}
      <div className="mt-6 space-y-4">
        {jobs.length === 0 && (
          <p className="py-4 text-center text-sm text-slate-500">
            No generations yet. Your results appear here — and, once the Project Library
            backend is connected, they will save to /projects.
          </p>
        )}
        {jobs.map((job) => (
          <div key={job.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="truncate text-sm text-slate-400">“{job.prompt}”</p>
              <span className={`badge shrink-0 ${job.status === "completed" ? "badge-green" : "badge-violet"}`}>
                {job.status}{job.demo ? " · demo" : ""}
              </span>
            </div>
            {job.status === "failed" ? (
              <p className="text-sm text-red-300">Generation failed{job.error ? `: ${job.error}` : "."}</p>
            ) : job.status !== "completed" ? (
              <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="shimmer h-full rounded-full transition-[width] duration-500"
                  style={{ width: `${Math.min(job.progress, 100)}%` }}
                />
              </div>
            ) : (
              <ResultView job={job} />
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}
