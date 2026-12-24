/* Server sync for on-device Multiverse state (Dec 23, 2026 wave).
 *
 * The app keeps a fast on-device copy in localStorage (labelled
 * fallback, works offline / signed-out). When signed in, the same
 * curated keys sync to the tenant-isolated API:
 *   GET    /api/backend/v1/planets/my/sync-export   (all groups)
 *   PUT    /api/backend/v1/planets/my/sync/{key}    (versioned)
 *   DELETE /api/backend/v1/planets/my/sync/{key}
 * Payloads are { entries: { localKey: rawString }, updated_at_client }.
 * Only the curated keys below ever leave the device — never tokens,
 * passwords, keys, or unrelated localStorage. Block lists are NOT in
 * here: blocking is server-enforced via the block API already.
 */

export type SyncKey =
  | "home_galaxy" | "quest_progress" | "friendship_journal"
  | "brain_memory" | "ship_garage" | "avatar_looks" | "royale_stats"
  | "settings" | "network_prefs" | "starquest_save" | "open_universe"
  | "companion_world" | "studio_projects" | "search_collections";

export const SYNC_GROUPS: Record<SyncKey, {
  label: string; exact: string[]; prefixes: string[];
}> = {
  home_galaxy: {
    label: "Home galaxy planets, invites & quests",
    exact: ["magic-home-galaxy-v2", "magic-home-galaxy-invites",
            "magic-home-galaxy-quests"],
    prefixes: [],
  },
  quest_progress: {
    label: "Quest progress, citizen mini-quests & stars",
    exact: ["magic-quest-stars", "magic-pot-quests", "magic-pot-potions",
            "magic-avenge-quests", "magic-avenge-hero",
            "magic-three-stars-unlocked", "magic-three-stars-stages"],
    prefixes: ["magic-citizen-quests:", "magic-citizen-chapters:",
               "magic-planet-quest:"],
  },
  friendship_journal: {
    label: "Citizen friendship & journal",
    exact: ["magic-citizen-journal", "magic-citizen-friendship"],
    prefixes: ["magic-living-friends:", "magic-living-journal:",
               "magic-living-visits:"],
  },
  brain_memory: {
    label: "Character brain memory",
    exact: ["magic-brain-memory"], prefixes: [],
  },
  ship_garage: {
    label: "Ship garage, fleet, robot crew & hologram",
    exact: ["magic-ship-garage", "magic-fleet-owned",
            "magic-shipyard-unlocked", "magic-ship-agents",
            "magic-holo-assistant"],
    prefixes: [],
  },
  avatar_looks: {
    label: "Avatar & companion looks",
    exact: ["magic-avatar-looks", "magic-avatar-current"], prefixes: [],
  },
  royale_stats: {
    label: "Magic Royale stats",
    exact: ["magic-royale-stats"], prefixes: [],
  },
  settings: {
    label: "Settings & device preferences",
    exact: ["magic-of-ai:device-prefs"], prefixes: [],
  },
  network_prefs: {
    label: "Multiverse Network preferences",
    exact: ["moa-multiverse-view"], prefixes: [],
  },
  starquest_save: {
    label: "Starquest Nexus & galaxy save",
    exact: ["magic-starquest-save", "magic-starquest-galaxy"], prefixes: [],
  },
  open_universe: {
    label: "Open Universe save",
    exact: ["magic-open-universe"], prefixes: [],
  },
  companion_world: {
    label: "Companion world",
    exact: ["moa-heartlight-haven-v1"], prefixes: [],
  },
  studio_projects: {
    label: "Studio projects & handoffs",
    exact: ["magic-studio-projects-v1", "magic-studio-handoff-v1"],
    prefixes: [],
  },
  search_collections: {
    label: "Oracle Lantern history & saved collections",
    exact: ["moa-oracle-history", "moa-oracle-saved"], prefixes: [],
  },
};

export const SYNC_KEYS = Object.keys(SYNC_GROUPS) as SyncKey[];

export function syncKeyForLocalKey(localKey: string): SyncKey | null {
  for (const key of SYNC_KEYS) {
    const g = SYNC_GROUPS[key];
    if (g.exact.includes(localKey)) return key;
    if (g.prefixes.some((p) => localKey.startsWith(p))) return key;
  }
  return null;
}

export interface SyncPayload {
  entries: Record<string, string>;
  updated_at_client: string;
}

