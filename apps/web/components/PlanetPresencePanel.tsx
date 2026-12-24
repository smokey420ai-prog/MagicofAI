"use client";
/* Live planet presence (Dec 23, 2026 wave): real signed-in explorers
 * heartbeat into a planet instance (45s TTL, 50/instance, sharded),
 * proximity/party/guild text chat is moderated server-side, AI
 * citizens stay badged 🤖 and are never counted as real users, and
 * the ghost fallback is labelled when nobody else is here. Personal
 * block = mutual invisibility/silence only (nobody kicked/banned).
 * Stranger voice is off; party voice is opt-in only and no voice
 * transport is claimed until it is verified. Presence/chat/block/
 * report are included safety/social features; planet entry/actions/
 * quests/travel still follow allowance + credits shown first. */
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Card from "@/components/Card";

/* v42 Starstream: lazy supplementary realtime roster over the
 * heartbeat polling truth below; SDK loads only if the backend
 * lane is enabled. Mounted only after opt-in join. */
const StarstreamPresence = dynamic(
  () => import("@/components/StarstreamPresence"),
  { ssr: false });

interface Peer {
  user_id: string; display_name: string; avatar_label: string;
  status_text: string; emote: string; party_code: string;
  guild_name: string; voice_opt_in: boolean; is_you: boolean;
  badge: string; in_party?: boolean;
}
interface ChatMessage {
  id: string; user_id: string; display_name: string; channel: string;
  body: string; emote: string; is_you: boolean; badge: string;
  created_at: string | null;
}
interface PresenceData {
  mode: string; planet_id: string; instance_id: string;
  capacity: number; ttl_seconds: number; real_users_here: number;
  peers: Peer[]; you: Peer | null; messages: ChatMessage[];
  ai_citizens: { badge: string; note: string };
  ghost_fallback: { active: boolean; note: string };
  safety: string; chat_cost: string;
}

const EMOTES = ["👋", "⭐", "🚀", "🎉", "💜", "🪐", "🎵", "🛡️"];

function avatarLabel(): string {
  try {
    const cur = JSON.parse(localStorage.getItem("magic-avatar-current") || "null");
    if (cur?.name) return `🧑‍🚀 ${String(cur.name).slice(0, 60)}`;
  } catch { /* default label below */ }
  return "👤 Explorer";
}

