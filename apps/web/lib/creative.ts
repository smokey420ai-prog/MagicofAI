/* ============================================================
   Worlds + Stories — API contract module (Magic of AI Multiverse)
   ------------------------------------------------------------
   CONTRACT SOURCE (verified live against the running API):
   apps/api/routers/worlds.py — GET/POST /v1/worlds (paginated
   {items, total, limit, offset}), GET/PATCH/DELETE
   /v1/worlds/{id}, POST/GET /v1/worlds/{id}/stories,
   GET/PATCH/DELETE /v1/stories/{id}, GET
   /v1/stories/{id}/versions (immutable version history),
   POST/GET /v1/stories/{id}/episodes, GET/PATCH/DELETE
   /v1/episodes/{id}, POST/GET /v1/episodes/{id}/scenes,
   GET/PATCH/DELETE /v1/scenes/{id}, /characters, /locations,
   POST /v1/worlds/{id}/contradictions (rule-based World Agent
   check: draft text vs the world bible — no model call, no keys).
   There is NO bare GET /v1/stories list — stories always live under
   a world. Stage slugs are the server's STORY_STAGES (17 slugs,
   db_models/worlds.py); PATCHing stage/content appends an immutable
   StoryVersion row — prior versions are never destroyed.
   Episodes carry the 15-minute pacing template by default
   (hook 1 / setup 3 / conflict 4 / climax 4 / resolution_hook 3)
   — a template, NOT a promise of a rendered 15-minute clip.

   All calls go through the signed-in /api/backend proxy and degrade
   to { live: false } when the backend does not answer; callers must
   show "backend not connected", never fake rows.

   RULE: localStorage is a labelled local draft cache only, never
   the source of truth. Server rows win whenever they are live.
   ============================================================ */

import { godDelete, godGet, godPatch, godPost, type ApiResult } from "@/lib/god";

/* ---------------- world bible (V4 §41.1) ---------------- */

export interface WorldBible {
  rules?: string;
  factions?: string;
  geography?: string;
  history?: string;
  culture?: string;
  [key: string]: unknown;
}

export interface World {
  id: string;
  name: string;
  description?: string | null;
  bible: WorldBible;
  status: string;
  /** Canon version — PATCHing the bible bumps it; the bible is
   *  versioned, never silently rewritten. */
  canon_version: number;
  created_at: string;
  updated_at?: string | null;
}

export interface WorldCreate {
  name: string;
  description?: string;
  bible?: WorldBible;
}

/** Normalize a backend world row. */
export function worldFromBackend(r: Record<string, unknown>): World {
  const bible = (r.bible as WorldBible | null) ?? {};
  return {
    id: String(r.id ?? ""),
    name: String(r.name ?? "Untitled world"),
    description: (r.description as string | null) ?? null,
    bible: typeof bible === "object" ? bible : {},
    status: String(r.status ?? "draft"),
    canon_version: typeof r.canon_version === "number" ? r.canon_version : 1,
    created_at: String(r.created_at ?? new Date().toISOString()),
    updated_at: (r.updated_at as string | null) ?? null,
  };
}

/** Flat bible-field accessors for the UI (rules/factions/geography/
 *  history/culture live inside the bible object server-side). */
export function worldBibleText(w: World, key: keyof WorldBible): string {
  const v = w.bible?.[key];
  return typeof v === "string" ? v : "";
}

interface PageEnvelope<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export async function listWorlds(): Promise<ApiResult<World[]>> {
  const r = await godGet<PageEnvelope<Record<string, unknown>>>(`v1/worlds`, true);
  if (!r.live || !r.data || !Array.isArray(r.data.items)) {
    return { live: r.live, data: null, status: r.status, error: r.error };
  }
  return { live: true, data: r.data.items.map(worldFromBackend), status: r.status };
}

