/* ============================================================
   V11.0 systems (Dec 13, 2026 — continue-build 9): AI Network,
   Familiar Forge, Personal Memory, Learning Studio, Phone Studio
   themes. All through the signed-in /api/backend proxy; errors
   surface verbatim, never fake a result. Owner-only nodes are
   filtered server-side and never reach member browsers.
   ============================================================ */

import { godDelete, godGet, godPatch, godPost, type ApiResult } from "@/lib/god";

export interface NetworkNode {
  id: string; slug: string; name: string; kind: string;
  provider: string | null; model: string | null; description: string | null;
  capabilities: string[]; trust_tier: string; status: string;
  health_status: string; credential_status: string; free_tier: string | null;
  visibility: string; mine: boolean; version: number;
  rank?: number; why?: string; available_now?: boolean;
}

export interface MemberAgent {
  id: string; name: string; template: string; role: string | null;
  description: string | null; personality: string | null;
  instructions: string; skills: string[]; skill_labels?: string[]; memory_scope: string;
  autonomy_mode: string; status: string; version: number; run_count: number;
}

export interface NetworkOverview {
  tagline: string; kill_switch_on: boolean; node_count: number;
  active_count: number; configured_count: number;
  capabilities: string[]; patterns: string[];
  nodes: NetworkNode[]; my_agents: MemberAgent[]; note: string;
}

export const getNetwork = (): Promise<ApiResult<NetworkOverview>> =>
  godGet<NetworkOverview>("v1/ai-network", true);

export const routeCapability = (capability: string) =>
  godPost<{ capability: string; mode: string; routes: NetworkNode[] }>(
    "v1/ai-network/route", { capability }, true);

export const collaborate = (goal: string, pattern: string) =>
  godPost<{ pattern: string; status: string; final?: string; note?: string;
            steps?: { step: number; role: string; output: string }[] }>(
    "v1/ai-network/collaborate", { goal, pattern }, true);

export const ownerNodeStatus = (slug: string, status: string) =>
  godPost<NetworkNode>(`v1/ai-network/owner/nodes/${encodeURIComponent(slug)}/status`,
    { status }, true);

export const ownerKillSwitch = (on: boolean) =>
  godPost<{ kill_switch_on: boolean }>("v1/ai-network/owner/kill-switch", { on }, true);

export const getTemplates = () =>
  godGet<{ templates: { id: string; label: string; description: string }[] }>(
    "v1/my-agents/templates", true);

export const getMyAgents = () =>
  godGet<{ agents: MemberAgent[]; limit: number | null; runs_today: number }>(
    "v1/my-agents", true);

export const createAgent = (body: Record<string, unknown>) =>
  godPost<MemberAgent>("v1/my-agents", body, true);

export const setAgentStatus = (id: string, status: string) =>
  godPost<MemberAgent>(`v1/my-agents/${id}/status`, { status }, true);

export const deleteAgent = (id: string) =>
  godDelete<{ deleted: boolean }>(`v1/my-agents/${id}`, true);

export const chatAgent = (id: string, message: string) =>
  godPost<{ reply: string; provider: string | null; model: string | null }>(
    `v1/my-agents/${id}/chat`, { message }, true);

export const agentHistory = (id: string) =>
  godGet<{ messages: { role: string; content: string }[] }>(
    `v1/my-agents/${id}/history`, true);

/* Companion Forge (Dec 21, 2026): your own assistants, separate from
   Familiar Forge and from Gody. Credits: create 10, chat 2; owner free. */
export const getAssistantTemplates = () =>
  godGet<{ templates: { id: string; label: string; description: string }[] }>(
    "v1/my-assistants/templates", true);
export const getMyAssistants = () =>
  godGet<{ assistants: MemberAgent[]; limit: number | null; runs_today: number }>(
    "v1/my-assistants", true);
export const createAssistant = (body: Record<string, unknown>) =>
  godPost<MemberAgent>("v1/my-assistants", body, true);
export const setAssistantStatus = (id: string, status: string) =>
  godPost<MemberAgent>(`v1/my-assistants/${id}/status`, { status }, true);
export const deleteAssistant = (id: string) =>
  godDelete<{ deleted: boolean }>(`v1/my-assistants/${id}`, true);
export const chatAssistant = (id: string, message: string) =>
  godPost<{ reply: string; provider: string | null; model: string | null }>(
    `v1/my-assistants/${id}/chat`, { message }, true);
export const assistantHistory = (id: string) =>
  godGet<{ messages: { role: string; content: string }[] }>(
    `v1/my-assistants/${id}/history`, true);

export interface MemoryItem {
  id: string; category: string; title: string; content: string;
  pinned: boolean; enabled: boolean; version: number;
}

export const getMemory = (q?: string) =>
  godGet<{ items: MemoryItem[]; categories: string[] }>(
    `v1/my-memory${q ? `?q=${encodeURIComponent(q)}` : ""}`, true);

export const createMemory = (body: Record<string, unknown>) =>
  godPost<MemoryItem>("v1/my-memory", body, true);

export const patchMemory = (id: string, body: Record<string, unknown>) =>
  godPatch<MemoryItem>(`v1/my-memory/${id}`, body, true);

export const deleteMemory = (id: string) =>
  godDelete<{ deleted: boolean }>(`v1/my-memory/${id}`, true);

export interface LearningSet {
  id: string; kind: string; topic: string; level: string;
  items: Record<string, unknown>[]; provider: string | null;
}

export const getLearningSets = () =>
  godGet<{ sets: LearningSet[]; progress: { sets_created: number; attempts: number;
           average_percent: number | null } }>("v1/learning-sets", true);

