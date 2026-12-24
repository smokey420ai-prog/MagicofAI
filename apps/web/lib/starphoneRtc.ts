/* Starphone RTC reliability helpers (v39).
 *
 * Pure, framework-free logic shared by StarphoneClient and the
 * fake-media harness (scripts/starphone-fake-media-harness.mjs
 * imports this file directly under Node's type stripping, so keep
 * the syntax erasable: no enums/namespaces/parameter properties).
 *
 * Backend v39 contract assumed by the client:
 *   POST /v1/starphone/calls/{id}/signal {kind, payload, recipient_id?}
 *     -> {seq}
 *   GET  /v1/starphone/calls/{id}/signals?since=N
 *     -> {signals: [{seq, sender_id, recipient_id, kind, payload}],
 *         next_since}
 *   POST /v1/starphone/calls/{id}/connected -> {expires_at, ...}
 *     (charge finalizes only on connect: caller 1 / group host 2)
 *   POST /v1/starphone/calls/{id}/failed {reason}
 *     (auto-reverse inside the grace window; failed-before-connect
 *     is never charged)
 *   POST /v1/starphone/calls/{id}/join (group mesh, cap 4 total)
 *
 * Honest limits: signaling is API-polled (not a socket), audio is
 * WebRTC peer-to-peer with STUN only — no TURN guarantee, so some
 * NAT pairs will not connect and voice notes are the fallback. */

export const MAX_GROUP_PEOPLE = 4;
export const MAX_ICE_RESTARTS = 3;
export const CALL_CAP_SECONDS = 600;
export const SIGNAL_POLL_MS = 1500;

export type SignalKind =
  | "offer" | "answer" | "ice" | "ice-restart"
  | "ice-restart-request" | "join" | "leave" | "bye";

export interface SignalRow {
  seq: number;
  sender_id: string;
  recipient_id?: string | null;
  kind: string;
  payload: unknown;
}

/** Defensive normalizer: accepts the v39 shape and, if a field is
 * named the legacy way (type/data/from/to), maps it instead of
 * dropping the signal. Returns null for unusable rows. */
export function normalizeSignal(raw: unknown): SignalRow | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const seq = typeof r.seq === "number" ? r.seq : Number(r.seq);
  const kind = typeof r.kind === "string" ? r.kind
    : typeof r.type === "string" ? r.type : "";
  const sender = typeof r.sender_id === "string" ? r.sender_id
    : typeof r.from === "string" ? r.from : "";
  if (!kind || !sender || !Number.isFinite(seq)) return null;
  const recipient = typeof r.recipient_id === "string" ? r.recipient_id
    : typeof r.to === "string" ? r.to : null;
  return {
    seq,
    sender_id: sender,
    recipient_id: recipient || null,
    kind,
    payload: "payload" in r ? r.payload : r.data,
  };
}

/** Append-only signal cursor with dedupe.
 *
 * Invariants: a seq is applied at most once; seq <= lastSeen is
 * always ignored (replays/overlapping polls); accepted signals
 * are returned in ascending seq order so offers/answers/candidates
 * apply in the order the server appended them. */
export class SignalSequencer {
  lastSeen = 0;
  private seen = new Set<number>();

  accept(rows: SignalRow[]): SignalRow[] {
    const fresh: SignalRow[] = [];
    for (const row of [...rows].sort((a, b) => a.seq - b.seq)) {
      if (row.seq <= this.lastSeen || this.seen.has(row.seq)) continue;
      this.seen.add(row.seq);
      fresh.push(row);
    }
    if (fresh.length) {
      this.lastSeen = Math.max(this.lastSeen,
        fresh[fresh.length - 1].seq);
      /* Everything <= lastSeen is rejected by the cursor alone;
       * prune so the set cannot grow for a long call. */
      Array.from(this.seen).forEach((seq) => {
        if (seq <= this.lastSeen) this.seen.delete(seq);
      });
    }
    return fresh;
  }

