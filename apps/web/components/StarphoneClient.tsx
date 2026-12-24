"use client";
/* Starphone client (v38): avatar phone — friends, invites, text/
 * voice-note messages, voice-to-voice WebRTC calls across the
 * Multiverse (API-polled signaling, peer-to-peer audio, honest
 * voice-note fallback, no TURN guarantee), group/party calls,
 * personal map unlock/teleport, spaceship flight to NEW planets,
 * same-planet party co-op, DND/friend-only/location safety.
 * Credits shown first, success-only, idempotent; safety/social
 * free exceptions labelled; owner James 0/unlimited/all unlocked.
 * No real phone numbers/contacts scraping; location planet-level
 * opt-in only. QR: invite link/code are real; no fake QR pattern
 * is drawn and invite links are never sent to a third-party QR
 * service — camera QR generation is a labelled queued gap. */
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import CreditPackStore from "@/components/CreditPackStore";
import { godDelete, godGet, godPost } from "@/lib/god";

interface Person {
  id: string; name: string; username: string; avatar_url?: string;
  friend_code?: string; relationship?: string; link_id?: string;
}
interface Invite {
  id: string; kind: string; planet_id: string; party_code: string;
  message: string; status: string; boosted: boolean;
  direction: string; other: Person | null; route: string;
}
interface CallRow {
  id: string; status: string; group_call: boolean; party_code: string;
  direction: string; other: Person | null; credits_charged: number;
  cost_note: string; transport: string;
  signals?: { from: string; to: string; type: string;
              data: unknown; at: string }[];
  participants?: string[];
}
interface PartyMemberRow {
  user: Person | null; role: string; health: number; mana: number;
  status: string;
}
interface Party {
  code: string; planet_id: string; activity_kind: string;
  title: string; status: string;
  state: { objective?: string; progress?: number; goal?: number;
           checkpoint?: string };
  members: PartyMemberRow[]; is_host: boolean; route: string;
  note: string;
}
interface MapShape {
  owner_all_unlocked: boolean; unlocked_count: number;
  unlocked: { planet_id: string; name: string; class_label: string;
              genre: string; route: string; favorite: boolean;
              teleport_cost: number }[];
  favorites: string[]; history: string[];
  pins: { id: string; name: string; route: string; unlocked: boolean;
          teleport_cost: number; kind: string; lock_note?: string }[];
  friends_on_planets: { friend: Person; planet_id: string;
                        route: string; note: string }[];
  allowance: { tier: string; remaining: number | null;
               explored_count: number; reset_date: string;
               unlimited: boolean };
  layers: string[]; fog_note: string;
  teleport_cost: number; flight_cost: number; scan_cost: number;
}
interface StatusShape {
  me: Person; friend_code: string; invite_link_path: string;
  settings: { do_not_disturb: boolean; stranger_calls: boolean;
              friend_only: boolean; location_sharing: string };
  friends: Person[]; incoming_requests: Person[];
  outgoing_requests: Person[]; invites: Invite[]; calls: CallRow[];
  ringing: CallRow[]; parties: Party[]; map: MapShape;
  costs: Record<string, number>; owner_free: boolean;
  free_exceptions: string[]; safety: string;
  transport_honesty: string;
}
interface MessageRow {
  id: string; kind: string; text: string; mine: boolean;
  created_at: string | null; note: string;
}
interface Flight {
  id: string; planet_id: string; status: string;
  route: { events?: { n: number; kind: string; prompt: string;
                      energy: number }[];
           energy_start?: number; energy_cost?: number;
           destination?: string; scanned?: boolean };
  credits_charged: number; route_path: string;
}

const TABS = [
  ["friends", "👥 Friends"], ["messages", "💬 Messages"],
  ["calls", "📞 Calls"], ["invites", "📩 Invites"],
  ["map", "🗺️ My Map"], ["flight", "🚀 Spaceship Flight"],
  ["party", "🎮 Party Co-op"], ["settings", "🛡️ Safety"],
] as const;
type Tab = (typeof TABS)[number][0];

const inputCls = "min-h-[52px] w-full rounded-2xl border " +
  "border-white/15 bg-black/60 px-3 text-white";
const btnCls = "min-h-[52px] rounded-full bg-fuchsia-600 px-5 py-2 " +
  "font-semibold text-white disabled:opacity-60";
const ghostCls = "min-h-[52px] rounded-full bg-slate-700 px-5 py-2 " +
  "font-semibold text-white disabled:opacity-60";

