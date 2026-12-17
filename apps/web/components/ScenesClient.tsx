"use client";

/**
 * Scenes — scene records for one episode, wired to the live backend
 * (V4 §41.4). SOURCE OF TRUTH: the server (apps/api/routers/worlds.py):
 * POST/GET /v1/episodes/{episode_id}/scenes, GET/PATCH/DELETE
 * /v1/scenes/{id}. Scenes hold script text and a status (draft →
 * scripted → storyboarded → rendered → done); the "rendered" status
 * is a tracking state only — no scene rendering is wired here and no
 * model call happens from this page.
 *
 * Nothing is stored in localStorage — the server is the only store.
 * When the backend does not answer, the page says "backend not
 * connected" and shows no rows.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  PACING_PARTS, SCENE_STATUSES, createScene, deleteScene, episodeStatusLabel,
  getEpisode, listScenes, sceneStatusLabel, updateScene,
  type Episode, type Scene,
} from "@/lib/creative";

export default function ScenesClient({ storyId, episodeId }: { storyId: string; episodeId: string }) {
  const [episode, setEpisode] = useState<Episode | null>(null);
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [backendLive, setBackendLive] = useState<boolean | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [scriptText, setScriptText] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingScriptId, setEditingScriptId] = useState<string | null>(null);
  const [scriptDraft, setScriptDraft] = useState("");

  useEffect(() => {
    getEpisode(episodeId).then((r) => {
      setBackendLive(r.live);
      if (r.live && r.data) setEpisode(r.data);
      else if (!r.live) setLoadError(r.error ?? "episode not found or backend unreachable");
    });
    listScenes(episodeId).then((r) => {
      if (r.live && r.data) setScenes(r.data);
      else if (!r.live) {
        setBackendLive(false);
        setLoadError(r.error ?? "scenes not loaded");
      }
    });
  }, [episodeId]);

  async function create() {
    if (busy) return;
    setBusy(true);
    const r = await createScene(episodeId, {
      title: title.trim() || undefined,
      description: description.trim() || undefined,
      script_text: scriptText.trim() || undefined,
      status: "draft",
    });
    setBusy(false);
    if (!r.live || !r.data) {
      setNotice("The server did not save this scene — it was not stored anywhere. Error: " + (r.error ?? "unknown"));
      return;
    }
    setScenes((ss) => [...ss, r.data as Scene].sort((a, b) => a.number - b.number));
    setTitle(""); setDescription(""); setScriptText("");
    setNotice(`Scene ${(r.data as Scene).number} saved to the server.`);
  }

  async function changeStatus(sc: Scene, status: string) {
    if (busy || sc.status === status) return;
    setBusy(true);
    const r = await updateScene(sc.id, { status });
    setBusy(false);
    if (!r.live || !r.data) {
      setNotice("The server did not save the status change. Error: " + (r.error ?? "unknown"));
      return;
    }
    setScenes((ss) => ss.map((s) => (s.id === sc.id ? (r.data as Scene) : s)));
    setNotice(`Scene ${sc.number} is now ${sceneStatusLabel(status)}.`);
  }

  async function saveScript(sc: Scene) {
    if (busy) return;
    setBusy(true);
    const r = await updateScene(sc.id, { script_text: scriptDraft });
    setBusy(false);
    if (!r.live || !r.data) {
      setNotice("The server did not save the script text. Error: " + (r.error ?? "unknown"));
      return;
    }
    setScenes((ss) => ss.map((s) => (s.id === sc.id ? (r.data as Scene) : s)));
    setEditingScriptId(null);
    setNotice(`Script text saved for scene ${sc.number}.`);
  }

  async function remove(sc: Scene) {
    if (busy) return;
    setBusy(true);
    const r = await deleteScene(sc.id);
    setBusy(false);
    setConfirmDeleteId(null);
    if (!r.live) {
      setNotice("The server did not delete this scene. Error: " + (r.error ?? "unknown"));
      return;
    }
    setScenes((ss) => ss.filter((s) => s.id !== sc.id));
    setNotice(`Scene ${sc.number} deleted from the server.`);
  }

  if (backendLive === false) {
    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-sm text-slate-300">Backend not connected — scenes are stored on the server, and none are shown until it answers. No rows are faked.</p>
          {loadError && <p className="mt-1 text-xs text-slate-500">Backend said: {loadError}</p>}
        </div>
        <p><Link href={`/stories/${storyId}/episodes`} className="text-fuchsia-300 underline">← Back to episodes</Link></p>
      </div>
    );
  }

  if (backendLive === null || !episode) {
    return <p className="text-sm text-slate-400">Loading the episode and its scenes from the server…</p>;
  }

  return (
    <div className="space-y-6">
      <p className="text-sm">
        <Link href={`/stories/${storyId}/episodes`} className="text-fuchsia-300 underline">← Episodes</Link>
        {" · "}
        <Link href="/stories" className="text-fuchsia-300 underline">Stories</Link>
      </p>

      <section className="galaxy-panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-white">Episode {episode.number}: {episode.title}</h2>
          <span className="badge badge-violet">{episodeStatusLabel(episode.status)}</span>
        </div>
        {episode.synopsis && <p className="mt-1 text-sm text-slate-400">{episode.synopsis}</p>}
        <p className="mt-1 text-sm text-slate-300">{episode.duration_minutes} min target</p>
        <h3 className="mt-3 text-sm font-semibold text-white">Pacing — 15-minute template</h3>
        <ul className="mt-2 space-y-2">
          {PACING_PARTS.map(([key, label, detail]) => (
            <li key={key} className="flex flex-wrap items-baseline gap-3 rounded-xl bg-black/30 p-3">
              <p className="font-semibold text-white">{label}</p>
              <span className="badge badge-violet">{episode.pacing[key]} min</span>
              <p className="text-sm text-slate-300">{detail}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-slate-500">
          The pacing template is a planning guide — it is not a promise that any provider renders one continuous 15-minute clip.
        </p>
      </section>

      {notice && <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-sm text-amber-200">{notice}</p>}

      <section className="galaxy-panel space-y-3 p-5">
        <h2 className="text-lg font-bold text-white">New scene</h2>
        <input className="input min-h-[48px] w-full" placeholder="Scene title (optional)" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Scene title" />
        <textarea className="input min-h-[80px] w-full" placeholder="Description — what happens in this scene…" value={description} onChange={(e) => setDescription(e.target.value)} aria-label="Scene description" />
        <textarea className="input min-h-[120px] w-full" placeholder="Script text — dialogue and action, scene by scene… (optional)" value={scriptText} onChange={(e) => setScriptText(e.target.value)} aria-label="Scene script text" />
        <button className="btn-primary min-h-[48px]" onClick={create} disabled={busy}>
          {busy ? "Saving…" : "Save scene to the server"}
        </button>
      </section>

      <section className="galaxy-panel p-5">
        <h2 className="text-lg font-bold text-white">Scenes ({scenes.length})</h2>
        {scenes.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">No scenes yet — start one above.</p>
        ) : (
          <ul className="mt-2 space-y-3">
            {scenes.map((sc) => (
              <li key={sc.id} className="rounded-xl border border-white/10 bg-black/30 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-white">Scene {sc.number}{sc.title ? `: ${sc.title}` : ""}</p>
                  <span className="badge badge-violet">{sceneStatusLabel(sc.status)}</span>
                </div>
                {sc.description && <p className="mt-1 text-sm text-slate-400">{sc.description}</p>}
                {editingScriptId === sc.id ? (
                  <div className="mt-3 space-y-2">
                    <textarea
                      className="input min-h-[120px] w-full"
                      value={scriptDraft}
                      onChange={(e) => setScriptDraft(e.target.value)}
                      aria-label={`Script text for scene ${sc.number}`}
                    />
                    <div className="flex flex-wrap gap-2">
                      <button className="btn-primary btn-sm min-h-[48px]" onClick={() => saveScript(sc)} disabled={busy}>
                        {busy ? "Saving…" : "Save script"}
                      </button>
                      <button className="btn-ghost btn-sm min-h-[48px]" onClick={() => setEditingScriptId(null)}>
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {sc.script_text ? (
                      <p className="mt-2 whitespace-pre-wrap rounded-xl bg-black/40 p-3 text-sm text-slate-300">{sc.script_text}</p>
                    ) : (
                      <p className="mt-2 text-sm text-slate-500">No script text yet.</p>
                    )}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        className="btn-ghost btn-sm min-h-[48px]"
                        onClick={() => { setEditingScriptId(sc.id); setScriptDraft(sc.script_text); }}
                      >
                        Edit script
                      </button>
                      <select
                        className="input min-h-[48px]"
                        value={sc.status}
                        onChange={(e) => changeStatus(sc, e.target.value)}
                        disabled={busy}
                        aria-label={`Status for scene ${sc.number}`}
                      >
                        {SCENE_STATUSES.map((s) => (
                          <option key={s} value={s}>{sceneStatusLabel(s)}</option>
                        ))}
                      </select>
                      {confirmDeleteId === sc.id ? (
                        <>
                          <button className="btn-ghost btn-sm min-h-[48px] border-red-400/60 text-red-300" onClick={() => remove(sc)} disabled={busy}>
                            Confirm delete
                          </button>
                          <button className="btn-ghost btn-sm min-h-[48px]" onClick={() => setConfirmDeleteId(null)}>
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button className="btn-ghost btn-sm min-h-[48px]" onClick={() => setConfirmDeleteId(sc.id)}>
                          Delete
                        </button>
                      )}
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-slate-500">
          Scenes are written and tracked here — no scene rendering is wired on this page, and no generation is claimed.
        </p>
      </section>
    </div>
  );
}
