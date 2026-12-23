/* ============================================================
   GOD OS shared library — Magic of AI Multiverse (V4 + PERSONAL GOD AI delta)
   ------------------------------------------------------------
   Capability truthfulness states (GOD §2 / V4 §50), the 21-avatar
   roster (original designs only), the KeyForge provider catalog
   (V4 §37.6 families), the 20 action clips (§42.7 list — item 15
   "headbutt" pending owner confirmation per C10), service catalog
   scaffolding, and honest backend fetch helpers.

   RULE: nothing here invents capability. A row is "available" only
   after a real successful call; until the backend worker lands an
   endpoint, fetch helpers resolve { live: false } and callers show
   "backend not connected". Live as of 2026-12-08 (verified against
   the running API): /v1/nexus (plans + jobs + approve), /characters
   (user-scoped rows; the 21-avatar roster is seeded as real rows
   for the owner), /v1/worlds + /v1/stories + /v1/episodes +
   /v1/scenes (see lib/creative.ts for the verified contract),
   /v1/consent (grant/list/revoke/status). No contradiction-check
   endpoint exists yet — the World Agent check stays a labelled
   local scan.
   Local state (plans, paper trades, consent records, registered
   miners) lives in localStorage and is always labelled as local —
   it is never presented as server state.
   ============================================================ */

/* ---------- capability states (GOD §2) ---------- */
export type CapabilityState =
  | "available" // real successful call, recorded
  | "connected-not-tested"
  | "needs-setup"
  | "unavailable"
  | "in-progress"
  | "completed-verified"
  | "failed";

export const CAPABILITY_LABEL: Record<CapabilityState, string> = {
  available: "Available",
  "connected-not-tested": "Connected — not tested",
  "needs-setup": "Needs setup",
  unavailable: "Unavailable",
  "in-progress": "In progress",
  "completed-verified": "Completed & verified",
  failed: "Failed",
};

/** V4 §50 status ledger (Specified → Production live). */
export type DeptStatus =
  | "specified" | "designed" | "in-development" | "implemented"
  | "configured" | "connected" | "tested" | "production-live"
  | "degraded-blocked";

export const DEPT_STATUS_LABEL: Record<DeptStatus, string> = {
  specified: "Specified",
  designed: "Designed",
  "in-development": "In development",
  implemented: "Implemented",
  configured: "Configured",
  connected: "Connected",
  tested: "Tested",
  "production-live": "Production live",
  "degraded-blocked": "Degraded / blocked",
};

/* ---------- autonomy modes (GOD §14.3) ---------- */
export type AutonomyMode = 1 | 2 | 3 | 4 | 5;
export const AUTONOMY: { mode: AutonomyMode; name: string; unlocks: string }[] = [
  { mode: 1, name: "Assistant", unlocks: "Answers and drafts only. No changes, no runs." },
  { mode: 2, name: "Builder", unlocks: "Drafts plans and builds in isolated copies. No production changes." },
  { mode: 3, name: "Self-Repair", unlocks: "May diagnose and propose Low/Medium repairs. High/Critical need approval." },
  { mode: 4, name: "Autonomous Development", unlocks: "May run approved work end-to-end. High/Critical still need approval." },
  { mode: 5, name: "Continuous Evolution", unlocks: "May propose scored improvements continuously. Protected core still needs approval." },
];
export const RISK_CLASSES = ["low", "medium", "high", "critical"] as const;
export type RiskClass = (typeof RISK_CLASSES)[number];

/* ---------- NEXUS durable jobs (GOD §4.3) ---------- */
export type NexusJobState =
  | "queued" | "running" | "awaiting_approval"
  | "succeeded" | "failed" | "cancelled";

export interface NexusJob {
  id: string;
  idempotency_key: string;
  goal: string;
  state: NexusJobState;
  progress: number;
  error_class?: string | null;
  evidence?: string | null;
  created_at: string;
  updated_at: string;
  /** true = stored locally in this browser only; the /nexus backend is not connected yet. */
  local_only: boolean;
}

export interface GodPlanTask {
  id: string;
  title: string;
  detail: string;
  depends_on: string[];
  verification: string;
  risk: RiskClass;
  approval_required: boolean;
}

