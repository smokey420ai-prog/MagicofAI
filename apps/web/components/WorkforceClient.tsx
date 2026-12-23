"use client";

/**
 * Owner Agent Workforce — roster, task board, run/assign controls
 * and the Low-Risk Policy panel. Owner-only (owner layout +
 * server-side enforcement). Talks to v1/owner/workforce* through
 * the signed-in /api/backend proxy; until that backend lands it
 * falls back to the existing builder-team endpoints and says so.
 * Nothing here is faked: an unreachable backend shows an error,
 * and the standing policy is labelled as standing policy.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import EmptyState from "@/components/EmptyState";
import WorkforceVoice, { type VoiceAgent } from "@/components/WorkforceVoice";
import { godGet, godPatch, godPost } from "@/lib/god";
import {
  STANDING_POLICY,
  STANDING_PREAPPROVAL,
  assignWorkforceTask,
  getWorkforce,
  policyEntryText,
  runWorkforce,
  summarizeResult,
  type PolicyEntry,
  type Preapproval,
  type WorkforceAgent,
  type WorkforceData,
  type WorkforcePolicy,
  type WorkforceTask,
} from "@/lib/workforce";
import {
  assignBuilderTask,
  builderAgentStatus,
  getBuilderTeam,
  runBuilderCycle,
  runBuilderTask,
} from "@/lib/v11";

type Source = "workforce" | "builder-team";

interface BoardTask extends WorkforceTask {
  agentName: string;
  roleKey: string;
}

/** kind=idea approval items (Idea Agent pitches) from GET owner/approvals. */
interface IdeaItem {
  id: string;
  kind?: string;
  title: string;
  detail?: string | null;
  risk?: string | null;
  status?: string;
  requested_by?: string | null;
  created_at?: string | null;
  payload?: Record<string, unknown> | null;
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : null;
}

function riskBadge(risk: string): string {
  const r = risk.toLowerCase();
  if (r.includes("high") || r.includes("critical")) return "badge badge-red";
  if (r.includes("med")) return "badge badge-amber";
  if (r.includes("low")) return "badge badge-green";
  return "badge badge-violet";
}

function ideaSources(v: unknown): { title: string; url?: string }[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((item) => {
    if (typeof item === "string") return [{ title: item }];
    if (item && typeof item === "object") {
      const o = item as Record<string, unknown>;
      const title = str(o.title) ?? str(o.name) ?? str(o.url);
      if (title) return [{ title, url: str(o.url) ?? undefined }];
    }
    return [];
  });
}

const DONE = new Set(["done", "completed", "complete", "succeeded", "success", "applied"]);
const FAILED = new Set(["failed", "error", "blocked", "cancelled", "canceled", "rejected"]);
const RUNNING = new Set(["running", "working", "in_progress", "in-progress", "active"]);

function statusBadge(status?: string): string {
  const s = (status ?? "").toLowerCase();
  if (DONE.has(s) || s === "idle" || s === "ready") return "badge badge-green";
  if (FAILED.has(s)) return "badge badge-red";
  if (RUNNING.has(s) || s === "queued" || s === "pending" || s === "paused" || s === "awaiting_approval")
    return "badge badge-amber";
  return "badge badge-violet";
}

function pretty(status?: string): string {
  return (status ?? "unknown").replaceAll("_", " ");
}

function agentCounts(agent: WorkforceAgent): { queued: number; completed: number } {
  const tasks = agent.tasks ?? [];
  return {
    queued:
      agent.queued ??
      tasks.filter((t) => ["queued", "pending"].includes((t.status ?? "").toLowerCase())).length,
    completed:
      agent.completed ?? tasks.filter((t) => DONE.has((t.status ?? "").toLowerCase())).length,
  };
}

function fmtDate(value?: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function daysUntil(value?: string): number | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return Math.ceil((d.getTime() - Date.now()) / 86_400_000);
}

function TaskResult({ task }: { task: WorkforceTask }) {
  const summary = summarizeResult(task.result);
  const isObject = task.result != null && typeof task.result === "object";
  if (!summary && !task.error) return null;
  return (
    <div className="mt-1.5 space-y-1">
      {task.error && <p className="text-sm text-red-300">{task.error}</p>}
      {summary && <p className="text-sm leading-relaxed text-slate-400">{summary}</p>}
      {isObject && (
        <details>
          <summary className="cursor-pointer text-xs text-fuchsia-300">Full result</summary>
          <pre className="mt-1 max-h-44 overflow-auto whitespace-pre-wrap rounded-lg bg-black/30 p-2 text-xs text-slate-300">
            {JSON.stringify(task.result, null, 1).slice(0, 3000)}
          </pre>
        </details>
      )}
    </div>
  );
}

