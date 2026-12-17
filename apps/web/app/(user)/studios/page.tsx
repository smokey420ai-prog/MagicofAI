"use client";

import { useEffect, useRef, useState } from "react";
import Card from "@/components/Card";
import EmptyState from "@/components/EmptyState";
import { studios } from "@/lib/mock";
import { createStudioJob, getStudioJob, type StudioJob } from "@/lib/api";

const TAB_ICONS: Record<string, string> = {
  text: "📝",
  image: "🖼️",
  music: "🎵",
  voice: "🎙️",
  audiobook: "📚",
  avatar: "🧑‍🚀",
  video: "🎬",
};

function ResultView({ job }: { job: StudioJob }) {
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
        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-300">
          {r.body}
        </p>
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

export default function StudiosPage() {
  const [tab, setTab] = useState("text");
  const [prompt, setPrompt] = useState("");
  const [jobs, setJobs] = useState<StudioJob[]>([]);
  const timers = useRef<Record<string, ReturnType<typeof setInterval>>>({});

  useEffect(() => () => Object.values(timers.current).forEach(clearInterval), []);

  const studio = studios.find((s) => s.id === tab);

  const poll = (id: string) => {
    timers.current[id] = setInterval(async () => {
      try {
        const job = await getStudioJob(id);
        setJobs((js) => js.map((j) => (j.id === id ? job : j)));
        if (job.status === "completed" || job.status === "failed") {
          clearInterval(timers.current[id]);
          delete timers.current[id];
        }
      } catch {
        clearInterval(timers.current[id]);
        delete timers.current[id];
      }
    }, 1000);
  };

  const generate = async () => {
    if (!prompt.trim()) return;
    try {
      const job = await createStudioJob(tab, prompt.trim());
      setJobs((js) => [job, ...js]);
      setPrompt("");
      poll(job.id);
    } catch {
      /* graceful: mock fallback already handled in api client */
    }
  };

  const myJobs = jobs.filter((j) => j.type === tab);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Creator Studios</h1>
        <p className="page-sub">Six live studios — describe it, generate it</p>
      </div>

      <div className="glass flex gap-1 overflow-x-auto p-1.5">
        {studios.map((s) => (
          <button
            key={s.id}
            onClick={() => setTab(s.id)}
            className={`tab flex shrink-0 items-center gap-2 whitespace-nowrap ${tab === s.id ? "tab-active" : ""}`}
          >
            <span>{TAB_ICONS[s.id] ?? "✨"}</span> {s.name.replace(" Studio", "")}
          </button>
        ))}
      </div>

      {studio && !studio.live ? (
        <EmptyState
          icon="🎬"
          title="Video Studio — Phase 3"
          sub="Full video generation is deferred per the launch plan. Generate storyboards in the Image Studio and scripts in the Text Studio for now."
          action={<button onClick={() => setTab("image")} className="btn-primary">Open Image Studio</button>}
        />
      ) : (
        <Card title={`${TAB_ICONS[tab]} ${studio?.name}`} sub={studio?.desc}>
          <div className="flex gap-2">
            <input
              className="input"
              placeholder={
                tab === "text"
                  ? "A logline, a theme, a wild idea…"
                  : tab === "image"
                    ? "Neon harbor at midnight, cinematic…"
                    : tab === "music"
                      ? "Lo-fi beat, 92 BPM, rainy mood…"
                      : tab === "voice"
                        ? "Paste the script to narrate…"
                        : tab === "audiobook"
                          ? "Chapter one of your novel…"
                          : "Name your avatar companion…"
              }
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && generate()}
            />
            <button onClick={generate} disabled={!prompt.trim()} className="btn-primary shrink-0 disabled:opacity-50">
              Generate
            </button>
          </div>
          {tab === "voice" && (
            <p className="mt-2 text-xs text-amber-300/80">
              ⚠️ Voice cloning is consent-gated and audit-trailed — you&apos;ll verify ownership before cloning.
            </p>
          )}

          <div className="mt-6 space-y-4">
            {myJobs.length === 0 && (
              <p className="py-4 text-center text-sm text-slate-500">
                No generations yet in this studio. Your results appear here.
              </p>
            )}
            {myJobs.map((job) => (
              <div key={job.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <p className="truncate text-sm text-slate-400">“{job.prompt}”</p>
                  <span
                    className={`badge shrink-0 ${
                      job.status === "completed" ? "badge-green" : "badge-violet"
                    }`}
                  >
                    {job.status}
                  </span>
                </div>
                {job.status !== "completed" ? (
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
      )}
    </div>
  );
}