export function snapshotGroup(key: SyncKey): SyncPayload {
  const g = SYNC_GROUPS[key];
  const entries: Record<string, string> = {};
  try {
    for (const exact of g.exact) {
      const v = localStorage.getItem(exact);
      if (v !== null) entries[exact] = v;
    }
    if (g.prefixes.length) {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k) continue;
        if (g.prefixes.some((p) => k.startsWith(p))) {
          const v = localStorage.getItem(k);
          if (v !== null) entries[k] = v;
        }
      }
    }
  } catch { /* storage blocked — payload stays empty, labelled local */ }
  return { entries, updated_at_client: new Date().toISOString() };
}

export function payloadHash(payload: SyncPayload): string {
  const text = JSON.stringify(payload.entries);
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
  return `${text.length}:${h.toString(36)}`;
}

const META_KEY = "moa-sync-meta-v1";
const QUEUE_KEY = "moa-sync-queue-v1";

export interface SyncMeta { version: number; hash: string }
export type SyncMetaMap = Partial<Record<SyncKey, SyncMeta>>;

export function loadSyncMeta(): SyncMetaMap {
  try { return JSON.parse(localStorage.getItem(META_KEY) || "{}"); }
  catch { return {}; }
}
export function saveSyncMeta(meta: SyncMetaMap): void {
  try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch { /* noop */ }
}

export interface QueuedSync {
  payload: SyncPayload; baseVersion: number | null; queuedAt: string;
}
export type SyncQueue = Partial<Record<SyncKey, QueuedSync>>;

export function loadSyncQueue(): SyncQueue {
  try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || "{}"); }
  catch { return {}; }
}
export function saveSyncQueue(queue: SyncQueue): void {
  try {
    if (Object.keys(queue).length) localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
    else localStorage.removeItem(QUEUE_KEY);
  } catch { /* noop */ }
}

/** Write server entries into localStorage without triggering uploads. */
export function applyServerEntries(
  key: SyncKey, payload: Partial<SyncPayload> | null | undefined,
  rawSet: (k: string, v: string) => void,
  rawRemove: (k: string) => void,
): boolean {
  const entries = payload?.entries;
  if (!entries || typeof entries !== "object") return false;
  const g = SYNC_GROUPS[key];
  let changed = false;
  try {
    // Remove local keys in this group that the server copy no longer has
    // (deletions on another device propagate), then write server values.
    const localKeys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && syncKeyForLocalKey(k) === key) localKeys.push(k);
    }
    for (const k of localKeys) {
      if (!(k in entries)) { rawRemove(k); changed = true; }
    }
    for (const [k, v] of Object.entries(entries)) {
      if (syncKeyForLocalKey(k) !== key || typeof v !== "string") continue;
      if (localStorage.getItem(k) !== v) { rawSet(k, v); changed = true; }
    }
    void g;
  } catch { return false; }
  return changed;
}

export async function fetchSyncExport(): Promise<{
  ok: boolean; status: number;
  sync: Partial<Record<SyncKey, { payload: SyncPayload; version: number }>>;
}> {
  try {
    const res = await fetch("/api/backend/v1/planets/my/sync-export", {
      headers: { Accept: "application/json" }, cache: "no-store",
    });
    if (!res.ok) return { ok: false, status: res.status, sync: {} };
    const data = await res.json().catch(() => null);
    return { ok: true, status: res.status, sync: data?.sync ?? {} };
  } catch {
    return { ok: false, status: 0, sync: {} };
  }
}

export async function putSync(
  key: SyncKey, payload: SyncPayload, baseVersion: number | null,
): Promise<{ ok: boolean; status: number; version?: number; serverVersion?: number }> {
  try {
    const res = await fetch(`/api/backend/v1/planets/my/sync/${key}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ payload, base_version: baseVersion }),
      cache: "no-store",
    });
    const data = await res.json().catch(() => null);
    if (res.ok) return { ok: true, status: res.status, version: data?.version };
    const detail = data?.detail;
    return {
      ok: false, status: res.status,
      serverVersion: typeof detail === "object" ? detail?.server_version : undefined,
    };
  } catch {
    return { ok: false, status: 0 };
  }
}

export async function deleteSyncGroup(key: SyncKey): Promise<boolean> {
  try {
    const res = await fetch(`/api/backend/v1/planets/my/sync/${key}`, {
      method: "DELETE", headers: { Accept: "application/json" }, cache: "no-store",
    });
    return res.ok;
  } catch { return false; }
}