export async function createWorld(body: WorldCreate): Promise<ApiResult<World>> {
  const r = await godPost<Record<string, unknown>>(`v1/worlds`, body, true);
  if (!r.live || !r.data) return { live: r.live, data: null, status: r.status, error: r.error };
  return { live: true, data: worldFromBackend(r.data), status: r.status };
}

export async function updateWorld(
  worldId: string,
  patch: Partial<Pick<World, "name" | "description" | "bible" | "status">>
): Promise<ApiResult<World>> {
  const r = await godPatch<Record<string, unknown>>(`v1/worlds/${encodeURIComponent(worldId)}`, patch, true);
  if (!r.live || !r.data) return { live: r.live, data: null, status: r.status, error: r.error };
  return { live: true, data: worldFromBackend(r.data), status: r.status };
}

/* ---------------- stories (V4 §41.2 pipeline) ---------------- */

/** Server stage slugs (db_models/worlds.py STORY_STAGES) with their
 *  display names and one-line descriptions. 17 stages: the V4 prose
 *  list folds "edit / captions-mix" and "review / export" into two
 *  stages each server-side. */
export const STORY_STAGES: [string, string, string][] = [
  ["idea", "Idea", "A spark — one sentence."],
  ["premise", "Premise", "Who wants what, and what stands in the way."],
  ["logline", "Logline", "Character + goal + obstacle + stakes, one line."],
  ["theme", "Theme", "What the story is really about."],
  ["outline", "Outline", "Beats in order, beginning to end."],
  ["character_arcs", "Character arcs", "How each character changes — or refuses to."],
  ["episode_outline", "Episode / scene outline", "Scenes with purpose, conflict and turn."],
  ["script", "Script", "Dialogue and action, scene by scene."],
  ["dialogue", "Dialogue pass", "Every line earns its place; read it aloud."],
  ["storyboard", "Storyboard", "Panels for the key moments."],
  ["production", "Production plan", "What gets made, in what order, by whom."],
  ["animatic", "Animatic", "Timed rough cut of the storyboard."],
  ["final_assets", "Final assets", "Rendered scenes, audio, captions."],
  ["edit", "Edit", "Cut the scenes together."],
  ["captions_mix", "Captions & mix", "Captions, audio mix."],
  ["review", "Review", "Continuity + rights check."],
  ["export", "Export", "Export the finished story."],
];

export const STAGE_SLUGS = STORY_STAGES.map(([s]) => s);

export function stageLabel(slug: string | null | undefined): string {
  const hit = STORY_STAGES.find(([s]) => s === slug);
  return hit ? hit[1] : slug ?? "idea";
}

/** Accept a stage as the server slug or a display name. */
export function normalizeStageSlug(raw: string | null | undefined): string {
  if (!raw) return "idea";
  if (STAGE_SLUGS.includes(raw)) return raw;
  const hit = STORY_STAGES.find(
    ([, label]) => label.toLowerCase() === raw.toLowerCase()
  );
  return hit ? hit[0] : "idea";
}

export interface Story {
  id: string;
  world_id: string | null;
  world_name?: string | null;
  title: string;
  logline: string;
  theme: string;
  synopsis: string;
  stage: string;
  current_version: number;
  content: Record<string, unknown>;
  status: string;
  created_at: string;
  updated_at?: string | null;
}

export interface StoryCreate {
  title: string;
  logline?: string;
  theme?: string;
  synopsis?: string;
  stage?: string;
}

export interface StoryVersion {
  id: string;
  version: number;
  stage: string;
  content: Record<string, unknown>;
  note: string | null;
  created_at: string | null;
}

export function storyFromBackend(r: Record<string, unknown>): Story {
  return {
    id: String(r.id ?? ""),
    world_id: r.world_id ? String(r.world_id) : null,
    world_name: (r.world_name as string | null) ?? null,
    title: String(r.title ?? "Untitled story"),
    logline: String(r.logline ?? ""),
    theme: String(r.theme ?? ""),
    synopsis: String(r.synopsis ?? ""),
    stage: normalizeStageSlug((r.stage as string | null) ?? "idea"),
    current_version: typeof r.current_version === "number" ? r.current_version : 1,
    content: (r.content as Record<string, unknown> | null) ?? {},
    status: String(r.status ?? "draft"),
    created_at: String(r.created_at ?? new Date().toISOString()),
    updated_at: (r.updated_at as string | null) ?? null,
  };
}