export interface GodPlan {
  goal: string;
  brief: string;
  outcome: string;
  assumptions: string[];
  open_questions: string[];
  tasks: GodPlanTask[];
  risks: { text: string; risk: RiskClass }[];
  budget_note: string;
  approval_checkpoints: string[];
  created_at: string;
  /** Draft plans are generated locally from the goal text until the
   *  supervisor brain endpoint lands; they are never presented as
   *  model-verified plans. */
  source: "local-draft" | "supervisor" | "server-template";
  /** Server-backed plan fields (POST /v1/nexus/plans). */
  id?: string;
  status?: string;
  /** Provenance note for a server plan, e.g. "rule-based template". */
  draft_note?: string;
  budget_estimate_cents?: number;
  requirements?: { text: string; source?: string }[];
  workflow_id?: string | null;
}

/** Client-side plan draft: decomposes a goal into the GOD §4.2
 *  planning contract shape. Clearly labelled local-draft. */
export function draftPlan(goal: string): GodPlan {
  const g = goal.trim();
  const now = new Date().toISOString();
  const tasks: GodPlanTask[] = [
    { id: "t1", title: "Understand the goal", detail: `Restate the goal in one sentence and list what "done" means: ${g.slice(0, 120)}`, depends_on: [], verification: "Written outcome statement approved by you.", risk: "low", approval_required: false },
    { id: "t2", title: "Check capabilities & permissions", detail: "List every provider, credential and permission the work needs; anything missing is reported as needs-setup, never assumed.", depends_on: ["t1"], verification: "Capability list with a real state per row (available / needs-setup / unavailable).", risk: "medium", approval_required: false },
    { id: "t3", title: "Draft the work plan", detail: "Tasks, dependencies, acceptance criteria, risk class and resource budget.", depends_on: ["t2"], verification: "Plan reviewed against the acceptance criteria before any execution.", risk: "low", approval_required: true },
    { id: "t4", title: "Execute authorized steps", detail: "Run only the steps you approved, within the autonomy mode and budget. No step runs past its approval checkpoint.", depends_on: ["t3"], verification: "Each step records evidence (output, provider response, or error).", risk: "medium", approval_required: true },
    { id: "t5", title: "Test & verify", detail: "Run the acceptance checks for the output type. A step is complete only when its verification evidence exists.", depends_on: ["t4"], verification: "Acceptance checks pass; failures are recorded, not hidden.", risk: "medium", approval_required: false },
    { id: "t6", title: "Report & preserve", detail: "Write the report (what was done, what it cost, what is still open) and save the knowledge for next time.", depends_on: ["t5"], verification: "Report saved; knowledge entry created.", risk: "low", approval_required: false },
  ];
  return {
    goal: g,
    brief: `Goal: ${g}`,
    outcome: "The goal is met, verified against its acceptance criteria, and the result is saved with its evidence.",
    assumptions: ["You will approve each checkpoint before execution continues.", "Providers needed are either connected or reported as needs-setup."],
    open_questions: ["Which providers should this goal use, if any?", "What is the spending/time budget for this goal? (Default: $0 — free build only.)"],
    tasks,
    risks: [
      { text: "A needed provider is not connected — the plan stops at that step and reports it.", risk: "medium" },
      { text: "A step produces output that fails its acceptance check — it is reworked or escalated, never shipped as finished.", risk: "medium" },
    ],
    budget_note: "Free build only — $0 spend. No paid provider is called; no credential is created without your explicit approval.",
    approval_checkpoints: ["Plan review (before execution)", "Before any High/Critical step", "Before anything is published or sent"],
    created_at: now,
    source: "local-draft",
  };
}

/* ---------- backend fetch (documented contract; degrades honestly) ---------- */
export interface ApiResult<T> {
  live: boolean;
  data: T | null;
  status?: number;
  /** Verbatim error text from the backend, when one was returned. */
  error?: string | null;
}

/** GET via the Next.js backend proxy (authenticated, user + owner).
 *  Resolves { live: false } when the endpoint does not exist yet — callers
 *  must show "backend not connected", never fake rows. */
export async function godGet<T>(path: string, viaProxy = false): Promise<ApiResult<T>> {
  // Round 2: browser calls ALWAYS go through the same-origin proxy
  // (direct browser->API carried no session token). viaProxy is kept
  // for call-site compatibility; it no longer selects a direct call.
  void viaProxy;
  const url = `/api/backend/${path}`;
  try {
    const res = await fetch(url, { headers: { Accept: "application/json" }, cache: "no-store" });
    const text = await res.text();
    let data: T | null = null;
    try { data = text ? (JSON.parse(text) as T) : null; } catch { data = null; }
    if (!res.ok) {
      const detail = (data as { detail?: string } | null)?.detail ?? text.slice(0, 320) ?? null;
      return { live: false, data: null, status: res.status, error: detail };
    }
    return { live: true, data, status: res.status };
  } catch (e) {
    return { live: false, data: null, error: e instanceof Error ? e.message : "unreachable" };
  }
}

