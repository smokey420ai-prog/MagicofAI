"use client";

/**
 * World Maker — world bible builder (V4 §41.1).
 * Geography, climate, history, factions, cultures, tech/magic
 * rules, economy, timelines, landmarks, relationships, conflicts.
 *
 * SOURCE OF TRUTH: the server (GET/POST /v1/worlds via the signed-in
 * /api/backend proxy). The bible (rules, factions, geography,
 * history) lives in the world's `bible` object; PATCHing it bumps
 * `canon_version` — the bible is versioned, never silently
 * rewritten. Worlds stored in this browser are a labelled local
 * draft cache only: they are shown separately and can be synced to
 * the server. The World Agent's contradiction check calls the
 * server (POST /v1/worlds/{id}/contradictions, rule-based) — when
 * the backend is not connected the check is disabled, never faked
 * with a local scan.
 */

import { useEffect, useState } from "react";
import {
  checkContradictions, createWorld, listWorlds,
  type ContradictionCheck, type World, type WorldBible,
} from "@/lib/creative";
import { loadLocal, saveLocal } from "@/lib/god";

const DRAFT_KEY = "worlds.list";

interface LocalWorld {
  id: string;
  name: string;
  bible: WorldBible;
  canonChanges: { at: string; text: string }[];
  created_at: string;
}

function bibleOf(w: World | LocalWorld): WorldBible {
  return w.bible ?? {};
}

