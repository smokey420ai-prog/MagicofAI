"use client";
/* Server sync bridge (Dec 23, 2026 wave): keeps curated on-device
 * Multiverse state (home galaxy, quests, friendship/journal, brain
 * memory, ship garage/crew/hologram, avatar looks, Royale stats,
 * settings, Starquest/Open Universe/companion/studio/search saves)
 * synced to the signed-in account through the tenant-isolated sync
 * API, with on-device fallback labelled, offline queue/retry, and
 * 409 conflict choice (keep mine / use server) — never a silent
 * overwrite. Signed-out: everything stays on this device only.
 * Block lists are server-enforced separately; favorites/history use
 * their own server state. No tokens/keys ever sync. */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  SYNC_GROUPS, SYNC_KEYS, applyServerEntries, fetchSyncExport,
  loadSyncMeta, loadSyncQueue, payloadHash, putSync, saveSyncMeta,
  saveSyncQueue, snapshotGroup, syncKeyForLocalKey,
  type SyncKey, type SyncPayload,
} from "@/lib/userSync";

type Status =
  | { kind: "checking" }
  | { kind: "device"; note: string }
  | { kind: "synced"; note: string; reload?: boolean }
  | { kind: "queued"; note: string }
  | { kind: "conflict"; key: SyncKey; serverVersion: number };

const OWNER_KEY = "moa-sync-owner-v1";
function cookieAccountId(): string {
  try {
    const match = document.cookie.match(/(?:^|; )acol_user=([^;]*)/);
    if (!match) return "";
    const user = JSON.parse(decodeURIComponent(match[1])) as {
      id?: string; email?: string;
    };
    return String(user.id || user.email || "");
  } catch { return ""; }
}
function syncOptedOut(key: SyncKey): boolean {
  try { return localStorage.getItem(`moa-sync-optout-${key}`) === "1"; }
  catch { return false; }
}

