/* Server-validated loot claims + story progress sync (v41).
 *
 * Backend endpoints (built in parallel): POST /v1/loot/claim and
 * POST /v1/story/progress, reached through the same-origin proxy
 * (/api/backend/...) so the session token rides along.
 *
 * Defensive by design: offline, 401/403/404/5xx, timeouts and
 * unexpected payloads all resolve to { status: "on-device" } —
 * callers keep their on-device record and label it honestly as
 * on-device only, never as server-validated. Only an explicit
 * ok/claimed/already-claimed success payload counts as
 * server-validated. Claim-once: the loot idempotency key is stable
 * per planet+item, so retries and second devices converge on one
 * server claim. Progress is monotonic: the client only ever sends
 * the highest chapter reached, and the server is expected to keep
 * the max — a stale device can never rewind progress.
 *
 * No credits move here: picking up earned loot and checkpoint
 * resume stay free/included; existing action charges are unchanged
 * (owner James 0). */

export type SyncStatus = "server" | "already" | "on-device";

export interface SyncResult {
  status: SyncStatus;
  /** Human-readable, honest label for the UI. */
  note: string;
  httpStatus?: number;
}

async function postJson(
  path: string, body: unknown, timeoutMs = 6000,
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> | null }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`/api/backend/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: ctrl.signal,
    });
    const data = (await res.json().catch(() => null)) as
      Record<string, unknown> | null;
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    clearTimeout(timer);
  }
}

function onDeviceNote(what: string, httpStatus: number): string {
  if (httpStatus === 404) {
    return `${what} saved on this device only — the server endpoint ` +
      "is not reachable yet (404), so this is not server-validated. " +
      "It will claim/sync claim-once when the server answers.";
  }
  if (httpStatus === 401 || httpStatus === 403) {
    return `${what} saved on this device only — sign in to make it ` +
      "server-validated. Not claimed on the server yet.";
  }
  return `${what} saved on this device only — server unreachable, ` +
    "so this is not server-validated yet. Nothing charged; it " +
    "retries claim-once next time.";
}

export interface LootClaimInput {
  planetId: string;
  planetName?: string;
  itemId: string;
  itemName: string;
  category: string;
  rarityLabel: string;
  equippedTo: "avatar" | "companion" | "stored";
}

/** Claim earned loot on the server (claim-once). Never throws. */
export async function claimLootOnServer(
  input: LootClaimInput,
): Promise<SyncResult> {
  // Backend contract (v41): canonical item_key "<planet>|loot|<0-5>",
  // rarity enum lowercase, equipped_to avatar|companion|stored.
  const { ok, status, data } = await postJson("v1/loot/claim", {
    planet_id: input.planetId,
    item_key: input.itemId.toLowerCase(),
    rarity: input.rarityLabel.toLowerCase(),
    equipped_to: input.equippedTo,
  });
  const already = Boolean(
    data?.already_claimed ?? data?.already ?? data?.duplicate);
  const claimed = Boolean(data?.ok ?? data?.claimed ?? data?.success ?? data?.item_key);
  if (ok && (claimed || already)) {
    return already
      ? { status: "already", httpStatus: status,
          note: "Already claimed on the server (claim-once) — " +
            "server-validated, no duplicate, no farming." }
      : { status: "server", httpStatus: status,
          note: "Server-validated claim ✓ — recorded on your account, " +
            "claim-once across devices." };
  }
  return { status: "on-device", httpStatus: status,
           note: onDeviceNote("Loot claim", status) };
}

export interface StoryProgressInput {
  planetId: string;
  planetName?: string;
  /** Highest checkpoint/chapter reached on this planet (monotonic). */
  chapterReached: number;
  checkpointsTotal?: number;
  victories?: number;
  defeats?: number;
  avatarLevel?: number;
  companionLevel?: number;
}

/** Sync story progress (monotonic max). Never throws, never rewinds:
 * callers pass the highest chapter reached; the server keeps the max. */
export async function syncStoryProgress(
  input: StoryProgressInput,
): Promise<SyncResult> {
  // Backend contract (v41): {planet_id, chapter<=13, checkpoint<=99},
  // monotonic max-merge server-side.
  const { ok, status, data } = await postJson("v1/story/progress", {
    planet_id: input.planetId,
    chapter: Math.min(13, Math.max(0, Math.floor(input.chapterReached))),
    checkpoint: 0,
  });
  const accepted = Boolean(data?.ok ?? data?.synced ?? data?.success ??
    (data && typeof data.chapter === "number"));
  if (ok && accepted) {
    const serverChapter = typeof data?.chapter === "number"
      ? data.chapter : input.chapterReached;
    return { status: "server", httpStatus: status,
      note: `Progress server-validated ✓ — chapter ${serverChapter} ` +
        "kept as the highest reached (monotonic, never rewinds)." };
  }
  return { status: "on-device", httpStatus: status,
           note: onDeviceNote("Story progress", status) };
}