function PolicyColumn({
  title,
  icon,
  entries,
  tone,
}: {
  title: string;
  icon: string;
  entries: PolicyEntry[];
  tone: "green" | "amber" | "red";
}) {
  const dot =
    tone === "green" ? "bg-emerald-400" : tone === "amber" ? "bg-amber-400" : "bg-red-400";
  const border =
    tone === "green"
      ? "border-emerald-400/25"
      : tone === "amber"
        ? "border-amber-400/25"
        : "border-red-400/25";
  return (
    <div className={`rounded-2xl border ${border} bg-black/30 p-4`}>
      <p className="font-semibold text-white">
        {icon} {title}
      </p>
      {entries.length === 0 ? (
        <p className="mt-2 text-sm text-slate-500">Nothing listed.</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {entries.map((entry, i) => {
            const { title: t, detail } = policyEntryText(entry);
            return (
              <li key={i} className="flex gap-2 text-sm leading-relaxed text-slate-300">
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot}`} />
                <span>
                  {t}
                  {detail && <span className="block text-xs text-slate-500">{detail}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function WorkforceClient() {
  const [data, setData] = useState<WorkforceData | null>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [pendingApprovals, setPendingApprovals] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [boardFilter, setBoardFilter] = useState<string>("all");
  const [form, setForm] = useState({ role_key: "", title: "", detail: "" });
  const [ideas, setIdeas] = useState<IdeaItem[]>([]);
  const [bugApprovals, setBugApprovals] = useState<IdeaItem[]>([]);
  const [pendingItems, setPendingItems] = useState<IdeaItem[]>([]);
  const [voiceAgentKey, setVoiceAgentKey] = useState<string>("");
  const [voiceSignal, setVoiceSignal] = useState(0);
  const voiceRef = useRef<HTMLDivElement>(null);
  const [confirmIdea, setConfirmIdea] = useState<{
    id: string;
    decision: "approved" | "rejected";
  } | null>(null);
  const assignRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const r = await getWorkforce();
    let next: WorkforceData | null = null;
    let nextSource: Source | null = null;
    if (r.live && r.data && (Array.isArray(r.data.team) || Array.isArray(r.data.agents))) {
      next = { ...r.data, team: r.data.team ?? r.data.agents ?? [] };
      nextSource = "workforce";
    } else {
      // Workforce backend not live yet — same agents via builder team.
      const b = await getBuilderTeam();
      if (b.live && b.data) {
        next = { team: b.data.team, note: b.data.note };
        nextSource = "builder-team";
      } else {
        setError(
          b.error ||
            r.error ||
            "Backend not connected — the agent workforce is unavailable right now."
        );
      }
    }
    if (next) {
      setData(next);
      setSource(nextSource);
      setError(null);
      setForm((f) =>
        f.role_key || !(next?.team?.length)
          ? f
          : { ...f, role_key: next.team[0]?.role_key ?? "" }
      );
      // Pending approvals double as the Idea Agent's pitch list
      // (kind=idea) and the Approval Buttons badge count.
      const p = await godGet<IdeaItem[]>("owner/approvals?status=pending", true);
      if (p.live && Array.isArray(p.data)) {
        const pending = p.data;
        setPendingItems(pending);
        setIdeas(
          pending
            .filter((i) => (i.kind ?? "").toLowerCase() === "idea")
            .sort((a, b) => {
              const sa = typeof a.payload?.score === "number" ? a.payload.score : -Infinity;
              const sb = typeof b.payload?.score === "number" ? b.payload.score : -Infinity;
              if (sb !== sa) return sb - sa;
              return (b.created_at ?? "").localeCompare(a.created_at ?? "");
            })
        );
        setBugApprovals(
          pending.filter((i) => /bug|error|fix|repair/.test((i.kind ?? "").toLowerCase()))
        );
        setPendingApprovals(
          typeof next.pending_approvals === "number" ? next.pending_approvals : pending.length
        );
      } else {
        setIdeas([]);
        setBugApprovals([]);
        setPendingItems([]);
        if (typeof next.pending_approvals === "number") {
          setPendingApprovals(next.pending_approvals);
        } else {
          const q = await godGet<unknown[]>("rd/approvals?limit=50", true);
          if (q.live && Array.isArray(q.data)) setPendingApprovals(q.data.length);
        }
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const team = useMemo(() => data?.team ?? [], [data]);
  const board = useMemo<BoardTask[]>(
    () =>
      team.flatMap((agent) =>
        (agent.tasks ?? []).map((t) => ({
          ...t,
          agentName: agent.name ?? agent.role_key ?? "Agent",
          roleKey: agent.role_key ?? "",
        }))
      ),
    [team]
  );
  const totals = useMemo(() => {
    let queued = 0;
    let completed = 0;
    for (const agent of team) {
      const c = agentCounts(agent);
      queued += c.queued;
      completed += c.completed;
    }
    return { queued, completed };
  }, [team]);

  const roster = useMemo<WorkforceAgent[]>(() => {
    const hasIdea = team.some(
      (a) =>
        (a.role_key ?? "").toLowerCase().includes("idea") ||
        (a.name ?? "").toLowerCase().includes("idea")
    );
    if (hasIdea) return team;
    return [
      ...team,
      {
        name: "Idea Agent",
        role_key: "__idea_agent_pending__",
        description:
          "Researches and ranks new ideas for Magic of AI Multiverse — features, makers, growth — and pitches them above with effort, impact, risk and sources.",
        status: "setup",
        ongoing_duty: "Pitch ranked ideas for your approval; build only what you approve.",
        queued: ideas.length,
        completed: 0,
        tasks: [],
      },
    ];
  }, [team, ideas.length]);

  const voiceAgents = useMemo<VoiceAgent[]>(
    () =>
      roster.map((a) => ({
        name: a.name ?? pretty(a.role_key),
        role_key:
          a.role_key === "__idea_agent_pending__" ? "idea" : a.role_key ?? a.name ?? "agent",
        speaker: a.speaker,
      })),
    [roster]
  );
  const voiceAgent =
    voiceAgents.find((a) => a.role_key === voiceAgentKey) ?? voiceAgents[0] ?? null;

  // Bug/error sweep: backend findings + bug-fix tasks on the board
  // + fix items queued for approval. Low-risk fixes auto-apply
  // (logged, rollback); bigger ones wait for the approval button.
  const sweep = useMemo(() => {
    const findings = data?.bugs ?? data?.findings ?? data?.sweep?.findings ?? [];
    const bugTasks = board.filter((t) =>
      /bug|error|fix|repair|sweep|crash/.test(
        `${t.kind ?? ""} ${t.title ?? ""}`.toLowerCase()
      )
    );
    const isAuto = (status?: string, flag?: boolean) =>
      flag === true ||
      ["auto_applied", "auto-applied", "applied", "fixed"].includes(
        (status ?? "").toLowerCase()
      );
    const autoApplied =
      findings.filter((f) => isAuto(f.fix_status ?? f.status, f.auto_applied)).length +
      bugTasks.filter((t) => DONE.has((t.status ?? "").toLowerCase())).length;
    const queuedForApproval =
      bugApprovals.length +
      findings.filter((f) =>
        /await|queue|pending|approval/.test((f.fix_status ?? f.status ?? "").toLowerCase())
      ).length;
    const failed =
      findings.filter((f) => FAILED.has((f.fix_status ?? f.status ?? "").toLowerCase())).length +
      bugTasks.filter((t) => FAILED.has((t.status ?? "").toLowerCase())).length;
    return { findings, bugTasks, autoApplied, queuedForApproval, failed };
  }, [data, board, bugApprovals]);

  const policy: WorkforcePolicy = data?.policy ?? STANDING_POLICY;
  const policyIsLive = Boolean(data?.policy);
  const preapproval: Preapproval = data?.preapproval ?? STANDING_PREAPPROVAL;
  const preEnd = preapproval.end ?? preapproval.until;
  const preDays = preapproval.days_remaining ?? daysUntil(preEnd);
  const preActive =
    preapproval.active ?? (preapproval.revoked ? false : preDays == null || preDays >= 0);

  async function runAll() {
    setBusy("run");
    setError(null);
    setNotice(null);
    const r = await runWorkforce();
    if (r.live && r.data) {
      const ran = r.data.ran ?? r.data.results ?? r.data.tasks ?? r.data.items ?? [];
      const lines = (Array.isArray(ran) ? ran : [])
        .slice(0, 8)
        .map((item) => {
          if (item && typeof item === "object") {
            const o = item as Record<string, unknown>;
            const label = o.title ?? o.name ?? o.role_key ?? o.agent;
            const st = o.status ?? o.state;
            return [label, st].filter(Boolean).join(" — ") || summarizeResult(item);
          }
          return summarizeResult(item);
        })
        .filter(Boolean);
      setNotice(
        [
          `Workforce ran${Array.isArray(ran) && ran.length ? ` — ${ran.length} task(s) worked` : ""}.`,
          r.data.note ?? r.data.message ?? "",
          ...lines.map((l) => `• ${l}`),
        ]
          .filter(Boolean)
          .join("\n")
      );
      if (typeof r.data.pending_approvals === "number")
        setPendingApprovals(r.data.pending_approvals);
    } else if (r.status === 404 || r.status === 405) {
      const c = await runBuilderCycle();
      if (c.live && c.data)
        setNotice(
          `Ran the builder-team ongoing-duty cycle (${c.data.ran?.length ?? 0} task(s)). ${c.data.note ?? ""}`.trim()
        );
      else setError(c.error || "The workforce run did not go through.");
    } else {
      setError(r.error || "The workforce run did not go through.");
    }
    await load();
    setBusy(null);
  }

  async function assign() {
    const title = form.title.trim();
    if (!form.role_key || !title) {
      setError("Pick an agent and give the task a title first.");
      return;
    }
    setBusy("assign");
    setError(null);
    setNotice(null);
    const r = await assignWorkforceTask(form.role_key, title, form.detail.trim());
    if (r.live) {
      setNotice(`Assigned “${title}” — it is on the board below.`);
      setForm((f) => ({ ...f, title: "", detail: "" }));
    } else if (r.status === 404 || r.status === 405) {
      const b = await assignBuilderTask(form.role_key, title, form.detail.trim());
      if (b.live) {
        setNotice(`Assigned “${title}” via the builder team — it is on the board below.`);
        setForm((f) => ({ ...f, title: "", detail: "" }));
      } else setError(b.error || "Assigning that task did not work.");
    } else {
      setError(r.error || "Assigning that task did not work.");
    }
    await load();
    setBusy(null);
  }

  async function act(key: string, fn: () => Promise<{ live: boolean; error?: string | null }>) {
    setBusy(key);
    setError(null);
    const r = await fn();
    if (!r.live) setError(r.error || "That did not work.");
    await load();
    setBusy(null);
  }

  async function runBrain(kind: "core-scanner" | "self-evolving") {
    setBusy(kind);
    setError(null);
    setNotice(null);
    const r = await godPost<Record<string, unknown>>(
      `v1/owner/${kind}/run`, {}, true);
    if (r.live && r.data) {
      const d = r.data as Record<string, unknown>;
      const scan = (d.core_scan ?? d) as Record<string, unknown>;
      setNotice(
        kind === "core-scanner"
          ? `🔍 Core scan done — health ${scan.health_score}/100, ${scan.findings_total} finding(s). High findings are on your Approval Buttons; medium ones became fix tasks.`
          : `🧬 Self-evolving cycle done — eval ${(d.eval as Record<string, unknown>)?.passed}/${(d.eval as Record<string, unknown>)?.total}, core health ${scan.health_score}/100, lessons recorded ${d.decision_lessons_recorded}.`);
    } else {
      setError(r.error || "That run did not go through (it rides the next deploy if not live yet).");
    }
    await load();
    setBusy(null);
  }

  async function decideApproval(
    idea: { id: string; title: string; kind?: string },
    decision: "approved" | "rejected"
  ): Promise<boolean> {
    setBusy(`idea-${idea.id}`);
    setError(null);
    setNotice(null);
    // Approving executes/builds only this idea (backend contract).
    const r = await godPatch<Record<string, unknown>>(
      `owner/approvals/${idea.id}`,
      { status: decision },
      true
    );
    let ok = r.live;
    let viaQueue = false;
    if (!ok && (r.status === 404 || r.status === 405)) {
      const q = await godPost<Record<string, unknown>>(
        `rd/approvals/${idea.id}/decide`,
        { decision },
        true
      );
      ok = q.live;
      viaQueue = q.live;
      if (!ok) setError(q.error || r.error || "That decision did not go through.");
    } else if (!ok) {
      setError(r.error || "That decision did not go through.");
    }
    if (ok) {
      const exec =
        summarizeResult(r.data?.execution_result) ??
        summarizeResult(r.data?.execution) ??
        summarizeResult(r.data?.result);
      setNotice(
        decision === "approved"
          ? `💡 Approved — building “${idea.title}”.${exec ? ` ${exec}` : ""}${viaQueue ? " (Recorded via the approval queue; no execution result returned yet.)" : ""}`
          : `Rejected “${idea.title}” — discarded.`
      );
      setIdeas((list) => list.filter((i) => i.id !== idea.id));
    }
    setConfirmIdea(null);
    await load();
    setBusy(null);
    return ok;
  }

  const decideIdea = (idea: IdeaItem, decision: "approved" | "rejected") =>
    decideApproval(idea, decision);

  function talkTo(agent: WorkforceAgent) {
    const key =
      agent.role_key === "__idea_agent_pending__" ? "idea" : agent.role_key ?? "";
    setVoiceAgentKey(key);
    setVoiceSignal((n) => n + 1);
    voiceRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function assignTo(agent: WorkforceAgent) {
    setForm((f) => ({ ...f, role_key: agent.role_key ?? f.role_key }));
    assignRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  if (loading && !data)
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="galaxy-skeleton h-24 rounded-2xl" />
        <div className="grid gap-4 md:grid-cols-2">
          <div className="galaxy-skeleton h-44 rounded-2xl" />
          <div className="galaxy-skeleton h-44 rounded-2xl" />
        </div>
        <p className="text-sm text-slate-400">Loading your agent workforce…</p>
      </div>
    );

  if (!data)
    return (
      <div className="space-y-4">
        <EmptyState
          icon="🤖"
          title="Workforce unavailable"
          sub={error ?? "Backend not connected — the agent workforce is unavailable right now."}
          action={
            <button className="btn-primary" onClick={() => void load()}>
              Try again
            </button>
          }
        />
      </div>
    );

  const columns: { key: string; label: string; icon: string; match: (s: string) => boolean }[] = [
    { key: "queued", label: "Queued", icon: "🕐", match: (s) => s === "queued" || s === "pending" },
    { key: "running", label: "Working", icon: "⚙️", match: (s) => RUNNING.has(s) },
    {
      key: "awaiting",
      label: "Waiting on you",
      icon: "✅",
      match: (s) => s === "awaiting_approval" || s === "needs_approval",
    },
    { key: "done", label: "Done", icon: "🏁", match: (s) => DONE.has(s) },
    { key: "failed", label: "Failed / blocked", icon: "⚠️", match: (s) => FAILED.has(s) },
  ];
  const visibleColumns =
    boardFilter === "all" ? columns : columns.filter((c) => c.key === boardFilter);
  const otherTasks = board.filter(
    (t) => !columns.some((c) => c.match((t.status ?? "").toLowerCase()))
  );

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          className="btn-primary px-6 py-3 text-base"
          disabled={busy !== null}
          onClick={() => void runAll()}
        >
          {busy === "run" ? "Workforce working…" : "▶ Run workforce now"}
        </button>
        <Link
          href="/owner/approvals"
          className="btn-ghost relative inline-flex items-center gap-2 px-5 py-3"
        >
          ✅ Approval Buttons
          {pendingApprovals != null && pendingApprovals > 0 && (
            <span className="rounded-full bg-fuchsia-500 px-2 py-0.5 text-xs font-bold text-white">
              {pendingApprovals} waiting
            </span>
          )}
          {pendingApprovals === 0 && <span className="text-xs text-slate-400">all clear</span>}
        </Link>
        <button className="btn-ghost px-5 py-3" disabled={busy !== null} onClick={() => void runBrain("core-scanner")}>
          {busy === "core-scanner" ? "Scanning cores…" : "🔍 Run Core Scanner"}
        </button>
        <button className="btn-ghost px-5 py-3" disabled={busy !== null} onClick={() => void runBrain("self-evolving")}>
          {busy === "self-evolving" ? "Evolving…" : "🧬 Run Self-Evolving Cycle"}
        </button>
        <button className="btn-ghost px-5 py-3" disabled={busy !== null || loading} onClick={() => void load()}>
          {loading ? "Refreshing…" : "↻ Refresh"}
        </button>
        <a className="btn-ghost px-5 py-3" href="/api/backend/v1/owner/workforce/agents.yaml" download="workforce-agents.yaml">
          ⬇ Agents YAML (Talkd-style)
        </a>
        {source === "builder-team" && (
          <span className="badge badge-amber">
            Workforce endpoint not live yet — showing the builder team
          </span>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="whitespace-pre-wrap rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-sm text-emerald-200">
          {notice}
        </div>
      )}
      {data.note && <p className="text-sm text-slate-400">{data.note}</p>}

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Agents on the team", value: team.length, icon: "🤖" },
          { label: "Tasks queued", value: totals.queued, icon: "🕐" },
          { label: "Tasks completed", value: totals.completed, icon: "🏁" },
          {
            label: "Waiting on your approval",
            value: pendingApprovals ?? "—",
            icon: "✅",
          },
        ].map((s) => (
          <Card key={s.label} className="!p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {s.icon} {s.label}
            </p>
            <p className="mt-1 text-3xl font-black text-white">{s.value}</p>
          </Card>
        ))}
      </div>

      {/* Voice channel */}
      <div ref={voiceRef}>
        <WorkforceVoice
          agents={voiceAgents}
          agent={voiceAgent}
          onAgentChange={(a) => setVoiceAgentKey(a.role_key)}
          startSignal={voiceSignal}
          pendingItems={pendingItems}
          onVoiceDecide={decideApproval}
        />
      </div>

      {/* Ideas from the Idea Agent */}
      <Card
        title="💡 Ideas from your Idea Agent"
        sub="Ranked ideas for Magic of AI Multiverse. Approve = build it (only that idea); Reject = discard it."
        action={
          ideas.length > 0 ? (
            <span className="badge badge-violet">{ideas.length} waiting</span>
          ) : undefined
        }
      >
        {ideas.length === 0 ? (
          <EmptyState
            icon="💡"
            title="No ideas waiting"
            sub="When the Idea Agent pitches something, it lands here ranked with its pitch, effort, impact and sources — ready for your Approve or Reject."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {ideas.map((idea, idx) => {
              const p = idea.payload ?? {};
              const pitch =
                str(p.pitch) ?? str(p.summary) ?? idea.detail ?? null;
              const effort = str(p.effort);
              const impact = str(p.impact);
              const score = typeof p.score === "number" ? p.score : null;
              const sources = ideaSources(p.sources);
              const confirming = confirmIdea?.id === idea.id ? confirmIdea.decision : null;
              const isBusy = busy === `idea-${idea.id}`;
              return (
                <div
                  key={idea.id}
                  className="flex flex-col rounded-2xl border border-fuchsia-400/25 bg-black/30 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold leading-snug text-white">
                      <span className="mr-1.5 text-fuchsia-300">#{idx + 1}</span>
                      {idea.title}
                    </p>
                    {score != null && <span className="hud-chip shrink-0">score {score}</span>}
                  </div>
                  {pitch && (
                    <p className="mt-2 text-sm leading-relaxed text-slate-400">{pitch}</p>
                  )}
                  <p className="mt-3 flex flex-wrap gap-1.5 text-xs">
                    {effort && <span className="badge badge-violet">effort: {pretty(effort)}</span>}
                    {impact && <span className="badge badge-green">impact: {pretty(impact)}</span>}
                    {idea.risk && (
                      <span className={riskBadge(idea.risk)}>risk: {pretty(idea.risk)}</span>
                    )}
                    <span className="badge badge-violet">
                      by {idea.requested_by ?? str(p.agent) ?? "Idea Agent"}
                    </span>
                    {idea.created_at && (
                      <span className="badge badge-violet">{fmtDate(idea.created_at)}</span>
                    )}
                  </p>
                  {sources.length > 0 && (
                    <p className="mt-2 text-xs leading-relaxed text-slate-500">
                      Sources:{" "}
                      {sources.slice(0, 4).map((s, i) => (
                        <span key={i}>
                          {i > 0 && " · "}
                          {s.url ? (
                            <a
                              className="text-fuchsia-300 underline"
                              href={s.url}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {s.title}
                            </a>
                          ) : (
                            s.title
                          )}
                        </span>
                      ))}
                    </p>
                  )}
                  {confirming ? (
                    <div className="mt-4 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3">
                      <p className="text-sm text-amber-200">
                        {confirming === "approved"
                          ? "Build this idea? Approving runs only this one."
                          : "Reject this idea? It will be discarded."}
                      </p>
                      <div className="mt-2 flex gap-2">
                        <button
                          className={
                            confirming === "approved"
                              ? "btn-primary flex-1 px-4 py-2.5"
                              : "flex-1 rounded-lg border border-red-400/40 bg-red-400/15 px-4 py-2.5 text-sm font-semibold text-red-200 hover:bg-red-400/25"
                          }
                          disabled={isBusy}
                          onClick={() => void decideIdea(idea, confirming)}
                        >
                          {isBusy
                            ? "Working…"
                            : confirming === "approved"
                              ? "✓ Yes — build it"
                              : "✕ Yes — reject it"}
                        </button>
                        <button
                          className="btn-ghost px-4 py-2.5"
                          disabled={isBusy}
                          onClick={() => setConfirmIdea(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-auto flex gap-2 pt-4">
                      <button
                        className="btn-primary flex-1 px-4 py-3 text-base"
                        disabled={busy !== null}
                        onClick={() => setConfirmIdea({ id: idea.id, decision: "approved" })}
                      >
                        ✓ Approve — build it
                      </button>
                      <button
                        className="flex-1 rounded-lg border border-red-400/30 bg-red-400/10 px-4 py-3 text-base font-medium text-red-300 hover:bg-red-400/20"
                        disabled={busy !== null}
                        onClick={() => setConfirmIdea({ id: idea.id, decision: "rejected" })}
                      >
                        ✕ Reject
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Bug & error sweep */}
      <Card
        title="🐞 Bug & error sweep"
        sub="Your agents proactively hunt bugs and errors. Low-risk fixes auto-apply (logged, with rollback); bigger fixes queue for your approval button."
        action={
          sweep.queuedForApproval > 0 ? (
            <Link href="/owner/approvals" className="badge badge-amber">
              {sweep.queuedForApproval} fix(es) waiting on you →
            </Link>
          ) : undefined
        }
      >
        <p className="flex flex-wrap gap-1.5 text-xs">
          <span className="badge badge-green">
            ✓ {sweep.autoApplied} low-risk fix(es) auto-applied
          </span>
          <span className="badge badge-amber">
            ✅ {sweep.queuedForApproval} queued for your approval
          </span>
          {sweep.failed > 0 && (
            <span className="badge badge-red">⚠️ {sweep.failed} failed / blocked</span>
          )}
          {data.sweep?.last_run && (
            <span className="badge badge-violet">last sweep {fmtDate(data.sweep.last_run)}</span>
          )}
        </p>
        {data.sweep?.note && <p className="mt-2 text-sm text-slate-400">{data.sweep.note}</p>}
        {sweep.findings.length === 0 && sweep.bugTasks.length === 0 && bugApprovals.length === 0 ? (
          <p className="mt-3 text-sm leading-relaxed text-slate-400">
            No bug or error findings right now. The sweep runs with the workforce — hit{" "}
            <span className="font-medium text-slate-200">Run workforce now</span> and any findings
            land here: small safe fixes applied automatically, anything riskier sent to your
            approval buttons first.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {sweep.findings.slice(0, 10).map((f, i) => {
              const st = f.fix_status ?? f.status;
              const auto =
                f.auto_applied === true ||
                ["auto_applied", "auto-applied", "applied", "fixed"].includes(
                  (st ?? "").toLowerCase()
                );
              const queued = /await|queue|pending|approval/.test((st ?? "").toLowerCase());
              return (
                <div key={f.id ?? i} className="rounded-xl border border-white/10 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="min-w-0 flex-1 text-sm font-medium text-white">
                      {f.title ?? "Bug finding"}
                    </p>
                    <span className={auto ? "badge badge-green" : queued ? "badge badge-amber" : statusBadge(st)}>
                      {auto ? "✓ auto-applied (low risk)" : queued ? "✅ queued for approval" : pretty(st)}
                    </span>
                  </div>
                  {f.detail && <p className="mt-1 text-sm text-slate-400">{f.detail}</p>}
                  <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-slate-500">
                    {f.severity && <span>severity: {pretty(f.severity)}</span>}
                    {f.agent && <span>found by {f.agent}</span>}
                    {f.created_at && <span>{fmtDate(f.created_at)}</span>}
                  </p>
                  <TaskResult task={{ result: f.result, error: f.error }} />
                </div>
              );
            })}
            {bugApprovals.map((item) => (
              <div key={item.id} className="rounded-xl border border-amber-400/25 p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="min-w-0 flex-1 text-sm font-medium text-white">{item.title}</p>
                  <span className="badge badge-amber">✅ queued for approval</span>
                </div>
                {item.detail && <p className="mt-1 text-sm text-slate-400">{item.detail}</p>}
                <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-slate-500">
                  <span>{pretty(item.kind ?? "fix")}</span>
                  {item.risk && <span>risk: {pretty(item.risk)}</span>}
                  {item.requested_by && <span>who: {item.requested_by}</span>}
                </p>
                <Link href="/owner/approvals" className="btn-ghost mt-2 inline-block">
                  Decide on Approval Buttons →
                </Link>
              </div>
            ))}
            {sweep.bugTasks.slice(0, 10).map((t, i) => {
              const done = DONE.has((t.status ?? "").toLowerCase());
              return (
                <div key={t.id ?? `bugtask-${i}`} className="rounded-xl border border-white/10 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="min-w-0 flex-1 text-sm font-medium text-white">{t.title ?? "Fix task"}</p>
                    <span className={done ? "badge badge-green" : statusBadge(t.status)}>
                      {done ? "✓ fixed (low risk)" : pretty(t.status)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs uppercase tracking-wide text-slate-500">
                    {t.agentName}
                    {t.kind ? ` · ${pretty(t.kind)}` : ""}
                  </p>
                  <TaskResult task={t} />
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Roster */}
      <section className="space-y-3">
        <h2 className="text-xl font-bold text-white">🤖 Your agent team</h2>
        {roster.length === 0 ? (
          <EmptyState
            icon="🤖"
            title="No agents yet"
            sub="The workforce roster is empty right now — run the workforce or check back after the next cycle."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {roster.map((agent) => {
              const c = agentCounts(agent);
              const key = agent.role_key ?? agent.name ?? "agent";
              const synthetic = key === "__idea_agent_pending__";
              return (
                <div
                  key={key}
                  className="flex flex-col rounded-2xl border border-white/10 bg-black/30 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-white">
                      {synthetic ? "💡 " : ""}
                      {agent.name ?? pretty(agent.role_key)}
                    </p>
                    <span className={statusBadge(agent.status)}>{pretty(agent.status)}</span>
                  </div>
                  {agent.role_key && !synthetic && (
                    <p className="mt-0.5 text-xs uppercase tracking-wide text-slate-500">
                      {pretty(agent.role_key)}
                    </p>
                  )}
                  {agent.description && (
                    <p className="mt-2 text-sm leading-relaxed text-slate-400">
                      {agent.description}
                    </p>
                  )}
                  {agent.ongoing_duty && (
                    <p className="mt-2 text-xs leading-relaxed text-slate-500">
                      Ongoing duty: {agent.ongoing_duty}
                    </p>
                  )}
                  {agent.current_task && (
                    <p className="mt-1 text-xs text-slate-500">Now: {agent.current_task}</p>
                  )}
                  <p className="mt-3 flex flex-wrap gap-1.5 text-xs">
                    <span className="badge badge-amber">{c.queued} queued</span>
                    <span className="badge badge-green">{c.completed} completed</span>
                    {synthetic && (
                      <span className="badge badge-violet">
                        {ideas.length} idea(s) waiting above
                      </span>
                    )}
                  </p>
                  {(agent.tasks?.length ?? 0) > 0 && (
                    <div className="mt-3 space-y-2">
                      {(agent.tasks ?? []).slice(0, 3).map((t, i) => (
                        <div key={t.id ?? i} className="rounded-xl border border-white/10 p-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm text-white">{t.title ?? "Task"}</p>
                            <span className={`${statusBadge(t.status)} shrink-0`}>
                              {pretty(t.status)}
                            </span>
                          </div>
                          <TaskResult task={t} />
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="mt-auto flex flex-wrap gap-2 pt-4">
                    <button className="btn-primary" onClick={() => talkTo(agent)}>
                      🎙 Talk
                    </button>
                    {synthetic ? (
                      <p className="text-xs leading-relaxed text-slate-500">
                        Joining the roster — the backend Idea Agent is still being wired in.
                        Its ideas already appear above for your approval.
                      </p>
                    ) : (
                      <>
                        <button className="btn-ghost" onClick={() => assignTo(agent)}>
                          ＋ Assign task
                        </button>
                        {agent.role_key && (
                          <button
                            className="btn-ghost"
                            disabled={busy !== null}
                            onClick={() =>
                              void act(`status-${key}`, () =>
                                builderAgentStatus(
                                  agent.role_key as string,
                                  agent.status === "paused" ? "running" : "paused"
                                )
                              )
                            }
                          >
                            {agent.status === "paused" ? "▶ Resume" : "⏸ Pause"}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Assign a task */}
      <div ref={assignRef}>
        <Card
          title="📋 Assign a task"
          sub="Give any agent a job. Low-risk work runs on its own; anything bigger waits for your approval button."
        >
          <div className="grid gap-3 sm:grid-cols-[220px_1fr]">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Agent
              </span>
              <select
                className="input w-full"
                value={form.role_key}
                onChange={(e) => setForm({ ...form, role_key: e.target.value })}
              >
                {team.length === 0 && <option value="">No agents loaded</option>}
                {team.map((a) => (
                  <option key={a.role_key ?? a.name} value={a.role_key ?? ""}>
                    {a.name ?? pretty(a.role_key)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Task title
              </span>
              <input
                className="input w-full"
                placeholder="e.g. Research trending AI video styles this week"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void assign();
                }}
              />
            </label>
          </div>
          <label className="mt-3 block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Detail (optional)
            </span>
            <textarea
              className="input w-full"
              rows={3}
              placeholder="What done looks like, limits, links — anything the agent should know."
              value={form.detail}
              onChange={(e) => setForm({ ...form, detail: e.target.value })}
            />
          </label>
          <button
            className="btn-primary mt-4 w-full px-6 py-3 text-base sm:w-auto"
            disabled={busy !== null || team.length === 0}
            onClick={() => void assign()}
          >
            {busy === "assign" ? "Assigning…" : "Assign task"}
          </button>
        </Card>
      </div>

      {/* Task board */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-white">🗂️ Task board</h2>
          <div className="flex flex-wrap gap-1.5">
            {[{ key: "all", label: "All" }, ...columns].map((c) => (
              <button
                key={c.key}
                className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                  boardFilter === c.key
                    ? "bg-fuchsia-500/25 text-fuchsia-200"
                    : "bg-white/5 text-slate-400 hover:bg-white/10"
                }`}
                onClick={() => setBoardFilter(c.key)}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
        {board.length === 0 ? (
          <EmptyState
            icon="🗂️"
            title="Board is clear"
            sub="No tasks yet. Assign one above or run the workforce to start the ongoing duties."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {visibleColumns.map((col) => {
              const tasks = board.filter((t) =>
                col.match((t.status ?? "").toLowerCase())
              );
              if (boardFilter === "all" && tasks.length === 0) return null;
              return (
                <div key={col.key} className="rounded-2xl border border-white/10 bg-black/30 p-4">
                  <p className="font-semibold text-white">
                    {col.icon} {col.label}{" "}
                    <span className="text-sm font-normal text-slate-500">({tasks.length})</span>
                  </p>
                  {tasks.length === 0 ? (
                    <p className="mt-2 text-sm text-slate-500">Nothing here.</p>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {tasks.slice(0, 12).map((t, i) => (
                        <div key={t.id ?? `${col.key}-${i}`} className="rounded-xl border border-white/10 p-3">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-medium text-white">{t.title ?? "Task"}</p>
                            <span className={`${statusBadge(t.status)} shrink-0`}>
                              {pretty(t.status)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs uppercase tracking-wide text-slate-500">
                            {t.agentName}
                            {t.kind ? ` · ${pretty(t.kind)}` : ""}
                          </p>
                          {t.detail && (
                            <p className="mt-1 text-sm text-slate-400">{t.detail}</p>
                          )}
                          <TaskResult task={t} />
                          {t.id && ["queued", "pending"].includes((t.status ?? "").toLowerCase()) && (
                            <button
                              className="btn-ghost mt-2"
                              disabled={busy !== null}
                              onClick={() =>
                                void act(`task-${t.id}`, () => runBuilderTask(t.id as string))
                              }
                            >
                              {busy === `task-${t.id}` ? "Working…" : "▶ Run this task"}
                            </button>
                          )}
                        </div>
                      ))}
                      {tasks.length > 12 && (
                        <p className="text-xs text-slate-500">+ {tasks.length - 12} more</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            {boardFilter === "all" && otherTasks.length > 0 && (
              <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
                <p className="font-semibold text-white">
                  ✨ Other <span className="text-sm font-normal text-slate-500">({otherTasks.length})</span>
                </p>
                <div className="mt-3 space-y-2">
                  {otherTasks.slice(0, 12).map((t, i) => (
                    <div key={t.id ?? i} className="rounded-xl border border-white/10 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-white">{t.title ?? "Task"}</p>
                        <span className={`${statusBadge(t.status)} shrink-0`}>{pretty(t.status)}</span>
                      </div>
                      <p className="mt-0.5 text-xs uppercase tracking-wide text-slate-500">
                        {t.agentName}
                        {t.kind ? ` · ${pretty(t.kind)}` : ""}
                      </p>
                      <TaskResult task={t} />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Low-risk policy */}
      <Card
        title="🛡️ Low-Risk Policy"
        sub={
          policyIsLive
            ? "Live from the backend — what your agents may do alone, what waits for you, and what they never do on their own."
            : "Your standing rules — what your agents may do alone, what waits for you, and what they never do on their own."
        }
      >
        <div
          className={`mb-4 rounded-xl border p-3 text-sm leading-relaxed ${
            preActive
              ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-200"
              : "border-amber-400/30 bg-amber-400/10 text-amber-200"
          }`}
        >
          <span className="font-semibold">
            {preActive ? "✅ Pre-approval window active" : "⏸ Pre-approval window not active"}
          </span>
          {preEnd && (
            <>
              {" "}
              — passing upgrades pre-approved through{" "}
              <span className="font-semibold">{fmtDate(preEnd) ?? preEnd}</span>
              {preDays != null && preDays >= 0 && ` (${preDays} day${preDays === 1 ? "" : "s"} left)`}
              .
            </>
          )}{" "}
          {preapproval.note ??
            "Auto-apply is logged with rollback; hard bounds (spending, credentials, auth/billing/security, deletion, publishing, money movement) always need your button."}
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <PolicyColumn
            title="Auto-do (low risk)"
            icon="🟢"
            tone="green"
            entries={policy.low_risk ?? []}
          />
          <PolicyColumn
            title="Needs your approval"
            icon="🟡"
            tone="amber"
            entries={policy.approval_required ?? []}
          />
          <PolicyColumn
            title="Never on their own"
            icon="🔴"
            tone="red"
            entries={policy.blocked ?? policy.never ?? []}
          />
        </div>
        <p className="mt-4 text-sm text-slate-400">
          Bug fixing follows the same split: low-risk fixes auto-apply (logged, rollback ready),
          bigger fixes queue for your button. Anything in the middle column lands on your{" "}
          <Link href="/owner/approvals" className="font-medium text-fuchsia-300 underline">
            Approval Buttons
          </Link>{" "}
          page{pendingApprovals ? ` — ${pendingApprovals} waiting right now` : ""}. Approving runs
          only that item; rejecting discards it. Every decision is audit-logged.
        </p>
      </Card>
    </div>
  );
}
