/* ============================================================
   Owner Agent Workforce (Dec 20, 2026) — the whole agent team,
   its task board, and the low-risk policy that decides what
   agents may do on their own vs. what waits for James's
   approval button. Owner-only; enforced server-side, and the
   page lives under the owner layout.

   Contract (backend built in parallel — every field optional
   here so the UI degrades gracefully if one is missing):
     GET  v1/owner/workforce        -> WorkforceData
     POST v1/owner/workforce/run-now    -> run results
     POST v1/owner/workforce/tasks  { role_key, title, detail }
   Until those land, callers fall back to the existing builder
   team endpoints (lib/v11.ts) and label the source honestly.
   ============================================================ */

import { godGet, godPost, type ApiResult } from "@/lib/god";

export interface WorkforceTask {
  id?: string;
  title?: string;
  kind?: string;
  status?: string;
  detail?: string | null;
  /** String summary or a structured result object — rendered either way. */
  result?: unknown;
  error?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  completed_at?: string | null;
}

export interface WorkforceAgent {
  name?: string;
  role_key?: string;
  description?: string | null;
  status?: string;
  ongoing_duty?: string | null;
  current_task?: string | null;
  queued?: number;
  completed?: number;
  speaker?: string;
  tasks?: WorkforceTask[];
}

/** Policy rows arrive as plain strings or labelled objects. */
export type PolicyEntry =
  | string
  | {
      label?: string;
      title?: string;
      name?: string;
      action?: string;
      detail?: string;
      description?: string;
      note?: string;
    };

export interface WorkforcePolicy {
  low_risk?: PolicyEntry[];
  approval_required?: PolicyEntry[];
  blocked?: PolicyEntry[];
  /** Alias some payloads use for the hard-bound column. */
  never?: PolicyEntry[];
}

export interface Preapproval {
  active?: boolean;
  state?: string;
  start?: string;
  end?: string;
  until?: string;
  revoked?: boolean;
  days_remaining?: number;
  note?: string;
}

/** One bug/error sweep finding, if the backend returns them. */
export interface WorkforceFinding {
  id?: string;
  title?: string;
  detail?: string | null;
  severity?: string | null;
  /** e.g. auto_applied | queued_for_approval | fixed | failed | open */
  status?: string;
  fix_status?: string;
  auto_applied?: boolean;
  agent?: string | null;
  result?: unknown;
  error?: string | null;
  created_at?: string | null;
}

export interface WorkforceData {
  /** Bug/error sweep findings (any of these shapes tolerated). */
  bugs?: WorkforceFinding[];
  findings?: WorkforceFinding[];
  sweep?: { findings?: WorkforceFinding[]; note?: string; last_run?: string } | null;
  team?: WorkforceAgent[];
  /** Alias tolerated if the backend names the roster differently. */
  agents?: WorkforceAgent[];
  policy?: WorkforcePolicy | null;
  preapproval?: Preapproval | null;
  pending_approvals?: number;
  note?: string;
}

export interface WorkforceRunResult {
  ran?: unknown[];
  results?: unknown[];
  tasks?: unknown[];
  items?: unknown[];
  note?: string;
  message?: string;
  pending_approvals?: number;
}

export const getWorkforce = (): Promise<ApiResult<WorkforceData>> =>
  godGet<WorkforceData>("v1/owner/workforce", true);

export const runWorkforce = (): Promise<ApiResult<WorkforceRunResult>> =>
  godPost<WorkforceRunResult>("v1/owner/workforce/run-now", {}, true);

export const assignWorkforceTask = (
  role_key: string,
  title: string,
  detail: string
): Promise<ApiResult<WorkforceTask>> =>
  godPost<WorkforceTask>("v1/owner/workforce/tasks", { role_key, title, detail }, true);

/** Standing policy (James's rules) shown until/unless the backend
 *  returns its own policy object — labelled as standing policy in
 *  the UI, never presented as live backend data. */
export const STANDING_POLICY: Required<Pick<WorkforcePolicy, "low_risk" | "approval_required" | "blocked">> = {
  low_risk: [
    "Research, read-only checks, health checks and audits",
    "Draft posts, ads and content for your review (nothing publishes)",
    "Run tests, evals and smoke checks",
    "Stage upgrade proposals — backed up and gate-tested, not applied",
    "Proactively sweep for bugs/errors and auto-apply low-risk fixes (logged, with rollback)",
    "Paper trades and simulations (no real money)",
    "Reports, summaries and recommendations",
  ],
  approval_required: [
    "Publish or post anything publicly, or send messages",
    "Spend money or set an ad budget",
    "Pricing, billing or subscription changes",
    "Deploy / release to production",
    "Withdrawals and payouts (your approval + owner passkey)",
    "Apply upgrades outside the pre-approval bounds",
    "Bigger or riskier bug fixes — queued for your approval button, never auto-applied",
  ],
  blocked: [
    "Spend money without your explicit approval for that spend",
    "Touch, rotate or reveal credentials on their own",
    "Change auth, billing or security code autonomously",
    "Delete user data",
    "Move money without your approval and passkey",
    "Copy proprietary code or model weights",
  ],
};

/** James pre-approved passing upgrades Dec 7, 2026 → Mar 7, 2027
 *  (auto-apply, logged, rollback). Hard bounds above are never
 *  pre-approved. Backend preapproval object overrides this. */
export const STANDING_PREAPPROVAL: Preapproval = {
  active: true,
  start: "2026-12-07",
  end: "2027-03-07",
  note: "Passing upgrades auto-apply inside the window (logged, with rollback). Hard bounds still need your button.",
};

export function policyEntryText(entry: PolicyEntry): { title: string; detail?: string } {
  if (typeof entry === "string") return { title: entry };
  return {
    title: entry.label ?? entry.title ?? entry.name ?? entry.action ?? "—",
    detail: entry.detail ?? entry.description ?? entry.note,
  };
}

/** One-line human summary of a task/run result of unknown shape. */
export function summarizeResult(result: unknown): string | null {
  if (result == null) return null;
  if (typeof result === "string") return result.trim() || null;
  if (typeof result === "number" || typeof result === "boolean") return String(result);
  if (Array.isArray(result)) return result.length ? `${result.length} item(s)` : null;
  if (typeof result === "object") {
    const o = result as Record<string, unknown>;
    for (const key of ["summary", "message", "note", "detail", "output", "text", "status"]) {
      const v = o[key];
      if (typeof v === "string" && v.trim()) return v.trim();
    }
    const keys = Object.keys(o);
    return keys.length ? keys.slice(0, 4).join(" · ") : null;
  }
  return null;
}