export async function godPost<T>(path: string, body: unknown, viaProxy = false): Promise<ApiResult<T>> {
  // Round 2: browser calls ALWAYS go through the same-origin proxy
  // (direct browser->API carried no session token). viaProxy is kept
  // for call-site compatibility; it no longer selects a direct call.
  void viaProxy;
  const url = `/api/backend/${path}`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const text = await res.text();
    let data: T | null = null;
    try { data = text ? (JSON.parse(text) as T) : null; } catch { data = null; }
    if (!res.ok) {
      const detail = (data as { detail?: string } | null)?.detail ?? text.slice(0, 320) ?? null;
      return { live: false, data: null, status: res.status, error: detail };
    }
    return { live: true, data, status: res.status };
  } catch (e) {
    return { live: false, data: null, error: e instanceof Error ? e.message : "unreachable" };
  }
}

export async function godDelete<T>(path: string, viaProxy = false): Promise<ApiResult<T>> {
  // Round 2: browser calls ALWAYS go through the same-origin proxy
  // (direct browser->API carried no session token). viaProxy is kept
  // for call-site compatibility; it no longer selects a direct call.
  void viaProxy;
  const url = `/api/backend/${path}`;
  try {
    const res = await fetch(url, {
      method: "DELETE",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    const text = await res.text();
    let data: T | null = null;
    try { data = text ? (JSON.parse(text) as T) : null; } catch { data = null; }
    if (!res.ok) {
      const detail = (data as { detail?: string } | null)?.detail ?? text.slice(0, 320) ?? null;
      return { live: false, data: null, status: res.status, error: detail };
    }
    // 204 No Content (e.g. episode/scene delete) is a success with no body.
    return { live: true, data, status: res.status };
  } catch (e) {
    return { live: false, data: null, error: e instanceof Error ? e.message : "unreachable" };
  }
}

export async function godPatch<T>(path: string, body: unknown, viaProxy = false): Promise<ApiResult<T>> {
  // Round 2: browser calls ALWAYS go through the same-origin proxy
  // (direct browser->API carried no session token). viaProxy is kept
  // for call-site compatibility; it no longer selects a direct call.
  void viaProxy;
  const url = `/api/backend/${path}`;
  try {
    const res = await fetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const text = await res.text();
    let data: T | null = null;
    try { data = text ? (JSON.parse(text) as T) : null; } catch { data = null; }
    if (!res.ok) {
      const detail = (data as { detail?: string } | null)?.detail ?? text.slice(0, 320) ?? null;
      return { live: false, data: null, status: res.status, error: detail };
    }
    return { live: true, data, status: res.status };
  } catch (e) {
    return { live: false, data: null, error: e instanceof Error ? e.message : "unreachable" };
  }
}

export async function godPut<T>(path: string, body: unknown, viaProxy = false): Promise<ApiResult<T>> {
  // Same-origin proxy only (see godGet). Added Cycle 2 for owner settings.
  void viaProxy;
  const url = `/api/backend/${path}`;
  try {
    const res = await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const text = await res.text();
    let data: T | null = null;
    try { data = text ? (JSON.parse(text) as T) : null; } catch { data = null; }
    if (!res.ok) {
      const detail = (data as { detail?: string } | null)?.detail ?? text.slice(0, 320) ?? null;
      return { live: false, data: null, status: res.status, error: detail };
    }
    return { live: true, data, status: res.status };
  } catch (e) {
    return { live: false, data: null, error: e instanceof Error ? e.message : "unreachable" };
  }
}

/* ---------- backend response mappers (v1 contract) ---------- */

/** Map a backend /v1/nexus/plans plan_out row onto the local GodPlan shape.
 *  The server drafts from a rule-based template (apps/api/core/nexus.py
 *  draft_plan: "drafted_by": "rule_based_template") — NOT a model call —
 *  so the mapped plan carries source "server-template" and the UI must
 *  say so. depends_on arrives as task titles; resolve them to task ids. */
export function godPlanFromBackend(p: Record<string, unknown>): GodPlan {
  const rawTasks = (Array.isArray(p.tasks) ? p.tasks : []) as Record<string, unknown>[];
  const titleToId = new Map<string, string>();
  rawTasks.forEach((t, i) => titleToId.set(String(t.title ?? `task ${i + 1}`), `t${i + 1}`));
  const checkpoints = (Array.isArray(p.approval_checkpoints) ? p.approval_checkpoints : []) as Record<string, unknown>[];
  const checkpointTitles = new Set(checkpoints.map((c) => String(c.after_task ?? "")));
  const tasks: GodPlanTask[] = rawTasks.map((t, i) => {
    const riskRaw = String(t.risk_class ?? "low");
    const risk: RiskClass = (RISK_CLASSES as readonly string[]).includes(riskRaw) ? (riskRaw as RiskClass) : "low";
    const title = String(t.title ?? `Task ${i + 1}`);
    const deps = (Array.isArray(t.depends_on) ? t.depends_on : [])
      .map((d) => titleToId.get(String(d)))
      .filter((d): d is string => Boolean(d));
    return {
      id: `t${i + 1}`,
      title,
      detail: `Acceptance: ${String(t.verification ?? "owner review")}`,
      depends_on: deps,
      verification: String(t.verification ?? "owner review"),
      risk,
      approval_required: risk === "high" || risk === "critical" || checkpointTitles.has(title),
    };
  });
  const cents = typeof p.budget_estimate_cents === "number" ? p.budget_estimate_cents : 0;
  const riskRaw = String(p.risk_class ?? "low");
  const risk: RiskClass = (RISK_CLASSES as readonly string[]).includes(riskRaw) ? (riskRaw as RiskClass) : "low";
  return {
    goal: String(p.goal ?? ""),
    brief: `Goal: ${String(p.goal ?? "")}`,
    outcome: Array.isArray(p.expected_outputs) && p.expected_outputs.length > 0
      ? String(p.expected_outputs[0])
      : "The goal is met, verified against its acceptance criteria, and the result is saved with its evidence.",
    assumptions: (Array.isArray(p.assumptions) ? p.assumptions : []).map(String),
    open_questions: (Array.isArray(p.open_questions) ? p.open_questions : []).map(String),
    tasks,
    risks: [{ text: `Overall plan risk class: ${risk}.`, risk }],
    budget_note: `Budget estimate $${(cents / 100).toFixed(2)} — free build only; no paid provider is called.`,
    approval_checkpoints: checkpoints.map((c) => `${String(c.after_task ?? "")} — ${String(c.reason ?? "review")}`),
    created_at: String(p.created_at ?? new Date().toISOString()),
    source: "server-template",
    id: String(p.id ?? ""),
    status: String(p.status ?? "draft"),
    draft_note: "Drafted from a rule-based template by the server (core/nexus.py draft_plan), not a model call. The owner approves before execution.",
    budget_estimate_cents: cents,
    requirements: (Array.isArray(p.requirements) ? p.requirements : []).map((r) => {
      const rec = r as Record<string, unknown>;
      return { text: String(rec.text ?? ""), source: rec.source ? String(rec.source) : undefined };
    }),
    workflow_id: p.workflow_id ? String(p.workflow_id) : null,
  };
}

/** Map the backend's snake_case capability_state onto GOD §2 states. */
export function capabilityFromBackend(s: string | null | undefined): CapabilityState {
  switch (s) {
    case "available": return "available";
    case "connected_not_tested": return "connected-not-tested";
    case "needs_setup": return "needs-setup";
    case "unavailable": return "unavailable";
    case "in_progress": return "in-progress";
    case "completed_verified": return "completed-verified";
    case "failed": return "failed";
    default: return "needs-setup";
  }
}

/** Map a backend NEXUS task_out row onto the local NexusJob shape. */
export function nexusJobFromBackend(t: Record<string, unknown>): NexusJob {
  const status = String(t.status ?? "queued");
  const state: NexusJobState =
    status === "succeeded" || status === "verified" ? "succeeded"
    : status === "failed" || status === "blocked" ? "failed"
    : status === "cancelled" ? "cancelled"
    : status === "awaiting_approval" ? "awaiting_approval"
    : status === "running" ? "running" : "queued";
  return {
    id: String(t.id ?? ""),
    idempotency_key: String(t.idempotency_key ?? ""),
    goal: String(t.title ?? t.description ?? "Untitled job"),
    state,
    progress: state === "succeeded" ? 100 : state === "failed" || state === "cancelled" ? 0 : 10,
    error_class: (t.error_class as string | null) ?? null,
    evidence: (t.evidence as string | null) ?? (t.error_detail as string | null) ?? null,
    created_at: String(t.created_at ?? new Date().toISOString()),
    updated_at: String(t.finished_at ?? t.created_at ?? new Date().toISOString()),
    local_only: false,
  };
}

/** Map a backend /v1/cloudmine/miners row onto MinerRecord. */
export function minerFromBackend(r: Record<string, unknown>): MinerRecord {
  const status = String(r.status ?? "registered");
  return {
    id: String(r.id ?? ""),
    manufacturer: String(r.manufacturer ?? ""),
    model: String(r.model ?? ""),
    serial: String(r.serial ?? ""),
    worker: String(r.worker_identity ?? "worker-01"),
    nominal_hashrate_ths: Number(r.nominal_hashrate_ths ?? 0) || 0,
    power_watts: Number(r.power_watts ?? 0) || 0,
    pool_endpoint: String(r.pool_endpoint ?? ""),
    registered_at: String(r.created_at ?? new Date().toISOString()),
    state: status === "submitting_shares" || status === "hashing" ? "submitting-shares"
      : status === "online" || status === "online_reported" ? "online-reported" : "registered",
  };
}

/* ---------- localStorage helpers (labelled local state) ---------- */
export function loadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch { return fallback; }
}
export function saveLocal(key: string, value: unknown): void {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full/blocked — state stays in memory */ }
}