export const createLearningSet = (body: Record<string, unknown>) =>
  godPost<LearningSet>("v1/learning-sets", body, true);

export const attemptQuiz = (id: string, answers: number[]) =>
  godPost<{ score: number; total: number; percent: number;
            results: { index: number; correct: boolean; explanation?: string }[] }>(
    `v1/learning-sets/${id}/attempt`, { answers }, true);

export interface ThemePack {
  id: string; name: string; description: string; accent: string;
  css: string | null; price_note: string;
}

export const getThemes = () =>
  godGet<{ themes: ThemePack[] }>("v1/phone/themes", true);

export const applyTheme = (packId: string) =>
  godPost<{ applied: string; name: string }>(
    `v1/phone/themes/${encodeURIComponent(packId)}/apply`, {}, true);

/* Builder team + speech for everyone (Dec 13, 2026 add-ons). */
export interface BuilderTask {
  id: string; title: string; kind: string; status: string;
  detail: string | null; result: Record<string, unknown> | null;
  error: string | null;
}
export interface BuilderAgent {
  id: string; name: string; role_key: string; description: string;
  status: string; speaker: string; ongoing_duty: string;
  current_task: string | null; queued: number; completed: number;
  tasks: BuilderTask[];
}
export const getBuilderTeam = () =>
  godGet<{ team: BuilderAgent[]; note: string }>("v1/owner/builder-team", true);
export const assignBuilderTask = (role_key: string, title: string, detail: string) =>
  godPost<BuilderTask>("v1/owner/builder-team/tasks", { role_key, title, detail }, true);
export const runBuilderTask = (id: string) =>
  godPost<BuilderTask>(`v1/owner/builder-team/tasks/${id}/run`, {}, true);
export const builderAgentStatus = (role_key: string, status: string) =>
  godPost<{ role_key: string; status: string }>(
    `v1/owner/builder-team/agents/${role_key}/status`, { status }, true);
export const runBuilderCycle = () =>
  godPost<{ ran: unknown[]; note: string }>("v1/owner/builder-team/cycle", {}, true);

export interface SpeakResult {
  speaker: string; label: string; text: string;
  audio_b64: string | null; audio_format: string | null;
  provider: string; stub: boolean; detail: string;
  browser_speech: { voice_name: string; rate: number; pitch: number };
}
export const speakText = (speaker: string, text: string) =>
  godPost<SpeakResult>("v1/speech/speak", { speaker, text }, true);
export const speechToSpeech = (speaker: string, transcript: string) =>
  godPost<{ heard: string; reply: string; audio_b64: string | null;
            browser_speech: SpeakResult["browser_speech"]; detail: string }>(
    "v1/speech/speech-to-speech", { speaker, transcript }, true);

/** Play a SpeakResult: real MP3 when present, else the device's free
    browser voice with the speaker's voice/rate/pitch. */
export function playSpeech(result: SpeakResult) {
  if (result.audio_b64) {
    const audio = new Audio(`data:audio/${result.audio_format || "mp3"};base64,${result.audio_b64}`);
    void audio.play();
    return;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    const utter = new SpeechSynthesisUtterance(result.text);
    const voices = window.speechSynthesis.getVoices();
    const match = voices.find((v) => v.name === result.browser_speech.voice_name)
      || voices.find((v) => result.browser_speech.voice_name.includes(v.name.split(" ")[0]));
    if (match) utter.voice = match;
    utter.rate = result.browser_speech.rate;
    utter.pitch = result.browser_speech.pitch;
    window.speechSynthesis.speak(utter);
  }
}

/* V11 re-audit gap closures (Dec 19, 2026): Universe Library (§23),
   real notifications, social safety/collections (§39), account
   export (§61). Errors surface verbatim, never fake a result. */
export interface UniverseItem {
  kind: string; id: string; title: string; subtitle: string | null;
  created_at: string | null; updated_at: string | null;
  visibility: string; source: string;
}
export const getUniverse = (q = "") =>
  godGet<{ items: UniverseItem[]; counts: Record<string, number>;
           total: number; note: string }>(
    `v1/universe${q ? `?q=${encodeURIComponent(q)}` : ""}`, true);
export const duplicateUniverseItem = (kind: string, id: string) =>
  godPost<{ kind: string; id: string; title: string }>(
    `v1/universe/${kind}/${id}/duplicate`, {}, true);

export interface AppNotification {
  id: string; type: string; title: string | null; body: string | null;
  is_read: boolean; created_at: string | null;
}
export const getNotifications = () =>
  godGet<{ notifications: AppNotification[]; unread: number }>(
    "v1/notifications", true);
export const markNotificationRead = (id: string) =>
  godPost<{ id: string; is_read: boolean }>(
    `v1/notifications/${id}/read`, {}, true);
export const markAllNotificationsRead = () =>
  godPost<{ marked_read: number }>("v1/notifications/read-all", {}, true);

export const reportContent = (targetType: string, targetId: string,
                              reason: string) =>
  godPost<{ id: string; status: string; note: string }>(
    "v1/social/report",
    { target_type: targetType, target_id: targetId, reason }, true);
export const getSaves = () =>
  godGet<{ saves: string[]; collections: Record<string, string[]> }>(
    "v1/social/saves", true);
export const savePost = (postId: string, collection?: string) =>
  godPost<{ saves: string[]; collections: Record<string, string[]> }>(
    "v1/social/saves", { post_id: postId, collection }, true);
export const getAccountExport = () =>
  godGet<Record<string, unknown>>("v1/account/export", true);