export default function StarphoneClient({
  initialTab = "friends", initialAdd = "", initialCall = "",
  initialTeleport = "", initialParty = "",
}: {
  initialTab?: string; initialAdd?: string; initialCall?: string;
  initialTeleport?: string; initialParty?: string;
}) {
  const [tab, setTab] = useState<Tab>(
    (TABS.some(([id]) => id === initialTab) ? initialTab : "friends") as Tab);
  const [status, setStatus] = useState<StatusShape | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState(initialAdd);
  const [results, setResults] = useState<Person[]>([]);
  const [messageFriend, setMessageFriend] = useState<Person | null>(null);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [draft, setDraft] = useState("");
  const [inviteFriend, setInviteFriend] = useState("");
  const [inviteKind, setInviteKind] = useState("planet");
  const [invitePlanet, setInvitePlanet] = useState("movie-1");
  const [inviteParty, setInviteParty] = useState(initialParty);
  const [inviteMessage, setInviteMessage] = useState("");
  const [inviteBoost, setInviteBoost] = useState(false);
  const [mapSearch, setMapSearch] = useState(initialTeleport);
  const [flightPlanet, setFlightPlanet] = useState("game-42");
  const [flight, setFlight] = useState<Flight | null>(null);
  const [flightDone, setFlightDone] = useState<number[]>([]);
  const [discovery, setDiscovery] = useState("");
  const [partyPlanet, setPartyPlanet] = useState("movie-1");
  const [partyKind, setPartyKind] = useState("quest");
  const [joinCode, setJoinCode] = useState(initialParty);
  const [groupPartyCode, setGroupPartyCode] = useState(initialParty);
  const [activeCall, setActiveCall] = useState<CallRow | null>(null);
  const [callState, setCallState] = useState("");
  const [muted, setMuted] = useState(false);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const seenSignals = useRef<Set<string>>(new Set());
  const pollRef = useRef<number | null>(null);

  const load = useCallback(async () => {
    const r = await godGet<StatusShape>("v1/starphone/status", true);
    if (r.live && r.data) {
      setStatus(r.data);
      if (!messageFriend && r.data.friends.length) {
        const wanted = initialCall
          ? r.data.friends.find((f) =>
              f.name.toLowerCase().includes(initialCall.toLowerCase())
              || f.username.toLowerCase() === initialCall.toLowerCase())
          : null;
        setMessageFriend(wanted ?? r.data.friends[0]);
      }
    } else {
      setNote(`Starphone backend not reachable yet — ${r.error || "sign in and retry"}. Nothing was charged.`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => () => cleanupCall(false), []);

  async function act(label: string,
                     run: () => Promise<{ live: boolean; data: unknown;
                       error?: string | null }>,
                     after?: (data: never) => void) {
    if (busy) return null;
    setBusy(true);
    try {
      const r = await run();
      const data = r.data as { note?: string; route?: string;
        unlock_ceremony?: string; credits_charged?: number } | null;
      setNote(r.live
        ? `${label} done.${data?.unlock_ceremony
            ? ` ${data.unlock_ceremony}` : ""}` +
          `${data?.note ? ` ${data.note}` : ""}`
        : `${label} failed — ${r.error || "backend unreachable"}. ` +
          "Nothing was charged for a blocked/failed action.");
      if (r.live) {
        if (after) after(r.data as never);
        await load();
      }
      return r;
    } finally {
      setBusy(false);
    }
  }

  /* ---------- WebRTC call transport (honest fallback) ---------- */
  function cleanupCall(notify = true) {
    if (pollRef.current) window.clearInterval(pollRef.current);
    pollRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    pcRef.current?.close();
    pcRef.current = null;
    seenSignals.current = new Set();
    if (notify) {
      setActiveCall(null);
      setCallState("");
      setMuted(false);
    }
  }

  async function makePeer(callId: string): Promise<RTCPeerConnection> {
    const stream = await navigator.mediaDevices.getUserMedia(
      { audio: true, video: false });
    streamRef.current = stream;
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.cloudflare.com:3478" }],
    });
    pcRef.current = pc;
    stream.getTracks().forEach((track) => pc.addTrack(track, stream));
    pc.ontrack = (event) => {
      if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = event.streams[0];
        void remoteAudioRef.current.play().catch(() => undefined);
      }
      setCallState("🔊 Connected voice-to-voice through your " +
        "Starphone (WebRTC peer-to-peer audio).");
    };
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        void godPost(`v1/starphone/calls/${callId}/signal`, {
          type: "ice", data: event.candidate.toJSON(),
        }, true);
      }
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed") {
        setCallState("⚠️ WebRTC could not connect between these " +
          "browsers/networks (no TURN guarantee). Honest fallback: " +
          "send a voice note below — transcript spoken back by " +
          "browser voice. The accepted-call credit rule was shown " +
          "before answering; declined/missed calls are never charged.");
      }
    };
    return pc;
  }

  function pollCall(callId: string, isCaller: boolean) {
    if (pollRef.current) window.clearInterval(pollRef.current);
    pollRef.current = window.setInterval(async () => {
      const r = await godGet<{ call: CallRow }>(
        `v1/starphone/calls/${callId}`, true);
      if (!r.live || !r.data) return;
      const call = r.data.call;
      setActiveCall(call);
      if (["declined", "ended", "missed", "failed"].includes(call.status)) {
        setCallState(`Call ${call.status}. ` +
          (call.credits_charged
            ? `Caller was charged ${call.credits_charged} credit(s) on accept.`
            : "Nothing was charged."));
        cleanupCall(false);
        void load();
        return;
      }
      const pc = pcRef.current;
      if (!pc) return;
      for (const signal of call.signals ?? []) {
        const key = `${signal.at}|${signal.type}|${signal.from}`;
        if (seenSignals.current.has(key)) continue;
        seenSignals.current.add(key);
        try {
          if (signal.type === "offer" && !isCaller) {
            await pc.setRemoteDescription(
              signal.data as RTCSessionDescriptionInit);
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            await godPost(`v1/starphone/calls/${callId}/signal`, {
              type: "answer", data: answer,
            }, true);
          } else if (signal.type === "answer" && isCaller) {
            await pc.setRemoteDescription(
              signal.data as RTCSessionDescriptionInit);
          } else if (signal.type === "ice") {
            await pc.addIceCandidate(
              signal.data as RTCIceCandidateInit).catch(() => undefined);
          } else if (signal.type === "bye") {
            setCallState("Call ended by your friend.");
            cleanupCall(false);
            void load();
          }
        } catch {
          setCallState("⚠️ Call signaling hit a browser/network " +
            "limit. Voice notes below are the honest fallback.");
        }
      }
    }, 2000);
  }

  async function startCall(friend: Person, group = false) {
    setTab("calls");
    const r = await act(group ? "Group call ringing" : "Call ringing",
      () => godPost("v1/starphone/calls", {
        callee: friend.id, group_call: group,
        party_code: group ? groupPartyCode : "",
      }, true));
    const call = (r?.data as { call?: CallRow } | null)?.call;
    if (!r?.live || !call) return;
    setActiveCall(call);
    setCallState(`📞 Ringing ${friend.name}… Ringing is free; you ` +
      `pay ${group ? 2 : 1} credit(s) only if they accept (up to ` +
      "10 minutes, shown first; owner James 0). Cross-planet " +
      "voice goes through the Starphone; same-planet talk can " +
      "also happen in person.");
    try {
      const pc = await makePeer(call.id);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await godPost(`v1/starphone/calls/${call.id}/signal`, {
        type: "offer", data: offer,
      }, true);
      pollCall(call.id, true);
    } catch {
      setCallState("🎙️ Microphone/WebRTC unavailable in this " +
        "browser. The call row is ringing, but audio cannot start " +
        "here — send a voice note instead (honest fallback). " +
        "Nothing is charged unless your friend accepts.");
      pollCall(call.id, true);
    }
  }

  async function acceptCall(call: CallRow) {
    const r = await act("Call accepted", () => godPost(
      `v1/starphone/calls/${call.id}/respond`,
      { action: "accept" }, true));
    if (!r?.live) return;
    setActiveCall(call);
    setCallState("✅ Accepted — caller charged on accept only, " +
      "you pay nothing to answer. Connecting voice…");
    try {
      await makePeer(call.id);
      pollCall(call.id, false);
    } catch {
      setCallState("🎙️ Microphone/WebRTC unavailable here. Use " +
        "voice notes below — transcript spoken back by browser " +
        "voice (honest fallback, no fake call audio).");
      pollCall(call.id, false);
    }
  }

  async function endCall(action: "decline" | "end") {
    if (!activeCall) return;
    const callId = activeCall.id;
    await godPost(`v1/starphone/calls/${callId}/signal`,
                  { type: "bye", data: {} }, true).catch(() => null);
    await act(action === "decline" ? "Call declined" : "Call ended",
      () => godPost(`v1/starphone/calls/${callId}/respond`,
                    { action }, true));
    cleanupCall(true);
  }

  /* ---------- messages / voice notes ---------- */
  const loadMessages = useCallback(async (friend: Person) => {
    const r = await godGet<{ messages: MessageRow[] }>(
      `v1/starphone/messages/${friend.id}`, true);
    if (r.live && r.data) setMessages(r.data.messages ?? []);
    else setNote(`Messages unavailable — ${r.error || "friend-only"}.`);
  }, []);

  useEffect(() => {
    if (tab === "messages" && messageFriend) {
      void loadMessages(messageFriend);
    }
  }, [tab, messageFriend, loadMessages]);

  async function sendMessage(kind: "text" | "voice_note") {
    if (!messageFriend || !draft.trim()) return;
    const text = draft.trim();
    setDraft("");
    await act(kind === "voice_note" ? "Voice note sent" : "Message sent",
      () => godPost("v1/starphone/messages", {
        recipient: messageFriend.id, kind, text,
      }, true));
    await loadMessages(messageFriend);
  }

  function dictateVoiceNote() {
    const Recognition = (window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        onresult: ((e: { results: { [i: number]:
          { [j: number]: { transcript: string } } } }) => void) | null;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        onresult: ((e: { results: { [i: number]:
          { [j: number]: { transcript: string } } } }) => void) | null;
        start: () => void;
      };
    }).SpeechRecognition ?? (window as unknown as {
      webkitSpeechRecognition?: new () => {
        lang: string;
        onresult: ((e: { results: { [i: number]:
          { [j: number]: { transcript: string } } } }) => void) | null;
        start: () => void;
      };
    }).webkitSpeechRecognition;
    if (!Recognition) {
      setNote("Speech recognition is not available in this browser — " +
        "type the voice-note transcript instead; it will be spoken " +
        "back by browser voice. No audio upload is claimed.");
      return;
    }
    const recognition = new Recognition();
    recognition.lang = "en-US";
    recognition.onresult = (event) => {
      setDraft(event.results[0][0].transcript);
      setNote("🎙️ Heard you — review the transcript, then send as " +
        "a voice note (free safety/social).");
    };
    recognition.start();
  }

  function speak(text: string) {
    try {
      const utter = new SpeechSynthesisUtterance(text);
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utter);
    } catch { /* text remains readable */ }
  }

  const friends = status?.friends ?? [];
  const inviteLink = status && typeof window !== "undefined"
    ? `${window.location.origin}${status.invite_link_path}` : "";

  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-8">
      <header className="glass epic-card space-y-2 p-6">
        <p className="text-sm text-slate-400">
          📱 Avatar phone · friends · map unlock/teleport · spaceship
          exploration · same-planet co-op
        </p>
        <h1 className="text-3xl font-bold text-white">
          Starphone — your avatar phone
        </h1>
        <p className="text-slate-200">
          Call friends voice-to-voice across the Multiverse through
          your Starphone, navigate your personal map, teleport back
          to planets you have unlocked instead of flying, and fly
          your spaceship to <b className="text-white">new</b> planets
          to explore and unlock them. On the same planet, meet up in
          person for adventures, quests and mini-games together.
        </p>
        {status && (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-200">
            <p>Your friend code:{" "}
              <b className="text-white">{status.friend_code}</b>
              {status.owner_free
                ? " · 👑 Owner James: everything free/unlimited, all planets unlocked (consent/DND/blocks still respected)."
                : ""}
            </p>
            <p className="mt-1 break-all">Invite link: {inviteLink}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button className={ghostCls}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(inviteLink);
                    setNote("Invite link copied. Friends open it, " +
                      "sign in, and send you a friend request — " +
                      "you accept/decline free.");
                  } catch { setNote("Copy failed — select the link text manually."); }
                }}>
                🔗 Copy invite link
              </button>
              <button className={ghostCls}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(status.friend_code);
                    setNote("Friend code copied — friends add you by " +
                      "STAR- code, username, or invite link.");
                  } catch { setNote("Copy failed — type the code manually."); }
                }}>
                ⭐ Copy friend code
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-400">
              QR honesty: invite link + STAR- code are real and
              shareable. No fake QR pattern is drawn and your invite
              link is never sent to a third-party QR service; camera
              QR generation is a labelled queued gap until a local
              encoder ships.
            </p>
          </div>
        )}
        {note && <p className="text-sm text-cyan-100" role="status">{note}</p>}
        <nav className="flex flex-wrap gap-2" aria-label="Starphone tabs">
          {TABS.map(([id, label]) => (
            <button key={id} onClick={() => setTab(id)}
              aria-pressed={tab === id}
              className={`min-h-[52px] rounded-full px-4 py-2 font-semibold text-white ${
                tab === id ? "bg-fuchsia-600" : "bg-slate-700"}`}>
              {label}
              {id === "friends" && status?.incoming_requests.length
                ? ` (${status.incoming_requests.length})` : ""}
              {id === "calls" && status?.ringing.length
                ? ` (${status.ringing.length} ringing)` : ""}
              {id === "invites" && status?.invites.filter(
                  (i) => i.direction === "received"
                    && i.status === "pending").length
                ? ` (${status.invites.filter((i) =>
                    i.direction === "received"
                    && i.status === "pending").length})` : ""}
            </button>
          ))}
        </nav>
      </header>

      <CreditPackStore worldName="Starphone" returnTo="/starphone" />
      <audio ref={remoteAudioRef} autoPlay playsInline
        aria-label="Starphone call audio" />

      {tab === "friends" && (
        <Card title="👥 Friends — add, accept, block, report"
          sub="Add by username, STAR- friend code or invite link. Friend request/accept/decline free. Friend-only by default, stranger calls off. Block = mutual invisibility/silence everywhere, never a kick/ban, no notification.">
          <div className="flex flex-wrap gap-2">
            <input value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name/username or paste STAR-XXXX-XXXX-XXXX"
              aria-label="Search friends by name, username or friend code"
              className={`${inputCls} max-w-md flex-1`} />
            <button disabled={busy || search.trim().length < 2}
              className={btnCls}
              onClick={async () => {
                const r = await godGet<{ results: Person[] }>(
                  `v1/starphone/friends/search?q=${encodeURIComponent(search.trim())}`,
                  true);
                if (r.live && r.data) {
                  setResults(r.data.results ?? []);
                  setNote(r.data.results?.length
                    ? "Found — send a free friend request below."
                    : "No member found by that name/username/code. " +
                      "Email/phone search is never offered.");
                } else setNote(`Search failed — ${r.error || "retry"}.`);
              }}>
              🔎 Search (free)
            </button>
            <button disabled={busy || !search.trim()} className={ghostCls}
              onClick={() => act("Friend request", () => godPost(
                "v1/starphone/friends/request",
                { target: search.trim() }, true))}>
              ➕ Add by code/username (free)
            </button>
          </div>
          {results.length > 0 && (
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {results.map((person) => (
                <li key={person.id}
                  className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-200">
                  <b className="text-white">👤 {person.name}</b>
                  {person.username ? ` @${person.username}` : ""} ·{" "}
                  {person.relationship}
                  <button disabled={busy}
                    className={`${btnCls} mt-2 block`}
                    onClick={() => act("Friend request", () => godPost(
                      "v1/starphone/friends/request",
                      { target: person.id }, true))}>
                    Send friend request (free)
                  </button>
                </li>
              ))}
            </ul>
          )}

          {Boolean(status?.incoming_requests.length) && (
            <>
              <h3 className="mt-4 font-bold text-white">Friend requests for you</h3>
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {status?.incoming_requests.map((person) => (
                  <li key={person.link_id}
                    className="rounded-2xl border border-emerald-300/30 bg-emerald-500/10 p-3 text-sm text-slate-100">
                    <b className="text-white">👤 {person.name}</b>
                    {person.username ? ` @${person.username}` : ""}
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button disabled={busy} className={btnCls}
                        onClick={() => act("Friend accepted", () =>
                          godPost(`v1/starphone/friends/${person.link_id}/respond`,
                                  { accept: true }, true))}>
                        ✅ Accept (free)
                      </button>
                      <button disabled={busy} className={ghostCls}
                        onClick={() => act("Request declined", () =>
                          godPost(`v1/starphone/friends/${person.link_id}/respond`,
                                  { accept: false }, true))}>
                        Decline (free)
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
          {Boolean(status?.outgoing_requests.length) && (
            <p className="mt-3 text-sm text-slate-300">
              Sent, waiting: {status?.outgoing_requests
                .map((p) => p.name).join(", ")}
            </p>
          )}

          <h3 className="mt-4 font-bold text-white">
            Your friends ({friends.length})
          </h3>
          {friends.length === 0 ? (
            <p className="mt-1 text-sm text-slate-300">
              No friends yet — share your invite link/code above or
              search a username. Family safety: messages, invites
              and calls stay friend-only until you accept.
            </p>
          ) : (
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {friends.map((friend) => (
                <li key={friend.id}
                  className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-200">
                  <b className="text-white">👤 {friend.name}</b>
                  {friend.username ? ` @${friend.username}` : ""}
                  {friend.friend_code ? ` · ${friend.friend_code}` : ""}
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button className={btnCls} disabled={busy}
                      onClick={() => void startCall(friend)}>
                      📞 Call (1 credit if they accept)
                    </button>
                    <button className={ghostCls}
                      onClick={() => {
                        setMessageFriend(friend);
                        setTab("messages");
                      }}>
                      💬 Message (free)
                    </button>
                    <button className={ghostCls}
                      onClick={() => {
                        setInviteFriend(friend.id);
                        setTab("invites");
                      }}>
                      📩 Invite
                    </button>
                    <button className={ghostCls} disabled={busy}
                      onClick={() => {
                        if (!window.confirm(
                          `Block ${friend.name}? You two will no longer see, hear or talk to each other anywhere. They are NOT kicked off any planet or banned, and get no notification.`)) return;
                        void act("Blocked", () => godPost(
                          "v1/social/blocks",
                          { user_id: friend.id }, true));
                      }}>
                      🚫 Block (free)
                    </button>
                    <button className={ghostCls} disabled={busy}
                      onClick={() => act("Report filed", () => godPost(
                        "v1/social/report", {
                          target_type: "user", target_id: friend.id,
                          reason: "Starphone safety report from friend list",
                          severity: "medium",
                        }, true))}>
                      🛡️ Report (free)
                    </button>
                    <button className={ghostCls} disabled={busy}
                      onClick={() => act("Unfriended", () =>
                        godDelete(`v1/starphone/friends/${friend.id}`, true))}>
                      Unfriend (free)
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === "messages" && (
        <Card title="💬 Starphone messages & voice notes"
          sub="Friend-only basic text + voice-note transcript are free safety/social exceptions. Voice note = transcript envelope spoken back by browser voice; no audio upload is claimed. Links/emails/phone numbers/passwords are blocked for family safety.">
          {friends.length === 0 ? (
            <p className="text-sm text-slate-200">
              Add a friend first on the Friends tab — messages are
              friend-only, stranger messages off.
            </p>
          ) : (
            <>
              <label className="block text-xs text-slate-300">Friend
                <select value={messageFriend?.id ?? ""}
                  onChange={(e) => {
                    const friend = friends.find(
                      (f) => f.id === e.target.value) ?? null;
                    setMessageFriend(friend);
                  }}
                  className={`${inputCls} mt-1 max-w-md`}>
                  {friends.map((friend) => (
                    <option key={friend.id} value={friend.id}>
                      {friend.name}{friend.username
                        ? ` @${friend.username}` : ""}
                    </option>
                  ))}
                </select>
              </label>
              <div className="mt-3 max-h-[420px] space-y-2 overflow-y-auto rounded-2xl border border-white/10 bg-black/30 p-3"
                aria-live="polite">
                {messages.length === 0 && (
                  <p className="text-sm text-slate-400">
                    No messages yet — say hello across the Multiverse.
                  </p>
                )}
                {messages.map((message) => (
                  <div key={message.id}
                    className={`max-w-[85%] rounded-2xl p-3 text-sm ${
                      message.mine
                        ? "ml-auto bg-fuchsia-600 text-white"
                        : "bg-white/10 text-slate-100"}`}>
                    <p>{message.kind === "voice_note" ? "🎙️ " : ""}
                      {message.text}</p>
                    {message.kind === "voice_note" && (
                      <button className="mt-1 underline"
                        onClick={() => speak(message.text)}>
                        🔊 Play voice note (browser voice)
                      </button>
                    )}
                    <p className="mt-1 text-[11px] opacity-75">
                      {message.mine ? "You" : messageFriend?.name}
                      {message.created_at
                        ? ` · ${new Date(message.created_at).toLocaleString()}`
                        : ""}
                    </p>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <input value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void sendMessage("text");
                  }}
                  placeholder="Message your friend (free, friend-only)…"
                  aria-label="Message text"
                  className={`${inputCls} max-w-xl flex-1`} />
                <button disabled={busy || !draft.trim()} className={btnCls}
                  onClick={() => void sendMessage("text")}>
                  Send text (free)
                </button>
                <button disabled={busy} className={ghostCls}
                  onClick={dictateVoiceNote}>
                  🎙️ Dictate voice note
                </button>
                <button disabled={busy || !draft.trim()} className={ghostCls}
                  onClick={() => void sendMessage("voice_note")}>
                  Send as voice note (free)
                </button>
                {messageFriend && (
                  <button disabled={busy} className={ghostCls}
                    onClick={() => void startCall(messageFriend)}>
                    📞 Call instead (1 credit if accepted)
                  </button>
                )}
              </div>
            </>
          )}
        </Card>
      )}

      {tab === "calls" && (
        <Card title="📞 Voice-to-voice calls across the Multiverse"
          sub="Through your Starphone only — unless you are on the same planet, where you can meet and talk in person. WebRTC peer-to-peer audio with API-polled signaling; if browsers/NAT cannot connect, voice notes are the honest fallback (no TURN guarantee). Caller pays 1 credit (group host 2) only when the friend accepts, up to 10 minutes, shown first; declined/missed free; owner James 0.">
          {Boolean(status?.ringing.length) && (
            <div className="mb-3 grid gap-2">
              {status?.ringing.map((call) => (
                <div key={call.id} role="alert"
                  className="rounded-2xl border border-emerald-300/40 bg-emerald-500/10 p-3 text-sm text-emerald-50">
                  <b>📞 Incoming {call.group_call ? "group " : ""}call
                    from {call.other?.name ?? "a friend"}</b>
                  <p className="mt-1 text-xs">{call.cost_note}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button disabled={busy} className={btnCls}
                      onClick={() => void acceptCall(call)}>
                      ✅ Answer (you pay nothing)
                    </button>
                    <button disabled={busy} className={ghostCls}
                      onClick={async () => {
                        setActiveCall(call);
                        await act("Call declined", () => godPost(
                          `v1/starphone/calls/${call.id}/respond`,
                          { action: "decline" }, true));
                      }}>
                      Decline (free, nobody charged)
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {activeCall && (
            <div className="mb-3 rounded-2xl border border-cyan-300/30 bg-cyan-500/10 p-3 text-sm text-cyan-50">
              <b>{activeCall.group_call ? "Group call" : "Call"} with{" "}
                {activeCall.other?.name ?? "friend"} · {activeCall.status}</b>
              {callState && <p className="mt-1" role="status">{callState}</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                <button className={ghostCls}
                  onClick={() => {
                    const next = !muted;
                    setMuted(next);
                    streamRef.current?.getAudioTracks().forEach(
                      (track) => { track.enabled = !next; });
                  }}>
                  {muted ? "🔊 Unmute" : "🔇 Mute"}
                </button>
                <button disabled={busy} className={btnCls}
                  onClick={() => void endCall("end")}>
                  📴 End call
                </button>
                <button className={ghostCls}
                  onClick={() => setTab("messages")}>
                  🎙️ Voice-note fallback
                </button>
              </div>
              {activeCall.group_call && (
                <p className="mt-2 text-xs">
                  Group roster/signaling is server-backed for party{" "}
                  {activeCall.party_code || "(no code)"}; shipped
                  audio proves 1:1 WebRTC first, extra party members
                  join the roster and use party chat/voice notes
                  until multi-browser mesh proof — labelled honestly,
                  never faked as full group audio.
                </p>
              )}
            </div>
          )}
          {!activeCall && callState && (
            <p className="mb-3 text-sm text-cyan-100" role="status">
              {callState}
            </p>
          )}
          <label className="block max-w-md text-xs text-slate-300">
            Party code for group call (optional)
            <input value={groupPartyCode}
              onChange={(e) => setGroupPartyCode(e.target.value.toUpperCase())}
              placeholder="PARTY-XXXXXX" className={`${inputCls} mt-1`} />
          </label>
          {friends.length === 0 ? (
            <p className="mt-3 text-sm text-slate-200">
              Add friends first — calls are friend-only by default,
              stranger calls off, do-not-disturb respected.
            </p>
          ) : (
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {friends.map((friend) => (
                <li key={friend.id}
                  className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-200">
                  <b className="text-white">👤 {friend.name}</b>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button disabled={busy} className={btnCls}
                      onClick={() => void startCall(friend)}>
                      📞 Call — 1 credit if accepted
                    </button>
                    <button disabled={busy} className={ghostCls}
                      onClick={() => void startCall(friend, true)}>
                      👥 Group call — host 2 if accepted
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <h3 className="mt-4 font-bold text-white">Call history</h3>
          {status?.calls.length ? (
            <ul className="mt-2 space-y-1 text-sm text-slate-300">
              {status.calls.map((call) => (
                <li key={call.id}>
                  {call.direction === "outgoing" ? "↗️" : "↙️"}{" "}
                  {call.group_call ? "Group call" : "Call"} with{" "}
                  {call.other?.name ?? "friend"} · {call.status} ·
                  charged {call.credits_charged} credit(s)
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-slate-400">No calls yet.</p>
          )}
          <p className="mt-3 text-xs text-slate-400">
            {status?.transport_honesty}
          </p>
        </Card>
      )}

      {tab === "invites" && (
        <Card title="📩 Invite friends — planet, party, home galaxy, quest, mini-game, Theater"
          sub="Friend-only invites, accept/decline free. Optional boost 1 credit shown first, success-only. If the planet is new to your friend, they fly their spaceship there first to unlock it; after that they teleport via their map.">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-slate-300">Friend
              <select value={inviteFriend}
                onChange={(e) => setInviteFriend(e.target.value)}
                className={`${inputCls} mt-1`}>
                <option value="">Choose friend…</option>
                {friends.map((friend) => (
                  <option key={friend.id} value={friend.id}>
                    {friend.name}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-slate-300">Invite to
              <select value={inviteKind}
                onChange={(e) => setInviteKind(e.target.value)}
                className={`${inputCls} mt-1`}>
                <option value="planet">Planet</option>
                <option value="party">Party co-op</option>
                <option value="home_galaxy">Home galaxy</option>
                <option value="quest">Quest</option>
                <option value="minigame">Mini-game</option>
                <option value="theater">Theater watch party</option>
              </select>
            </label>
            <label className="text-xs text-slate-300">Planet id
              <input value={invitePlanet}
                onChange={(e) => setInvitePlanet(e.target.value)}
                placeholder="movie-1 / game-42 / tv-50001 / app-tool-1"
                className={`${inputCls} mt-1`} />
            </label>
            <label className="text-xs text-slate-300">Party code (if party)
              <input value={inviteParty}
                onChange={(e) => setInviteParty(e.target.value.toUpperCase())}
                placeholder="PARTY-XXXXXX" className={`${inputCls} mt-1`} />
            </label>
            <label className="text-xs text-slate-300 sm:col-span-2">
              Message (no links/emails/phone numbers)
              <input value={inviteMessage}
                onChange={(e) => setInviteMessage(e.target.value)}
                maxLength={300}
                placeholder="Come adventure with me on this planet!"
                className={`${inputCls} mt-1`} />
            </label>
          </div>
          <label className="mt-3 flex min-h-[48px] items-center gap-2 text-sm text-slate-100">
            <input type="checkbox" checked={inviteBoost}
              onChange={(e) => setInviteBoost(e.target.checked)} />
            Boosted invite — optional 1 credit shown first,
            success-only (basic invite free, owner James 0)
          </label>
          <button disabled={busy || !inviteFriend} className={btnCls}
            onClick={() => act("Invite sent", () => godPost(
              "v1/starphone/invites", {
                recipient: inviteFriend, kind: inviteKind,
                planet_id: inviteKind === "home_galaxy"
                  || inviteKind === "theater" ? "" : invitePlanet.trim(),
                party_code: inviteParty.trim(),
                message: inviteMessage, boosted: inviteBoost,
              }, true))}>
            📩 Send invite{inviteBoost ? " (boost 1 credit)" : " (free)"}
          </button>

          <h3 className="mt-4 font-bold text-white">Your invites</h3>
          {status?.invites.length ? (
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {status.invites.map((invite) => (
                <li key={invite.id}
                  className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-200">
                  <b className="text-white">
                    {invite.direction === "received" ? "📥 From" : "📤 To"}{" "}
                    {invite.other?.name ?? "friend"}
                  </b>{" "}· {invite.kind}
                  {invite.planet_id ? ` · ${invite.planet_id}` : ""}
                  {invite.party_code ? ` · ${invite.party_code}` : ""}
                  {invite.boosted ? " · ⭐ boosted" : ""} · {invite.status}
                  {invite.message && <p className="mt-1">{invite.message}</p>}
                  {invite.direction === "received"
                    && invite.status === "pending" && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button disabled={busy} className={btnCls}
                        onClick={async () => {
                          const r = await act("Invite accepted", () =>
                            godPost(`v1/starphone/invites/${invite.id}/respond`,
                                    { accept: true }, true));
                          const route = (r?.data as { route?: string } | null)?.route;
                          if (r?.live && route) {
                            setNote(`Invite accepted — opening ${route}. ` +
                              "If this planet is new to you, fly your " +
                              "spaceship there first to unlock map teleport.");
                          }
                        }}>
                        ✅ Accept (free)
                      </button>
                      <button disabled={busy} className={ghostCls}
                        onClick={() => act("Invite declined", () =>
                          godPost(`v1/starphone/invites/${invite.id}/respond`,
                                  { accept: false }, true))}>
                        Decline (free)
                      </button>
                      <Link href={invite.route} className={ghostCls}>
                        Preview destination (free)
                      </Link>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-slate-400">No invites yet.</p>
          )}
        </Card>
      )}

      {tab === "map" && status && (
        <Card title="🗺️ My personal Multiverse map — unlock & teleport"
          sub="Planet → system (moons/suns/stars) → galaxy → multiverse. Reached planets unlock here with details and teleport; fogged/new planets cannot teleport — fly your spaceship there first. Viewing map/previews free; teleport 1 credit shown first, success-only; revisits never recount allowance; owner James all unlocked/free.">
          <p className="text-sm text-slate-200">
            Unlocked: <b className="text-white">
              {status.map.owner_all_unlocked
                ? "all 1,000,153 base planets (owner)"
                : `${status.map.unlocked_count} planet(s)`}</b>
            {" "}· Tier {status.map.allowance.tier} · new-planet
            allowance remaining{" "}
            {status.map.allowance.unlimited
              ? "unlimited" : status.map.allowance.remaining}
            {" "}· resets {status.map.allowance.reset_date} ·
            layers {status.map.layers.join(" → ")}
          </p>
          <p className="mt-1 text-xs text-slate-400">{status.map.fog_note}</p>
          {status.map.friends_on_planets.length > 0 && (
            <div className="mt-3 rounded-2xl border border-emerald-300/25 bg-emerald-500/10 p-3 text-sm text-emerald-50">
              <b>Friends on planets now</b> (planet-level only, they
              opted in):
              <ul className="mt-1 space-y-1">
                {status.map.friends_on_planets.map((row) => (
                  <li key={row.friend.id}>
                    👤 {row.friend.name} on{" "}
                    <Link href={row.route} className="underline">
                      {row.planet_id}</Link> — {row.note}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <h3 className="mt-4 font-bold text-white">
            Pins — home, ship, flagships, favorites
          </h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {status.map.pins.map((pin) => (
              <div key={pin.id}
                className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-200">
                <b className="text-white">
                  {pin.kind === "home" ? "🏠" : pin.kind === "ship"
                    ? "🚀" : "⭐"} {pin.name}
                </b>
                <p className="text-xs text-slate-400">
                  {pin.unlocked
                    ? `Unlocked · teleport ${pin.teleport_cost} credit(s)`
                    : `🔒 Fogged — ${pin.lock_note || "reach it first"}`}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button disabled={busy || !pin.unlocked}
                    className={btnCls}
                    onClick={async () => {
                      const r = await act(`Teleport to ${pin.name}`,
                        () => godPost("v1/starphone/map/teleport", {
                          destination: pin.id,
                          idempotency_key: `teleport:${pin.id}:${Date.now()}`,
                        }, true));
                      const route = (r?.data as { route?: string } | null)?.route;
                      if (r?.live && route) window.location.href = route;
                    }}>
                    ✨ Teleport ({pin.teleport_cost} credit)
                  </button>
                  <Link href={pin.route} className={ghostCls}>
                    Preview (free)
                  </Link>
                </div>
              </div>
            ))}
          </div>
          <h3 className="mt-4 font-bold text-white">Unlocked planets</h3>
          <input value={mapSearch}
            onChange={(e) => setMapSearch(e.target.value)}
            placeholder="Search your unlocked planets by name/id/genre…"
            aria-label="Search unlocked planets"
            className={`${inputCls} mt-2 max-w-md`} />
          {status.map.unlocked.length === 0
            && !status.map.owner_all_unlocked ? (
            <p className="mt-2 text-sm text-slate-300">
              No planets unlocked yet. Fly your spaceship to a new
              planet on the Spaceship Flight tab — landing unlocks
              it here for teleport. Browsing/previews stay free on{" "}
              <Link href="/planets" className="underline">
                all 1,000,153 planets</Link>.
            </p>
          ) : (
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {status.map.unlocked
                .filter((planet) => !mapSearch.trim()
                  || `${planet.name} ${planet.planet_id} ${planet.genre}`
                    .toLowerCase().includes(mapSearch.trim().toLowerCase()))
                .slice(0, 60)
                .map((planet) => (
                  <li key={planet.planet_id}
                    className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-200">
                    <b className="text-white">
                      {planet.favorite ? "⭐ " : ""}{planet.name}
                    </b>{" "}· {planet.planet_id}
                    <span className="block text-xs text-slate-400">
                      {planet.class_label} · {planet.genre} · story
                      progress/checkpoints on planet page · moons/
                      suns/galaxy in celestial panel
                    </span>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button disabled={busy} className={btnCls}
                        onClick={async () => {
                          const r = await act(
                            `Teleport to ${planet.name}`, () =>
                              godPost("v1/starphone/map/teleport", {
                                destination: planet.planet_id,
                                idempotency_key:
                                  `teleport:${planet.planet_id}:${Date.now()}`,
                              }, true));
                          const route = (r?.data as { route?: string } | null)?.route;
                          if (r?.live && route) window.location.href = route;
                        }}>
                        ✨ Teleport ({planet.teleport_cost} credit)
                      </button>
                      <Link href={planet.route} className={ghostCls}>
                        Preview / journey route (free)
                      </Link>
                    </div>
                  </li>
                ))}
            </ul>
          )}
          {status.map.owner_all_unlocked && (
            <p className="mt-2 text-sm text-amber-100">
              👑 Owner map: every planet unlocked — teleport by
              planet id from search/preview, flight still available
              for the ceremony, everything 0 credits.
            </p>
          )}
          <p className="mt-3 text-xs text-slate-400">
            Journey routes: preview neighbors/kin on each planet page
            and plan cross-Multiverse routes on the{" "}
            <Link href="/network" className="underline">
              Multiverse Network</Link>. Teleport denial for locked
            planets is server-enforced — new planets must be flown to.
          </p>
        </Card>
      )}

      {tab === "flight" && (
        <Card title="🚀 Spaceship exploration — fly to NEW planets"
          sub="New/unlocked planets cannot teleport: fly your spaceship, explore the galaxy/Multiverse, scan, land, and unlock the planet on your map. Flight 1 credit + optional scan 1 credit shown first, success-only; landing counts the distinct new planet toward allowance once; owner James free/all unlocked.">
          <div className="flex flex-wrap gap-2">
            <input value={flightPlanet}
              onChange={(e) => setFlightPlanet(e.target.value)}
              placeholder="New planet id: movie-1, game-42, tv-50001, app-tool-250153…"
              aria-label="Destination planet id"
              className={`${inputCls} max-w-md flex-1`} />
            <Link href="/planets" className={ghostCls}>
              Browse 1,000,153 planets (preview free)
            </Link>
            <button disabled={busy || !flightPlanet.trim()}
              className={btnCls}
              onClick={async () => {
                setFlightDone([]);
                setDiscovery("");
                await act("Spaceship flight launched", () => godPost(
                  "v1/starphone/flight/start",
                  { planet_id: flightPlanet.trim().toLowerCase() }, true),
                  (data: { flight: Flight }) => setFlight(data.flight));
              }}>
              🚀 Launch flight — 1 credit shown first (owner free)
            </button>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            Already unlocked? The server will tell you to teleport
            through your map instead of flying. No allowance left?
            Flight cannot land/unlock until reset/upgrade — nothing
            charged. Ship/crew/hologram customization lives in{" "}
            <Link href="/ship-ai" className="underline">Ship AI</Link>;
            50 buyable ships or build-your-own cheaper, James free.
          </p>
          {flight && (
            <div className="mt-3 rounded-3xl border border-cyan-300/25 bg-cyan-500/10 p-4 text-sm text-cyan-50">
              <h3 className="font-bold text-white">
                🚀 Flying to {flight.route.destination ?? flight.planet_id}
                {" "}({flight.planet_id}) · {flight.status}
              </h3>
              <p className="mt-1">
                Ship energy {flight.route.energy_start ?? 100} ·
                route cost {flight.route.energy_cost ?? 0} energy
                (game resource, refills at docks; calm auto-route
                always finishes — accessibility first). Complete at
                least 3 flight events, scan if you like, then land
                for the unlock ceremony.
              </p>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-black/50"
                role="progressbar" aria-valuenow={flightDone.length}
                aria-valuemax={4}>
                <div className="h-full bg-cyan-300 transition-all"
                  style={{ width: `${flightDone.length / 4 * 100}%` }} />
              </div>
              <ol className="mt-3 space-y-2">
                {(flight.route.events ?? []).map((event) => (
                  <li key={event.n}
                    className="rounded-2xl border border-white/10 bg-black/30 p-3">
                    <b className="text-white">
                      {flightDone.includes(event.n) ? "✅" : "✨"}{" "}
                      Event {event.n}: {event.kind}
                    </b>{" "}· {event.energy} energy
                    <p className="mt-1">{event.prompt}</p>
                    <button disabled={flightDone.includes(event.n)}
                      className={`${ghostCls} mt-2`}
                      onClick={() => setFlightDone((done) =>
                        [...done, event.n])}>
                      {flightDone.includes(event.n)
                        ? "Completed" : "Complete event (touch/keyboard/voice-friendly)"}
                    </button>
                  </li>
                ))}
              </ol>
              {discovery && (
                <p className="mt-3 rounded-2xl bg-black/30 p-3"
                  role="status">🔭 {discovery}</p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <button disabled={busy || flight.status !== "flying"}
                  className={ghostCls}
                  onClick={async () => {
                    const r = await act("Exploration scan", () =>
                      godPost(`v1/starphone/flight/${flight.id}/scan`,
                              {}, true));
                    const found = (r?.data as {
                      discovery?: { name: string; genre: string;
                        setting: string; moons: number; suns: number;
                        galaxy_note: string; story_hook: string };
                      flight?: Flight } | null);
                    if (found?.flight) setFlight(found.flight);
                    if (found?.discovery) {
                      setDiscovery(
                        `${found.discovery.name} · ${found.discovery.genre} · ` +
                        `${found.discovery.setting} · ${found.discovery.moons} moon(s), ` +
                        `${found.discovery.suns} sun(s). ` +
                        `${found.discovery.galaxy_note} ` +
                        found.discovery.story_hook);
                    }
                  }}>
                  🔭 Scan planet — 1 credit once/flight (owner free)
                </button>
                <button disabled={busy || flight.status !== "flying"
                    || flightDone.length < 3}
                  className={btnCls}
                  onClick={async () => {
                    const r = await act("Landing + map unlock", () =>
                      godPost(`v1/starphone/flight/${flight.id}/complete`,
                        { events_completed: flightDone.length }, true));
                    const data = r?.data as { route?: string;
                      flight?: Flight } | null;
                    if (data?.flight) setFlight(data.flight);
                    if (r?.live && data?.route) {
                      setNote("✨ Planet unlocked on your map — " +
                        "teleport back next time instead of flying. " +
                        `Opening ${data.route}…`);
                      window.setTimeout(() => {
                        window.location.href = data.route as string;
                      }, 1200);
                    }
                  }}>
                  🛬 Land & unlock on my map
                  {flightDone.length < 3
                    ? ` (finish ${3 - flightDone.length} more event(s))`
                    : ""}
                </button>
                <button disabled={busy || flight.status !== "flying"}
                  className={ghostCls}
                  onClick={async () => {
                    await act("Flight abandoned", () => godPost(
                      `v1/starphone/flight/${flight.id}/abandon`,
                      {}, true),
                      (data: { flight: Flight }) => setFlight(data.flight));
                  }}>
                  Abandon flight (planet stays fogged)
                </button>
              </div>
              <p className="mt-2 text-xs text-cyan-100/80">
                Anti-cheat honesty: server validates destination,
                allowance, credits and unlock state; flight-event
                completion is client attestation with a calm
                accessibility auto-route, not cryptographic proof.
                Direct planet previews stay free; teleport/flight
                unlock rules are enforced here on the map.
              </p>
            </div>
          )}
        </Card>
      )}

      {tab === "party" && (
        <Card title="🎮 Party co-op — quests & mini-games together"
          sub="Form a party here or on the planet page, invite friends by Starphone, meet on the same planet, shared objectives/roles/health-mana/revive, individual anti-farm rewards. Host 2 credits, entry per player shown first success-only, joining free, owner James 0.">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
              <h3 className="font-bold text-white">Host a party</h3>
              <label className="mt-2 block text-xs text-slate-300">
                Planet id
                <input value={partyPlanet}
                  onChange={(e) => setPartyPlanet(e.target.value)}
                  className={`${inputCls} mt-1`} />
              </label>
              <label className="mt-2 block text-xs text-slate-300">
                Activity
                <select value={partyKind}
                  onChange={(e) => setPartyKind(e.target.value)}
                  className={`${inputCls} mt-1`}>
                  <option value="quest">Quest / side quest</option>
                  <option value="story">Story chapter</option>
                  <option value="minigame">Mini-game co-op/versus</option>
                  <option value="boss">Boss / guardian</option>
                  <option value="theater">Theater watch party</option>
                  <option value="adventure">Free adventure</option>
                </select>
              </label>
              <button disabled={busy} className={`${btnCls} mt-3 w-full`}
                onClick={() => act("Party hosted", () => godPost(
                  "v1/starphone/party", {
                    planet_id: partyPlanet.trim().toLowerCase(),
                    activity_kind: partyKind,
                    activity_ref: partyPlanet.trim().toLowerCase(),
                    title: `Co-op ${partyKind} on ${partyPlanet}`,
                  }, true))}>
                Host — 2 credits shown first (owner free)
              </button>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
              <h3 className="font-bold text-white">Join a party</h3>
              <label className="mt-2 block text-xs text-slate-300">
                Party code
                <input value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="PARTY-XXXXXX"
                  className={`${inputCls} mt-1`} />
              </label>
              <button disabled={busy || !joinCode.trim()}
                className={`${btnCls} mt-3 w-full`}
                onClick={() => act("Joined party", () => godPost(
                  "v1/starphone/party/join",
                  { code: joinCode.trim() }, true))}>
                Join (free social)
              </button>
              <p className="mt-2 text-xs text-slate-400">
                Same-planet rule: party activity is pinned to one
                planet — meet in its scene/presence, talk in person
                or proximity chat; cross-planet voice via Starphone
                call/group call. Theater parties open Magic Theater
                Planet watch parties.
              </p>
            </div>
          </div>
          {status?.parties.length ? (
            <div className="mt-4 grid gap-3">
              {status.parties.map((party) => (
                <PartyCard key={party.code} party={party} busy={busy}
                  act={act} setTab={setTab}
                  setGroupPartyCode={setGroupPartyCode} />
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-400">
              No active party yet — host one, join with a code, or
              accept a friend&apos;s party invite.
            </p>
          )}
        </Card>
      )}

      {tab === "settings" && status && (
        <Card title="🛡️ Starphone safety & privacy"
          sub="Family safety first: friend-only default, stranger calls off, do-not-disturb, block/report free, no real phone numbers or contacts scraping, location sharing opt-in planet-level only — never exact real location.">
          <div className="grid gap-3">
            {([
              ["do_not_disturb", "🌙 Do-not-disturb",
               "Calls do not ring; friends can still leave messages/invites."],
              ["friend_only", "👥 Friend-only calls/messages/invites",
               "Recommended. Turning this off is explicit; stranger calls stay off unless you also enable them."],
              ["stranger_calls", "📞 Allow stranger calls",
               "Off by default. Only works if friend-only is off. Minor/family safety: keep off."],
            ] as const).map(([key, label, help]) => (
              <label key={key}
                className="flex min-h-[52px] items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-100">
                <input type="checkbox"
                  checked={Boolean(status.settings[key])}
                  disabled={key === "stranger_calls"
                    && status.settings.friend_only}
                  onChange={(e) => act("Safety settings saved", () =>
                    godPost("v1/starphone/settings",
                            { [key]: e.target.checked }, true))}
                  className="mt-1 h-6 w-6" />
                <span><b className="text-white">{label}</b>
                  <span className="block text-xs text-slate-300">
                    {help}
                    {key === "stranger_calls"
                      && status.settings.friend_only
                      ? " (Locked off while friend-only is on.)" : ""}
                  </span>
                </span>
              </label>
            ))}
            <label className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-100">
              <b className="text-white">📍 Location sharing with friends</b>
              <span className="block text-xs text-slate-300">
                Planet-level only, only while your presence heartbeat
                is fresh and visible. Never exact real location,
                never your account location field.
              </span>
              <select value={status.settings.location_sharing}
                onChange={(e) => act("Location sharing saved", () =>
                  godPost("v1/starphone/settings",
                          { location_sharing: e.target.value }, true))}
                className={`${inputCls} mt-2 max-w-md`}>
                <option value="off">Off (default)</option>
                <option value="planet">
                  Planet-level with accepted friends only
                </option>
              </select>
            </label>
          </div>
          <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-200">
            <h3 className="font-bold text-white">Credits & free exceptions</h3>
            <p className="mt-1">
              Teleport 1 · spaceship flight to new planet 1 · scan 1 ·
              accepted call 1 (group host 2) up to 10 minutes ·
              optional invite boost 1 · party host 2 · party
              quest/mini-game entry 1, boss 2 — all shown first,
              charged only on success, idempotent, insufficient
              opens the Credit Pack Store above, locked accounts
              blocked from paid actions. Owner James 0/unlimited/
              all unlocked.
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
              {status.free_exceptions.map((item) => (
                <li key={item}>Free: {item}</li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-slate-300">{status.safety}</p>
            <p className="mt-1 text-xs text-slate-300">
              {status.transport_honesty}
            </p>
            <p className="mt-2 text-xs text-slate-400">
              Voice commands: “call [friend]”, “open my map”,
              “teleport to [unlocked planet]”, “fly to a new
              planet”, “open Starphone” — consequential actions
              always confirm on screen with cost shown; voice never
              buys/pays/withdraws. Full rules in the{" "}
              <Link href="/manual" className="underline">
                Summon Manual</Link>.
            </p>
          </div>
        </Card>
      )}

      {!status && (
        <Card title="📱 Starphone">
          <p className="text-sm text-slate-200" role="status">
            Loading your Starphone… If this stays here, sign in and
            retry — friends/calls/map/flight/party are account state,
            never faked locally.
          </p>
          <Link href="/sign-in" className={`${btnCls} mt-3 inline-flex items-center`}>
            Sign in
          </Link>
        </Card>
      )}
    </main>
  );
}

function PartyCard({
  party, busy, act, setTab, setGroupPartyCode,
}: {
  party: Party; busy: boolean;
  act: (label: string,
        run: () => Promise<{ live: boolean; data: unknown;
          error?: string | null }>) => Promise<unknown>;
  setTab: (tab: Tab) => void;
  setGroupPartyCode: (code: string) => void;
}) {
  return (
    <article className="rounded-2xl border border-emerald-300/25 bg-emerald-500/10 p-4 text-sm text-slate-100">
      <h3 className="font-bold text-white">
        {party.title} · code {party.code} · {party.activity_kind} ·{" "}
        {party.status}
      </h3>
      <p className="mt-1">
        🎯 {party.state.objective ?? "Shared adventure"} Progress{" "}
        {party.state.progress ?? 0}/{party.state.goal ?? 3} ·
        checkpoint {party.state.checkpoint ?? "party-start"} · planet{" "}
        <Link href={party.route} className="underline">
          {party.planet_id || "party planet"}</Link>
      </p>
      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {party.members.map((member) => (
          <li key={member.user?.id ?? member.role}
            className="rounded-2xl border border-white/10 bg-black/30 p-3">
            <b className="text-white">👤 {member.user?.name ?? "Explorer"}</b>
            {" "}· {member.role} · {member.status}
            <span className="block text-xs">
              ❤️ Health {member.health} · 🔮 Mana {member.mana}
            </span>
            {member.user && member.status === "down" && (
              <button disabled={busy} className={`${ghostCls} mt-2`}
                onClick={() => act("Revive", () => godPost(
                  `v1/starphone/party/${party.code}/action`,
                  { action: "revive",
                    target_user_id: member.user?.id }, true))}>
                💚 Revive / help (included)
              </button>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <button disabled={busy} className={btnCls}
          onClick={() => act("Co-op started", () => godPost(
            `v1/starphone/party/${party.code}/start`, {}, true))}>
          ▶️ Start — my entry shown first
          ({party.activity_kind === "boss" ? "2" : "1"} credit, owner free)
        </button>
        <button disabled={busy} className={ghostCls}
          onClick={() => act("Objective", () => godPost(
            `v1/starphone/party/${party.code}/action`,
            { action: "objective" }, true))}>
          ✅ Shared objective
        </button>
        <button disabled={busy} className={ghostCls}
          onClick={() => act("Complete + reward", () => godPost(
            `v1/starphone/party/${party.code}/action`,
            { action: "complete" }, true))}>
          🏆 Finish + my individual reward
        </button>
        <button disabled={busy} className={ghostCls}
          onClick={() => act("Vitals", () => godPost(
            `v1/starphone/party/${party.code}/vitals`,
            { health: 100, mana: 50 }, true))}>
          ❤️ Checkpoint rest
        </button>
        <button className={ghostCls}
          onClick={() => {
            setGroupPartyCode(party.code);
            setTab("calls");
          }}>
          📱 Party voice via Starphone
        </button>
        <Link href={party.route} className={ghostCls}>
          🪐 Go to planet (meet in person)
        </Link>
        {party.activity_kind === "theater" && (
          <Link href="/magic-theater-planet" className={ghostCls}>
            🎬 Theater watch party
          </Link>
        )}
      </div>
      <p className="mt-2 text-xs text-slate-300">{party.note}</p>
    </article>
  );
}
