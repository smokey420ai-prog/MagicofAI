"use client";
/** Owner Agent Operations — real GET /owner/agents + /owner/tasks;
 * pause/resume PATCHes /owner/agents/{id} (running|paused + is_active,
 * workforce semantics). Cycle 2 Dec 20 2026: replaces orphaned
 * mock-seeded client. Full workforce: /owner/workforce. */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import DataTable from "@/components/DataTable";
import { godGet, godPatch } from "@/lib/god";
interface Agent { id: string; name: string; role_key: string; description?: string | null; status: string; is_active: boolean; }
interface Task { id: string; agent_id: string; title: string; task_type?: string | null; status: string; priority: number; assigned_at: string; }
export default function AgentsClient() {
  const [agents, setAgents] = useState<Agent[] | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [error, setError] = useState(""); const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => {
    const [a, t] = await Promise.all([godGet<Agent[]>("owner/agents", true), godGet<Task[]>("owner/tasks", true)]);
    if (a.live && Array.isArray(a.data)) setAgents(a.data);
    else setError("Backend didn't answer — real agents can't load. No demo agents are shown.");
    if (t.live && Array.isArray(t.data)) setTasks(t.data);
  }, []);
  useEffect(() => { void load(); }, [load]);
  const toggle = async (agent: Agent) => {
    const running = agent.status === "running" && agent.is_active;
    setBusy(agent.id);
    const r = await godPatch<Agent>(`owner/agents/${agent.id}`,
      { status: running ? "paused" : "running", is_active: !running }, true);
    setBusy(null);
    if (r.live && r.data) setAgents((xs) => (xs ?? []).map((x) => (x.id === agent.id ? (r.data as Agent) : x)));
    else setError(`Agent change didn't save (${r.error ?? r.status ?? "unreachable"}).`);
  };
  const agentName = (id: string) => (agents ?? []).find((a) => a.id === id)?.name ?? id.slice(0, 8);
  return (
    <div className="space-y-6">
      <div><h1 className="page-title">Agent Operations</h1>
        <p className="page-sub">Real agent records + task queue · full controls at{" "}
          <Link href="/owner/workforce" className="text-fuchsia-300 underline">/owner/workforce</Link></p></div>
      {error && <p className="text-sm text-red-300" role="alert">{error}</p>}
      {agents === null && !error && <p className="text-sm text-slate-400">Loading real agents…</p>}
      {agents !== null && agents.length === 0 && <p className="text-sm text-slate-400">No agent records yet — they seed with the workforce.</p>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {(agents ?? []).map((a) => {
          const running = a.status === "running" && a.is_active;
          return (
            <Card key={a.id}>
              <div className="flex items-start justify-between gap-3">
                <div><p className="font-semibold text-white">🤖 {a.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{a.role_key}</p></div>
                <span className={`badge ${running ? "badge-green" : "badge-amber"}`}>{a.status}</span>
              </div>
              {a.description && <p className="mt-2 line-clamp-3 text-sm text-slate-400">{a.description}</p>}
              <div className="mt-4 flex items-center justify-between text-sm">
                <span className="text-slate-400">{tasks.filter((t) => t.agent_id === a.id).length} tasks in queue</span>
                <button disabled={busy === a.id} onClick={() => void toggle(a)} className="btn-ghost btn-sm">{running ? "⏸ Pause" : "▶ Resume"}</button>
              </div>
            </Card>
          );
        })}
      </div>
      <Card title="Task queue" sub="Real AgentTask records, newest first">
        {tasks.length === 0 ? <p className="text-sm text-slate-400">No tasks recorded yet.</p> : (
          <DataTable
            columns={[
              { key: "title", label: "Task" },
              { key: "agent", label: "Agent", render: (r) => agentName(r.agent_id as string) },
              { key: "task_type", label: "Type", render: (r) => (r.task_type as string) ?? "—" },
              { key: "priority", label: "Priority", render: (r) => String(r.priority ?? 0) },
              { key: "status", label: "Status", render: (r) => (
                <span className={`badge ${r.status === "running" ? "badge-green" : r.status === "failed" ? "badge-red" : "badge-violet"}`}>{String(r.status)}</span>) },
            ]}
            rows={tasks as unknown as Record<string, unknown>[]}
            rowKey={(r) => r.id as string}
          />
        )}
      </Card>
    </div>
  );
}