/* ---------- consent records (V4 §10.2, §41.3) ---------- */
export interface ConsentRecord {
  id: string;
  kind: "likeness" | "voice";
  subject: string;
  scope: string;
  granted_at: string;
  revoked_at: string | null;
  /** Server-backed record fields (GET /v1/consent). Absent on the
   *  local-storage records kept until the endpoint lands. */
  server?: boolean;
  granted?: boolean;
  actor?: string | null;
}

/** Map a backend /v1/consent row onto the local ConsentRecord shape. */
export function consentFromBackend(r: Record<string, unknown>): ConsentRecord {
  return {
    id: String(r.id ?? ""),
    kind: (r.kind === "voice" ? "voice" : "likeness") as "likeness" | "voice",
    subject: String(r.subject ?? ""),
    scope: String(r.scope ?? "personal_use"),
    granted_at: String(r.created_at ?? new Date().toISOString()),
    revoked_at: (r.revoked_at as string | null) ?? null,
    server: true,
    granted: r.granted !== false,
    actor: (r.actor as string | null) ?? null,
  };
}

/** GET /v1/consent — the caller's own records, newest first. */
export async function listConsent(): Promise<ApiResult<ConsentRecord[]>> {
  const r = await godGet<Record<string, unknown>[]>("v1/consent", true);
  if (!r.live || !Array.isArray(r.data)) return { live: r.live, data: null, status: r.status, error: r.error };
  return { live: true, data: r.data.map(consentFromBackend), status: r.status };
}

