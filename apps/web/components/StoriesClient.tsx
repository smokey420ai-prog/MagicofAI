"use client";

/**
 * Story Studio — story records wired to the live backend (V4 §41.2).
 *
 * SOURCE OF TRUTH: the server (apps/api/routers/worlds.py). Stories
 * live under a world: POST/GET /v1/worlds/{world_id}/stories,
 * GET/PATCH /v1/stories/{id}. There is no bare GET /v1/stories list
 * — this page aggregates across the caller's worlds. A story moves
 * through the server's 17 pipeline stages; PATCHing the stage (or
 * content) appends an immutable version row, so a revision never
 * destroys a prior version — the history is shown below.
 *
 * Generation itself is still the demo studio job pipeline below
 * (StudioJobRunner) — simulated renders, not real model calls.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  STORY_STAGES, createStory, listAllStories, listStoryVersions, listWorlds, stageLabel, updateStory,
  type Story, type StoryVersion, type World,
} from "@/lib/creative";

export default function StoriesClient() {
  const [stories, setStories] = useState<Story[]>([]);
  const [worlds, setWorlds] = useState<World[]>([]);
  const [backendLive, setBackendLive] = useState<boolean | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [partialError, setPartialError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [worldId, setWorldId] = useState("");
  const [logline, setLogline] = useState("");
  const [theme, setTheme] = useState("");
  const [synopsis, setSynopsis] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [versions, setVersions] = useState<StoryVersion[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    listWorlds().then((r) => {
      if (r.live && r.data) setWorlds(r.data);
    });
    listAllStories().then((r) => {
      setBackendLive(r.live);
      if (r.live && r.data) {
        setStories(r.data);
        if (r.error) setPartialError(r.error);
      } else if (!r.live) {
        setLoadError(r.error ?? "backend returned no stories");
      }
    });
  }, []);

  const active = stories.find((s) => s.id === activeId) ?? stories[0] ?? null;

  useEffect(() => {
    if (!active) { setVersions([]); return; }
    listStoryVersions(active.id).then((r) => {
      if (r.live && r.data) setVersions(r.data);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.id]);

  async function create() {
    if (!title.trim() || !worldId || busy) return;
    setBusy(true);
    const r = await createStory(worldId, {
      title: title.trim(),
      logline: logline.trim() || undefined,
      theme: theme.trim() || undefined,
      synopsis: synopsis.trim() || undefined,
      stage: "idea",
    });
    setBusy(false);
    if (!r.live || !r.data) {
      setNotice("The server did not save this story — it was not stored anywhere. Error: " + (r.error ?? "unknown"));
      return;
    }
    const worldName = worlds.find((w) => w.id === worldId)?.name ?? null;
    setStories((ss) => [{ ...(r.data as Story), world_name: worldName }, ...ss]);
    setActiveId(r.data.id);
    setTitle(""); setWorldId(""); setLogline(""); setTheme(""); setSynopsis("");
    setNotice("Story saved to the server (version 1).");
  }

  async function advanceStage(story: Story, slug: string) {
    if (busy || story.stage === slug) return;
    setBusy(true);
    const r = await updateStory(story.id, { stage: slug, note: `stage -> ${stageLabel(slug)}` });
    setBusy(false);
    if (!r.live || !r.data) {
      setNotice("The server did not save the stage change. Error: " + (r.error ?? "unknown"));
      return;
    }
    setStories((ss) => ss.map((s) => (s.id === story.id ? { ...(r.data as Story), world_name: s.world_name } : s)));
    const v = await listStoryVersions(story.id);
    if (v.live && v.data) setVersions(v.data);
    setNotice(`"${story.title}" moved to stage: ${stageLabel(slug)} (now version ${r.data.current_version}).`);
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
        <p className="text-sm text-slate-300">
          {backendLive === null
            ? "Checking the /stories backend…"
            : backendLive
              ? "Stories below are saved on the server, with their pipeline stage and version history. A revision never destroys a prior version."
              : "The /stories backend is not connected yet — no stories are stored, and none are faked. The demo generator below still works, but its output is not saved as a story until the backend lands."}
        </p>
        {!backendLive && loadError && backendLive !== null && (
          <p className="mt-1 text-xs text-slate-500">Backend said: {loadError}</p>
        )}
        {partialError && (
          <p className="mt-1 text-xs text-slate-500">Some worlds&apos; stories could not be loaded: {partialError}</p>
        )}
      </div>

      {notice && <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-sm text-amber-200">{notice}</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="galaxy-panel space-y-3 p-5">
          <h2 className="text-lg font-bold text-white">Start a story</h2>
          <input className="input min-h-[48px] w-full" placeholder="Story title" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Story title" />
          <select className="input min-h-[48px] w-full" value={worldId} onChange={(e) => setWorldId(e.target.value)} aria-label="World">
            <option value="">Choose a world… (stories live inside a world)</option>
            {worlds.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
          {backendLive === true && worlds.length === 0 && (
            <p className="text-sm text-slate-400">
              No worlds yet — <Link href="/worlds" className="text-fuchsia-300 underline">create a world bible first</Link>, then start your story inside it.
            </p>
          )}
          {backendLive === false && (
            <p className="text-xs text-slate-500">Worlds load from the server once the /worlds backend is live.</p>
          )}
          <input className="input min-h-[48px] w-full" placeholder="Logline — character + goal + obstacle + stakes, one line" value={logline} onChange={(e) => setLogline(e.target.value)} aria-label="Logline" />
          <input className="input min-h-[48px] w-full" placeholder="Theme — what the story is really about" value={theme} onChange={(e) => setTheme(e.target.value)} aria-label="Theme" />
          <textarea className="input min-h-[80px] w-full" placeholder="Premise / synopsis — who wants what, and what stands in the way…" value={synopsis} onChange={(e) => setSynopsis(e.target.value)} aria-label="Synopsis" />
          <button className="btn-primary min-h-[48px]" onClick={create} disabled={!title.trim() || !worldId || busy || backendLive === false}>
            {busy ? "Saving…" : "Save story to the server"}
          </button>
          {backendLive === false && <p className="text-xs text-slate-500">Saving is disabled until the /stories backend answers — nothing is stored in this browser as a substitute.</p>}
        </section>

        <section className="galaxy-panel p-5">
          <h2 className="text-lg font-bold text-white">Your stories</h2>
          {stories.length === 0 ? (
            <p className="mt-2 text-sm text-slate-400">
              {backendLive === false ? "No stories — the backend is not connected yet." : "No stories yet — start one on the left."}
            </p>
          ) : (
            <div className="mt-2 space-y-2">
              {stories.map((s) => (
                <div key={s.id} className={`rounded-xl border p-3 ${active?.id === s.id ? "border-fuchsia-400/60 bg-fuchsia-500/10" : "border-white/10 bg-black/30"}`}>
                  <button type="button" onClick={() => setActiveId(s.id)} className="w-full text-left">
                    <p className="font-semibold text-white">{s.title}</p>
                    <p className="text-xs text-slate-500">
                      Stage: {stageLabel(s.stage)} · v{s.current_version}
                      {s.world_name ? ` · World: ${s.world_name}` : ""}
                      {" · "}{new Date(s.created_at).toLocaleDateString()}
                    </p>
                    {s.logline && <p className="mt-1 text-xs text-slate-400">{s.logline}</p>}
                  </button>
                  <Link href={`/stories/${s.id}/episodes`} className="mt-2 inline-flex min-h-[48px] items-center rounded-lg border border-white/10 px-3 text-sm text-fuchsia-300 underline">
                    Episodes →
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {active && (
        <section className="galaxy-panel p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-white">Story pipeline — {active.title}</h2>
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/stories/${active.id}/episodes`} className="btn-primary btn-sm min-h-[48px] inline-flex items-center">
                Episodes →
              </Link>
              <span className="badge badge-violet">Now at: {stageLabel(active.stage)} · v{active.current_version}</span>
            </div>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            A story moves through these stages with its versions intact.
            {active.synopsis && <><br /><b className="text-slate-300">Premise:</b> {active.synopsis}</>}
            {active.theme && <><br /><b className="text-slate-300">Theme:</b> {active.theme}</>}
          </p>
          <ol className="mt-3 space-y-2">
            {STORY_STAGES.map(([slug, label, detail], i) => {
              const idx = STORY_STAGES.findIndex(([s]) => s === active.stage);
              const isCurrent = slug === active.stage;
              const isDone = i < idx;
              return (
                <li key={slug} className={`flex items-baseline gap-3 rounded-xl p-3 ${isCurrent ? "border border-fuchsia-400/60 bg-fuchsia-500/10" : "bg-black/30"}`}>
                  <span className={`badge shrink-0 ${isCurrent ? "badge-violet" : isDone ? "badge-green" : ""}`}>{isDone ? "✓" : i + 1}</span>
                  <p className="flex-1 text-sm text-slate-300"><b className="text-white">{label}:</b> {detail}</p>
                  {!isCurrent && (
                    <button className="btn-ghost btn-sm min-h-[48px] shrink-0" onClick={() => advanceStage(active, slug)} disabled={busy}>
                      Move here
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
          {versions.length > 0 && (
            <div className="mt-4 rounded-xl bg-black/30 p-4">
              <p className="text-sm font-semibold text-white">Version history — prior versions are never destroyed</p>
              <ul className="mt-2 space-y-1 text-sm text-slate-300">
                {versions.map((v) => (
                  <li key={v.id}>v{v.version} · {stageLabel(v.stage)}{v.note ? ` · ${v.note}` : ""}{v.created_at ? ` · ${new Date(v.created_at).toLocaleString()}` : ""}</li>
                ))}
              </ul>
            </div>
          )}
          <p className="mt-3 text-sm text-slate-400">
            Put Yourself Into the Story: pick a story, pick an authorized avatar, confirm likeness +
            voice permissions (see the consent records on <Link href="/companions" className="text-fuchsia-300 underline">Companions</Link>),
            choose a scene and role — your personalized cut is saved separately and never overwrites
            the original canon.
          </p>
        </section>
      )}
    </div>
  );
}
