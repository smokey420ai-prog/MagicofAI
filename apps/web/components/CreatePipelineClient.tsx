"use client";
/**
 * Unified creation pipeline (Dec 23, 2026): one idea flows through
 * every studio — idea -> script/lyrics -> voice/music -> image/
 * video -> edit -> publish/monetize 90/10. Shows the plan + credit
 * estimate up front (approval before spend), hands the idea to the
 * chosen studio, and lists assets saved to your Galaxy Project.
 * Gody / My Realm can run the same pipeline conversationally.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { STUDIO_COSTS, listProjects, setHandoff, type StudioProject } from "@/lib/studioProjects";

const PIPELINES = [
  {
    id: "song-video", label: "🎵 Song → Music Video", total: STUDIO_COSTS.music * 2 + STUDIO_COSTS.storyboardFrame * 4 + STUDIO_COSTS.video,
    steps: [
      { label: "Write lyrics + compose 2 takes", href: "/music", cost: STUDIO_COSTS.music * 2, from: "story" as const },
      { label: "Storyboard + render music video", href: "/videos", cost: STUDIO_COSTS.storyboardFrame * 4 + STUDIO_COSTS.video, from: "music" as const },
      { label: "Publish / monetize (you keep 90%)", href: "/creator-commission", cost: 0, from: "video" as const },
    ],
  },
  {
    id: "book-trailer", label: "📚 Story → Audiobook → Trailer", total: STUDIO_COSTS.audiobookChapter + STUDIO_COSTS.storyboardFrame * 4 + STUDIO_COSTS.video,
    steps: [
      { label: "Write chapters + narrate with word highlighting", href: "/audiobooks", cost: STUDIO_COSTS.audiobookChapter, from: "story" as const },
      { label: "Book trailer storyboard + render", href: "/videos", cost: STUDIO_COSTS.storyboardFrame * 4 + STUDIO_COSTS.video, from: "audiobook" as const },
      { label: "Theme song for the book", href: "/music", cost: STUDIO_COSTS.music, from: "audiobook" as const },
      { label: "Publish / monetize (you keep 90%)", href: "/creator-commission", cost: 0, from: "audiobook" as const },
    ],
  },
  {
    id: "podcast", label: "🎧 Podcast Episode", total: STUDIO_COSTS.voice + STUDIO_COSTS.music,
    steps: [
      { label: "Record + cleanup + transcript + show notes", href: "/audio", cost: 0, from: "audio" as const },
      { label: "AI intro voice + theme music", href: "/music", cost: STUDIO_COSTS.voice + STUDIO_COSTS.music, from: "audio" as const },
      { label: "Publish / monetize (you keep 90%)", href: "/creator-commission", cost: 0, from: "audio" as const },
    ],
  },
  {
    id: "character", label: "🧙 Character → Voice → Avatar Video", total: STUDIO_COSTS.storyboardFrame * 3 + STUDIO_COSTS.voice + STUDIO_COSTS.video,
    steps: [
      { label: "Design the character + consistency sheet", href: "/characters", cost: STUDIO_COSTS.storyboardFrame, from: "image" as const },
      { label: "Give them a voice", href: "/audio", cost: STUDIO_COSTS.voice, from: "image" as const },
      { label: "Avatar video scenes + render", href: "/videos", cost: STUDIO_COSTS.storyboardFrame * 2 + STUDIO_COSTS.video, from: "audio" as const },
    ],
  },
];

export default function CreatePipelineClient() {
  const [idea, setIdea] = useState("A galaxy wizard and a brave cat find a lost star — song, story and trailer");
  const [pipelineId, setPipelineId] = useState(PIPELINES[1].id);
  const [approved, setApproved] = useState(false);
  const [projects, setProjects] = useState<StudioProject[]>([]);

  useEffect(() => { setProjects(listProjects()); }, []);
  const pipeline = PIPELINES.find((p) => p.id === pipelineId) ?? PIPELINES[0];

  return (
    <section className="galaxy-panel p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-bold text-white">🌌 One idea → every studio</h2>
        <span className="badge badge-violet">estimate ≈{pipeline.total} credits base · owner free</span>
      </div>
      <p className="mt-1 text-sm text-slate-400">
        Music, Video, Audiobook and Audio Suite are one pipeline now: assets hand off between studios,
        credits are estimated before you spend and charged only on real success (tier discounts apply).
        Prefer talking? <Link className="underline" href="/my-realm">My Realm</Link> team can run this plan with your approval.
      </p>
      <input className="input mt-3 w-full" value={idea} maxLength={400} aria-label="Your idea"
        onChange={(e) => { setIdea(e.target.value); setApproved(false); }}
        placeholder="Your idea — a song, a story, a show, a character…" />
      <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label="Pipeline">
        {PIPELINES.map((p) => (
          <button key={p.id} type="button" role="tab" aria-selected={pipelineId === p.id}
            className={pipelineId === p.id ? "btn-primary btn-sm min-h-[44px]" : "btn-ghost btn-sm min-h-[44px]"}
            onClick={() => { setPipelineId(p.id); setApproved(false); }}>{p.label}</button>
        ))}
      </div>
      <ol className="mt-4 space-y-2">
        {pipeline.steps.map((step, i) => (
          <li key={step.label} className="flex flex-wrap items-center gap-2 rounded-2xl border border-violet-500/20 bg-black/30 p-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-600/40 font-bold text-white">{i + 1}</span>
            <span className="min-w-48 flex-1 text-sm text-slate-200">{step.label}</span>
            <span className="text-xs text-slate-400">{step.cost ? `≈${step.cost} credits` : "free"}</span>
            <Link className={approved ? "btn-primary btn-sm min-h-[44px]" : "btn-ghost btn-sm min-h-[44px]"}
              href={step.href}
              onClick={() => setHandoff({ from: step.from, title: idea.slice(0, 80), prompt: idea, text: idea })}>
              Open studio →
            </Link>
          </li>
        ))}
      </ol>
      <label className="mt-3 flex items-center gap-2 text-sm text-slate-200">
        <input type="checkbox" checked={approved} onChange={(e) => setApproved(e.target.checked)} className="h-5 w-5" />
        I approve this plan (≈{pipeline.total} base credits if every step succeeds; failed steps are never charged)
      </label>
      {projects[0]?.assets?.length ? (
        <div className="mt-4">
          <h3 className="text-sm font-semibold text-white">🗂️ {projects[0].name} — recent assets (this device + Universe)</h3>
          <ul className="mt-2 space-y-1 text-sm text-slate-300">
            {projects[0].assets.slice(0, 8).map((a) => (
              <li key={a.id}>
                <Link className="underline" href={a.href}>{a.title}</Link>
                <span className="text-xs text-slate-500"> · {a.kind} · {a.detail}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