/** POST /v1/consent — grant consent (a fresh grant after a revocation
 *  re-activates use). */
export async function grantConsent(
  kind: "likeness" | "voice",
  subject: string,
  scope: string
): Promise<ApiResult<ConsentRecord>> {
  const r = await godPost<Record<string, unknown>>(
    "v1/consent",
    { kind, subject: subject || null, scope: scope || "personal_use" },
    true
  );
  if (!r.live || !r.data) return { live: r.live, data: null, status: r.status, error: r.error };
  return { live: true, data: consentFromBackend(r.data), status: r.status };
}

/** POST /v1/consent/{id}/revoke — revoke one of the caller's records. */
export async function revokeConsent(id: string): Promise<ApiResult<ConsentRecord>> {
  const r = await godPost<Record<string, unknown>>(`v1/consent/${encodeURIComponent(id)}/revoke`, {}, true);
  if (!r.live || !r.data) return { live: r.live, data: null, status: r.status, error: r.error };
  return { live: true, data: consentFromBackend(r.data), status: r.status };
}

/** GET /v1/consent/status — which likeness/voice uses are allowed. */
export async function consentStatus(): Promise<ApiResult<{ likeness: boolean; voice: boolean; detail: string }>> {
  const r = await godGet<{ likeness: boolean; voice: boolean; detail: string }>("v1/consent/status", true);
  return r;
}

/* ---------- KeyForge catalog (V4 §37.6 families) ---------- */
export interface KeyForgeProvider {
  id: string;
  provider: string;
  family: string;
  capability: string;
  auth_type: string;
  docs_url: string;
  pricing: string;
  status: CapabilityState;
  note: string;
}

