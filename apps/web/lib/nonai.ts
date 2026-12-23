/* Non-AI intelligence API client (search, graph, recommendations,
 * planning, analytics, rules, creator tools). All calls go to the
 * FastAPI backend via the same degrade-gracefully pattern as
 * lib/backend.ts: when the backend is not configured or returns an
 * error the call resolves to { live: false }, so the UI shows an
 * honest "not connected yet" state instead of pretending data is live.
 * No model calls anywhere — everything here is local and free.
 */

import { proxyUrl, type BackendResult } from "./backend";

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  timeoutMs = 8000
): Promise<BackendResult<T>> {
  // Browser -> same-origin proxy (forwards the httpOnly session);
  // direct browser->API calls carried no auth (Round 2 fix).
  const url = proxyUrl(path);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method,
      signal: ctrl.signal,
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
    if (!res.ok) return { live: false, data: null, status: res.status };
    if (res.status === 204) return { live: true, data: null };
    return { live: true, data: (await res.json()) as T };
  } catch {
    return { live: false, data: null };
  } finally {
    clearTimeout(timer);
  }
}

const get = <T,>(path: string) => request<T>("GET", path);
const post = <T,>(path: string, body: unknown) => request<T>("POST", path, body);
const patch = <T,>(path: string, body: unknown) => request<T>("PATCH", path, body);
const del = <T,>(path: string) => request<T>("DELETE", path);

/* ---------------------------------------------------------- search */
export interface SearchHit {
  type: string;
  id: string;
  title: string;
  kind?: string | null;
  status?: string | null;
  snippet: string;
  score: number;
  created_at?: string | null;
}

export function fullTextSearch(q: string, type?: string, topK = 10): Promise<BackendResult<SearchHit[]>> {
  const params = new URLSearchParams({ q, top_k: String(topK) });
  if (type) params.set("type", type);
  return get<SearchHit[]>(`/search?${params.toString()}`);
}

export function searchCounts(): Promise<BackendResult<Record<string, number>>> {
  return get<Record<string, number>>("/search/counts");
}

/* -------------------------------------------------- recommendations */
export interface Recommendation {
  type: string;
  id: string;
  title: string;
  score: number;
  reason: string;
}

export function getRecommendations(
  opts: { projectId?: string; characterId?: string; limit?: number } = {}
): Promise<BackendResult<Recommendation[]>> {
  const params = new URLSearchParams();
  if (opts.projectId) params.set("project_id", opts.projectId);
  if (opts.characterId) params.set("character_id", opts.characterId);
  if (opts.limit) params.set("limit", String(opts.limit));
  const qs = params.toString();
  return get<Recommendation[]>(`/recommendations${qs ? `?${qs}` : ""}`);
}

/* ------------------------------------------------------------ graph */
export interface GraphEntity {
  id: string;
  entity_type: string;
  name: string;
  canonical_id: string;
  data: Record<string, unknown>;
}

export function graphNeighbors(entityId: string, depth = 1) {
  return get<{ entity: GraphEntity | null; neighbors: { entity: GraphEntity; hops: number; relation: unknown }[]; depth: number }>(
    `/graph/neighbors/${entityId}?depth=${depth}`
  );
}

export function graphPath(sourceId: string, targetId: string) {
  return get<{ path: string[]; length: number | null }>(
    `/graph/path?source_id=${sourceId}&target_id=${targetId}`
  );
}

export function graphCrossLinks(entityId: string) {
  return get<{ entity: GraphEntity | null; links: { type: string; id: string; title: string; via: string }[] }>(
    `/graph/cross-links/${entityId}`
  );
}

export function sheetConsistency() {
  return get<{ checked: number; characters_checked: number; issues: { character: string; kind: string; field: string; record_value: string; sheet_value: string; detail: string }[]; consistent: boolean }>(
    "/graph/consistency/sheets"
  );
}

/* ---------------------------------------------------------- planning */
export interface PlanTask {
  id: string;
  title: string;
  stage: string;
  position: number;
  status: string;
  due_at?: string | null;
  notes?: string | null;
}

export interface Plan {
  id: string;
  title: string;
  goal?: string | null;
  studio: string;
  status: string;
  deadline?: string | null;
  project_id?: string | null;
  progress_pct: number;
  tasks_total: number;
  tasks_done: number;
  tasks_overdue: number;
  tasks_due_soon: number;
  tasks: PlanTask[];
}

