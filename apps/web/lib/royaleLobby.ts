/* Magic Royale AI human-lobby client (v40).
 *
 * Backend contract (built in parallel; responses are normalised
 * defensively here so field-name wobble cannot break the UI):
 *   POST /v1/royale/queue {mode, party_code?}
 *   POST /v1/royale/matches/{code}/ready|start|heartbeat|drop|leave
 *   POST /v1/royale/matches/{code}/report {placement, kills}
 *   GET  /v1/royale/matches/{code}?since_version=&since_seq=
 *   GET  /v1/royale/stats
 *
 * Honest scope, labelled in the UI: "Human lobby, synchronized
 * drop and results; movement runs on your device." Humans queue
 * together, bots fill empty seats and are always labelled
 * 🤖 (AI bot) vs 👤 humans, everyone drops on the server's
 * start_at with a shared seed/roster, and placement/kills are
 * reported back. Queue/ready/leave-before-drop are free; the
 * drop is 1 credit shown first, charged by the SERVER on drop
 * success (owner James 0) — the arena must not also charge its
 * local royale-match receipt for a lobby match (see
 * MagicRoyaleClient handoff gating).
 */
import { godGet, godPost, type ApiResult } from "@/lib/god";

export type RoyaleMode = "solo" | "duo" | "squad" | "rumble";
export const ROYALE_MODES: RoyaleMode[] = ["solo", "duo", "squad", "rumble"];
export const ROYALE_LOBBY_SIZE = 24;
export const ROYALE_HONEST_LABEL =
  "Human lobby, synchronized drop and results; movement runs on your device.";

export interface RoyalePlayer {
  displayName: string;
  isBot: boolean;
  team: string;
  status: string;
  ready: boolean;
  placement: number | null;
  kills: number | null;
  isMe: boolean;
}

export interface RoyaleEvent {
  seq: number;
  kind: string;
  text: string;
}

export interface RoyaleMatch {
  code: string;
  mode: string;
  map: string;
  seed: string;
  status: string;
  /** Epoch ms of the synchronized drop, when the server sets one. */
  startAt: number | null;
  botCount: number | null;
  version: number;
  players: RoyalePlayer[];
  events: RoyaleEvent[];
  me: Record<string, unknown> | null;
  creditsCharged: number | null;
  /** server_now - client_now at receipt, when the server sends it. */
  clockSkewMs: number | null;
  note: string;
}

export interface RoyaleResult {
  live: boolean;
  match: RoyaleMatch | null;
  status?: number;
  error?: string | null;
}

type Raw = Record<string, unknown>;

const asRecord = (v: unknown): Raw =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {};
const asArray = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown, fallback = ""): string =>
  typeof v === "string" && v ? v
    : typeof v === "number" ? String(v) : fallback;
const num = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v
    : typeof v === "string" && v.trim() && Number.isFinite(Number(v))
      ? Number(v) : null;

