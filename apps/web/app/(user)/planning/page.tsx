"use client";

/*
 * Planning — rule-based project plans: a goal decomposes into ordered
 * tasks from a per-studio template (movie: story → characters →
 * scenes → shots → edit). Deadlines, reminders and progress are plain
 * date arithmetic — no AI, no cost. Starter: 3 active plans.
 */

import { useEffect, useState } from "react";
import {
  createPlan,
  deletePlan,
  getReminders,
  getTemplates,
  listPlans,
  updatePlan,
  updateTask,
  type Plan,
  type Reminder,
} from "@/lib/nonai";

export default function PlanningPage() {
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [templates, setTemplates] = useState<Record<string, { stage: string; title: string; offset_days: number }[]> | null>(null);
  const [title, setTitle] = useState("");
  const [goal, setGoal] = useState("");
  const [studio, setStudio] = useState("movie");
  const [deadline, setDeadline] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [backendDown, setBackendDown] = useState(false);

  async function refresh() {
    const [p, r, t] = await Promise.all([listPlans(), getReminders(), getTemplates()]);
    if (!p.live) {
      setBackendDown(true);
      return;
    }
    setPlans(p.data ?? []);
    if (r.live) setReminders(r.data ?? []);
    if (t.live) setTemplates(t.data);
  }

  useEffect(() => {
    refresh();
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setError(null);
    const r = await createPlan({
      title: title.trim(),
      goal: goal.trim() || undefined,
      studio,
      deadline: deadline || undefined,
    });
    if (!r.live) {
      setError("Could not create the plan — the backend is not connected, or your plan limit is reached (Starter: 3 active plans).");
      return;
    }
    setTitle("");
    setGoal("");
    setDeadline("");
    refresh();
  }

  async function toggleTask(planId: string, taskId: string, done: boolean) {
    const r = await updateTask(taskId, { status: done ? "done" : "todo" });
    if (r.live) refresh();
  }

  async function completePlan(plan: Plan) {
    const r = await updatePlan(plan.id, { status: "completed" });
    if (r.live) refresh();
  }

  async function removePlan(planId: string) {
    const r = await deletePlan(planId);
    if (r.live) refresh();
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="page-title">Planning</h1>
        <p className="page-sub">Turn a goal into a plan — a movie breaks into story → characters → scenes → shots → edit. Deadlines, reminders and progress, all local.</p>
      </div>

      {backendDown && (
        <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-sm text-amber-200">
          The backend is not connected right now — your plans live there.
        </p>
      )}

      {reminders.length > 0 && (
        <section className="galaxy-panel p-5">
          <h2 className="font-bold text-white">Reminders</h2>
          <ul className="mt-2 space-y-1.5 text-sm">
            {reminders.map((r) => (
              <li key={r.task_id} className="flex justify-between gap-3">
                <span className="text-slate-200">
                  {r.title} <span className="text-slate-500">— {r.plan_title}</span>
                </span>
                <span className={`badge shrink-0 ${r.kind === "overdue" ? "badge-red" : "badge-amber"}`}>
                  {r.kind === "overdue" ? "Overdue" : "Due soon"} · {new Date(r.due_at).toLocaleDateString()}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <form onSubmit={create} className="galaxy-panel space-y-3 p-5">
        <h2 className="font-bold text-white">New plan</h2>
        <input className="input w-full" placeholder="Plan title — e.g. My first movie" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Plan title" />
        <input className="input w-full" placeholder="Goal (optional) — what does done look like?" value={goal} onChange={(e) => setGoal(e.target.value)} aria-label="Goal" />
        <div className="flex flex-wrap gap-2">
          <select className="input" value={studio} onChange={(e) => setStudio(e.target.value)} aria-label="Studio template">
            {["movie", "story", "comic", "music", "video", "game", "audiobook", "course", "general"].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <input className="input" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} aria-label="Deadline" />
          <button type="submit" className="btn-primary" disabled={!title.trim()}>Create plan</button>
        </div>
        {templates && templates[studio] && (
          <p className="text-xs text-slate-400">
            {studio} template: {templates[studio].map((s) => s.title).join(" → ")}
          </p>
        )}
      </form>

      {error && <p className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-2.5 text-sm text-red-200">{error}</p>}

      {plans === null && !backendDown && <p className="text-sm text-slate-400">Loading plans…</p>}

      {plans !== null && plans.length === 0 && (
        <div className="galaxy-panel p-5 text-sm text-slate-400">No plans yet — create one above and it decomposes into tasks automatically.</div>
      )}

      <div className="space-y-4">
        {plans?.map((plan) => (
          <article key={plan.id} className="galaxy-panel p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-bold text-white">{plan.title}</p>
                <p className="text-xs text-slate-400">
                  {plan.studio} · {plan.tasks_done}/{plan.tasks_total} tasks · {plan.progress_pct}% done
                  {plan.deadline ? ` · due ${new Date(plan.deadline).toLocaleDateString()}` : ""}
                  {plan.tasks_overdue > 0 ? ` · ${plan.tasks_overdue} overdue` : ""}
                </p>
              </div>
              <span className={`badge ${plan.status === "completed" ? "badge-green" : "badge-violet"}`}>{plan.status}</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full" style={{ width: `${plan.progress_pct}%`, background: "var(--acol-gradient)" }} />
            </div>
            <ul className="mt-3 space-y-1.5">
              {plan.tasks.map((t) => (
                <li key={t.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={t.status === "done"}
                    onChange={(e) => toggleTask(plan.id, t.id, e.target.checked)}
                    aria-label={`Mark ${t.title} ${t.status === "done" ? "not done" : "done"}`}
                  />
                  <span className={t.status === "done" ? "text-slate-500 line-through" : "text-slate-200"}>{t.title}</span>
                  <span className="text-xs text-slate-500">· {t.stage}{t.due_at ? ` · ${new Date(t.due_at).toLocaleDateString()}` : ""}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex gap-2">
              {plan.status === "active" && (
                <button className="btn-primary btn-sm" onClick={() => completePlan(plan)}>Mark complete</button>
              )}
              <button className="btn-ghost btn-sm" onClick={() => removePlan(plan.id)}>Delete plan</button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