export default function PlanetPresencePanel({
  planetId, planetName,
}: { planetId: string; planetName: string }) {
  const [data, setData] = useState<PresenceData | null>(null);
  const [joined, setJoined] = useState(false);
  const [note, setNote] = useState(
    "Live presence is opt-in: join to appear as a real explorer 👤, see other real users, and chat. Until then this preview shows labelled AI citizens 🤖 only — nobody is shown as a real user who is not really here.");
  const [signedOut, setSignedOut] = useState(false);
  const [visible, setVisible] = useState(true);
  const [partyDraft, setPartyDraft] = useState("");
  const [guildDraft, setGuildDraft] = useState("");
  const [party, setParty] = useState("");
  const [guild, setGuild] = useState("");
  const [voiceOptIn, setVoiceOptIn] = useState(false);
  const [emote, setEmote] = useState("");
  const [channel, setChannel] = useState<"proximity" | "party" | "guild">("proximity");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const stateRef = useRef({ visible, party, guild, voiceOptIn, emote });
  stateRef.current = { visible, party, guild, voiceOptIn, emote };

  const heartbeat = useCallback(async () => {
    if (!joined || document.visibilityState === "hidden") return;
    const s = stateRef.current;
    try {
      const res = await fetch(
        `/api/backend/v1/planets/presence/${encodeURIComponent(planetId)}/heartbeat`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            display_name: "",
            avatar_label: avatarLabel(),
            status_text: `Exploring ${planetName}`.slice(0, 160),
            emote: s.emote,
            party_code: s.party,
            guild_name: s.guild,
            visible: s.visible,
            voice_opt_in: s.voiceOptIn && !!s.party,
          }),
          cache: "no-store",
        });
      const payload = await res.json().catch(() => null);
      if (res.ok && payload) {
        setData(payload as PresenceData);
        setSignedOut(false);
        setNote("");
      } else if (res.status === 401 || res.status === 403) {
        setSignedOut(true);
        setNote("Sign in to appear here as a real explorer, see other real users, and use proximity/party/guild chat. Signed-out preview shows labelled AI citizens only — real users are never faked.");
      } else {
        setNote(`Live presence unavailable right now (${payload?.detail || `HTTP ${res.status}`}) — ghost/AI-citizen life below is labelled, and the planet core still works.`);
      }
    } catch {
      setNote("Live presence unreachable right now — ghost/AI-citizen life is labelled, real users are never faked, and the planet core still works.");
    }
  }, [planetId, planetName, joined]);

  useEffect(() => {
    if (!joined) return;
    void heartbeat();
    const timer = setInterval(() => { void heartbeat(); }, 15000);
    const onVisible = () => { void heartbeat(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [heartbeat, planetId, joined]);

  // Leave promptly on unmount (TTL expiry is the backstop).
  useEffect(() => () => {
    try {
      void fetch(
        `/api/backend/v1/planets/presence/${encodeURIComponent(planetId)}/leave`,
        { method: "POST", keepalive: true, cache: "no-store" });
    } catch { /* presence expires by TTL anyway */ }
  }, [planetId]);

  const leavePresence = async () => {
    setJoined(false);
    setData(null);
    setNote("You left live presence — your nameplate expires right away. AI citizens 🤖 remain labelled on the planet; your account, credits and planet access are unchanged.");
    try {
      await fetch(
        `/api/backend/v1/planets/presence/${encodeURIComponent(planetId)}/leave`,
        { method: "POST", cache: "no-store" });
    } catch { /* TTL expiry covers it */ }
  };

  // Re-heartbeat promptly when presence choices change.
  useEffect(() => {
    if (joined) void heartbeat();
  }, [visible, party, guild, voiceOptIn, emote, heartbeat, joined]);

  const sendChat = async () => {
    const body = draft.trim();
    if (!body || busy) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/backend/v1/planets/presence/${encodeURIComponent(planetId)}/chat`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            channel, body, emote,
            party_code: party, guild_name: guild, visible,
          }),
          cache: "no-store",
        });
      const payload = await res.json().catch(() => null);
      if (res.ok && payload?.presence) {
        setData(payload.presence as PresenceData);
        setDraft("");
        setNote("");
      } else {
        setNote(payload?.detail || `Message not sent (HTTP ${res.status}). Nothing was charged.`);
      }
    } catch {
      setNote("Backend unreachable — message not sent, nothing charged.");
    } finally { setBusy(false); }
  };

  const report = async (message: ChatMessage) => {
    const reason = window.prompt(
      `Report this message from ${message.display_name}? Briefly say why (moderation review; reporting is free):`);
    if (!reason || reason.trim().length < 3) return;
    try {
      const res = await fetch(
        `/api/backend/v1/planets/presence/${encodeURIComponent(planetId)}/report`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ message_id: message.id, reason: reason.trim() }),
          cache: "no-store",
        });
      const payload = await res.json().catch(() => null);
      setNote(res.ok
        ? "🛡️ Report queued for moderation review. Blocking is instant and separate — it only hides you two from each other."
        : `Report failed — ${payload?.detail || `HTTP ${res.status}`}`);
    } catch { setNote("Backend unreachable — report not sent."); }
  };

  const block = async (peer: Peer) => {
    if (!window.confirm(
      `Block ${peer.display_name}? You two will no longer see, hear or talk to each other anywhere. They are NOT kicked off this planet or banned from the app, and they get no notification.`)) return;
    try {
      const res = await fetch("/api/backend/v1/social/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ user_id: peer.user_id }),
        cache: "no-store",
      });
      const payload = await res.json().catch(() => null);
      if (res.ok) {
        setNote(`🚫 ${peer.display_name} is now invisible/silent to you (and you to them). Everyone else still sees them normally.`);
        void heartbeat();
      } else {
        setNote(`Block failed — ${payload?.detail || `HTTP ${res.status}`}`);
      }
    } catch { setNote("Backend unreachable — nobody was blocked."); }
  };

  const inputCls = "min-h-[48px] rounded-2xl border border-white/15 bg-black/60 px-3 text-sm text-white";

  return (
    <Card
      title="👥 Live presence — real explorers + labelled AI citizens"
      sub="Heartbeat presence (45-second freshness, 50 real explorers per instance, sharded). 👤 = real signed-in user · 🤖 = AI citizen, never counted as a real user."
    >
      {note && <p className="text-sm text-slate-300" role="status">{note}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {!joined ? (
          <button type="button"
            onClick={() => { setJoined(true); setNote("Joining live presence…"); }}
            className="btn-primary min-h-[52px] px-5 text-sm font-bold">
            👤 Join live presence
          </button>
        ) : (
          <button type="button" onClick={() => void leavePresence()}
            className="min-h-[52px] rounded-full bg-slate-700 px-5 text-sm font-bold text-white">
            Leave presence
          </button>
        )}
      </div>
      {joined && !signedOut && (
        <StarstreamPresence
          kind="planet"
          roomKey={data?.instance_id || planetId}
          planetId={planetId}
          visible={visible}
          label={`Live room for ${planetName} — heartbeat roster below is the record`}
          onNudge={() => { void heartbeat(); }}
        />
      )}
      {data && (
        <>
          <p className="text-sm text-slate-200">
            <b className="text-white">{data.real_users_here}</b> real user
            {data.real_users_here === 1 ? "" : "s"} visible in this instance
            {" "}({data.instance_id.split(":").pop()} · capacity {data.capacity}).
            {data.ghost_fallback.active
              ? " Ghost fallback is active: no other real explorers are here right now, so planet life you meet is labelled AI citizens 🤖."
              : " Other real explorers are here with you 👤."}
          </p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2" aria-label="Real explorers here">
            {data.peers.map((peer) => (
              <li key={peer.user_id}
                className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm">
                <p className="font-bold text-white">
                  {peer.badge} {peer.avatar_label} · {peer.display_name}
                  {peer.is_you ? " (you)" : ""} {peer.emote}
                </p>
                <p className="mt-0.5 text-xs text-slate-300">
                  {peer.status_text}
                  {peer.is_you && peer.party_code ? ` · party ${peer.party_code}` : peer.in_party ? " · in a party" : ""}
                  {peer.guild_name ? ` · guild ${peer.guild_name}` : ""}
                  {peer.voice_opt_in ? " · party voice opt-in" : ""}
                </p>
                {!peer.is_you && (
                  <button type="button" onClick={() => void block(peer)}
                    className="mt-2 min-h-[40px] rounded-full bg-rose-500/20 px-3 text-xs font-bold text-rose-100">
                    🚫 Block — hide us from each other
                  </button>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-slate-400">
            {data.ai_citizens.badge} {data.ai_citizens.note} {data.safety} {data.chat_cost}
          </p>
        </>
      )}

      {joined && !signedOut && (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <label className="flex min-h-[48px] items-center gap-2 rounded-2xl border border-white/15 bg-black/40 px-3 text-sm text-white">
              <input type="checkbox" checked={!visible}
                onChange={(e) => setVisible(!e.target.checked)} />
              Appear offline
            </label>
            <div className="flex flex-wrap gap-1" aria-label="Emote">
              {EMOTES.map((e) => (
                <button key={e} type="button" aria-pressed={emote === e}
                  onClick={() => setEmote(emote === e ? "" : e)}
                  className={`min-h-[48px] min-w-[48px] rounded-2xl text-lg ${emote === e ? "bg-fuchsia-600" : "bg-white/10"}`}>
                  {e}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <div className="flex gap-2">
              <input value={partyDraft} onChange={(e) => setPartyDraft(e.target.value)}
                placeholder="Party code (share with friends)" aria-label="Party code"
                className={`${inputCls} flex-1`} />
              <button type="button"
                onClick={() => { setParty(partyDraft.trim()); if (!partyDraft.trim()) setVoiceOptIn(false); }}
                className="min-h-[48px] rounded-2xl bg-indigo-600 px-4 text-sm font-bold text-white">
                {party ? "Update party" : "Join party"}
              </button>
            </div>
            <div className="flex gap-2">
              <input value={guildDraft} onChange={(e) => setGuildDraft(e.target.value)}
                placeholder="Guild name" aria-label="Guild name"
                className={`${inputCls} flex-1`} />
              <button type="button" onClick={() => setGuild(guildDraft.trim())}
                className="min-h-[48px] rounded-2xl bg-indigo-600 px-4 text-sm font-bold text-white">
                {guild ? "Update guild" : "Set guild"}
              </button>
            </div>
          </div>
          <label className="mt-2 flex min-h-[48px] items-center gap-2 rounded-2xl border border-white/15 bg-black/40 px-3 text-sm text-white">
            <input type="checkbox" checked={voiceOptIn} disabled={!party}
              onChange={(e) => setVoiceOptIn(e.target.checked)} />
            Party voice opt-in {party
              ? "(preference only — voice transport opens when verified; text chat works now)"
              : "(join a party first — stranger voice is always off)"}
          </label>

          <div className="mt-4 rounded-3xl border border-white/10 bg-black/40 p-3">
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Chat channel">
              {(["proximity", "party", "guild"] as const).map((c) => (
                <button key={c} type="button" role="tab" aria-selected={channel === c}
                  disabled={(c === "party" && !party) || (c === "guild" && !guild)}
                  onClick={() => setChannel(c)}
                  className={`min-h-[44px] rounded-full px-4 text-sm font-bold disabled:opacity-40 ${channel === c ? "bg-fuchsia-600 text-white" : "bg-white/10 text-slate-200"}`}>
                  {c === "proximity" ? "📍 Proximity" : c === "party" ? "🎉 Party" : "🛡️ Guild"}
                </button>
              ))}
            </div>
            <ul className="mt-3 max-h-72 space-y-2 overflow-y-auto" aria-label="Planet chat messages">
              {(data?.messages ?? []).map((message) => (
                <li key={message.id} className="rounded-2xl bg-white/5 p-2 text-sm">
                  <p className="text-xs font-bold text-cyan-200">
                    {message.badge} {message.display_name}
                    {message.is_you ? " (you)" : ""} · {message.channel} {message.emote}
                  </p>
                  <p className="text-slate-100">{message.body}</p>
                  {!message.is_you && (
                    <button type="button" onClick={() => void report(message)}
                      className="mt-1 min-h-[36px] rounded-full bg-white/10 px-3 text-[11px] font-bold text-slate-200">
                      🛡️ Report
                    </button>
                  )}
                </li>
              ))}
              {data && data.messages.length === 0 && (
                <li className="text-sm text-slate-400">
                  No messages in the last 6 hours here yet. Say hello — moderated text chat is included; no links, emails, phone numbers or secrets.
                </li>
              )}
            </ul>
            <div className="mt-3 flex gap-2">
              <input value={draft} onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") void sendChat(); }}
                maxLength={500}
                placeholder={`Message ${channel} chat…`}
                aria-label="Chat message"
                className={`${inputCls} flex-1`} />
              <button type="button" disabled={busy || !draft.trim()}
                onClick={() => void sendChat()}
                className="btn-primary min-h-[48px] px-5 text-sm font-bold disabled:opacity-40">
                Send
              </button>
            </div>
          </div>
        </>
      )}
    </Card>
  );
}