export interface Reminder {
  task_id: string;
  plan_id: string;
  plan_title: string;
  title: string;
  stage: string;
  kind: "overdue" | "due_soon";
  due_at: string;
}

export function listPlans(status?: string): Promise<BackendResult<Plan[]>> {
  return get<Plan[]>(`/planning/plans${status ? `?status=${status}` : ""}`);
}

export function createPlan(body: { title: string; goal?: string; studio?: string; deadline?: string; project_id?: string }): Promise<BackendResult<Plan>> {
  return post<Plan>("/planning/plans", body);
}

export function updatePlan(id: string, body: { title?: string; status?: string; deadline?: string }): Promise<BackendResult<Plan>> {
  return patch<Plan>(`/planning/plans/${id}`, body);
}

export function deletePlan(id: string): Promise<BackendResult<null>> {
  return del<null>(`/planning/plans/${id}`);
}

export function updateTask(id: string, body: { status?: string; notes?: string; title?: string }): Promise<BackendResult<PlanTask>> {
  return patch<PlanTask>(`/planning/tasks/${id}`, body);
}

export function getReminders(): Promise<BackendResult<Reminder[]>> {
  return get<Reminder[]>("/planning/reminders");
}

export function getTemplates(): Promise<BackendResult<Record<string, { stage: string; title: string; offset_days: number }[]>>> {
  return get<Record<string, { stage: string; title: string; offset_days: number }[]>>("/planning/templates");
}

/* --------------------------------------------------------- analytics */
export interface AnalyticsDashboard {
  usage: { days: number; total_jobs: number; completed: number; failed: number; running_or_queued: number; success_rate_pct: number | null; by_studio: { studio: string; total: number; completed: number; failed: number; running: number }[] };
  costs: { days: number; total_cents: number; total_dollars: number; records: number; by_studio: { studio: string; cents: number }[]; by_provider: { provider: string; cents: number }[] };
  insights: { kind: string; label: string; value: string | number; detail: string }[];
  earnings?: { mrr_dollars: number; projected_annual_dollars: number; active_subscriptions: { starter: number; creator: number; total: number }; ledger_settled_30d_dollars: number; ledger_30d_by_kind_cents: Record<string, number>; note: string };
}

export function getDashboard(days = 30, scope: "me" | "all" = "me"): Promise<BackendResult<AnalyticsDashboard>> {
  return get<AnalyticsDashboard>(`/analytics/dashboard?days=${days}&scope=${scope}`);
}

export function getEarnings() {
  return get<AnalyticsDashboard["earnings"]>("/analytics/earnings");
}

/* ------------------------------------------------------------- rules */
export interface AutomationRule {
  id: string;
  name: string;
  trigger: string;
  action: string;
  config: Record<string, unknown>;
  is_active: boolean;
  run_count: number;
  last_run_at?: string | null;
  created_at?: string | null;
}

export interface RuleRun {
  id: string;
  rule_id?: string | null;
  trigger: string;
  event: Record<string, unknown>;
  status: string;
  detail?: string | null;
  created_at?: string | null;
}

export function listRules(): Promise<BackendResult<AutomationRule[]>> {
  return get<AutomationRule[]>("/rules");
}

export function createRule(body: { name: string; trigger: string; action: string; config?: Record<string, unknown>; is_active?: boolean }): Promise<BackendResult<AutomationRule>> {
  return post<AutomationRule>("/rules", body);
}

export function updateRule(id: string, body: Partial<{ name: string; trigger: string; action: string; config: Record<string, unknown>; is_active: boolean }>): Promise<BackendResult<AutomationRule>> {
  return patch<AutomationRule>(`/rules/${id}`, body);
}

export function deleteRule(id: string): Promise<BackendResult<null>> {
  return del<null>(`/rules/${id}`);
}

export function listRuleRuns(): Promise<BackendResult<RuleRun[]>> {
  return get<RuleRun[]>("/rules/runs");
}

export function fireRule(trigger: string, event?: Record<string, unknown>) {
  return post<{ trigger: string; outcomes: { rule_id: string | null; rule: string | null; status: string; detail: string }[] }>("/rules/fire", { trigger, event: event ?? {} });
}

