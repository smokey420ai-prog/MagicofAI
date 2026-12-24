/* Starstream realtime transport (v42) — Apinator presence/nudge
 * lane layered OVER the existing polling/DB truth, never instead
 * of it. Realtime is transport only: a "nudge" tells the caller to
 * refetch server state; presence members are a supplementary
 * roster. Presence/chat/emotes are free — realtime never charges
 * credits. Honest states: key-pending / disabled / unreachable /
 * data-saver all fall back to the polling roster hosts already
 * show, labelled as such. Nothing here fakes a live connection:
 * "live" is only reported after the channel subscription succeeds.
 *
 * The Apinator SDK is dynamic-imported ONLY here and ONLY after
 * the backend config says the lane is enabled, so it never lands
 * in shared/first-load chunks. SDK member API (installed
 * @apinator/client@2.3.0 types): subscribe() returns a Channel;
 * presence channels expose getMembers(): {user_id, user_info}[]
 * and bind "realtime:subscription_succeeded" /
 * "realtime:member_added" / "realtime:member_removed"; the client
 * binds global "state_change" ({previous, current}). Auth posts
 * JSON {socket_id, channel_name} by default (authEncoding "json")
 * to authEndpoint with authHeaders. */

export type StarstreamKind =
  | "planet" | "party" | "royale" | "theater" | "starphone";

export type StarstreamState =
  | "connecting" | "live" | "reconnecting"
  | "polling-fallback" | "off-data-saver";

export interface StarstreamMember {
  userId: string;
  name: string;
  planetId?: string;
}

export interface StarstreamHandle {
  disconnect: () => void;
  readonly state: StarstreamState;
}

interface StarstreamOptions {
  kind: StarstreamKind;
  roomKey: string;
  planetId?: string;
  visible?: boolean;
  onMembers?: (members: StarstreamMember[]) => void;
  onNudge?: (data: unknown) => void;
  /* detail refines the honest label, e.g. state
   * "polling-fallback" + detail "key-pending". */
  onState?: (state: StarstreamState, detail?: string) => void;
}

/* Minimal structural view of the SDK — the real module is loaded
 * lazily below; these shapes match its published types. */
interface SdkChannel {
  bind: (event: string, cb: (data: unknown) => void) => unknown;
  unbindAll?: () => unknown;
  getMembers?: () => unknown;
  members?: unknown;
}
interface SdkClient {
  connect: () => unknown;
  disconnect: () => unknown;
  subscribe: (channel: string) => SdkChannel;
  unsubscribe: (channel: string) => unknown;
  bind: (event: string, cb: (data: unknown) => void) => unknown;
}

const CONFIG_URL = "/api/backend/v1/realtime/config";
const ROOMS_URL = "/api/backend/v1/realtime/rooms";
const AUTH_URL = "/api/backend/v1/realtime/auth";
export const STARSTREAM_OFF_KEY = "starstream-off";

async function fetchJson(
  url: string,
  init?: { method?: string; body?: string;
           headers?: Record<string, string> },
  timeoutMs = 6000,
): Promise<{ status: number; data: Record<string, unknown> | null }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: init?.method, body: init?.body,
      signal: ctrl.signal, cache: "no-store",
      headers: { Accept: "application/json", ...(init?.headers ?? {}) },
    });
    const data = await res.json().catch(() => null);
    return {
      status: res.status,
      data: data && typeof data === "object"
        ? data as Record<string, unknown> : null,
    };
  } finally {
    clearTimeout(timer);
  }
}

function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" ? v as Record<string, unknown> : {};
}

/* Normalise one raw presence entry. Room tag must match exactly:
 * channels are shared (channel_budget), so an untagged or
 * other-room member is never shown in this room. Appear-offline
 * (visible === false) and blocked ids are filtered here — note
 * this filtering is client-side; the polling roster remains the
 * server-filtered record. */
function normaliseMember(
  raw: unknown, roomKey: string, blocked: Set<string>,
): StarstreamMember | null {
  const entry = asRecord(raw);
  const info = asRecord(entry.user_info ?? entry.info);
  const userId = String(entry.user_id ?? entry.id ?? info.user_id ?? "");
  if (!userId || blocked.has(userId)) return null;
  if (String(info.room ?? "") !== roomKey) return null;
  if (info.visible === false || info.visible === "false") return null;
  const name = String(
    info.name ?? info.display_name ?? info.username ?? "Explorer",
  ).slice(0, 60) || "Explorer";
  const planetId = info.planet_id ?? info.planetId;
  return {
    userId, name,
    ...(typeof planetId === "string" && planetId ? { planetId } : {}),
  };
}