export default function ServerSyncBridge() {
  const [status, setStatus] = useState<Status>({ kind: "checking" });
  const [dismissed, setDismissed] = useState(false);
  const metaRef = useRef(loadSyncMeta());
  const queueRef = useRef(loadSyncQueue());
  const timersRef = useRef<Partial<Record<SyncKey, ReturnType<typeof setTimeout>>>>({});
  const hydratingRef = useRef(false);
  const signedInRef = useRef(false);
  const rawSetRef = useRef<(k: string, v: string) => void>(() => {});
  const rawRemoveRef = useRef<(k: string) => void>(() => {});

  const persistMeta = () => saveSyncMeta(metaRef.current);
  const persistQueue = () => saveSyncQueue(queueRef.current);

  const upload = useCallback(async (key: SyncKey, forceBase?: number) => {
    const payload: SyncPayload = snapshotGroup(key);
    if (JSON.stringify(payload).length > 150_000) {
      setStatus({
        kind: "queued",
        note: `${SYNC_GROUPS[key].label} is too large to sync (150k safety cap) — it stays safe on this device. Trim old journal/history entries, then change something to retry.`,
      });
      return false;
    }
    // Always send base_version (0 for first create) so a copy created
    // on another device meanwhile conflicts instead of being overwritten.
    const base = forceBase ?? metaRef.current[key]?.version ?? 0;
    const result = await putSync(key, payload, base);
    if (result.ok && typeof result.version === "number") {
      metaRef.current[key] = { version: result.version, hash: payloadHash(payload) };
      delete queueRef.current[key];
      persistMeta(); persistQueue();
      setStatus({ kind: "synced", note: `${SYNC_GROUPS[key].label} synced to your account.` });
      return true;
    }
    if (result.status === 409) {
      queueRef.current[key] = {
        payload, baseVersion: base, queuedAt: new Date().toISOString(),
      };
      persistQueue();
      setStatus({
        kind: "conflict", key,
        serverVersion: result.serverVersion ?? (base ?? 0) + 1,
      });
      return false;
    }
    // Offline / unreachable / signed out mid-session: queue + label.
    queueRef.current[key] = {
      payload, baseVersion: base, queuedAt: new Date().toISOString(),
    };
    persistQueue();
    setStatus({
      kind: "queued",
      note: navigator.onLine
        ? "Sync will retry — your changes are safe on this device meanwhile."
        : "Offline — changes queued on this device and will sync when you reconnect.",
    });
    return false;
  }, []);

  const scheduleUpload = useCallback((key: SyncKey) => {
    if (!signedInRef.current) return;
    // An explicit change after deleting the server copy resumes sync
    // for that group; the initial load below never resurrects it.
    try { localStorage.removeItem(`moa-sync-optout-${key}`); } catch { /* noop */ }
    const existing = timersRef.current[key];
    if (existing) clearTimeout(existing);
    timersRef.current[key] = setTimeout(() => { void upload(key); }, 1200);
  }, [upload]);

  const flushQueue = useCallback(async () => {
    if (!signedInRef.current) return;
    for (const key of Object.keys(queueRef.current) as SyncKey[]) {
      await upload(key);
    }
  }, [upload]);

  useEffect(() => {
    // Observe curated localStorage writes so existing screens sync
    // without each one re-implementing upload logic.
    const proto = window.localStorage;
    const origSet = proto.setItem.bind(proto);
    const origRemove = proto.removeItem.bind(proto);
    rawSetRef.current = origSet;
    rawRemoveRef.current = origRemove;
    proto.setItem = (k: string, v: string) => {
      origSet(k, v);
      if (hydratingRef.current) return;
      const key = syncKeyForLocalKey(k);
      if (key) scheduleUpload(key);
    };
    proto.removeItem = (k: string) => {
      origRemove(k);
      if (hydratingRef.current) return;
      const key = syncKeyForLocalKey(k);
      if (key) scheduleUpload(key);
    };

    let cancelled = false;
    (async () => {
      const exported = await fetchSyncExport();
      if (cancelled) return;
      if (!exported.ok) {
        signedInRef.current = false;
        setStatus({
          kind: "device",
          note: exported.status === 401 || exported.status === 403
            ? "On-device only — sign in to sync your galaxy, quests, ship and looks across devices."
            : "Sync unreachable right now — everything stays safe on this device and retries later.",
        });
        return;
      }
      // Shared-browser guard: local keys are not user-scoped. If this
      // device last synced a different account, never upload its local
      // copy into the new account — server copy wins, local backed up.
      const accountId = cookieAccountId();
      let storedOwner = "";
      try { storedOwner = localStorage.getItem(OWNER_KEY) || ""; } catch { /* noop */ }
      const accountSwitched = Boolean(accountId && storedOwner && accountId !== storedOwner);
      signedInRef.current = true;
      let hydratedAny = false;
      for (const key of SYNC_KEYS) {
        const server = exported.sync[key];
        const local = snapshotGroup(key);
        const localHash = payloadHash(local);
        const meta = metaRef.current[key];
        if (server) {
          const serverHash = payloadHash(server.payload);
          const localChangedSinceSync = meta ? meta.hash !== localHash : false;
          const serverNewer = !meta || server.version !== meta.version;
          if (!accountSwitched && serverNewer && localChangedSinceSync && serverHash !== localHash) {
            setStatus({ kind: "conflict", key, serverVersion: server.version });
            continue;
          }
          if (serverHash !== localHash) {
            // First sync on this device: account copy wins, but keep a
            // local backup so nothing is silently lost.
            if ((!meta || accountSwitched) && Object.keys(local.entries).length) {
              try {
                origSet(`moa-sync-local-backup-${key}`, JSON.stringify(local));
              } catch { /* backup best-effort */ }
            }
            hydratingRef.current = true;
            const changed = applyServerEntries(
              key, server.payload, origSet, origRemove);
            hydratingRef.current = false;
            if (changed) hydratedAny = true;
          }
          metaRef.current[key] = { version: server.version, hash: serverHash };
        } else if (Object.keys(local.entries).length
                   && !accountSwitched && !syncOptedOut(key)) {
          // No server copy yet: seed it from this device (unless the
          // account switched on a shared browser, or the user deleted
          // the server copy and has not changed anything since).
          queueRef.current[key] = {
            payload: local, baseVersion: 0,
            queuedAt: new Date().toISOString(),
          };
        }
      }
      if (accountId) {
        try { origSet(OWNER_KEY, accountId); } catch { /* noop */ }
      }
      persistMeta(); persistQueue();
      if (hydratedAny) {
        window.dispatchEvent(new CustomEvent("moa-sync-hydrated"));
      }
      await flushQueue();
      if (!cancelled) {
        setStatus((s) => s.kind === "conflict" ? s : {
          kind: "synced",
          reload: hydratedAny,
          note: accountSwitched
            ? "Different account on this browser: loaded this account's server copy and backed up the previous on-device copy — nothing from the other account was uploaded."
            : hydratedAny
              ? "Account copy loaded — home galaxy, quests, ship, looks and settings are synced. Reload to see it on screens that were already open."
              : "Synced to your account (on-device copy kept as offline fallback).",
        });
      }
    })();

    const onOnline = () => { void flushQueue(); };
    window.addEventListener("online", onOnline);
    return () => {
      cancelled = true;
      window.removeEventListener("online", onOnline);
      proto.setItem = origSet;
      proto.removeItem = origRemove;
      for (const t of Object.values(timersRef.current)) {
        if (t) clearTimeout(t);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resolveConflict = async (keepMine: boolean) => {
    if (status.kind !== "conflict") return;
    const { key, serverVersion } = status;
    if (keepMine) {
      await upload(key, serverVersion);
      return;
    }
    const exported = await fetchSyncExport();
    const server = exported.sync[key];
    if (server) {
      hydratingRef.current = true;
      applyServerEntries(key, server.payload,
        rawSetRef.current, rawRemoveRef.current);
      hydratingRef.current = false;
      metaRef.current[key] = {
        version: server.version, hash: payloadHash(server.payload),
      };
      delete queueRef.current[key];
      persistMeta(); persistQueue();
      window.dispatchEvent(new CustomEvent("moa-sync-hydrated"));
      setStatus({
        kind: "synced",
        note: `${SYNC_GROUPS[key].label}: server copy loaded. Reload the screen to see it.`,
      });
    }
  };

  if (dismissed || status.kind === "checking") return null;
  if (status.kind === "synced" && !status.reload) return null; // quiet when healthy

  return (
    <div
      role="status"
      className="fixed bottom-3 left-3 right-3 z-50 mx-auto max-w-xl rounded-2xl border border-violet-300/30 bg-black/85 p-3 text-xs text-slate-200 shadow-2xl backdrop-blur sm:left-auto"
    >
      {status.kind === "conflict" ? (
        <>
          <p className="font-bold text-amber-200">
            ⚠️ Sync conflict — {SYNC_GROUPS[status.key].label}
          </p>
          <p className="mt-1">
            This changed on another device too. Nothing was overwritten.
            Keep this device&apos;s copy, or load the server copy?
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={() => void resolveConflict(true)}
              className="min-h-[44px] rounded-full bg-fuchsia-600 px-4 font-bold text-white">
              Keep mine
            </button>
            <button type="button" onClick={() => void resolveConflict(false)}
              className="min-h-[44px] rounded-full bg-slate-700 px-4 font-bold text-white">
              Use server copy
            </button>
          </div>
        </>
      ) : (
        <div className="flex items-start gap-2">
          <p className="flex-1">
            {status.kind === "queued" ? "🕓 " : "💾 "}{status.note}
            {status.kind === "synced" && status.reload && (
              <button type="button" onClick={() => window.location.reload()}
                className="ml-2 min-h-[36px] rounded-full bg-fuchsia-600 px-3 font-bold text-white">
                Reload now
              </button>
            )}
          </p>
          <button type="button" aria-label="Dismiss sync note"
            onClick={() => setDismissed(true)}
            className="min-h-[32px] min-w-[32px] rounded-full bg-white/10 text-white">
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