export const KEYFORGE_CATALOG: KeyForgeProvider[] = [
  // NOTE (Dec 10, 2026): Groq was dropped entirely per owner direction —
  // no Groq entry here, so the KeyForge UI never offers it. Gemini is
  // the primary free provider now.
  { id: "tavily", provider: "Tavily", family: "Research / data", capability: "Web search for R&D agents", auth_type: "API key", docs_url: "https://tavily.com", pricing: "1,000 free credits/mo, no card", status: "needs-setup", note: "Activates only when TAVILY_API_KEY is set server-side." },
  { id: "openai", provider: "OpenAI", family: "Model APIs", capability: "Text / image models", auth_type: "API key", docs_url: "https://platform.openai.com/docs", pricing: "Paid only — no free tier in practice", status: "needs-setup", note: "Paid-only adapter. Never fabricate a key; set it up through the provider's own key page." },
  { id: "anthropic", provider: "Anthropic", family: "Model APIs", capability: "Claude text models", auth_type: "API key", docs_url: "https://docs.anthropic.com", pricing: "Paid only", status: "needs-setup", note: "Paid-only adapter." },
  { id: "fal", provider: "fal.ai", family: "Image / video / audio", capability: "Image & video generation", auth_type: "API key", docs_url: "https://fal.ai", pricing: "Paid only — no ongoing free tier", status: "needs-setup", note: "Paid-only adapter. Studio jobs stay simulated until a key is connected and tested." },
  { id: "elevenlabs", provider: "ElevenLabs", family: "Voice", capability: "Voice cloning + TTS", auth_type: "API key", docs_url: "https://elevenlabs.io/docs", pricing: "Free plan non-commercial; cloning needs a paid plan", status: "needs-setup", note: "Voice cloning stays Creator-only and consent-gated." },
  { id: "coingecko", provider: "CoinGecko", family: "Finance / crypto", capability: "Read-only market data", auth_type: "Public API (no key for basic reads)", docs_url: "https://www.coingecko.com/en/api/documentation", pricing: "Free public reads", status: "connected-not-tested", note: "Read-only market data. Every quote is labelled with source + timestamp." },
  { id: "github", provider: "GitHub", family: "Backend / dev", capability: "Repository inspection (Code Factory)", auth_type: "OAuth / personal access token", docs_url: "https://docs.github.com", pricing: "Free for public repos", status: "needs-setup", note: "Code Factory never writes to an account or workspace you have not confirmed." },
  { id: "stripe", provider: "Stripe", family: "Commerce", capability: "Subscriptions + payments", auth_type: "API key + webhook secret", docs_url: "https://stripe.com/docs", pricing: "Pay-per-transaction (paid)", status: "needs-setup", note: "Needs the owner's Stripe business account. Checkout stays stubbed until then." },
  { id: "google-calendar", provider: "Google Calendar", family: "Productivity", capability: "Scheduling", auth_type: "OAuth", docs_url: "https://developers.google.com/calendar", pricing: "Free", status: "needs-setup", note: "OAuth consent through Google; no credentials are ever requested in chat." },
  { id: "notion", provider: "Notion", family: "Productivity", capability: "Notes & knowledge", auth_type: "OAuth / API key", docs_url: "https://developers.notion.com", pricing: "Free tier available", status: "needs-setup", note: "Knowledge import route: OAuth or API key, owner-authorized." },
  { id: "braiins", provider: "Braiins Pool", family: "Mining", capability: "Pool API / Stratum endpoint", auth_type: "Pool account + API credentials", docs_url: "https://braiins.com", pricing: "Pool fees apply", status: "needs-setup", note: "Endpoints (stratum+tcp://stratum.braiins.com:3333 / :443) are external reference strings — revalidate before use. A configured URL is not proof of a working pool connection." },
  { id: "speed-wallet", provider: "Speed Wallet", family: "Mining / payouts", capability: "BTC payouts via Speed Wallet", auth_type: "Authorized integration route", docs_url: "https://www.speed.app", pricing: "Provider fees apply", status: "needs-setup", note: "Only through a currently authorized, supported route. Withdrawal requests are not payouts." },
];

/* ---------- CloudMine ---------- */
export interface MinerRecord {
  id: string;
  manufacturer: string;
  model: string;
  serial: string;
  worker: string;
  nominal_hashrate_ths: number;
  power_watts: number;
  pool_endpoint: string;
  registered_at: string;
  /** Registration is not proof of hashing — see delta §4 rule 1. */
  state: "registered" | "online-reported" | "submitting-shares";
}

export interface RigEstimateInput {
  asicCount: number;
  asicPrice: number; // historical example price per unit
  asicHashrateThs: number;
  asicPowerW: number;
  electricityCentsKwh: number;
  coolingMonthly: number;
}

/** Pure estimate calculator — every output is labelled an estimate with
 *  its assumptions. Hardware prices are historical planning examples
 *  (V4 §21.8), never live stock or offers. */
