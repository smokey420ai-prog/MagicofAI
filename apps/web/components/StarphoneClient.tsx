"use client";
/* Starphone client (v39 Reliability Core): avatar phone —
 * friends, invites, text/voice-note messages, voice-to-voice
 * WebRTC calls across the Multiverse, group mesh calls (cap 4
 * people), personal map unlock/teleport, spaceship flight to NEW
 * planets, same-planet party co-op, DND/friend-only/location
 * safety.
 * Reliability: append-only signal log polled with a seq cursor
 * (dedupe + ordered apply), per-peer ICE candidate buffering
 * until remoteDescription is set, ICE restart with max 3
 * attempts + exponential backoff, per-peer audio elements.
 * Charge-on-connect: caller 1 / group host 2 credits finalize
 * ONLY when voice connects (POST .../connected, 10-minute cap
 * countdown from expires_at, auto-end at cap); declined/missed/
 * failed-before-connect are never charged, and a failure inside
 * the grace window is reported via POST .../failed for
 * auto-reverse. Owner James 0/unlimited/all unlocked.
 * Honest limits: API-polled signaling (not a socket), STUN-only
 * peer-to-peer audio with no TURN guarantee — voice notes are
 * the labelled fallback when browsers/NAT cannot connect.
 * QR: generated locally on-device by a lazy-loaded encoder
 * (lib/qrCode.ts); invite links are never sent to a third-party
 * QR service. No real phone numbers/contacts scraping; location
 * planet-level opt-in only. */
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import CreditPackStore from "@/components/CreditPackStore";
import { godDelete, godGet, godPost } from "@/lib/god";
import {
  CandidateBuffer, MAX_GROUP_PEOPLE, MAX_ICE_RESTARTS,
  SignalSequencer, canAddPeer, chargeCopy, formatCountdown,
  isPolite, normalizeSignal, pollDelay, restartDelay,
  type SignalRow,
} from "@/lib/starphoneRtc";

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
  /* v39: charge finalizes on connect; expires_at starts the
   * 10-minute countdown. Participants may be ids or people. */
  expires_at?: string | null;
  participants?: (string | Person)[];
  host_id?: string; caller_id?: string;
}
interface RosterEntry { id: string; name: string; state: string }
interface PeerEntry {
  pc: RTCPeerConnection; name: string; initiator: boolean;
  restartAttempts: number; restartTimer: number | null;
  disconnectTimer: number | null; connectTimer: number | null;
  everConnected: boolean;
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
  const [roster, setRoster] = useState<RosterEntry[]>([]);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const [qr, setQr] = useState<{ d: string; viewBox: string } | null>(
    null);
  const [qrNote, setQrNote] = useState("");
  /* v39 mesh state: one RTCPeerConnection per remote person
   * (cap MAX_GROUP_PEOPLE people total incl. me). Refs, not
   * state, because signaling applies outside React renders;
   * roster state is the rendered snapshot. */
  const peersRef = useRef<Map<string, PeerEntry>>(new Map());
  const streamRef = useRef<MediaStream | null>(null);
  const audioBoxRef = useRef<HTMLDivElement | null>(null);
  const sequencerRef = useRef(new SignalSequencer());
  const candidateBufferRef = useRef(
    new CandidateBuffer<RTCIceCandidateInit>());
  const pollTimerRef = useRef<number | null>(null);
  const pollFailuresRef = useRef(0);
  const pollTickRef = useRef(0);
  const callIdRef = useRef<string | null>(null);
  const groupCallRef = useRef(false);
  const connectedPostedRef = useRef(false);
  const everConnectedRef = useRef(false);
  const failedPostedRef = useRef(false);
  const myIdRef = useRef("");
  const isPayerRef = useRef(false);
  const capEndedRef = useRef(false);
  const peerNamesRef = useRef<Map<string, string>>(new Map());

