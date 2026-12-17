"use client";

/**
 * Episodes — episode records for one story, wired to the live backend
 * (V4 §41.4). SOURCE OF TRUTH: the server (apps/api/routers/worlds.py):
 * POST/GET /v1/stories/{story_id}/episodes, GET/PATCH/DELETE
 * /v1/episodes/{id}. Episodes carry the 15-minute pacing template by
 * default (hook 1 / setup 3 / conflict 4 / climax 4 / resolution_hook 3)
 * — a planning template, NOT a promise that any provider renders one
 * continuous 15-minute clip. No generation is wired here: scenes are
 * written and tracked, not rendered by a model.
 *
 * Nothing is stored in localStorage — the server is the only store.
 * When the backend does not answer, the page says "backend not
 * connected" and shows no rows.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  EPISODE_STATUSES, STORY_STAGES, createEpisode, deleteEpisode, episodeStatusLabel,
  getStory, listEpisodes, listStoryVersions, listWorlds, stageLabel, updateEpisode,
  updateStory, type Episode, type Story, type StoryVersion,
} from "@/lib/creative";

export default function EpisodesClient({ storyId }: { storyId: string }) {
  const [story, setStory] = useState<Story | null>(null);
  const [worldName, setWorldName] = useState<string | null>(null);
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [versions, setVersions] = useState<StoryVersion[]>([]);
  const [backendLive, setBackendLive] = useState<boolean | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState("");
  const [synopsis, setSynopsis] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    getStory(storyId).then((r) => {
      setBackendLive(r.live);
      if (r.live && r.data) {
        setStory(r.data);
        if (r.data.world_id) {
          listWorlds().then((w) => {
            if (w.live && w.data) {
              setWorldName(w.data.find((x) => x.id === r.data!.world_id)?.name ?? null);
            }
          });
        }
      } else if (!r.live) {
        setLoadError(r.error ?? "story not found or backend unreachable");
      }
    });
    listEpisodes(storyId).then((r) => {
      if (r.live && r.data) setEpisodes(r.data);
      else if (!r.live) {
        setBackendLive(false);
        setLoadError(r.error ?? "episodes not loaded");
      }
    });
    listStoryVersions(storyId).then((r) => {
      if (r.live && r.data) setVersions(r.data);
    });
  }, [storyId]);

  async function create() {
    if (!title.trim() || busy) return;
    setBusy(true);
    const r = await createEpisode(storyId, {
      title: title.trim(),
      synopsis: synopsis.trim() || undefined,
      status: "draft",
    });
    setBusy(false);
    if (!r.live || !r.data) {
      setNotice("The server did not save this episode — it was not stored anywhere. Error: " + (r.error ?? "unknown"));
      return;
    }
    setEpisodes((es) => [...es, r.data as Episode].sort((a, b) => a.number - b.number));
    setTitle(""); setSynopsis("");
    setNotice(`Episode ${(r.data as Episode).number} saved to the server.`);
  }

  async function changeStatus(ep: Episode, status: string) {
    if (busy || ep.status === status) return;
    setBusy(true);
    const r = await updateEpisode(ep.id, { status });
    setBusy(false);
    if (!r.live || !r.data) {
      setNotice("The server did not save the status change. Error: " + (r.error ?? "unknown"));
      return;
    }
    setEpisodes((es) => es.map((e) => (e.id === ep.id ? (r.data as Episode) : e)));
    setNotice(`Episode ${ep.number} is now ${episodeStatusLabel(status)}.`);
  }

  async function remove(ep: Episode) {
    if (busy) return;
    setBusy(true);
    const r = await deleteEpisode(ep.id);
    setBusy(false);
    setConfirmDeleteId(null);
    if (!r.live) {
      setNotice("The server did not delete this episode. Error: " + (r.error ?? "unknown"));
      return;
    }
    setEpisodes((es) => es.filter((e) => e.id !== ep.id));
    setNotice(`Episode ${ep.number} deleted from the server.`);
  }

  async function advanceStage(slug: string) {
    if (!story || busy || story.stage === slug) return;
    setBusy(true);
    const r = await updateStory(story.id, { stage: slug, note: `stage -> ${stageLabel(slug)}` });
    setBusy(false);
    if (!r.live || !r.data) {
      setNotice("The server did not save the stage change. Error: " + (r.error ?? "unknown"));
      return;
    }
    setStory(r.data);
    const v = await listStoryVersions(story.id);
    if (v.live && v.data) setVersions(v.data);
    setNotice(`"${story.title}" moved to stage: ${stageLabel(slug)} (now version ${r.data.current_version}).`);
  }

  if (backendLive === false) {
    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-sm text-slate-300">Backend not connected — episodes are stored on the server, and none are shown until it answers. No rows are faked.</p>
          {loadError && <p className="mt-1 text-xs text-slate-500">Backend said: {loadError}</p>}
        </div>
        <p><Link href="/stories" className="text-fuchsia-300 underline">← Back to stories</Link></p>
      </div>
    );
  }

  if (backendLive === null || !story) {
    return <p className="text-sm text-slate-400">Loading the story and its episodes from the server…</p>;
  }

  const stageIdx = STORY_STAGES.findIndex(([s]) => s === story.stage);

  return (
    <div className="space-y-6">
      <p className="text-sm">
        <Link href="/stories" className="text-fuchsia-300 underline">← Stories</Link>
        {worldName && (
          <> · <Link href="/worlds" className="text-fuchsia-300 underline">World: {worldName}</Link></>
        )}
      </p>

      <section className="galaxy-panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-white">{story.title}</h2>
          <span className="badge badge-violet">Stage: {stageLabel(story.stage)} · v{story.current_version} · {versions.length} version{versions.length === 1 ? "" : "s"}</span>
        </div>
        {story.logline && <p className="mt-1 text-sm text-slate-300"><b className="text-white">Logline:</b> {story.logline}</p>}
        {story.theme && <p className="mt-1 text-sm text-slate-300"><b className="text-white">Theme:</b> {story.theme}</p>}
        {story.synopsis && <p className="mt-1 text-sm text-slate-300"><b className="text-white">Synopsis:</b> {story.synopsis}</p>}
        <ol className="mt-3 space-y-2">
          {STORY_STAGES.map(([slug, label, detail], i) => {
            const isCurrent = slug === story.stage;
            const isDone = i < stageIdx;
            return (
              <li key={slug} className={`flex items-baseline gap-3 rounded-xl p-3 ${isCurrent ? "border border-fuchsia-400/60 bg-fuchsia-500/10" : "bg-black/30"}`}>
                <span className={`badge shrink-0 ${isCurrent ? "badge-violet" : isDone ? "badge-green" : ""}`}>{isDone ? "✓" : i + 1}</span>
                <p className="flex-1 text-sm text-slate-300"><b className="text-white">{label}:</b> {detail}</p>
                {!isCurrent && (
                  <button className="btn-ghost btn-sm min-h-[48px] shrink-0" onClick={() => advanceStage(slug)} disabled={busy}>
                    Move here
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      {notice && <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-sm text-amber-200">{notice}</p>}

      <section className="galaxy-panel space-y-3 p-5">
        <h2 className="text-lg font-bold text-white">New episode</h2>
        <input className="input min-h-[48px] w-full" placeholder="Episode title" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Episode title" />
        <textarea className="input min-h-[80px] w-full" placeholder="Synopsis — what happens in this episode…" value={synopsis} onChange={(e) => setSynopsis(e.target.value)} aria-label="Episode synopsis" />
        <button className="btn-primary min-h-[48px]" onClick={create} disabled={!title.trim() || busy}>
          {busy ? "Saving…" : "Save episode to the server"}
        </button>
        <p className="text-xs text-slate-500">
          New episodes start as drafts with the 15-minute pacing template (hook 1 / setup 3 / conflict 4 / climax 4 / resolution + next hook 3).
          The template is a planning guide — it is not a promise that any provider renders one continuous 15-minute clip.
        </p>
      </section>

      <section className="galaxy-panel p-5">
        <h2 className="text-lg font-bold text-white">Episodes ({episodes.length})</h2>
        {episodes.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">No episodes yet — start one above.</p>
        ) : (
          <ul className="mt-2 space-y-3">
            {episodes.map((ep) => (
              <li key={ep.id} className="rounded-xl border border-white/10 bg-black/30 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-white">Episode {ep.number}: {ep.title}</p>
                  <span className="badge badge-violet">{episodeStatusLabel(ep.status)}</span>
                </div>
                {ep.synopsis && <p className="mt-1 text-sm text-slate-400">{ep.synopsis}</p>}
                <p className="mt-1 text-xs text-slate-500">
                  {ep.duration_minutes} min target · Pacing: hook {ep.pacing.hook} / setup {ep.pacing.setup} / conflict {ep.pacing.conflict} / climax {ep.pacing.climax} / resolution + hook {ep.pacing.resolution_hook} min
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Link href={`/stories/${storyId}/episodes/${ep.id}`} className="btn-primary btn-sm min-h-[48px] inline-flex items-center">
                    Scenes →
                  </Link>
                  <select
                    className="input min-h-[48px]"
                    value={ep.status}
                    onChange={(e) => changeStatus(ep, e.target.value)}
                    disabled={busy}
                    aria-label={`Status for episode ${ep.number}`}
                  >
                    {EPISODE_STATUSES.map((s) => (
                      <option key={s} value={s}>{episodeStatusLabel(s)}</option>
                    ))}
                  </select>
                  {confirmDeleteId === ep.id ? (
                    <>
                      <button className="btn-ghost btn-sm min-h-[48px] border-red-400/60 text-red-300" onClick={() => remove(ep)} disabled={busy}>
                        Confirm delete
                      </button>
                      <button className="btn-ghost btn-sm min-h-[48px]" onClick={() => setConfirmDeleteId(null)}>
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button className="btn-ghost btn-sm min-h-[48px]" onClick={() => setConfirmDeleteId(ep.id)}>
                      Delete
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-slate-500">
          Scenes are written and tracked per episode — no scene rendering is wired here, and no generation is claimed.
        </p>
      </section>
    </div>
  );
}