/** Stories live under a world — there is no bare GET /v1/stories. */
export async function listWorldStories(worldId: string): Promise<ApiResult<Story[]>> {
  const r = await godGet<PageEnvelope<Record<string, unknown>>>(
    `v1/worlds/${encodeURIComponent(worldId)}/stories`, true
  );
  if (!r.live || !r.data || !Array.isArray(r.data.items)) {
    return { live: r.live, data: null, status: r.status, error: r.error };
  }
  return { live: true, data: r.data.items.map(storyFromBackend), status: r.status };
}

/** All of the caller's stories, aggregated across their worlds. */
export async function listAllStories(): Promise<ApiResult<Story[]>> {
  const worldsRes = await listWorlds();
  if (!worldsRes.live || !worldsRes.data) {
    return { live: worldsRes.live, data: null, status: worldsRes.status, error: worldsRes.error };
  }
  const worlds = worldsRes.data;
  const perWorld = await Promise.all(worlds.map((w) => listWorldStories(w.id)));
  const stories: Story[] = [];
  perWorld.forEach((res, i) => {
    if (res.live && res.data) {
      for (const s of res.data) stories.push({ ...s, world_name: worlds[i].name });
    }
  });
  // If any world's list failed, the aggregate is partial — say so via
  // live:false only when every list failed; otherwise return partial
  // with the first error noted in `error` (callers show the notice).
  const failed = perWorld.find((res) => !res.live);
  return {
    live: true,
    data: stories.sort((a, b) => (a.created_at < b.created_at ? 1 : -1)),
    error: failed?.error ?? null,
  };
}

export async function createStory(worldId: string, body: StoryCreate): Promise<ApiResult<Story>> {
  const r = await godPost<Record<string, unknown>>(
    `v1/worlds/${encodeURIComponent(worldId)}/stories`, body, true
  );
  if (!r.live || !r.data) return { live: r.live, data: null, status: r.status, error: r.error };
  return { live: true, data: storyFromBackend(r.data), status: r.status };
}

export async function updateStory(
  storyId: string,
  patch: Partial<Pick<Story, "title" | "logline" | "theme" | "synopsis" | "stage" | "status">> & { note?: string }
): Promise<ApiResult<Story>> {
  const r = await godPatch<Record<string, unknown>>(`v1/stories/${encodeURIComponent(storyId)}`, patch, true);
  if (!r.live || !r.data) return { live: r.live, data: null, status: r.status, error: r.error };
  return { live: true, data: storyFromBackend(r.data), status: r.status };
}

/** Immutable version history — a stage/content change appends a row;
 *  prior versions are never destroyed. */
export async function listStoryVersions(storyId: string): Promise<ApiResult<StoryVersion[]>> {  const r = await godGet<PageEnvelope<Record<string, unknown>>>(
    `v1/stories/${encodeURIComponent(storyId)}/versions`, true
  );
  if (!r.live || !r.data || !Array.isArray(r.data.items)) {
    return { live: r.live, data: null, status: r.status, error: r.error };
  }
  return {
    live: true,
    data: r.data.items.map((v) => ({
      id: String(v.id ?? ""),
      version: typeof v.version === "number" ? v.version : 0,
      stage: normalizeStageSlug((v.stage as string | null) ?? "idea"),
      content: (v.content as Record<string, unknown> | null) ?? {},
      note: (v.note as string | null) ?? null,
      created_at: (v.created_at as string | null) ?? null,
    })),
    status: r.status,
  };
}