/** ISO string, epoch seconds, or epoch ms → epoch ms. */
function epochMs(v: unknown): number | null {
  const n = num(v);
  if (n !== null) return n < 1e12 ? n * 1000 : n;
  if (typeof v === "string" && v) {
    const parsed = Date.parse(v);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function normalisePlayer(raw: unknown, me: Raw): RoyalePlayer {
  const p = asRecord(raw);
  const user = asRecord(p.user);
  const displayName = str(p.display_name ?? p.name ?? p.username
    ?? user.display_name ?? user.name ?? user.username, "Explorer");
  const isBot = Boolean(p.is_bot ?? p.bot ?? p.is_ai
    ?? (str(p.kind).toLowerCase() === "bot"));
  const status = str(p.status ?? p.state, isBot ? "bot" : "in lobby");
  const myName = str(me.display_name ?? me.name ?? me.username);
  return {
    displayName,
    isBot,
    team: str(p.team ?? p.team_id ?? p.squad, ""),
    status,
    ready: Boolean(p.ready ?? p.is_ready
      ?? /ready|dropped|alive/i.test(status)),
    placement: num(p.placement ?? p.place ?? p.finish),
    kills: num(p.kills ?? p.eliminations),
    isMe: Boolean(p.is_me ?? p.me ?? (myName && myName === displayName)),
  };
}

function normaliseEvent(raw: unknown, index: number): RoyaleEvent {
  const e = asRecord(raw);
  if (typeof raw === "string") return { seq: index, kind: "event", text: raw };
  const kind = str(e.kind ?? e.type ?? e.event, "event");
  const text = str(e.text ?? e.message ?? e.detail ?? e.label,
    kind.replace(/[_-]+/g, " "));
  return { seq: num(e.seq ?? e.id ?? e.version) ?? index, kind, text };
}

/** Normalise any plausible backend shape into a RoyaleMatch. */
export function normaliseRoyaleMatch(raw: unknown): RoyaleMatch | null {
  const root = asRecord(raw);
  const match = { ...root, ...asRecord(root.match) };
  const code = str(match.code ?? match.match_code ?? match.id
    ?? root.code ?? root.match_code);
  if (!code) return null;
  const me = asRecord(match.me ?? root.me ?? match.you ?? root.you);
  const playersRaw = asArray(match.players ?? root.players
    ?? match.roster ?? root.roster ?? match.members ?? root.members);
  const players = playersRaw.map((p) => normalisePlayer(p, me));
  const events = asArray(match.events ?? root.events)
    .map(normaliseEvent);
  const serverNow = epochMs(match.server_now ?? root.server_now
    ?? match.now ?? root.now ?? match.server_time ?? root.server_time);
  return {
    code,
    mode: str(match.mode, "solo"),
    map: str(match.map ?? match.map_name ?? match.arena, ""),
    seed: str(match.seed ?? match.match_seed, code),
    status: str(match.status ?? match.state ?? match.phase, "lobby")
      .toLowerCase(),
    startAt: epochMs(match.start_at ?? match.starts_at
      ?? match.drop_at ?? match.start_time),
    botCount: num(match.bot_count ?? match.bots)
      ?? (players.length ? players.filter((p) => p.isBot).length : null),
    version: num(match.version ?? root.version) ?? 0,
    players,
    events,
    me: Object.keys(me).length ? me : null,
    creditsCharged: num(match.credits_charged ?? root.credits_charged
      ?? me.credits_charged),
    clockSkewMs: serverNow !== null ? serverNow - Date.now() : null,
    note: str(match.note ?? root.note ?? match.message ?? root.message),
  };
}

function toResult(r: ApiResult<unknown>): RoyaleResult {
  return {
    live: r.live,
    match: r.live ? normaliseRoyaleMatch(r.data) : null,
    status: r.status,
    error: r.error,
  };
}

const matchPath = (code: string, action: string) =>
  `v1/royale/matches/${encodeURIComponent(code)}/${action}`;

/** Queue for a human lobby. Free — the 1-credit charge is the
 * server-side drop (owner 0), never the queue. */
export async function queueRoyale(
  mode: RoyaleMode, partyCode?: string,
): Promise<RoyaleResult> {
  const body: Record<string, unknown> = { mode };
  if (partyCode?.trim()) body.party_code = partyCode.trim().toUpperCase();
  return toResult(await godPost<unknown>("v1/royale/queue", body, true));
}

export async function royaleAction(
  code: string,
  action: "ready" | "start" | "heartbeat" | "drop" | "leave",
): Promise<RoyaleResult> {
  return toResult(await godPost<unknown>(matchPath(code, action), {}, true));
}

export async function reportRoyaleResult(
  code: string, placement: number, kills: number,
): Promise<RoyaleResult> {
  return toResult(await godPost<unknown>(
    matchPath(code, "report"), { placement, kills }, true));
}

export async function getRoyaleMatch(
  code: string, sinceVersion = 0, sinceSeq = 0,
): Promise<RoyaleResult> {
  const q = `?since_version=${encodeURIComponent(sinceVersion)}`
    + `&since_seq=${encodeURIComponent(sinceSeq)}`;
  return toResult(await godGet<unknown>(
    `v1/royale/matches/${encodeURIComponent(code)}${q}`, true));
}

export interface RoyaleStats {
  matches: number | null;
  wins: number | null;
  bestPlacement: number | null;
  kills: number | null;
}

export async function getRoyaleStats(): Promise<RoyaleStats | null> {
  const r = await godGet<unknown>("v1/royale/stats", true);
  if (!r.live) return null;
  const root = asRecord(r.data);
  const s = { ...root, ...asRecord(root.stats) };
  return {
    matches: num(s.matches ?? s.matches_played ?? s.played),
    wins: num(s.wins ?? s.victories),
    bestPlacement: num(s.best_placement ?? s.best ?? s.best_finish),
    kills: num(s.kills ?? s.eliminations ?? s.total_kills),
  };
}

/* ---------- lobby → arena handoff (localStorage + event) ---------- */

export const ROYALE_HANDOFF_KEY = "magic-royale-lobby-match";
export const ROYALE_HANDOFF_EVENT = "magic-royale-lobby-match";

export interface RoyaleHandoff {
  code: string;
  mode: string;
  map: string;
  seed: string;
  players: { display_name: string; is_bot: boolean; team: string; is_me?: boolean }[];
  /** True only after the SERVER drop succeeded (server charged
   * 1 credit, owner 0). The arena skips its local charge only
   * then — a queued-but-not-dropped handoff must never bypass
   * the drop charge. */
  dropped: boolean;
  /** Set when the arena consumed this drop, so one paid drop
   * cannot restart the arena repeatedly. */
  arenaStarted: boolean;
  savedAt: number;
}

export function saveRoyaleHandoff(h: RoyaleHandoff): void {
  try {
    localStorage.setItem(ROYALE_HANDOFF_KEY, JSON.stringify(h));
    window.dispatchEvent(new CustomEvent(ROYALE_HANDOFF_EVENT));
  } catch { /* storage blocked — arena falls back to solo bots */ }
}

export function loadRoyaleHandoff(): RoyaleHandoff | null {
  try {
    const raw = localStorage.getItem(ROYALE_HANDOFF_KEY);
    if (!raw) return null;
    const h = JSON.parse(raw) as RoyaleHandoff;
    if (!h.code || !h.seed) return null;
    // A lobby handoff older than 30 minutes is stale — drop it
    // rather than letting it gate/skip a later solo match charge.
    if (Date.now() - (h.savedAt || 0) > 30 * 60 * 1000) {
      clearRoyaleHandoff();
      return null;
    }
    return h;
  } catch {
    return null;
  }
}

export function clearRoyaleHandoff(): void {
  try {
    localStorage.removeItem(ROYALE_HANDOFF_KEY);
    window.dispatchEvent(new CustomEvent(ROYALE_HANDOFF_EVENT));
  } catch { /* ignore */ }
}

export function handoffFromMatch(
  match: RoyaleMatch, dropped: boolean, arenaStarted = false,
): RoyaleHandoff {
  return {
    code: match.code,
    mode: match.mode,
    map: match.map,
    seed: match.seed,
    players: match.players.map((p) => ({
      display_name: p.displayName, is_bot: p.isBot, team: p.team,
      is_me: p.isMe,
    })),
    dropped,
    arenaStarted,
    savedAt: Date.now(),
  };
}

/* ---------- shared-seed RNG (same arena layout for the lobby) ---------- */

/** Deterministic RNG from the server seed (FNV-1a hash + mulberry32),
 * so every human in the lobby gets the same loot/spawn layout.
 * Movement/combat still run on each device — see honest label. */
export function royaleSeededRandom(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = (h >>> 0) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