export function rigEstimate(i: RigEstimateInput) {
  const totalHashrateThs = i.asicCount * i.asicHashrateThs;
  const totalPowerKw = (i.asicCount * i.asicPowerW) / 1000;
  const dailyKwh = totalPowerKw * 24;
  const dailyElectricity = (dailyKwh * i.electricityCentsKwh) / 100;
  const monthlyElectricity = dailyElectricity * 30;
  const hardwareBudget = i.asicCount * i.asicPrice;
  return {
    totalHashrateThs,
    totalPowerKw: Math.round(totalPowerKw * 100) / 100,
    dailyKwh: Math.round(dailyKwh * 10) / 10,
    dailyElectricity: Math.round(dailyElectricity * 100) / 100,
    monthlyElectricity: Math.round(monthlyElectricity * 100) / 100,
    hardwareBudget,
    assumptions: [
      `Hardware price $${i.asicPrice.toLocaleString()} per unit is a historical planning example (V4 §21.8), not a live price or stock level.`,
      `Electricity at ${i.electricityCentsKwh}¢/kWh, 24/7 operation, no downtime, no pool fees, no difficulty change.`,
      `Cooling/facility cost $${i.coolingMonthly}/mo is your own assumption — edit it to match your site.`,
      "Estimated hashrate is nominal (manufacturer rating). Real hashrate is only what accepted pool shares prove.",
      "This estimate says nothing about earnings: no block rewards, pool payouts or conversion rates are modelled here.",
    ],
  };
}

/* ---------- 20 action clips (V4 §42.7; item 15 "headbutt" pending owner confirm) ---------- */
export const ACTION_CLIPS: { id: number; name: string; brief: string; camera: string; duration_s: number }[] = [
  { id: 1, name: "Jab", brief: "Quick straight lead-hand strike, snap back to guard.", camera: "Front three-quarter", duration_s: 3 },
  { id: 2, name: "Cross", brief: "Rear-hand straight strike with hip rotation.", camera: "Side profile", duration_s: 3 },
  { id: 3, name: "Hook", brief: "Arcing lead-hand strike, elbow level.", camera: "Front three-quarter", duration_s: 3 },
  { id: 4, name: "Uppercut", brief: "Rising rear-hand strike from a crouch.", camera: "Low front", duration_s: 3 },
  { id: 5, name: "Front kick", brief: "Straight lead-leg push kick, chamber then extend.", camera: "Side profile", duration_s: 4 },
  { id: 6, name: "Roundhouse kick", brief: "Arcing rear-leg kick, pivot on the standing foot.", camera: "Front three-quarter", duration_s: 4 },
  { id: 7, name: "Side kick", brief: "Chambered side kick, heel leads.", camera: "Side profile", duration_s: 4 },
  { id: 8, name: "Back kick", brief: "Turn-and-thrust rear kick, look over the shoulder.", camera: "Rear three-quarter", duration_s: 4 },
  { id: 9, name: "Spinning back fist", brief: "Full turn into a back-fist strike, staged and controlled.", camera: "Wide front", duration_s: 4 },
  { id: 10, name: "Knee strike", brief: "Clinched knee drive, hands framing.", camera: "Side profile", duration_s: 3 },
  { id: 11, name: "Elbow strike", brief: "Horizontal elbow, close range, staged.", camera: "Front close-up", duration_s: 3 },
  { id: 12, name: "Palm strike", brief: "Open-palm push strike, step in.", camera: "Front three-quarter", duration_s: 3 },
  { id: 13, name: "Sweep", brief: "Low leg sweep, controlled fall to the mat (stunt pad).", camera: "Low side", duration_s: 4 },
  { id: 14, name: "Takedown", brief: "Staged double-leg takedown onto a stunt pad.", camera: "Wide side", duration_s: 5 },
  { id: 15, name: "Headbutt", brief: "Staged head movement into a close-range headbutt — fictional choreography only. (V4 §13.2 says 'head movement'; §42.7 says 'headbutt'. Pending owner confirmation.)", camera: "Front close-up", duration_s: 3 },
  { id: 16, name: "Flying kick", brief: "Jumping front kick, land on a stunt pad.", camera: "Side profile, slow-motion", duration_s: 5 },
  { id: 17, name: "Axe kick", brief: "High rising leg, downward heel chop — staged, no contact.", camera: "Front three-quarter", duration_s: 4 },
  { id: 18, name: "Jump punch", brief: "Leaping straight punch, both feet leave the floor.", camera: "Front three-quarter", duration_s: 4 },
  { id: 19, name: "Lotus kick", brief: "Spinning jump kick with a tucked lotus shape.", camera: "Wide front", duration_s: 5 },
  { id: 20, name: "Backfist", brief: "Snapping lead-hand backfist, return to guard.", camera: "Front three-quarter", duration_s: 3 },
];

