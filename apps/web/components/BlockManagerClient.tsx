"use client";
/* Personal block manager (James, Dec 23, 2026 6:18 PM EST): block =
 * mutual invisibility/silence ONLY. You can't see/hear/talk to each
 * other; they are NOT kicked off any server/planet and NOT banned or
 * restricted in the app/website — everyone else still sees them
 * normally, and they get no notification. Report/moderation and
 * host kick/revoke are separate tools. */
import { useEffect, useState } from "react";
import Card from "@/components/Card";

export default function BlockManagerClient() {
  const [blocked, setBlocked] = useState<string[]>([]);
  const [targetId, setTargetId] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const res = await fetch("/api/backend/v1/social/blocks", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (res.ok && Array.isArray(data?.blocked_user_ids)) setBlocked(data.blocked_user_ids);
      else setNote("Sign in to manage your block list.");
    } catch { setNote("Block list unreachable right now."); }
  };
  useEffect(() => { void load(); }, []);

  const block = async () => {
    if (!targetId.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/backend/v1/social/blocks", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: targetId.trim() }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok) {
        setBlocked(data.blocked_user_ids || []);
        setNote("🚫 Blocked. You two can no longer see, hear or talk to each other — avatar, companion, ship, nameplate, chat, voice, invites, listings and profiles are hidden between you. They were NOT kicked off any planet/server and NOT banned from the app or website; everyone else still sees them normally. No notification was sent.");
        setTargetId("");
      } else setNote(`Block failed — ${data?.detail || `HTTP ${res.status}`}`);
    } catch { setNote("Backend unreachable — nobody was blocked."); }
    finally { setBusy(false); }
  };

  const unblock = async (id: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/backend/v1/social/blocks/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (res.ok) { setNote("✅ Unblocked — you can see and talk to each other again."); void load(); }
      else setNote(`Unblock failed — HTTP ${res.status}`);
    } catch { setNote("Backend unreachable — still blocked."); }
    finally { setBusy(false); }
  };

  return (
    <Card title="🚫 Blocked users — invisible & silent to each other only">
      <p className="text-sm text-slate-300">
        Blocking someone means <b className="text-white">you can't see or hear them and they can't see
        or hear you</b> — avatar, companion, ship, nameplate, emotes, chat, voice, messages, invites,
        party/trade, search/profile, marketplace listings and news screens, across app, website, ship,
        planets and home galaxies. It does <b className="text-white">not</b> kick them off any server
        or planet and does <b className="text-white">not</b> ban or restrict their account,
        subscription, credits or creations — they stay in the same world for everyone else. They get
        no notification. Report (moderation review) and host kick/revoke are separate tools.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <input value={targetId} onChange={(e) => setTargetId(e.target.value)}
          placeholder="User ID to block (from their profile/nameplate)"
          aria-label="User ID to block"
          className="min-h-[52px] flex-1 rounded-2xl border border-white/15 bg-black/60 px-3 text-sm text-white" />
        <button type="button" onClick={() => void block()} disabled={busy || !targetId.trim()}
          className="btn-primary min-h-[52px] px-4 text-sm font-bold disabled:opacity-40">
          🚫 Block — hide us from each other
        </button>
      </div>
      {note && <p className="mt-2 text-xs text-slate-200" role="status">{note}</p>}
      {blocked.length > 0 ? (
        <ul className="mt-3 space-y-1">
          {blocked.map((id) => (
            <li key={id} className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-black/40 p-2 text-xs text-slate-200">
              <span>🚫 <span className="font-mono">{id}</span> — invisible/silent both ways</span>
              <button type="button" disabled={busy} onClick={() => void unblock(id)}
                className="ml-auto min-h-[40px] rounded-full bg-emerald-500/25 px-3 font-bold text-emerald-100 disabled:opacity-40">
                ✅ Unblock
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-xs text-slate-400">Your block list is empty. Blocking is free, instant and reversible — safety tools never cost credits.</p>
      )}
    </Card>
  );
}
