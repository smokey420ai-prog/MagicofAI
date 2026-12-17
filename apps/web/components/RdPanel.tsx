"use client";

/**
 * Research & Upgrades panel (owner-only).
 *
 * Talks to the FastAPI backend through the owner-gated proxy
 * (/api/backend/rd/*). Research runs, proposal approval, apply and
 * rollback all happen server-side; this panel only renders state and
 * sends the owner's explicit decisions. Inside the pre-approval window
 * (Dec 7, 2026 – Mar 7, 2027) passing proposals auto-apply and show up
 * here as "applied (auto)"; hard-bound proposals always wait here for
 * an explicit Approve + Apply.
 */

import { useCallback, useEffect, useState } from "react";
import Card from "@/components/Card";
import EmptyState from "@/components/EmptyState";

export const RD_SECTIONS = [
  "general",
  "story",
  "image",
  "video",
  "music",
  "voice",
  "cartoon",
  "audio",
  "character",
  "code",
  "world",
  "learning",
  "business",
  "self",
];

interface Proposal {
  id: string;
  title: string;
  summary: string | null;
  category: string;
  section: string;
  status: string;
  sources: { title: string; url: string }[];
  files: { path: string; action: string; lines: number }[];
  diff_summary: string | null;
  test_results: Record<string, unknown>;
  version: number | null;
}

interface Version {
  id: string;
  proposal_id: string;
  version: number;
  status: string;
  applied_at: string;
  rolled_back_at: string | null;
}

interface RunResult {
  status: string;
  mode: string;
  proposals_created: number;
  error: string | null;
}

const STATUS_BADGE: Record<string, string> = {
  proposed: "badge-amber",
  approved: "badge-violet",
  applied: "badge-green",
  rejected: "badge-red",
  failed: "badge-red",
  rolled_back: "badge-red",
  stale: "badge-red",
};

async function proxy<T>(path: string, init?: RequestInit, timeoutMs = 30000): Promise<{ ok: boolean; data: T | null; status: number }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`/api/backend/${path}`, {
      ...init,
      signal: ctrl.signal,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
    const data = (await res.json().catch(() => null)) as T | null;
    return { ok: res.ok, data, status: res.status };
  } catch {
    return { ok: false, data: null, status: 0 };
  } finally {
    clearTimeout(timer);
  }
}

function gateSummary(t: Record<string, unknown>): string {
  const smoke = t.smoke as { passed?: number; failed?: number; total?: number } | undefined;
  const compile = t.py_compile as { ok?: boolean } | undefined;
  if (t.ok === true) {
    return `gate passed${smoke ? ` — smoke ${smoke.passed}/${smoke.total}` : ""}${compile ? " · py_compile ok" : ""}`;
  }
  if (t.ok === false) {
    return `gate FAILED${smoke ? ` — smoke ${smoke.passed}/${smoke.total} (${smoke.failed} failed)` : ""}${compile && compile.ok === false ? " · py_compile failed" : ""}`;
  }
  return "gate not run";
}