export function connectStarstream(opts: StarstreamOptions): StarstreamHandle {
  let state: StarstreamState = "connecting";
  let cancelled = false;
  let client: SdkClient | null = null;
  let channel: SdkChannel | null = null;
  let channelName = "";
  let liveTimer: ReturnType<typeof setTimeout> | null = null;
  const localMembers = new Map<string, StarstreamMember>();

  const emitState = (next: StarstreamState, detail?: string) => {
    if (cancelled) return;
    state = next;
    try { opts.onState?.(next, detail); } catch { /* caller bug ≠ crash */ }
  };
  const emitMembers = (members: StarstreamMember[]) => {
    if (cancelled) return;
    try { opts.onMembers?.(members); } catch { /* caller bug ≠ crash */ }
  };

  const disconnect = () => {
    cancelled = true;
    if (liveTimer) clearTimeout(liveTimer);
    try { channel?.unbindAll?.(); } catch { /* already gone */ }
    try { if (channelName) client?.unsubscribe(channelName); } catch { /* noop */ }
    try { client?.disconnect(); } catch { /* noop */ }
    client = null; channel = null;
  };

  const handle: StarstreamHandle = {
    disconnect,
    get state() { return state; },
  };

  void (async () => {
    try {
      if (typeof window === "undefined" || !opts.roomKey) {
        emitState("polling-fallback", "unavailable");
        return;
      }
      /* Data-saver + explicit toggle only. Reduced-motion alone
       * does not disable data — it is a motion preference. */
      const conn = (navigator as Navigator & {
        connection?: { saveData?: boolean };
      }).connection;
      let toggledOff = false;
      try { toggledOff = localStorage.getItem(STARSTREAM_OFF_KEY) === "1"; }
      catch { /* storage blocked: treat as on */ }
      if (conn?.saveData || toggledOff) {
        emitState("off-data-saver", toggledOff ? "toggle-off" : "data-saver");
        return;
      }

      emitState("connecting");
      const cfg = await fetchJson(CONFIG_URL).catch(() => null);
      if (cancelled) return;
      const config = cfg?.data;
      if (!cfg || !config || cfg.status >= 400) {
        emitState("polling-fallback", "unavailable");
        return;
      }
      if (config.state === "key-pending" || config.enabled !== true
          || typeof config.app_key !== "string" || !config.app_key) {
        emitState("polling-fallback",
          config.state === "key-pending" ? "key-pending" : "disabled");
        return;
      }
      const blocked = new Set(
        (Array.isArray(config.blocked_user_ids)
          ? config.blocked_user_ids : []).map(String));

      const roomRes = await fetchJson(ROOMS_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: opts.kind,
          room_key: opts.roomKey,
          ...(opts.visible !== undefined ? { visible: opts.visible } : {}),
          ...(opts.planetId ? { planet_id: opts.planetId } : {}),
        }),
      }).catch(() => null);
      if (cancelled) return;
      const room = roomRes?.data;
      if (!roomRes || !room || roomRes.status >= 400 || room.enabled !== true
          || typeof room.channel !== "string" || !room.channel
          || typeof room.room_token !== "string" || !room.room_token) {
        emitState("polling-fallback",
          room?.state === "key-pending" ? "key-pending" : "unavailable");
        return;
      }
      channelName = String(room.channel);
      const roomToken = String(room.room_token);

      /* SDK loads only now — enabled lane, real room, real token. */
      const sdk = await import("@apinator/client").catch(() => null);
      if (cancelled) return;
      const ApinatorCtor = (sdk as { Apinator?: unknown } | null)?.Apinator;
      if (typeof ApinatorCtor !== "function") {
        emitState("polling-fallback", "unavailable");
        return;
      }
      client = new (ApinatorCtor as new (
        o: Record<string, unknown>) => SdkClient)({
        appKey: config.app_key,
        cluster: typeof config.cluster === "string" && config.cluster
          ? config.cluster : "eu",
        authEndpoint: AUTH_URL,
        authHeaders: { "X-Starstream-Room": roomToken },
        enableReconnect: true,
        maxReconnectAttempts: 8,
      });

      const refreshMembers = () => {
        let rawList: unknown[] | null = null;
        try {
          const got = channel?.getMembers?.();
          if (Array.isArray(got)) rawList = got;
        } catch { /* fall through to members/local map */ }
        if (!rawList) {
          const m = channel?.members;
          if (Array.isArray(m)) rawList = m;
          else if (m && typeof m === "object") {
            const vals = (m as { values?: unknown }).values;
            if (typeof vals === "function") {
              try { rawList = Array.from((vals as () => Iterable<unknown>).call(m)); }
              catch { rawList = null; }
            } else rawList = Object.values(m as Record<string, unknown>);
          }
        }
        if (rawList) {
          localMembers.clear();
          for (const raw of rawList) {
            const member = normaliseMember(raw, opts.roomKey, blocked);
            if (member) localMembers.set(member.userId, member);
          }
        }
        emitMembers(Array.from(localMembers.values()));
      };
      /* SDK presence bookkeeping may run after our bind handler;
       * re-read on the next tick so the roster settles truthfully. */
      const refreshSoon = () => {
        refreshMembers();
        setTimeout(() => { if (!cancelled) refreshMembers(); }, 0);
      };

      client.bind("state_change", (data) => {
        const current = String(asRecord(data).current ?? "");
        if (current === "disconnected" || current === "unavailable"
            || current === "connecting") {
          if (state === "live" || state === "reconnecting") {
            emitState("reconnecting");
          }
        }
        /* "connected" alone is not live presence — subscription
         * success below is the proof. */
      });

      channel = client.subscribe(channelName);
      channel.bind("realtime:subscription_succeeded", () => {
        if (liveTimer) clearTimeout(liveTimer);
        emitState("live");
        refreshSoon();
      });
      channel.bind("realtime:member_added", (data) => {
        const member = normaliseMember(data, opts.roomKey, blocked);
        if (member) localMembers.set(member.userId, member);
        refreshSoon();
      });
      channel.bind("realtime:member_removed", (data) => {
        const id = String(asRecord(data).user_id ?? asRecord(data).id ?? "");
        if (id) localMembers.delete(id);
        refreshSoon();
      });
      channel.bind("nudge", (data) => {
        /* Transport only — caller refetches DB truth. */
        try { opts.onNudge?.(data); } catch { /* caller bug ≠ crash */ }
      });
      client.connect();

      /* No subscription proof in 20s: say so honestly and let the
       * polling roster carry it. The socket may still succeed
       * later (reconnect attempts), which flips state to live. */
      liveTimer = setTimeout(() => {
        if (!cancelled && state !== "live") {
          emitState("polling-fallback", "unavailable");
        }
      }, 20000);
    } catch {
      if (!cancelled) emitState("polling-fallback", "unavailable");
    }
  })();

  return handle;
}
