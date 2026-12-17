"use client";

import { useState } from "react";
import Card from "@/components/Card";
import DataTable from "@/components/DataTable";
import { agents as seed, taskQueue } from "@/lib/mock";

export default function AgentsPage() {
  const [agents, setAgents] = useState(seed);

  const toggle = (id: string) =>
    setAgents((as) =>
      as.map((a) => (a.id === id ? { ...a, status: a.status === "running" ? "paused" : "running" } : a))
    );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Agent Operations</h1>
        <p className="page-sub">
          One orchestration framework · named agent roles (per launch plan — not 2,000 separate systems)
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {agents.map((a) => (
          <Card key={a.id}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-white">🤖 {a.name}</p>
                <p className="mt-0.5 text-xs text-slate-500">{a.role}</p>
              </div>
              <span className={`badge ${a.status === "running" ? "badge-green" : "badge-amber"}`}>
                {a.status}
              </span>
            </div>
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-slate-400">
                {a.tasks} tasks · uptime {a.uptime}
              </span>
              <button onClick={() => toggle(a.id)} className="btn-ghost btn-sm">
                {a.status === "running" ? "⏸ Pause" : "▶ Resume"}
              </button>
            </div>
          </Card>
        ))}
      </div>

      <Card title="Task queue" sub="Live work across the agent fleet">
        <DataTable
          columns={[
            { key: "id", label: "ID", render: (r) => <code className="text-xs text-slate-400">{r.id}</code> },
            { key: "agent", label: "Agent" },
            { key: "task", label: "Task" },
            {
              key: "pri",
              label: "Priority",
              render: (r) => (
                <span
                  className={`badge ${
                    r.pri === "High" ? "badge-red" : r.pri === "Medium" ? "badge-amber" : ""
                  }`}
                >
                  {r.pri}
                </span>
              ),
            },
            {
              key: "status",
              label: "Status",
              render: (r) => (
                <span className={`badge ${r.status === "Running" ? "badge-green" : "badge-violet"}`}>
                  {r.status}
                </span>
              ),
            },
          ]}
          rows={taskQueue}
          rowKey={(r) => r.id}
        />
      </Card>
    </div>
  );
}