export function ruleMeta() {
  return get<{ triggers: string[]; actions: string[] }>("/rules/meta");
}

/* ------------------------------------------------------ creator tools */
export function toolVideoBitrate(resolution = "1080p", fps = 30, durationSeconds = 60, motion = "medium") {
  return get<{ resolution: string; width: number; height: number; fps: number; bitrate_mbps: number; estimated_size_mb: number; estimated_size_gb: number; note: string }>(
    `/tools/video-bitrate?resolution=${resolution}&fps=${fps}&duration_seconds=${durationSeconds}&motion=${motion}`
  );
}

export function toolPrintSize(widthPx: number, heightPx: number, dpi = 300) {
  return get<{ width_in: number; height_in: number; width_cm: number; height_cm: number; aspect_ratio: string }>(
    `/tools/print-size?width_px=${widthPx}&height_px=${heightPx}&dpi=${dpi}`
  );
}

export function toolAudioSize(durationSeconds: number, sampleRateHz = 44100, bitDepth = 16, channels = 2) {
  return get<{ size_mb: number; bitrate_kbps: number; note: string }>(
    `/tools/audio-size?duration_seconds=${durationSeconds}&sample_rate_hz=${sampleRateHz}&bit_depth=${bitDepth}&channels=${channels}`
  );
}

export function toolConvert(value: number, fromUnit: string, toUnit: string, kind = "length") {
  return get<{ result: number; kind: string; from: string; to: string }>(
    `/tools/convert?value=${value}&from_unit=${fromUnit}&to_unit=${toUnit}&kind=${kind}`
  );
}

export function toolTimecode(seconds?: number, timecode?: string, fps = 30) {
  const params = new URLSearchParams({ fps: String(fps) });
  if (seconds !== undefined) params.set("seconds", String(seconds));
  if (timecode) params.set("timecode", timecode);
  return get<{ timecode: string; seconds: number; total_frames: number }>(`/tools/timecode?${params.toString()}`);
}

export function toolColorHarmony(hex: string) {
  return get<{ base: string; complementary: string[]; analogous: string[]; triadic: string[]; split_complementary: string[]; monochromatic: string[]; rules: string[] }>(
    `/tools/color-harmony?hex=${encodeURIComponent(hex)}`
  );
}

export function toolStoryBeats(structure = "three_act") {
  return get<{ structure: string; beats: { beat: string; act?: number; note: string }[] }>(
    `/tools/story-beats?structure=${structure}`
  );
}

export function toolMusicScale(root = "C", scale = "major") {
  return get<{ root: string; scale: string; notes: string[]; circle_of_fifths: string[]; note: string }>(
    `/tools/music-scale?root=${root}&scale=${scale}`
  );
}

export function toolMusicChord(root = "C", chord = "major") {
  return get<{ root: string; chord: string; notes: string[] }>(
    `/tools/music-chord?root=${root}&chord=${chord}`
  );
}

export function toolReference() {
  return get<{
    story_beats: Record<string, { beat: string; note: string }[]>;
    music: { scales: string[]; chords: string[]; circle_of_fifths: string[] };
    video_formats: { name: string; width: number; height: number; use: string; note: string }[];
    frame_rates: { fps: number; use: string }[];
    reference_bitrates_mbps: Record<string, number>;
  }>("/tools/reference");
}

export interface WebSearchResult {
  query: string; mode: string; confidence: number; answer: string;
  findings: { text: string; source: string; citation: string }[];
  sources: { title?: string; url?: string; provider?: string; snippet?: string; content?: string; thumbnail?: string; read?: boolean; excerpt?: string }[];
  credits_charged: number; note: string;
  available_modes?: string[]; degraded?: boolean; engine_mode?: string;
}
export function aiWebSearch(q: string, mode = "web", history: { q: string }[] = []): Promise<BackendResult<WebSearchResult>> {
  return request<WebSearchResult>("POST", "/search/web", { q, mode, history }, 55000);
}
export interface SearchModes { modes: string[]; degraded: boolean; providers: { provider: string; state: string; modes: string[]; note: string }[] }
export function aiSearchModes(): Promise<BackendResult<SearchModes>> {
  return get<SearchModes>("/search/web/modes");
}