/** GET /v1/stories/{id} — a single story row (used by the episodes page header). */
export async function getStory(storyId: string): Promise<ApiResult<Story>> {
  const r = await godGet<Record<string, unknown>>(`v1/stories/${encodeURIComponent(storyId)}`, true);
  if (!r.live || !r.data) return { live: r.live, data: null, status: r.status, error: r.error };
  return { live: true, data: storyFromBackend(r.data), status: r.status };
}

/* ---------------- episodes (V4 §41.4) ---------------- */

/** Server episode statuses (db_models/worlds.py EPISODE_STATUSES). */
export const EPISODE_STATUSES = ["draft", "scripted", "storyboarded", "in_production", "review", "done"] as const;
export type EpisodeStatus = (typeof EPISODE_STATUSES)[number];

export const EPISODE_STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  scripted: "Scripted",
  storyboarded: "Storyboarded",
  in_production: "In production",
  review: "Review",
  done: "Done",
};

export function episodeStatusLabel(status: string): string {
  return EPISODE_STATUS_LABEL[status] ?? status;
}

/** The 15-minute pacing template (§41.4): hook 1 / setup 3 / conflict 4 /
 *  climax 4 / resolution + next hook 3. A template for planning, NOT a
 *  promise that any provider renders one continuous 15-minute clip. */
export interface EpisodePacing {
  hook: number;
  setup: number;
  conflict: number;
  climax: number;
  resolution_hook: number;
}

export const DEFAULT_PACING: EpisodePacing = {
  hook: 1, setup: 3, conflict: 4, climax: 4, resolution_hook: 3,
};

export const PACING_PARTS: [keyof EpisodePacing, string, string][] = [
  ["hook", "Hook", "Open on the question the episode must answer."],
  ["setup", "Setup", "World, characters, stakes — fast."],
  ["conflict", "Conflict", "The plan fails; the cost rises."],
  ["climax", "Climax", "The turn — the choice that cannot be undone."],
  ["resolution_hook", "Resolution + next hook", "Close the episode; open the next one."],
];

export interface Episode {
  id: string;
  story_id: string;
  number: number;
  title: string;
  synopsis: string;
  status: string;
  duration_minutes: number;
  pacing: EpisodePacing;
  created_at: string;
  updated_at?: string | null;
}

export interface EpisodeCreate {
  title: string;
  synopsis?: string;
  status?: string;
  duration_minutes?: number;
  pacing?: Partial<EpisodePacing>;
}

function pacingFromBackend(raw: unknown): EpisodePacing {
  const p = (raw as Record<string, unknown> | null) ?? {};
  const num = (k: keyof EpisodePacing) =>
    typeof p[k] === "number" ? (p[k] as number) : DEFAULT_PACING[k];
  return { hook: num("hook"), setup: num("setup"), conflict: num("conflict"), climax: num("climax"), resolution_hook: num("resolution_hook") };
}

/** Normalize a backend episode row. */
export function episodeFromBackend(r: Record<string, unknown>): Episode {
  return {
    id: String(r.id ?? ""),
    story_id: String(r.story_id ?? ""),
    number: typeof r.number === "number" ? r.number : 0,
    title: String(r.title ?? "Untitled episode"),
    synopsis: String(r.synopsis ?? ""),
    status: String(r.status ?? "draft"),
    duration_minutes: typeof r.duration_minutes === "number" ? r.duration_minutes : 15,
    pacing: pacingFromBackend(r.pacing),
    created_at: String(r.created_at ?? new Date().toISOString()),
    updated_at: (r.updated_at as string | null) ?? null,
  };
}

export async function listEpisodes(storyId: string): Promise<ApiResult<Episode[]>> {
  const r = await godGet<PageEnvelope<Record<string, unknown>>>(
    `v1/stories/${encodeURIComponent(storyId)}/episodes`, true
  );
  if (!r.live || !r.data || !Array.isArray(r.data.items)) {
    return { live: r.live, data: null, status: r.status, error: r.error };
  }
  return { live: true, data: r.data.items.map(episodeFromBackend), status: r.status };
}