export default function WorldsClient() {
  const [worlds, setWorlds] = useState<World[]>([]);
  const [backendLive, setBackendLive] = useState<boolean | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<LocalWorld[]>([]);
  const [name, setName] = useState("");
  const [rules, setRules] = useState("");
  const [factions, setFactions] = useState("");
  const [geography, setGeography] = useState("");
  const [history, setHistory] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [scene, setScene] = useState("");
  const [check, setCheck] = useState<ContradictionCheck | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDrafts(loadLocal<LocalWorld[]>(DRAFT_KEY, []));
    listWorlds().then((r) => {
      setBackendLive(r.live);
      if (r.live && r.data) setWorlds(r.data);
      else if (!r.live) setLoadError(r.error ?? "backend returned no worlds");
    });
  }, []);

  /** The list the main panel shows: server rows when live, local
   *  drafts (labelled) when the backend has not landed yet. */
  const shown: (World | LocalWorld)[] = backendLive ? worlds : drafts;
  const active = shown.find((w) => w.id === activeId) ?? shown[0] ?? null;

  async function create() {
    if (!name.trim() || busy) return;
    const bible: WorldBible = {
      rules: rules.trim(),
      factions: factions.trim(),
      geography: geography.trim(),
      history: history.trim(),
    };
    if (backendLive) {
      setBusy(true);
      const r = await createWorld({ name: name.trim(), bible });
      setBusy(false);
      if (!r.live || !r.data) {
        setNotice("The server did not save this world — it was not stored anywhere. Error: " + (r.error ?? "unknown"));
        return;
      }
      setWorlds((ws) => [r.data as World, ...ws]);
      setActiveId(r.data.id);
      setNotice("World saved to the server.");
    } else {
      const w: LocalWorld = {
        id: `world_${Date.now().toString(36)}`,
        name: name.trim(),
        bible,
        canonChanges: [],
        created_at: new Date().toISOString(),
      };
      const next = [w, ...drafts];
      setDrafts(next);
      saveLocal(DRAFT_KEY, next);
      setActiveId(w.id);
      setNotice("Saved as a local draft in this browser — the /worlds backend is not connected yet, so it is not on the server. It can be synced once the backend lands.");
    }
    setName(""); setRules(""); setFactions(""); setGeography(""); setHistory("");
  }

  async function syncDrafts() {
    if (!backendLive || drafts.length === 0 || busy) return;
    setBusy(true);
    let synced = 0;
    let failed = 0;
    const remaining: LocalWorld[] = [];
    for (const d of drafts) {
      const r = await createWorld({ name: d.name, bible: d.bible });
      if (r.live && r.data) { synced += 1; setWorlds((ws) => [r.data as World, ...ws]); }
      else { failed += 1; remaining.push(d); }
    }
    setDrafts(remaining);
    saveLocal(DRAFT_KEY, remaining);
    setBusy(false);
    setNotice(failed === 0
      ? `Synced ${synced} local draft(s) to the server.`
      : `Synced ${synced} draft(s); ${failed} could not be saved and stay in this browser.`);
  }

  /** Server-side rule-based contradiction check (POST
   *  /v1/worlds/{id}/contradictions). When the backend is not live
   *  the check is disabled — never faked with a local scan. */
  async function runCheck() {
    if (!active || !scene.trim() || checking) return;
    if (!backendLive) {
      setCheckError("backend not connected — the contradiction check needs the server.");
      return;
    }
    setChecking(true);
    setCheckError(null);
    setCheck(null);
    const r = await checkContradictions(active.id, { draft_text: scene.trim() });
    setChecking(false);
    if (!r.live || !r.data) {
      setCheckError("backend not connected — the contradiction check needs the server." + (r.error ? ` (${r.error})` : ""));
      return;
    }
    setCheck(r.data);
  }

  const canonLabel = (w: World | LocalWorld) =>
    "canon_version" in w ? `canon v${w.canon_version}` : `${w.canonChanges.length} canon change(s)`;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
        <p className="text-sm text-slate-300">
          A world bible comes before the map: rules first, then geography, factions and history.
          {backendLive === null
            ? " Checking the /worlds backend…"
            : backendLive
              ? " Worlds below are saved on the server. Editing a bible bumps its canon version — the bible is versioned, never silently rewritten."
              : " The /worlds backend is not connected yet — worlds below are stored in this browser only, and will not follow you to another device. They can be synced to the server once the backend lands."}
        </p>
        {!backendLive && loadError && backendLive !== null && (
          <p className="mt-1 text-xs text-slate-500">Backend said: {loadError}</p>
        )}
      </div>

      {notice && <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-sm text-amber-200">{notice}</p>}

      {backendLive && drafts.length > 0 && (
        <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-4">
          <p className="text-sm font-semibold text-amber-200">
            {drafts.length} local draft(s) in this browser — not on the server yet
          </p>
          <ul className="mt-2 space-y-1 text-sm text-slate-300">
            {drafts.map((d) => <li key={d.id}>• {d.name} <span className="text-xs text-slate-500">(local draft, {new Date(d.created_at).toLocaleDateString()})</span></li>)}
          </ul>
          <button className="btn-primary mt-3 min-h-[48px]" onClick={syncDrafts} disabled={busy}>
            {busy ? "Syncing…" : `Sync ${drafts.length} draft(s) to the server`}
          </button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="galaxy-panel space-y-3 p-5">
          <h2 className="text-lg font-bold text-white">Create a world bible</h2>
          <input className="input min-h-[48px] w-full" placeholder="World name (e.g. The Shattered Archipelago)" value={name} onChange={(e) => setName(e.target.value)} aria-label="World name" />
          <textarea className="input min-h-[80px] w-full" placeholder="Rules — the one rule magic/tech cannot break…" value={rules} onChange={(e) => setRules(e.target.value)} aria-label="World rules" />
          <textarea className="input min-h-[80px] w-full" placeholder="Factions — who wants what…" value={factions} onChange={(e) => setFactions(e.target.value)} aria-label="Factions" />
          <textarea className="input min-h-[80px] w-full" placeholder="Geography & climate…" value={geography} onChange={(e) => setGeography(e.target.value)} aria-label="Geography" />
          <textarea className="input min-h-[80px] w-full" placeholder="History & timeline…" value={history} onChange={(e) => setHistory(e.target.value)} aria-label="History" />
          <button className="btn-primary min-h-[48px]" onClick={create} disabled={!name.trim() || busy}>
            {busy ? "Saving…" : backendLive ? "Save world bible" : "Save world bible (local draft)"}
          </button>
        </section>

        <section className="galaxy-panel p-5">
          <h2 className="text-lg font-bold text-white">Your worlds</h2>
          {shown.length === 0 ? (
            <p className="mt-2 text-sm text-slate-400">No worlds yet — Starter includes 1 world, Creator unlimited.</p>
          ) : (
            <div className="mt-2 space-y-2">
              {shown.map((w) => (
                <button key={w.id} type="button" onClick={() => setActiveId(w.id)} className={`w-full rounded-xl border p-3 text-left ${active?.id === w.id ? "border-fuchsia-400/60 bg-fuchsia-500/10" : "border-white/10 bg-black/30"}`}>
                  <p className="font-semibold text-white">{w.name}</p>
                  <p className="text-xs text-slate-500">
                    Created {new Date(w.created_at).toLocaleDateString()} · {canonLabel(w)}
                    {!backendLive && " · local draft — this browser only"}
                  </p>
                </button>
              ))}
            </div>
          )}
          {active && (
            <div className="mt-4 rounded-xl bg-black/30 p-4">
              <p className="font-semibold text-white">{active.name}</p>
              <p className="mt-1 text-sm text-slate-300"><b>Rules:</b> {String(bibleOf(active).rules ?? "") || "—"}</p>
              <p className="mt-1 text-sm text-slate-300"><b>Factions:</b> {String(bibleOf(active).factions ?? "") || "—"}</p>
              <p className="mt-1 text-sm text-slate-300"><b>Geography:</b> {String(bibleOf(active).geography ?? "") || "—"}</p>
              <p className="mt-1 text-sm text-slate-300"><b>History:</b> {String(bibleOf(active).history ?? "") || "—"}</p>
            </div>
          )}
        </section>
      </div>

      {active && (
        <section className="galaxy-panel p-5">
          <h2 className="text-lg font-bold text-white">World Agent — contradiction check</h2>
          <p className="mt-1 text-sm text-slate-400">Paste a scene; the server checks it against your bible&apos;s rules, factions and geography. Rule-based server check — it matches wording against the bible, it is not a model reading the story and it cannot catch subtle or implied contradictions.</p>
          <textarea className="input mt-3 min-h-[96px] w-full" placeholder="A scene from your story…" value={scene} onChange={(e) => setScene(e.target.value)} aria-label="Scene to check" />
          <button className="btn-primary mt-3 min-h-[48px]" onClick={runCheck} disabled={!scene.trim() || checking || !backendLive}>
            {checking ? "Checking…" : "Check scene against the bible"}
          </button>
          {!backendLive && (
            <p className="mt-2 text-sm text-slate-400">backend not connected — the check needs the server.</p>
          )}
          {checkError && <p className="mt-3 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-200">{checkError}</p>}
          {check && (
            <div className="mt-3 space-y-2">
              <p className="text-sm text-slate-200">
                <span className="badge badge-amber">Rule-based server check</span>{" "}
                <span className="text-slate-400">
                  {check.world_name} · canon v{check.canon_version} · {check.method}
                  {check.checked_at ? ` · ${new Date(check.checked_at).toLocaleString()}` : ""}
                </span>
              </p>
              {check.count === 0 ? (
                <p className="rounded-xl bg-black/30 p-3 text-sm text-slate-200">✓ No contradictions found by the rule-based check.</p>
              ) : (
                <ul className="space-y-2">
                  {check.contradictions.map((c, i) => (
                    <li key={i} className="rounded-xl bg-black/30 p-3 text-sm text-slate-200">
                      <p>
                        <span className="font-semibold text-amber-200">⚠️ Possible contradiction</span>{" "}
                        <span className="text-slate-400">· {c.kind} · {c.field} · {c.severity}</span>
                      </p>
                      <p className="mt-1"><b>Bible:</b> {c.rule_text}</p>
                      <p className="mt-1"><b>Draft:</b> {c.evidence}</p>
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-xs text-slate-500">{check.note}</p>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