  const load = useCallback(async () => {
    const r = await godGet<StatusShape>("v1/starphone/status", true);
    if (r.live && r.data) {
      setStatus(r.data);
      myIdRef.current = r.data.me?.id ?? myIdRef.current;
      r.data.friends.forEach((f) =>
        peerNamesRef.current.set(f.id, f.name));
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

  /* ---------- WebRTC transport (v39 reliability core) ----------
   * Append-only signals polled by seq cursor; candidate buffer
   * per peer; ICE restart (max 3, backoff); group mesh cap 4
   * (existing members offer to the newcomer on their join
   * signal — the append-only log guarantees that signal is
   * delivered to anyone polling, so no offer is lost to a race);
   * charge finalizes only on connect. STUN only, no TURN
   * guarantee; voice notes are the honest fallback. */
  function nameFor(peerId: string): string {
    return peerNamesRef.current.get(peerId) ?? "friend";
  }

  function syncRoster() {
    const meState = Array.from(peersRef.current.values())
      .some((e) => e.everConnected) ? "connected" : "in call";
    setRoster([
      { id: myIdRef.current || "me",
        name: status?.me?.name ?? "You", state: meState },
      ...Array.from(peersRef.current.entries()).map(([id, entry]) => ({
        id, name: entry.name,
        state: entry.pc.iceConnectionState === "connected"
            || entry.pc.iceConnectionState === "completed"
          ? "connected"
          : entry.pc.iceConnectionState === "disconnected"
              || entry.pc.iceConnectionState === "failed"
            ? "reconnecting" : "connecting",
      })),
    ]);
  }

  async function sendSignal(kind: string, payload: unknown,
                            recipientId?: string) {
    const callId = callIdRef.current;
    if (!callId) return;
    await godPost(`v1/starphone/calls/${callId}/signal`, {
      kind, payload,
      ...(recipientId ? { recipient_id: recipientId } : {}),
    }, true).catch(() => null);
  }

  async function ensureStream(): Promise<MediaStream> {
    if (streamRef.current?.getAudioTracks()
        .some((t) => t.readyState === "live")) {
      return streamRef.current;
    }
    const stream = await navigator.mediaDevices.getUserMedia(
      { audio: true, video: false });
    stream.getAudioTracks().forEach((t) => { t.enabled = !muted; });
    streamRef.current = stream;
    return stream;
  }

  function peerAudio(peerId: string): HTMLAudioElement | null {
    const box = audioBoxRef.current;
    if (!box) return null;
    let el = box.querySelector<HTMLAudioElement>(
      `audio[data-peer="${CSS.escape(peerId)}"]`);
    if (!el) {
      el = document.createElement("audio");
      el.dataset.peer = peerId;
      el.autoplay = true;
      el.setAttribute("playsinline", "");
      el.setAttribute("aria-label",
        `Starphone call audio from ${nameFor(peerId)}`);
      box.appendChild(el);
    }
    return el;
  }

  function removePeer(peerId: string) {
    const entry = peersRef.current.get(peerId);
    if (!entry) return;
    if (entry.restartTimer) window.clearTimeout(entry.restartTimer);
    if (entry.disconnectTimer) {
      window.clearTimeout(entry.disconnectTimer);
    }
    if (entry.connectTimer) window.clearTimeout(entry.connectTimer);
    entry.pc.close();
    peersRef.current.delete(peerId);
    candidateBufferRef.current.clear(peerId);
    audioBoxRef.current?.querySelector(
      `audio[data-peer="${CSS.escape(peerId)}"]`)?.remove();
    syncRoster();
  }

  function cleanupCall(notify = true) {
    if (pollTimerRef.current) window.clearTimeout(pollTimerRef.current);
    pollTimerRef.current = null;
    callIdRef.current = null;
    Array.from(peersRef.current.keys()).forEach((id) => removePeer(id));
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    sequencerRef.current.reset();
    candidateBufferRef.current.clearAll();
    connectedPostedRef.current = false;
    everConnectedRef.current = false;
    failedPostedRef.current = false;
    capEndedRef.current = false;
    pollFailuresRef.current = 0;
    pollTickRef.current = 0;
    setRoster([]);
    setExpiresAt(null);
    setRemainingMs(null);
    if (notify) {
      setActiveCall(null);
      setCallState("");
      setMuted(false);
    }
  }

  async function reportFailed(reason: string) {
    const callId = callIdRef.current;
    if (!callId || failedPostedRef.current) return;
    failedPostedRef.current = true;
    const wasConnected = everConnectedRef.current;
    await godPost(`v1/starphone/calls/${callId}/failed`,
      { reason }, true).catch(() => null);
    setCallState(wasConnected
      ? "⚠️ Voice connection failed and could not reconnect. " +
        "The failure was reported to the server: a charge that " +
        "finalized inside the grace window auto-reverses; check " +
        "call history for the final credit state. Voice notes " +
        "below are the honest fallback (no TURN guarantee)."
      : "⚠️ Voice could not connect between these browsers/" +
        "networks (no TURN guarantee), so the call was reported " +
        "failed before connecting — nothing was charged. " +
        "Declined/missed/failed-before-connect calls are always " +
        "free. Honest fallback: send a voice note below.");
  }

  async function maybePostConnected() {
    const callId = callIdRef.current;
    if (!callId || connectedPostedRef.current) return;
    connectedPostedRef.current = true;
    const r = await godPost<{
      expires_at?: string; call?: CallRow;
    }>(`v1/starphone/calls/${callId}/connected`, {}, true)
      .catch(() => null);
    const expires = r?.data?.expires_at ?? r?.data?.call?.expires_at;
    if (expires) setExpiresAt(expires);
    if (r?.live) {
      setCallState(isPayerRef.current
        ? `🔊 Connected voice-to-voice — charge finalized now ` +
          `(${groupCallRef.current ? 2 : 1} credit(s), up to ` +
          "10 minutes; owner James 0). Ringing/declined/missed " +
          "would have been free."
        : "🔊 Connected voice-to-voice — you pay nothing to " +
          "answer/join; the caller/group host charge finalized " +
          "on connect (up to 10 minutes).");
    } else {
      setCallState("🔊 Connected voice-to-voice. The server " +
        "charge confirmation did not return, so no charge is " +
        "claimed here — check call history for the final credit " +
        "state. Failed-before-connect calls are never charged.");
    }
  }

  function finalPeerFailure(peerId: string) {
    const name = nameFor(peerId);
    removePeer(peerId);
    if (peersRef.current.size > 0) {
      setCallState(`⚠️ Lost connection to ${name} after ` +
        `${MAX_ICE_RESTARTS} reconnect attempts; the rest of ` +
        "the group call continues. No extra charge for the drop.");
      return;
    }
    void reportFailed("ice_failed_after_restarts").then(() => {
      cleanupCall(false);
      setActiveCall(null);
      void load();
    });
  }

  function scheduleRestart(peerId: string) {
    const entry = peersRef.current.get(peerId);
    if (!entry || entry.restartTimer) return;
    const attempt = entry.restartAttempts + 1;
    const delay = restartDelay(attempt);
    if (delay === null) {
      finalPeerFailure(peerId);
      return;
    }
    entry.restartAttempts = attempt;
    setCallState(`🔄 Reconnecting to ${entry.name}… attempt ` +
      `${attempt} of ${MAX_ICE_RESTARTS}. If voice never ` +
      "reconnects, the call is reported failed — uncharged if " +
      "it never connected, auto-reversed inside the grace " +
      "window if it had just connected.");
    syncRoster();
    entry.restartTimer = window.setTimeout(() => {
      entry.restartTimer = null;
      if (!peersRef.current.has(peerId)) return;
      if (entry.initiator) void doRestart(peerId);
      else void sendSignal("ice-restart-request", {}, peerId);
      /* Watchdog: ICE may stay "failed" with no further state
       * event; keep the attempt budget moving until connected
       * or exhausted (then finalPeerFailure reports failed). */
      entry.restartTimer = window.setTimeout(() => {
        entry.restartTimer = null;
        const state = entry.pc.iceConnectionState;
        if (peersRef.current.has(peerId)
            && state !== "connected" && state !== "completed") {
          scheduleRestart(peerId);
        }
      }, 8000);
    }, delay);
  }

  async function doRestart(peerId: string) {
    const entry = peersRef.current.get(peerId);
    if (!entry) return;
    try {
      entry.pc.restartIce();
      const offer = await entry.pc.createOffer({ iceRestart: true });
      await entry.pc.setLocalDescription(offer);
      await sendSignal("ice-restart", offer, peerId);
    } catch {
      if (entry.restartTimer) {
        window.clearTimeout(entry.restartTimer);
        entry.restartTimer = null;
      }
      scheduleRestart(peerId);
    }
  }

  /* After negotiation starts (remote description set), a peer
   * that never reaches ICE connected must not hang forever:
   * feed it into the same restart budget, ending in an honest
   * failed-before-connect report (never charged). Ringing
   * before any answer is not timed here — that is the server
   * missed-call path. */
  function armConnectWatchdog(peerId: string, entry: PeerEntry) {
    if (entry.everConnected || entry.connectTimer) return;
    entry.connectTimer = window.setTimeout(() => {
      entry.connectTimer = null;
      if (peersRef.current.has(peerId) && !entry.everConnected) {
        scheduleRestart(peerId);
      }
    }, 20000);
  }

  function createPeer(peerId: string,
                      initiator: boolean): PeerEntry | null {
    const existing = peersRef.current.get(peerId);
    if (existing) return existing;
    if (!canAddPeer(peersRef.current.size + 1)) {
      setCallState(`👥 Group call is full (${MAX_GROUP_PEOPLE} ` +
        "people max) — extra joins are refused, nobody extra " +
        "is charged.");
      return null;
    }
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.cloudflare.com:3478" }],
    });
    const entry: PeerEntry = {
      pc, name: nameFor(peerId), initiator, restartAttempts: 0,
      restartTimer: null, disconnectTimer: null,
      connectTimer: null, everConnected: false,
    };
    peersRef.current.set(peerId, entry);
    const stream = streamRef.current;
    stream?.getTracks().forEach((track) => pc.addTrack(track, stream));
    pc.ontrack = (event) => {
      const el = peerAudio(peerId);
      if (el && event.streams[0]) {
        el.srcObject = event.streams[0];
        void el.play().catch(() => undefined);
      }
    };
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        void sendSignal("ice", event.candidate.toJSON(), peerId);
      }
    };
    pc.oniceconnectionstatechange = () => {
      const state = pc.iceConnectionState;
      if (state === "connected" || state === "completed") {
        if (entry.disconnectTimer) {
          window.clearTimeout(entry.disconnectTimer);
          entry.disconnectTimer = null;
        }
        entry.restartAttempts = 0;
        if (entry.connectTimer) {
          window.clearTimeout(entry.connectTimer);
          entry.connectTimer = null;
        }
        if (entry.restartTimer) {
          window.clearTimeout(entry.restartTimer);
          entry.restartTimer = null;
        }
        entry.everConnected = true;
        everConnectedRef.current = true;
        void maybePostConnected();
      } else if (state === "disconnected") {
        /* Often transient: give it a grace window, then restart. */
        if (!entry.disconnectTimer) {
          entry.disconnectTimer = window.setTimeout(() => {
            entry.disconnectTimer = null;
            if (pc.iceConnectionState === "disconnected"
                || pc.iceConnectionState === "failed") {
              scheduleRestart(peerId);
            }
          }, 4000);
        }
        setCallState(`🔄 Connection to ${entry.name} hiccuped — ` +
          "trying to reconnect automatically…");
      } else if (state === "failed") {
        scheduleRestart(peerId);
      }
      syncRoster();
    };
    syncRoster();
    return entry;
  }

  async function flushCandidates(peerId: string, entry: PeerEntry) {
    for (const candidate
        of candidateBufferRef.current.markReady(peerId)) {
      await entry.pc.addIceCandidate(candidate)
        .catch(() => undefined);
    }
  }

  async function offerTo(peerId: string) {
    const entry = createPeer(peerId, true);
    if (!entry) return;
    entry.initiator = true;
    const offer = await entry.pc.createOffer();
    await entry.pc.setLocalDescription(offer);
    await sendSignal("offer", offer, peerId);
  }

  async function applySignal(row: SignalRow) {
    if (row.sender_id === myIdRef.current) return;
    if (row.recipient_id && row.recipient_id !== myIdRef.current) {
      return;
    }
    const peerId = row.sender_id;
    try {
      if (row.kind === "join") {
        const payload = row.payload as { name?: string } | null;
        if (payload?.name) {
          peerNamesRef.current.set(peerId, payload.name);
        }
        if (groupCallRef.current && !peersRef.current.has(peerId)) {
          setCallState(`👥 ${nameFor(peerId)} joined the group ` +
            `call (max ${MAX_GROUP_PEOPLE}) — connecting voice…`);
          await offerTo(peerId);
        }
      } else if (row.kind === "offer" || row.kind === "ice-restart") {
        const entry = createPeer(peerId, false);
        if (!entry) return;
        if (entry.pc.signalingState === "have-local-offer") {
          /* Offer glare: impolite side keeps its offer, polite
           * side rolls back and answers. */
          if (!isPolite(myIdRef.current, peerId)) return;
          await entry.pc.setLocalDescription(
            { type: "rollback" } as RTCSessionDescriptionInit);
        }
        entry.initiator = false;
        await entry.pc.setRemoteDescription(
          row.payload as RTCSessionDescriptionInit);
        await flushCandidates(peerId, entry);
        armConnectWatchdog(peerId, entry);
        const answer = await entry.pc.createAnswer();
        await entry.pc.setLocalDescription(answer);
        await sendSignal("answer", answer, peerId);
      } else if (row.kind === "answer") {
        const entry = peersRef.current.get(peerId);
        if (!entry || entry.pc.signalingState === "stable") return;
        await entry.pc.setRemoteDescription(
          row.payload as RTCSessionDescriptionInit);
        await flushCandidates(peerId, entry);
        armConnectWatchdog(peerId, entry);
      } else if (row.kind === "ice") {
        const entry = createPeer(peerId, false);
        if (!entry) return;
        const candidate = row.payload as RTCIceCandidateInit;
        if (candidateBufferRef.current.push(peerId, candidate)
            === "apply") {
          await entry.pc.addIceCandidate(candidate)
            .catch(() => undefined);
        }
        /* else queued until setRemoteDescription flushes it */
      } else if (row.kind === "ice-restart-request") {
        const entry = peersRef.current.get(peerId);
        if (entry?.initiator) scheduleRestart(peerId);
      } else if (row.kind === "bye" || row.kind === "leave") {
        const name = nameFor(peerId);
        removePeer(peerId);
        if (peersRef.current.size === 0) {
          setCallState(groupCallRef.current
            ? `${name} left — group call ended. Charge rule: ` +
              "only a connected call was charged; declined/" +
              "missed/failed-before-connect are free."
            : `Call ended by ${name}. ` +
              (everConnectedRef.current
                ? "Voice had connected, so the connected-call " +
                  "charge stands (see history)."
                : "Voice never connected — nothing was charged."));
          cleanupCall(false);
          setActiveCall(null);
          void load();
        } else {
          setCallState(`${name} left the group call; ` +
            `${peersRef.current.size + 1} people remain ` +
            `(max ${MAX_GROUP_PEOPLE}).`);
        }
      }
    } catch {
      setCallState("⚠️ Call signaling hit a browser/network " +
        "limit. Voice notes below are the honest fallback; a " +
        "call that never connects is never charged.");
    }
  }

  function pollLoop(callId: string) {
    if (pollTimerRef.current) window.clearTimeout(pollTimerRef.current);
    const tick = async () => {
      if (callIdRef.current !== callId) return;
      let ok = true;
      const since = sequencerRef.current.lastSeen;
      const r = await godGet<{
        signals?: unknown[]; next_since?: number;
      }>(`v1/starphone/calls/${callId}/signals?since=${since}`,
        true).catch(() => null);
      if (callIdRef.current !== callId) return;
      if (r?.live && r.data) {
        const rows = (r.data.signals ?? [])
          .map(normalizeSignal)
          .filter((row): row is SignalRow => row !== null);
        /* Ordered apply: sequencer dedupes + sorts by seq. */
        for (const row of sequencerRef.current.accept(rows)) {
          if (callIdRef.current !== callId) return;
          await applySignal(row);
        }
      } else {
        ok = false;
      }
      /* Call-row backstop every 3rd tick: terminal status,
       * roster names, expires_at. Signaling above is primary;
       * a missing detail endpoint never breaks the call. */
      pollTickRef.current += 1;
      if (callIdRef.current === callId
          && pollTickRef.current % 3 === 0) {
        const d = await godGet<{ call: CallRow }>(
          `v1/starphone/calls/${callId}`, true).catch(() => null);
        if (callIdRef.current === callId && d?.live && d.data?.call) {
          const call = d.data.call;
          setActiveCall(call);
          if (call.expires_at) setExpiresAt(call.expires_at);
          (call.participants ?? []).forEach((person) => {
            if (typeof person !== "string") {
              peerNamesRef.current.set(person.id, person.name);
            }
          });
          if (["declined", "ended", "missed", "failed"]
              .includes(call.status)) {
            const charged = call.credits_charged > 0;
            setCallState(`Call ${call.status}. ` + (charged
              ? `Voice had connected; ${call.credits_charged} ` +
                "credit(s) were charged on connect."
              : "Nothing was charged — declined/missed/failed-" +
                "before-connect calls are always free."));
            cleanupCall(false);
            setActiveCall(null);
            void load();
            return;
          }
        }
      }
      if (callIdRef.current !== callId) return;
      pollFailuresRef.current = ok ? 0 : pollFailuresRef.current + 1;
      pollTimerRef.current = window.setTimeout(
        () => void tick(), pollDelay(pollFailuresRef.current));
    };
    pollTimerRef.current = window.setTimeout(() => void tick(), 300);
  }

  function beginSession(call: CallRow, group: boolean,
                        payer: boolean) {
    cleanupCall(false);
    callIdRef.current = call.id;
    groupCallRef.current = group;
    isPayerRef.current = payer;
    if (call.other) {
      peerNamesRef.current.set(call.other.id, call.other.name);
    }
    if (call.expires_at) setExpiresAt(call.expires_at);
    setActiveCall(call);
    syncRoster();
  }

  function participantIds(call: CallRow | null,
                          extra: unknown): string[] {
    const ids = new Set<string>();
    const collect = (list: unknown) => {
      if (!Array.isArray(list)) return;
      list.forEach((person) => {
        if (typeof person === "string") ids.add(person);
        else if (person && typeof person === "object") {
          const row = person as Person;
          if (row.id) {
            ids.add(row.id);
            if (row.name) peerNamesRef.current.set(row.id, row.name);
          }
        }
      });
    };
    collect(call?.participants);
    const data = extra as {
      participants?: unknown; roster?: unknown; call?: CallRow;
    } | null;
    collect(data?.participants);
    collect(data?.roster);
    collect(data?.call?.participants);
    ids.delete(myIdRef.current);
    return Array.from(ids).slice(0, MAX_GROUP_PEOPLE - 1);
  }

  async function startCall(friend: Person, group = false) {
    setTab("calls");
    peerNamesRef.current.set(friend.id, friend.name);
    const r = await act(group ? "Group call ringing" : "Call ringing",
      () => godPost("v1/starphone/calls", {
        callee: friend.id, group_call: group,
        party_code: group ? groupPartyCode : "",
      }, true));
    const call = (r?.data as { call?: CallRow } | null)?.call;
    if (!r?.live || !call) return;
    beginSession(call, group, true);
    setCallState(group
      ? `👥 Group call ringing ${friend.name} and your party… ` +
        `Up to ${MAX_GROUP_PEOPLE} people can join; you (host) ` +
        "pay 2 credits only when voice actually connects (up " +
        "to 10 minutes, owner James 0). Declined/missed/failed-" +
        "before-connect: nobody is charged."
      : `📞 Ringing ${friend.name}… Ringing is free; you pay ` +
        "1 credit only when voice actually connects (up to 10 " +
        "minutes, owner James 0). Declined/missed/failed-" +
        "before-connect: nothing is charged.");
    try {
      await ensureStream();
    } catch {
      await reportFailed("microphone_unavailable");
      setCallState("🎙️ Microphone/WebRTC unavailable in this " +
        "browser, so voice cannot connect here — the call was " +
        "reported failed before connecting and nothing was " +
        "charged. Send a voice note instead (honest fallback).");
      cleanupCall(false);
      setActiveCall(null);
      return;
    }
    pollLoop(call.id);
    if (!group) {
      /* 1:1 unchanged path: caller offers. Group: existing
       * members offer to each newcomer on their join signal. */
      try {
        await offerTo(friend.id);
      } catch {
        setCallState("⚠️ Could not start voice negotiation in " +
          "this browser. If voice never connects, nothing is " +
          "charged — voice notes are the honest fallback.");
      }
    }
  }

  async function acceptCall(call: CallRow) {
    if (call.group_call) {
      await joinGroupCall(call);
      return;
    }
    const r = await act("Call accepted", () => godPost(
      `v1/starphone/calls/${call.id}/respond`,
      { action: "accept" }, true));
    if (!r?.live) return;
    beginSession(call, false, false);
    setCallState("✅ Accepted — connecting voice… The caller " +
      "is charged 1 credit only when voice actually connects; " +
      "you pay nothing to answer. If it never connects, " +
      "nobody is charged.");
    try {
      await ensureStream();
    } catch {
      await reportFailed("microphone_unavailable");
      setCallState("🎙️ Microphone/WebRTC unavailable here, so " +
        "voice cannot connect — reported failed before " +
        "connecting, nobody charged. Use voice notes below " +
        "(honest fallback, no fake call audio).");
      cleanupCall(false);
      setActiveCall(null);
      return;
    }
    /* Sequencer starts at 0: the caller's offer/candidates
     * already in the append-only log replay in seq order, with
     * candidates buffered until the offer sets the remote
     * description. */
    pollLoop(call.id);
  }

  async function joinGroupCall(call: CallRow) {
    const r = await act("Joining group call", () => godPost(
      `v1/starphone/calls/${call.id}/join`, {}, true));
    if (!r?.live) {
      setNote(`Could not join — the group may be full ` +
        `(max ${MAX_GROUP_PEOPLE} people) or already ended. ` +
        "Nothing was charged; joining is free and only the " +
        "host pays, only when voice connects.");
      return;
    }
    const data = r.data as {
      call?: CallRow; expires_at?: string;
    } | null;
    beginSession(data?.call ?? call, true, false);
    if (data?.expires_at) setExpiresAt(data.expires_at);
    setCallState(`👥 Joining group call (max ${MAX_GROUP_PEOPLE} ` +
      "people) — connecting voice… You pay nothing to join; " +
      "the host pays 2 credits only when voice actually " +
      "connects. Failed-before-connect is never charged.");
    try {
      await ensureStream();
    } catch {
      await sendSignal("leave", {});
      setCallState("🎙️ Microphone/WebRTC unavailable here, so " +
        "you left the group call before connecting — nobody " +
        "was charged for your join. Voice notes are the " +
        "honest fallback.");
      cleanupCall(false);
      setActiveCall(null);
      return;
    }
    /* Skip signal history: existing members will offer to me
     * when they see my join signal, so replaying old joins/
     * offers would only create glare. */
    const history = await godGet<{
      signals?: unknown[]; next_since?: number;
    }>(`v1/starphone/calls/${call.id}/signals?since=0`, true)
      .catch(() => null);
    if (history?.live && history.data) {
      const seqs = (history.data.signals ?? [])
        .map(normalizeSignal)
        .filter((row): row is SignalRow => row !== null)
        .map((row) => row.seq);
      sequencerRef.current.skipTo(
        history.data.next_since ?? Math.max(0, ...seqs));
    }
    participantIds(data?.call ?? call, r.data).forEach((peerId) => {
      createPeer(peerId, false);
    });
    pollLoop(call.id);
    await sendSignal("join",
      { name: status?.me?.name ?? "friend" });
  }

  async function endCall(action: "decline" | "end") {
    if (!activeCall) return;
    const callId = activeCall.id;
    const leavingGroup = groupCallRef.current
      && !isPayerRef.current && action === "end";
    await sendSignal(leavingGroup ? "leave" : "bye", {});
    if (!leavingGroup) {
      await act(action === "decline" ? "Call declined" : "Call ended",
        () => godPost(`v1/starphone/calls/${callId}/respond`,
                      { action }, true));
    }
    const wasConnected = everConnectedRef.current;
    cleanupCall(true);
    setCallState(leavingGroup
      ? "You left the group call — it continues for everyone " +
        "else. Joining/leaving is free; only the host pays, " +
        "only on connect."
      : action === "decline"
        ? "Call declined — nobody was charged."
        : wasConnected
          ? "Call ended. Voice had connected, so the connected-" +
            "call charge stands (see history; owner James 0)."
          : "Call ended before voice connected — nothing was " +
            "charged.");
    void load();
  }

  /* 10-minute cap countdown from the server expires_at;
   * auto-end at the cap with honest copy. */
  useEffect(() => {
    if (!expiresAt || !activeCall) return;
    const update = () => {
      const remaining = new Date(expiresAt).getTime() - Date.now();
      setRemainingMs(remaining);
      if (remaining <= 0 && !capEndedRef.current) {
        capEndedRef.current = true;
        void endCall("end").then(() => setCallState(
          "⏱️ 10-minute call cap reached — call ended " +
          "automatically. No extra charge beyond the connected-" +
          "call credit(s); start a new call to keep talking " +
          "(charged again only if it connects)."));
      }
    };
    update();
    const id = window.setInterval(update, 500);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expiresAt, activeCall?.id]);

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

  async function showQr() {
    if (!inviteLink) return;
    try {
      /* Lazy-loaded: qrCode.ts is a separate chunk, fetched only
       * when a user actually asks for a QR code. Generation is
       * fully on-device — the invite link never leaves the phone. */
      const { qrSvgPath } = await import("@/lib/qrCode");
      setQr(qrSvgPath(inviteLink));
      setQrNote("QR generated locally on this device — your " +
        "invite link was not sent to any QR service. A friend " +
        "scans it, signs in, and sends you a free friend request.");
    } catch {
      setQr(null);
      setQrNote("This invite link is too long for the local QR " +
        "encoder — copy the link or STAR- code instead (both " +
        "still work). No third-party QR service is used.");
    }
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
              QR: open the Friends tab and tap “Show QR code” —
              it is generated locally on this device by a
              lazy-loaded encoder; your invite link is never sent
              to a third-party QR service. Copy link/code always
              work too.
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
      {/* Per-peer audio elements are created here by the mesh
          transport (one per remote person, max 3). */}
      <div ref={audioBoxRef} aria-hidden="true" />

      {tab === "friends" && (
        <Card title="👥 Friends — add, accept, block, report"
          sub="Add by username, STAR- friend code or invite link. Friend request/accept/decline free. Friend-only by default, stranger calls off. Block = mutual invisibility/silence everywhere, never a kick/ban, no notification.">
          {status && (
            <div className="mb-4 flex flex-wrap items-start gap-4 rounded-2xl border border-white/10 bg-white/5 p-3">
              <div className="min-w-[220px] flex-1 text-sm text-slate-200">
                <p><b className="text-white">Invite a friend</b></p>
                <p className="mt-1">Your code:{" "}
                  <b className="text-white">{status.friend_code}</b></p>
                <p className="mt-1 break-all text-xs">{inviteLink}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button className={btnCls} onClick={() => void showQr()}>
                    🔳 Show QR code (made on this device)
                  </button>
                  <button className={ghostCls}
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(inviteLink);
                        setNote("Invite link copied.");
                      } catch {
                        setNote("Copy failed — select the link text manually.");
                      }
                    }}>
                    🔗 Copy invite link
                  </button>
                  <button className={ghostCls}
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(
                          status.friend_code);
                        setNote("Friend code copied.");
                      } catch {
                        setNote("Copy failed — type the code manually.");
                      }
                    }}>
                    ⭐ Copy friend code
                  </button>
                </div>
                {qrNote && (
                  <p className="mt-2 text-xs text-slate-300"
                    role="status">{qrNote}</p>
                )}
              </div>
              {qr && (
                <svg viewBox={qr.viewBox} role="img"
                  aria-label="QR code for your Starphone friend invite link"
                  className="h-44 w-44 shrink-0 rounded-2xl bg-white p-1">
                  <path d={qr.d} fill="#000" />
                </svg>
              )}
            </div>
          )}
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
                      📞 Call (1 credit only if voice connects)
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
                    📞 Call instead (1 credit only if voice connects)
                  </button>
                )}
              </div>
            </>
          )}
        </Card>
      )}

      {tab === "calls" && (
        <Card title="📞 Voice-to-voice calls across the Multiverse"
          sub="Through your Starphone only — unless you are on the same planet, where you can meet and talk in person. WebRTC peer-to-peer audio (group mesh up to 4 people) with reliable append-only signaling, candidate buffering and automatic ICE-restart reconnects; if browsers/NAT still cannot connect, voice notes are the honest fallback (no TURN guarantee). Caller pays 1 credit (group host 2) ONLY when voice actually connects, up to 10 minutes with a countdown, shown first; ringing/declined/missed/failed-before-connect are never charged; owner James 0.">
          {Boolean(status?.ringing.length) && (
            <div className="mb-3 grid gap-2">
              {status?.ringing.map((call) => (
                <div key={call.id} role="alert"
                  className="rounded-2xl border border-emerald-300/40 bg-emerald-500/10 p-3 text-sm text-emerald-50">
                  <b>📞 Incoming {call.group_call ? "group " : ""}call
                    from {call.other?.name ?? "a friend"}</b>
                  <p className="mt-1 text-xs">{call.cost_note}</p>
                  <p className="mt-1 text-xs">
                    {chargeCopy(call.group_call,
                      Boolean(status?.owner_free))}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button disabled={busy} className={btnCls}
                      onClick={() => void acceptCall(call)}>
                      {call.group_call
                        ? `👥 Join group call (max ${MAX_GROUP_PEOPLE}, you pay nothing)`
                        : "✅ Answer (you pay nothing)"}
                    </button>
                    <button disabled={busy} className={ghostCls}
                      onClick={async () => {
                        await godPost(
                          `v1/starphone/calls/${call.id}/signal`,
                          { kind: "bye", payload: {},
                            ...(call.other
                              ? { recipient_id: call.other.id }
                              : {}) }, true).catch(() => null);
                        await act("Call declined", () => godPost(
                          `v1/starphone/calls/${call.id}/respond`,
                          { action: "decline" }, true));
                        setCallState("Call declined — nobody was " +
                          "charged. Declined/missed/failed-before-" +
                          "connect calls are always free.");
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
              {expiresAt && remainingMs !== null && (
                <p className="mt-1" role="timer"
                  aria-label="Time left in this connected call">
                  ⏱️ {formatCountdown(remainingMs)} left of the
                  10-minute connected-call cap — the call ends
                  automatically at 0:00 with no extra charge.
                </p>
              )}
              {roster.length > 0 && (
                <ul className="mt-2 flex flex-wrap gap-2"
                  aria-label={`Call roster, ${roster.length} of ${MAX_GROUP_PEOPLE} people`}>
                  {roster.map((person) => (
                    <li key={person.id}
                      className="rounded-full border border-white/20 bg-black/40 px-3 py-1 text-xs">
                      {person.state === "connected" ? "🟢"
                        : person.state === "reconnecting" ? "🟠"
                        : "🟡"} {person.name} · {person.state}
                    </li>
                  ))}
                  {activeCall.group_call && (
                    <li className="rounded-full border border-dashed border-white/20 px-3 py-1 text-xs">
                      {roster.length}/{MAX_GROUP_PEOPLE} people —
                      party friends can join from their ringing
                      invite until the group is full
                    </li>
                  )}
                </ul>
              )}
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
                  Group mesh voice for party{" "}
                  {activeCall.party_code || "(no code)"}: everyone
                  connects peer-to-peer to everyone else (max{" "}
                  {MAX_GROUP_PEOPLE} people), with automatic
                  reconnect attempts if a connection drops. Host
                  pays 2 credits only when voice connects;
                  joining/leaving is free. Some browser/network
                  pairs still cannot connect (no TURN guarantee) —
                  that person can use voice notes, and a call
                  that never connects is never charged.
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
                      📞 Call — 1 credit only if voice connects
                    </button>
                    <button disabled={busy} className={ghostCls}
                      onClick={() => void startCall(friend, true)}>
                      👥 Group call — host 2 only if voice connects, max 4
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
              connected call 1 (group host 2, joining free) up to
              10 minutes — ringing/declined/missed/failed-before-
              connect calls are never charged ·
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