export async function createEpisode(storyId: string, body: EpisodeCreate): Promise<ApiResult<Episode>> {
  const r = await godPost<Record<string, unknown>>(
    `v1/stories/${encodeURIComponent(storyId)}/episodes`, body, true
  );
  if (!r.live || !r.data) return { live: r.live, data: null, status: r.status, error: r.error };
  return { live: true, data: episodeFromBackend(r.data), status: r.status };
}

export async function getEpisode(episodeId: string): Promise<ApiResult<Episode>> {
  const r = await godGet<Record<string, unknown>>(`v1/episodes/${encodeURIComponent(episodeId)}`, true);
  if (!r.live || !r.data) return { live: r.live, data: null, status: r.status, error: r.error };
  return { live: true, data: episodeFromBackend(r.data), status: r.status };
}

export async function updateEpisode(
  episodeId: string,
  patch: Partial<Pick<Episode, "title" | "synopsis" | "status" | "duration_minutes" | "pacing" | "number">>
): Promise<ApiResult<Episode>> {
  const r = await godPatch<Record<string, unknown>>(`v1/episodes/${encodeURIComponent(episodeId)}`, patch, true);
  if (!r.live || !r.data) return { live: r.live, data: null, status: r.status, error: r.error };
  return { live: true, data: episodeFromBackend(r.data), status: r.status };
}

/** DELETE returns 204 No Content — success is live:true with no row. */
export async function deleteEpisode(episodeId: string): Promise<ApiResult<true>> {
  const r = await godDelete(`v1/episodes/${encodeURIComponent(episodeId)}`, true);
  if (!r.live) return { live: false, data: null, status: r.status, error: r.error };
  return { live: true, data: true, status: r.status };
}

/* ---------------- scenes (V4 §41.4) ---------------- */

/** Server scene statuses (db_models/worlds.py SCENE_STATUSES). */
export const SCENE_STATUSES = ["draft", "scripted", "storyboarded", "rendered", "done"] as const;
export type SceneStatus = (typeof SCENE_STATUSES)[number];

export const SCENE_STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  scripted: "Scripted",
  storyboarded: "Storyboarded",
  rendered: "Rendered",
  done: "Done",
};

export function sceneStatusLabel(status: string): string {
  return SCENE_STATUS_LABEL[status] ?? status;
}

export interface Scene {
  id: string;
  episode_id: string;
  number: number;
  title: string;
  description: string;
  script_text: string;
  status: string;
  created_at: string;
  updated_at?: string | null;
}

export interface SceneCreate {
  title?: string;
  description?: string;
  script_text?: string;
  status?: string;
}

/** Normalize a backend scene row. */
export function sceneFromBackend(r: Record<string, unknown>): Scene {
  return {
    id: String(r.id ?? ""),
    episode_id: String(r.episode_id ?? ""),
    number: typeof r.number === "number" ? r.number : 0,
    title: String(r.title ?? "Untitled scene"),
    description: String(r.description ?? ""),
    script_text: String(r.script_text ?? ""),
    status: String(r.status ?? "draft"),
    created_at: String(r.created_at ?? new Date().toISOString()),
    updated_at: (r.updated_at as string | null) ?? null,
  };
}

export async function listScenes(episodeId: string): Promise<ApiResult<Scene[]>> {
  const r = await godGet<PageEnvelope<Record<string, unknown>>>(
    `v1/episodes/${encodeURIComponent(episodeId)}/scenes`, true
  );
  if (!r.live || !r.data || !Array.isArray(r.data.items)) {
    return { live: r.live, data: null, status: r.status, error: r.error };
  }
  return { live: true, data: r.data.items.map(sceneFromBackend), status: r.status };
}