  /** Advance past history without applying it (e.g. joining late
   * and only wanting signals from now on). */
  skipTo(seq: number): void {
    if (seq > this.lastSeen) this.lastSeen = seq;
    Array.from(this.seen).forEach((s) => {
      if (s <= this.lastSeen) this.seen.delete(s);
    });
  }

  reset(): void {
    this.lastSeen = 0;
    this.seen.clear();
  }
}

/** Per-peer ICE candidate buffer.
 *
 * Candidates routinely arrive (via polling) before the offer/
 * answer that sets remoteDescription; addIceCandidate would throw
 * or drop them. Queue per peer until markReady() flushes them in
 * arrival order after setRemoteDescription resolves. */
export class CandidateBuffer<T> {
  private queues = new Map<string, T[]>();
  private ready = new Set<string>();

  /** Returns "apply" if the peer already has a remote description,
   * otherwise queues the candidate and returns "queued". */
  push(peerId: string, candidate: T): "apply" | "queued" {
    if (this.ready.has(peerId)) return "apply";
    const queue = this.queues.get(peerId) ?? [];
    queue.push(candidate);
    this.queues.set(peerId, queue);
    return "queued";
  }

  /** Mark remoteDescription set; returns queued candidates in
   * arrival order for the caller to addIceCandidate sequentially. */
  markReady(peerId: string): T[] {
    this.ready.add(peerId);
    const queue = this.queues.get(peerId) ?? [];
    this.queues.delete(peerId);
    return queue;
  }

  isReady(peerId: string): boolean {
    return this.ready.has(peerId);
  }

  queuedCount(peerId: string): number {
    return this.queues.get(peerId)?.length ?? 0;
  }

  /** Peer left/failed: forget its queue and readiness so a rejoin
   * with the same id starts clean. */
  clear(peerId: string): void {
    this.queues.delete(peerId);
    this.ready.delete(peerId);
  }

  clearAll(): void {
    this.queues.clear();
    this.ready.clear();
  }
}

/** Exponential backoff, deterministic (no jitter) so the harness
 * can assert exact values: 1s, 2s, 4s, ... capped. */
export function backoffDelay(attempt: number, baseMs = 1000,
                             capMs = 15000): number {
  const safe = Math.max(0, Math.floor(attempt));
  return Math.min(capMs, baseMs * 2 ** safe);
}

/** Poll cadence: fast while healthy, backing off on consecutive
 * failures so a down backend is not hammered. */
export function pollDelay(consecutiveFailures: number): number {
  if (consecutiveFailures <= 0) return SIGNAL_POLL_MS;
  return backoffDelay(consecutiveFailures - 1, SIGNAL_POLL_MS, 20000);
}

/** ICE restart budget: attempts 1..MAX_ICE_RESTARTS, then give up
 * and report the call failed (uncharged / auto-reversed). */
export function restartDelay(attempt: number): number | null {
  if (attempt < 1 || attempt > MAX_ICE_RESTARTS) return null;
  return backoffDelay(attempt - 1, 1000, 8000);
}

/** Group mesh cap: total people including me. */
export function canAddPeer(currentPeopleIncludingMe: number): boolean {
  return currentPeopleIncludingMe < MAX_GROUP_PEOPLE;
}

/** Deterministic polite/impolite split for offer glare: the
 * lexicographically smaller id is impolite (its offer wins), the
 * larger id rolls back and answers. */
export function isPolite(myId: string, peerId: string): boolean {
  return myId > peerId;
}

export function formatCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/** Charge copy, one source of truth so every surface says the
 * same honest thing: charged only when voice connects. */
export function chargeCopy(group: boolean, ownerFree: boolean): string {
  if (ownerFree) return "Owner James: 0 credits, unlimited.";
  return group
    ? "Group host pays 2 credits only when voice actually " +
      "connects (up to 10 minutes). Joining is free; declined, " +
      "missed or failed-before-connect calls are never charged."
    : "Caller pays 1 credit only when voice actually connects " +
      "(up to 10 minutes). Ringing is free; declined, missed or " +
      "failed-before-connect calls are never charged.";
}