/* ---------- Business services catalog (scope first; no invented prices) ---------- */
export interface ServiceItem {
  id: string;
  name: string;
  deliverables: string[];
  inputs: string[];
  exclusions: string[];
  turnaround: string;
  revisions: string;
  refund: string;
  status: DeptStatus;
}
export const SERVICE_CATALOG: ServiceItem[] = [
  { id: "logo-pack", name: "Logo & Brand Pack", deliverables: ["Primary logo", "Wordmark lockup", "Colour + type sheet", "Social avatars"], inputs: ["Business name", "Style references", "Where it will be used"], exclusions: ["Trademark filing", "Print production"], turnaround: "3–5 business days", revisions: "2 revision rounds included", refund: "No refunds — all sales are final", status: "specified" },
  { id: "story-video", name: "Story-to-Video Package", deliverables: ["Script", "Storyboard", "Scene clips (provider-rendered)", "Edited cut with captions"], inputs: ["Story brief", "Characters", "Target length"], exclusions: ["Licensed music (unless supplied)", "Broadcast delivery"], turnaround: "5–10 business days", revisions: "2 revision rounds included", refund: "No refunds — all sales are final", status: "specified" },
  { id: "character-sheet", name: "Character Sheet Set", deliverables: ["360° turnaround", "Expression board", "Action poses", "Colour palette + tech specs"], inputs: ["Character brief", "Style references"], exclusions: ["Rigged 3D model (separate scope)"], turnaround: "3–5 business days", revisions: "2 revision rounds included", refund: "No refunds — all sales are final", status: "specified" },
  { id: "research-report", name: "Research Report", deliverables: ["Source list with citations", "Comparison matrix", "Written report"], inputs: ["Research question", "Scope + deadline"], exclusions: ["Legal, medical or financial advice"], turnaround: "2–4 business days", revisions: "1 revision round included", refund: "No refunds — all sales are final", status: "specified" },
];

/* ---------- Learning ---------- */
export interface Lesson {
  id: string;
  title: string;
  level: string;
  minutes: number;
  goals: string[];
  steps: string[];
  quiz: { q: string; options: string[]; answer: number }[];
}
export const LESSONS: Lesson[] = [
  { id: "story-basics", title: "Story Basics: Premise → Logline", level: "Beginner", minutes: 20, goals: ["Write a one-sentence premise", "Turn it into a logline"], steps: ["Pick a character who wants something.", "Give them an obstacle they cannot walk around.", "Write the premise in one sentence.", "Compress it into a logline: character + goal + obstacle + stakes."], quiz: [{ q: "A logline should include…", options: ["Only the setting", "Character, goal, obstacle and stakes", "The ending, in full", "A list of every scene"], answer: 1 }] },
  { id: "character-sheet", title: "Character Sheets: Turnaround & Expression", level: "Beginner", minutes: 25, goals: ["Plan a 360° turnaround", "Choose an expression board"], steps: ["List the character's silhouette first — it must read at a distance.", "Sketch front, three-quarter, side and back.", "Pick 6 expressions that show the character's range.", "Record palette, materials and costume details."], quiz: [{ q: "Why draw the back view?", options: ["To fill the page", "So the character stays consistent from every angle", "Because it looks nice", "It is optional in every case"], answer: 1 }] },
  { id: "world-bible", title: "World Bibles: Rules Before Maps", level: "Intermediate", minutes: 30, goals: ["Write your world's rules", "Spot a continuity break"], steps: ["Write the one rule magic/tech cannot break.", "List the factions and what each wants.", "Draw the map only after the rules exist.", "Check a scene against the rules — fix the scene, not the rules."], quiz: [{ q: "When a scene breaks a world rule, you should…", options: ["Ignore the rule quietly", "Fix the scene, or record a canon change with a reason", "Delete the rule", "Rewrite the whole bible"], answer: 1 }] },
];

/* ---------- staleness ---------- */
export function stalenessLabel(iso: string | null | undefined): string | null {
  if (!iso) return "No date recorded — freshness unknown";
  const days = (Date.now() - new Date(iso).getTime()) / 86400000;
  if (Number.isNaN(days)) return "Date unreadable — freshness unknown";
  if (days <= 30) return null;
  if (days <= 90) return `Retrieved ${Math.round(days)} days ago — may be stale; re-verify time-sensitive claims.`;
  return `Retrieved ${Math.round(days)} days ago — stale; re-verify before relying on it.`;
}