export async function createScene(episodeId: string, body: SceneCreate): Promise<ApiResult<Scene>> {
  const r = await godPost<Record<string, unknown>>(
    `v1/episodes/${encodeURIComponent(episodeId)}/scenes`, body, true
  );
  if (!r.live || !r.data) return { live: r.live, data: null, status: r.status, error: r.error };
  return { live: true, data: sceneFromBackend(r.data), status: r.status };
}

export async function getScene(sceneId: string): Promise<ApiResult<Scene>> {
  const r = await godGet<Record<string, unknown>>(`v1/scenes/${encodeURIComponent(sceneId)}`, true);
  if (!r.live || !r.data) return { live: r.live, data: null, status: r.status, error: r.error };
  return { live: true, data: sceneFromBackend(r.data), status: r.status };
}

export async function updateScene(
  sceneId: string,
  patch: Partial<Pick<Scene, "title" | "description" | "script_text" | "status" | "number">>
): Promise<ApiResult<Scene>> {
  const r = await godPatch<Record<string, unknown>>(`v1/scenes/${encodeURIComponent(sceneId)}`, patch, true);
  if (!r.live || !r.data) return { live: r.live, data: null, status: r.status, error: r.error };
  return { live: true, data: sceneFromBackend(r.data), status: r.status };
}

/** DELETE returns 204 No Content — success is live:true with no row. */
export async function deleteScene(sceneId: string): Promise<ApiResult<true>> {
  const r = await godDelete(`v1/scenes/${encodeURIComponent(sceneId)}`, true);
  if (!r.live) return { live: false, data: null, status: r.status, error: r.error };
  return { live: true, data: true, status: r.status };
}

/* ---------------- World Agent contradiction check ---------------- */

/** Server-side rule-based check (POST /v1/worlds/{id}/contradictions):
 *  wording matched against the world bible — no model call, no keys.
 *  The draft text is never stored; the check is stateless. */
export type ContradictionKind = "rule_violation" | "negated_entity" | "geography";

export interface Contradiction {
  kind: ContradictionKind;
  field: string;
  /** The bible sentence the flag came from. */
  rule_text: string;
  /** The draft excerpt that triggered the flag. */
  evidence: string;
  severity: string;
}

export interface ContradictionCheck {
  world_id: string;
  world_name: string;
  canon_version: number;
  story_id: string | null;
  method: string;
  checked_at: string;
  contradictions: Contradiction[];
  count: number;
  note: string;
}

/** Check a draft against a world's bible on the server. Pass
 *  `story_id` without `draft_text` to check the story's own text
 *  (synopsis + logline + theme + content). Callers must show
 *  "backend not connected" when live is false — never fall back to
 *  a local scan. */
export async function checkContradictions(
  worldId: string,
  body: { draft_text?: string; story_id?: string; title?: string }
): Promise<ApiResult<ContradictionCheck>> {
  const r = await godPost<Record<string, unknown>>(
    `v1/worlds/${encodeURIComponent(worldId)}/contradictions`, body, true
  );
  if (!r.live || !r.data) return { live: r.live, data: null, status: r.status, error: r.error };
  const d = r.data;
  const raw = Array.isArray(d.contradictions) ? d.contradictions : [];
  return {
    live: true,
    data: {
      world_id: String(d.world_id ?? worldId),
      world_name: String(d.world_name ?? ""),
      canon_version: typeof d.canon_version === "number" ? d.canon_version : 1,
      story_id: (d.story_id as string | null) ?? null,
      method: String(d.method ?? "rule-based"),
      checked_at: String(d.checked_at ?? ""),
      contradictions: raw.map((c) => {
        const row = c as Record<string, unknown>;
        return {
          kind: (row.kind as ContradictionKind) ?? "rule_violation",
          field: String(row.field ?? ""),
          rule_text: String(row.rule_text ?? ""),
          evidence: String(row.evidence ?? ""),
          severity: String(row.severity ?? "possible"),
        };
      }),
      count: typeof d.count === "number" ? d.count : raw.length,
      note: String(d.note ?? ""),
    },
    status: r.status,
  };
}
