"use client";

/*
 * Automation rules — owner-only. A rule is trigger → local action:
 * when a story finishes, draft its character sheet; when a project
 * is published, prepare social posts; and so on. Rules never call a
 * model or a paid service — every action is local logic.
 */

import { useEffect, useState } from "react";
import {
  createRule,
  deleteRule,
  fireRule,
  listRuleRuns,
  listRules,
  ruleMeta,
  updateRule,
  type AutomationRule,
  type RuleRun,
} from "@/lib/nonai";

export default function RulesClient() {
  const [rules, setRules] = useState<AutomationRule[] | null>(null);
  const [runs, setRuns] = useState<RuleRun[]>([]);
  const [meta, setMeta] = useState<{ triggers: string[]; actions: string[] } | null>(null);
  const [name, setName] = useState("");
  const [trigger, setTrigger] = useState("story_finished");
  const [action, setAction] = useState("draft_character_sheet");
  const [error, setError] = useState<string | null>(null);
  const [fireResult, setFireResult] = useState<string | null>(null);
  const [backendDown, setBackendDown] = useState(false);

  async function refresh() {
    const [r, runsRes, m] = await Promise.all([listRules(), listRuleRuns(), ruleMeta()]);
    if (!r.live) {
      setBackendDown(true);
      return;
    }
    setRules(r.data ?? []);
    if (runsRes.live) setRuns(runsRes.data ?? []);
    if (m.live) {
      setMeta(m.data);
      if (m.data) {
        setTrigger((t) => (m.data!.triggers.includes(t) ? t : m.data!.triggers[0]));
        setAction((a) => (m.data!.actions.includes(a) ? a : m.data!.actions[0]));
      }
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setError(null);
    const r = await createRule({ name: name.trim(), trigger, action });
    if (!r.live) {
      setError("Could not create the rule — the backend is not connected, or this account is not the owner.");
      return;
    }
    setName("");
    refresh();
  }

  async function toggle(rule: AutomationRule) {
    const r = await updateRule(rule.id, { is_active: !rule.is_active });
    if (r.live) refresh();
  }

  async function remove(id: string) {
    const r = await deleteRule(id);
    if (r.live) refresh();
  }

  async function fire(triggerName: string) {
    setFireResult(null);
    const r = await fireRule(triggerName, {});
    if (!r.live) {
      setFireResult("Could not fire the event — the backend is not connected.");
      return;
    }
    setFireResult(
      r.data?.outcomes.map((o) => `${o.rule ?? "—"}: ${o.status} — ${o.detail}`).join("\n") ?? "No outcomes."
    );
    refresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Automation rules</h1>
        <p className="page-sub">
          Owner-configured routines: when an event fires, matching rules run local actions — draft a character sheet
          when a story finishes, prepare social posts when a project is published. No model calls, no cost.
        </p>
      </div>

      {backendDown && (
        <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-sm text-amber-200">
          The backend is not connected right now — rules live there.
        </p>
      )}

      <form onSubmit={create} className="galaxy-panel space-y-3 p-5">
        <h2 className="font-bold text-white">New rule</h2>
        <input className="input w-full" placeholder="Rule name — e.g. Draft sheets when stories finish" value={name} onChange={(e) => setName(e.target.value)} aria-label="Rule name" />
        <div className="flex flex-wrap gap-2">
          <label className="flex items-center gap-2 text-sm text-slate-300">
            When
            <select className="input" value={trigger} onChange={(e) => setTrigger(e.target.value)} aria-label="Trigger">
              {(meta?.triggers ?? ["story_finished", "project_published", "character_created", "project_created", "plan_completed"]).map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-300">
            then
            <select className="input" value={action} onChange={(e) => setAction(e.target.value)} aria-label="Action">
              {(meta?.actions ?? ["draft_character_sheet", "prepare_social_posts", "create_plan_tasks", "notify_owner"]).map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn-primary" disabled={!name.trim()}>Create rule</button>
        </div>
      </form>

      {error && <p className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-2.5 text-sm text-red-200">{error}</p>}

      <section className="galaxy-panel p-5">
        <h2 className="font-bold text-white">Rules ({rules?.length ?? 0})</h2>
        {rules !== null && rules.length === 0 && <p className="mt-2 text-sm text-slate-400">No rules yet — create one above.</p>}
        <ul className="mt-3 space-y-3">
          {rules?.map((rule) => (
            <li key={rule.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 p-3">
              <div>
                <p className="font-semibold text-white">{rule.name}</p>
                <p className="text-xs text-slate-400">
                  {rule.trigger} → {rule.action} · {rule.run_count} run{rule.run_count === 1 ? "" : "s"}
                  {rule.last_run_at ? ` · last run ${new Date(rule.last_run_at).toLocaleString()}` : ""}
                </p>
              </div>
              <div className="flex gap-2">
                <button className="btn-ghost btn-sm" onClick={() => fire(rule.trigger)}>Test fire</button>
                <button className="btn-ghost btn-sm" onClick={() => toggle(rule)}>
                  {rule.is_active ? "Disable" : "Enable"}
                </button>
                <button className="btn-ghost btn-sm" onClick={() => remove(rule.id)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
        {fireResult && <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-black/40 p-3 text-xs text-slate-300">{fireResult}</pre>}
      </section>

      <section className="galaxy-panel p-5">
        <h2 className="font-bold text-white">Recent runs</h2>
        {runs.length === 0 && <p className="mt-2 text-sm text-slate-400">No rule evaluations yet.</p>}
        <ul className="mt-3 space-y-2 text-sm">
          {runs.slice(0, 20).map((run) => (
            <li key={run.id} className="flex flex-wrap justify-between gap-2">
              <span className="text-slate-200">{run.trigger} — {run.detail ?? run.status}</span>
              <span className={`badge ${run.status === "done" ? "badge-green" : run.status === "failed" ? "badge-red" : ""}`}>
                {run.status}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