export default function RdPanel() {
  const [proposals, setProposals] = useState<Proposal[] | null>(null);
  const [versions, setVersions] = useState<Version[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [runTopic, setRunTopic] = useState("");
  const [runSection, setRunSection] = useState("general");
  const [runResult, setRunResult] = useState<RunResult | null>(null);

  const [topicTitle, setTopicTitle] = useState("");
  const [topicSection, setTopicSection] = useState("general");
  const [topicUrl, setTopicUrl] = useState("");

  const refresh = useCallback(async () => {
    const p = await proxy<Proposal[]>("rd/proposals?limit=50");
    if (p.ok && p.data) setProposals(p.data);
    else setError("Backend not connected — proposals unavailable.");
    const v = await proxy<Version[]>("rd/versions?limit=20");
    if (v.ok && v.data) setVersions(v.data);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function act(label: string, path: string, body?: unknown) {
    setBusy(label);
    setNotice(null);
    setError(null);
    const r = await proxy<unknown>(path, { method: "POST", body: JSON.stringify(body ?? {}) }, 300000);
    setBusy(null);
    if (!r.ok) {
      const detail = (r.data as { detail?: string } | null)?.detail;
      setError(detail ?? `Action failed (HTTP ${r.status || "unreachable"})`);
      return;
    }
    setNotice("Done.");
    await refresh();
  }

  async function runResearch() {
    if (!runTopic.trim()) return;
    setBusy("research");
    setNotice(null);
    setError(null);
    setRunResult(null);
    const r = await proxy<RunResult>(
      "rd/research/run",
      { method: "POST", body: JSON.stringify({ topic_text: runTopic.trim(), section: runSection }) },
      300000
    );
    setBusy(null);
    if (!r.ok || !r.data) {
      setError((r.data as { detail?: string } | null)?.detail ?? "Research run failed.");
      return;
    }
    setRunResult(r.data);
    setNotice(
      `Research ${r.data.status} (${r.data.mode}) — ${r.data.proposals_created} proposal(s) created.` +
        (r.data.error ? ` Note: ${r.data.error}` : "")
    );
    await refresh();
  }

  async function submitTopic() {
    if (!topicTitle.trim()) return;
    await act("topic", "rd/topics", {
      title: topicTitle.trim(),
      section: topicSection,
      source_url: topicUrl.trim() || null,
    });
    setTopicTitle("");
    setTopicUrl("");
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <p className="font-semibold text-white">🔬 Run research on demand</p>
          <p className="mt-1 text-sm text-slate-400">
            The R&amp;D agents research free sources for the section and draft upgrade proposals.
            Passing proposals auto-apply inside the pre-approval window; everything else waits
            below for your approval.
          </p>
          <div className="mt-3 space-y-2">
            <input
              className="input"
              placeholder="e.g. Best free video generation models"
              value={runTopic}
              onChange={(e) => setRunTopic(e.target.value)}
            />
            <div className="flex gap-2">
              <select className="input max-w-48" value={runSection} onChange={(e) => setRunSection(e.target.value)}>
                {RD_SECTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <button className="btn-primary flex-1" onClick={runResearch} disabled={busy === "research" || !runTopic.trim()}>
                {busy === "research" ? "Researching…" : "Run research"}
              </button>
            </div>
            {runResult && (
              <p className="text-xs text-slate-400">
                Last run: {runResult.status} · mode {runResult.mode} · {runResult.proposals_created} proposal(s)
              </p>
            )}
          </div>
        </Card>
        <Card>
          <p className="font-semibold text-white">➕ Queue a research topic</p>
          <p className="mt-1 text-sm text-slate-400">
            Topics you submit are researched on the next run (manual or scheduled). Add a source
            URL and the agents start there.
          </p>
          <div className="mt-3 space-y-2">
            <input
              className="input"
              placeholder="Topic title"
              value={topicTitle}
              onChange={(e) => setTopicTitle(e.target.value)}
            />
            <div className="flex gap-2">
              <select className="input max-w-48" value={topicSection} onChange={(e) => setTopicSection(e.target.value)}>
                {RD_SECTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <input
                className="input flex-1"
                placeholder="Source URL (optional)"
                value={topicUrl}
                onChange={(e) => setTopicUrl(e.target.value)}
              />
            </div>
            <button className="btn-primary" onClick={submitTopic} disabled={busy === "topic" || !topicTitle.trim()}>
              Queue topic
            </button>
          </div>
        </Card>
      </div>

      {notice && <p className="badge badge-green">{notice}</p>}
      {error && <p className="badge badge-red">{error}</p>}

      <div>
        <h2 className="text-lg font-bold text-white">Upgrade proposals</h2>
        {!proposals ? (
          <p className="mt-2 text-sm text-slate-400">Loading…</p>
        ) : proposals.length === 0 ? (
          <EmptyState icon="🔬" title="No proposals yet" sub="Run research above — the agents draft proposals with sources, diffs and test results." />
        ) : (
          <div className="mt-3 space-y-4">
            {proposals.map((p) => (
              <Card key={p.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-white">{p.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-400">{p.summary}</p>
                    <p className="mt-2 flex flex-wrap gap-2 text-xs">
                      <span className="badge badge-violet">{p.section}</span>
                      <span className="badge badge-amber">{p.category}</span>
                      {p.version !== null && <span className="badge badge-green">v{p.version}</span>}
                    </p>
                    {p.sources.length > 0 && (
                      <p className="mt-2 text-xs text-slate-500">
                        Research:{" "}
                        {p.sources.slice(0, 4).map((s, i) => (
                          <span key={i}>
                            {i > 0 && " · "}
                            <a className="text-fuchsia-300 underline" href={s.url} target="_blank" rel="noreferrer">
                              {s.title}
                            </a>
                          </span>
                        ))}
                      </p>
                    )}
                    <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-black/30 p-2 text-xs text-slate-300">
                      {p.diff_summary ?? "—"}
                    </pre>
                    <p className="mt-2 text-xs text-slate-400">
                      Files: {p.files.map((f) => `${f.action} ${f.path}`).join(" · ") || "—"}
                    </p>
                    <p className="mt-1 text-xs font-medium text-slate-300">{gateSummary(p.test_results)}</p>
                  </div>
                  <span className={`badge shrink-0 ${STATUS_BADGE[p.status] ?? "badge-amber"}`}>{p.status}</span>
                </div>
                <div className="mt-4 flex flex-wrap gap-2 border-t divider pt-4">
                  {p.status === "proposed" && (
                    <>
                      <button
                        className="btn-primary btn-sm"
                        disabled={busy !== null}
                        onClick={() => act(`approve-${p.id}`, `rd/proposals/${p.id}/approve`)}
                      >
                        ✓ Approve
                      </button>
                      <button
                        className="btn-sm rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-1.5 text-sm font-medium text-red-300 hover:bg-red-400/20"
                        disabled={busy !== null}
                        onClick={() => act(`reject-${p.id}`, `rd/proposals/${p.id}/reject`)}
                      >
                        ✕ Reject
                      </button>
                    </>
                  )}
                  {p.status === "approved" && (
                    <button
                      className="btn-primary btn-sm"
                      disabled={busy !== null}
                      onClick={() => act(`apply-${p.id}`, `rd/proposals/${p.id}/apply`)}
                    >
                      ⇪ Apply upgrade (backed up, gate re-run)
                    </button>
                  )}
                  {p.status === "applied" && p.version !== null && (
                    <button
                      className="btn-sm rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-sm font-medium text-amber-300 hover:bg-amber-400/20"
                      disabled={busy !== null}
                      onClick={() => act(`rollback-${p.id}`, `rd/proposals/${p.id}/rollback`)}
                    >
                      ↩ Roll back v{p.version}
                    </button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <div>
        <h2 className="text-lg font-bold text-white">Applied versions</h2>
        {!versions ? (
          <p className="mt-2 text-sm text-slate-400">Loading…</p>
        ) : versions.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">Nothing applied yet.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {versions.map((v) => (
              <Card key={v.id} className="!p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-white">
                    <b>v{v.version}</b> · {v.status}
                    {v.rolled_back_at ? ` · rolled back ${v.rolled_back_at.slice(0, 10)}` : ""}
                    <span className="text-slate-400"> · applied {v.applied_at.slice(0, 10)}</span>
                  </p>
                  {v.status === "applied" && (
                    <button
                      className="btn-sm rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-sm font-medium text-amber-300 hover:bg-amber-400/20"
                      disabled={busy !== null}
                      onClick={() => act(`rollback-v${v.version}`, `rd/versions/${v.version}/rollback`)}
                    >
                      ↩ Roll back
                    </button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
