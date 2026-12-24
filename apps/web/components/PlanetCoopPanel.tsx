"use client";
/* Same-planet co-op panel (v38): meet friends in scene/presence,
 * party formation via Starphone/in-person code, shared quest/story/
 * mini-game/boss/Theater objectives, health/mana bars, revive/help,
 * individual anti-farm rewards. Cross-planet voice only through
 * Starphone; same-planet talk in person/proximity chat (presence
 * panel). Hosting 2 credits, entry per player shown first
 * success-only, joining free social, owner James 0. Party state is
 * server rows + polling; presence is opt-in heartbeat — realtime
 * is never overstated. Blocked members stay mutually invisible.
 * v40 party board: live feed from
 * GET /v1/starphone/party/{code}/board?since_seq= polled
 * visible-only every ~2.5s, aria-live polite; on 404 it falls
 * back honestly to the existing party state (objective/progress/
 * checkpoint) instead of faking a feed. Objective completion
 * sends the server-issued objective token when party/board state
 * provides one. */
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import Card from "@/components/Card";
import { godGet, godPost } from "@/lib/god";

/* v42 Starstream: lazy realtime nudge lane for the party room;
 * a nudge only refetches party/board truth (polling stays). */
const StarstreamPresence = dynamic(
  () => import("@/components/StarstreamPresence"),
  { ssr: false });

interface PartyMemberRow {
  user: { id: string; name: string; username: string } | null;
  role: string; health: number; mana: number; status: string;
}
interface Party {
  code: string; planet_id: string; activity_kind: string;
  activity_ref: string; title: string; status: string;
  state: { objective?: string; progress?: number; goal?: number;
           checkpoint?: string; objective_token?: string;
           complete_token?: string; token?: string };
  members: PartyMemberRow[]; is_host: boolean; note: string;
}
interface FriendRow { id: string; name: string; username: string }
interface BoardEvent { seq: number; kind: string; text: string }

/* Defensive board normalisation: the feed may arrive as
 * {events|board|entries|items:[…]} with seq/id cursors, plus an
 * optional party/state snapshot and objective token. */
function normaliseBoard(raw: unknown): {
  events: BoardEvent[]; token: string;
  state: Party["state"] | null;
} {
  const root = (raw && typeof raw === "object" ? raw : {}) as
    Record<string, unknown>;
  const list = [root.events, root.board, root.entries, root.items]
    .find(Array.isArray) as unknown[] | undefined;
  const events = (list ?? []).map((item, i) => {
    if (typeof item === "string") return { seq: i, kind: "event", text: item };
    const e = (item && typeof item === "object" ? item : {}) as
      Record<string, unknown>;
    const kind = String(e.kind ?? e.type ?? e.event ?? "event");
    const actor = typeof e.actor === "string" ? e.actor
      : typeof e.display_name === "string" ? e.display_name
      : typeof e.name === "string" ? e.name : "";
    const text = String(e.text ?? e.message ?? e.detail ?? e.label
      ?? (e.objective ? `Objective: ${String(e.objective)}` : "")
      ?? "");
    return {
      seq: typeof e.seq === "number" ? e.seq
        : typeof e.id === "number" ? e.id : i,
      kind,
      text: text || `${actor ? `${actor} · ` : ""}${kind.replace(/[_-]+/g, " ")}`,
    };
  });
  const partyRaw = (root.party && typeof root.party === "object"
    ? root.party : {}) as Record<string, unknown>;
  const stateRaw = (root.state && typeof root.state === "object"
    ? root.state
    : partyRaw.state && typeof partyRaw.state === "object"
      ? partyRaw.state : null) as Record<string, unknown> | null;
  const token = String(root.objective_token ?? root.complete_token
    ?? root.token ?? stateRaw?.objective_token
    ?? stateRaw?.complete_token ?? stateRaw?.token ?? "");
  const state: Party["state"] | null = stateRaw ? {
    objective: typeof stateRaw.objective === "string"
      ? stateRaw.objective : undefined,
    progress: typeof stateRaw.progress === "number"
      ? stateRaw.progress : undefined,
    goal: typeof stateRaw.goal === "number" ? stateRaw.goal : undefined,
    checkpoint: typeof stateRaw.checkpoint === "string"
      ? stateRaw.checkpoint : undefined,
    objective_token: token || undefined,
  } : null;
  return { events, token, state };
}
interface StatusShape {
  friends: FriendRow[]; parties: Party[]; owner_free: boolean;
}

export default function PlanetCoopPanel({
  planetId, planetName,
}: { planetId: string; planetName: string }) {
  const [friends, setFriends] = useState<FriendRow[]>([]);
  const [party, setParty] = useState<Party | null>(null);
  const [kind, setKind] = useState("quest");
  const [title, setTitle] = useState(`Co-op adventure on ${planetName}`);
  const [joinCode, setJoinCode] = useState("");
  const [inviteFriend, setInviteFriend] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [boardEvents, setBoardEvents] = useState<BoardEvent[]>([]);
  const [boardLive, setBoardLive] = useState<boolean | null>(null);
  const [boardToken, setBoardToken] = useState("");
  const boardSeqRef = useRef(0);

  const load = useCallback(async () => {
    const r = await godGet<StatusShape>("v1/starphone/status", true);
    if (r.live && r.data) {
      setSignedIn(true);
      setFriends(r.data.friends ?? []);
      const mine = (r.data.parties ?? []).find(
        (p) => p.planet_id === planetId) ?? null;
      if (mine) setParty(mine);
    } else {
      setSignedIn(false);
    }
  }, [planetId]);

  useEffect(() => { void load(); }, [load]);

  /* v40 live party board: visible-only polling ~2.5s with a
   * since_seq cursor; 404 = feed not available yet, fall back
   * to existing party state and stop polling the board. */
  const partyCode = party?.code;
  useEffect(() => {
    if (!partyCode) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    boardSeqRef.current = 0;
    setBoardEvents([]);
    setBoardLive(null);
    const tick = async () => {
      if (cancelled) return;
      if (document.visibilityState !== "visible") {
        timer = setTimeout(tick, 2500);
        return;
      }
      const r = await godGet<unknown>(
        `v1/starphone/party/${encodeURIComponent(partyCode)}/board`
        + `?since_seq=${boardSeqRef.current}`, true).catch(() => null);
      if (cancelled) return;
      if (r?.status === 404) {
        setBoardLive(false);
        return; // honest fallback to party state; no fake feed
      }
      if (r?.live && r.data) {
        setBoardLive(true);
        const board = normaliseBoard(r.data);
        if (board.token) setBoardToken(board.token);
        if (board.events.length) {
          boardSeqRef.current = Math.max(boardSeqRef.current,
            ...board.events.map((e) => e.seq));
          setBoardEvents((prev) => {
            const seen = new Set(prev.map((e) => `${e.seq}|${e.text}`));
            return [...prev,
              ...board.events.filter((e) => !seen.has(`${e.seq}|${e.text}`))]
              .slice(-30);
          });
        }
        if (board.state) {
          setParty((prev) => {
            if (!prev || prev.code !== partyCode) return prev;
            const merged = { ...prev.state };
            let changed = false;
            for (const [k, v] of Object.entries(board.state ?? {})) {
              if (v !== undefined
                  && merged[k as keyof Party["state"]] !== v) {
                (merged as Record<string, unknown>)[k] = v;
                changed = true;
              }
            }
            return changed ? { ...prev, state: merged } : prev;
          });
        }
        timer = setTimeout(tick, 2500);
      } else {
        timer = setTimeout(tick, 5000); // transient failure: slower retry
      }
    };
    timer = setTimeout(tick, 400);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [partyCode]);

  async function act(label: string,
                     run: () => Promise<{ live: boolean;
                       data: unknown; error?: string | null }>) {
    if (busy) return;
    setBusy(true);
    try {
      const r = await run();
      const data = r.data as { party?: Party; note?: string;
        reward?: { xp: number; loot: string } | null;
        already_claimed?: boolean; credits_charged?: number } | null;
      if (r.live && data?.party) setParty(data.party);
      setNote(r.live
        ? `${label} done.${data?.reward
            ? ` 🎁 Individual reward: +${data.reward.xp} XP, ` +
              `${data.reward.loot} (claim-once anti-farm).` : ""}` +
          `${data?.already_claimed
            ? " Reward already claimed — no duplicates." : ""}` +
          `${data?.note ? ` ${data.note}` : ""}`
        : `${label} failed — ${r.error || "backend unreachable"}. ` +
          "Nothing was charged for a blocked/failed action.");
      if (r.live) void load();
    } finally {
      setBusy(false);
    }
  }

  if (signedIn === false) {
    return (
      <Card title="👥 Same-planet co-op — adventures with friends"
        sub="Meet friends on this planet for quests, story chapters, bosses and mini-games together.">
        <p className="text-sm text-slate-200">
          Sign in to use your avatar <b className="text-white">Starphone</b>:
          add friends, invite them here, form a party, and talk
          voice-to-voice across the Multiverse through the phone.
          On the same planet you meet in person (presence/scene below)
          and adventure together. Cross-planet voice is Starphone-only.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/sign-in"
            className="min-h-[48px] rounded-full bg-fuchsia-600 px-5 py-2 font-semibold text-white">
            Sign in
          </Link>
          <Link href="/starphone"
            className="min-h-[48px] rounded-full bg-slate-700 px-5 py-2 font-semibold text-white">
            📱 Open Starphone
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <Card title="👥 Same-planet co-op — adventures with friends"
      sub="Party up on this planet: shared objectives, roles, health/mana bars, revive/help, individual loot/XP anti-farm. Invite via Starphone or share the party code in person. Cross-planet voice through Starphone only; same-planet talk in person/proximity chat.">
      {note && <p className="mb-3 text-sm text-cyan-100" role="status">{note}</p>}

      {!party && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <h3 className="font-bold text-white">Host a party here</h3>
            <label className="mt-2 block text-xs text-slate-300">Activity
              <select value={kind} aria-label="Co-op activity kind"
                onChange={(e) => setKind(e.target.value)}
                className="mt-1 block min-h-[48px] w-full rounded-2xl border border-white/15 bg-black/60 px-3 text-white">
                <option value="quest">Quest / side quest</option>
                <option value="story">Story chapter</option>
                <option value="minigame">Mini-game co-op/versus</option>
                <option value="boss">Boss / guardian</option>
                <option value="theater">Theater watch party</option>
                <option value="adventure">Free adventure</option>
              </select>
            </label>
            <label className="mt-2 block text-xs text-slate-300">Party title
              <input value={title} aria-label="Party title"
                onChange={(e) => setTitle(e.target.value)}
                maxLength={200}
                className="mt-1 block min-h-[48px] w-full rounded-2xl border border-white/15 bg-black/60 px-3 text-white" />
            </label>
            <button disabled={busy}
              onClick={() => act("Party hosted", () =>
                godPost("v1/starphone/party", {
                  planet_id: planetId, activity_kind: kind,
                  activity_ref: planetId, title,
                }, true))}
              className="mt-3 min-h-[52px] w-full rounded-full bg-fuchsia-600 px-5 py-2 font-bold text-white disabled:opacity-60">
              Host party — 2 credits shown first, success-only (owner free)
            </button>
            <p className="mt-1 text-xs text-slate-400">
              Joining is free social. Starting the quest/game/boss
              costs each player their own entry shown first
              (quest/mini-game 1, boss 2), never silently charged
              by the host.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <h3 className="font-bold text-white">Join with a party code</h3>
            <label className="mt-2 block text-xs text-slate-300">Party code
              <input value={joinCode} aria-label="Party code to join"
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="PARTY-XXXXXX"
                className="mt-1 block min-h-[48px] w-full rounded-2xl border border-white/15 bg-black/60 px-3 text-white" />
            </label>
            <button disabled={busy || !joinCode.trim()}
              onClick={() => act("Joined party", () =>
                godPost("v1/starphone/party/join",
                        { code: joinCode.trim() }, true))}
              className="mt-3 min-h-[52px] w-full rounded-full bg-indigo-600 px-5 py-2 font-bold text-white disabled:opacity-60">
              Join party (free)
            </button>
            <p className="mt-2 text-xs text-slate-400">
              No friends yet? Add them on your{" "}
              <Link href="/starphone?tab=friends" className="underline">
                Starphone</Link> by username, STAR- code or invite
              link — friend-only, stranger calls off, block/report
              always available.
            </p>
          </div>
        </div>
      )}

      {party && (
        <div className="rounded-2xl border border-emerald-300/25 bg-emerald-500/10 p-4">
          <h3 className="font-bold text-white">
            {party.title} · <span className="text-emerald-100">
              code {party.code}</span> · {party.activity_kind} ·{" "}
            {party.status}
          </h3>
          <p className="mt-1 text-sm text-slate-100">
            🎯 {party.state.objective ?? "Shared adventure"} Progress{" "}
            {party.state.progress ?? 0}/{party.state.goal ?? 3} ·
            checkpoint {party.state.checkpoint ?? "party-start"}
          </p>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-black/50"
            role="progressbar"
            aria-label={`Shared objective progress: ${party.state.progress ?? 0} of ${party.state.goal ?? 3}`}
            aria-valuemin={0}
            aria-valuenow={party.state.progress ?? 0}
            aria-valuemax={party.state.goal ?? 3}>
            <div className="h-full bg-emerald-300 transition-all"
              style={{ width: `${Math.min(100,
                ((party.state.progress ?? 0) /
                 Math.max(1, party.state.goal ?? 3)) * 100)}%` }} />
          </div>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2"
            aria-label="Party members with health and mana">
            {party.members.map((member) => (
              <li key={member.user?.id ?? member.role}
                className="rounded-2xl border border-white/10 bg-black/30 p-3 text-sm text-slate-100">
                <b className="text-white">👤 {member.user?.name ?? "Explorer"}</b>
                {" "}· {member.role} · {member.status}
                <span className="mt-1 block text-xs">
                  ❤️ Health {member.health} · 🔮 Mana {member.mana}
                </span>
                <span className="mt-1 block h-2 overflow-hidden rounded-full bg-black/60">
                  <span className="block h-full bg-rose-400"
                    style={{ width: `${Math.min(100, member.health)}%` }} />
                </span>
                <span className="mt-1 block h-2 overflow-hidden rounded-full bg-black/60">
                  <span className="block h-full bg-cyan-300"
                    style={{ width: `${Math.min(100, member.mana * 2)}%` }} />
                </span>
                {member.user && member.status === "down" && (
                  <button disabled={busy}
                    aria-label={`Revive or help ${member.user?.name ?? "party member"} (included, no extra charge)`}
                    onClick={() => act("Revive", () => godPost(
                      `v1/starphone/party/${party.code}/action`,
                      { action: "revive",
                        target_user_id: member.user?.id }, true))}
                    className="mt-2 min-h-[44px] rounded-full bg-emerald-600 px-4 py-1 font-semibold text-white">
                    💚 Revive / help (included, no extra charge)
                  </button>
                )}
              </li>
            ))}
          </ul>

          <StarstreamPresence
            kind="party"
            roomKey={party.code}
            planetId={planetId}
            label={`Party ${party.code} realtime — board/party polling below is the record`}
            onNudge={() => { void load(); }}
          />

          <section aria-label="Live party board"
            className="mt-3 rounded-2xl border border-white/10 bg-black/30 p-3">
            <h4 className="text-sm font-bold text-white">
              📋 Live party board{" "}
              <span className="font-normal text-slate-300">
                {boardLive === true
                  ? "· live feed, updates as your party acts"
                  : boardLive === false
                    ? "· live feed not available yet — showing party state"
                    : "· connecting…"}
              </span>
            </h4>
            <div aria-live="polite" aria-atomic="false">
              {boardLive === true && boardEvents.length > 0 ? (
                <ul className="mt-2 space-y-1 text-sm text-slate-100">
                  {boardEvents.slice(-8).map((e, i) => (
                    <li key={`${e.seq}-${i}`}>• {e.text}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-slate-200">
                  🎯 {party.state.objective ?? "Shared adventure"} ·
                  progress {party.state.progress ?? 0}/
                  {party.state.goal ?? 3} · checkpoint{" "}
                  {party.state.checkpoint ?? "party-start"} ·{" "}
                  {party.members.length} member
                  {party.members.length === 1 ? "" : "s"} · status{" "}
                  {party.status}
                  {boardLive === true
                    ? " — board events will appear here as they happen."
                    : boardLive === false
                      ? " — this is the current party state; objective, revive and reward actions below still work."
                      : ""}
                </p>
              )}
            </div>
          </section>

          <div className="mt-3 flex flex-wrap gap-2">
            <button disabled={busy}
              aria-label={`Start co-op together — your entry is ${party.activity_kind === "boss" ? "2 credits" : "1 credit"}, success-only, owner free`}
              onClick={() => act("Co-op started", () => godPost(
                `v1/starphone/party/${party.code}/start`, {}, true))}
              className="min-h-[52px] rounded-full bg-fuchsia-600 px-5 py-2 font-bold text-white disabled:opacity-60">
              ▶️ Start together — your entry shown first
              ({party.activity_kind === "boss" ? "2" : "1"} credit,
              success-only, owner free)
            </button>
            <button disabled={busy}
              aria-label={`Complete shared objective: ${party.state.objective ?? "shared adventure"} (progress ${party.state.progress ?? 0} of ${party.state.goal ?? 3})`}
              onClick={() => {
                const token = boardToken
                  || party.state.objective_token
                  || party.state.complete_token
                  || party.state.token || "";
                return act("Objective", () => godPost(
                  `v1/starphone/party/${party.code}/action`,
                  { action: "objective",
                    ...(token ? { objective_token: token, token } : {}) },
                  true));
              }}
              className="min-h-[52px] rounded-full bg-indigo-600 px-5 py-2 font-semibold text-white disabled:opacity-60">
              ✅ Complete shared objective
            </button>
            <button disabled={busy}
              onClick={() => act("Complete + reward", () => godPost(
                `v1/starphone/party/${party.code}/action`,
                { action: "complete" }, true))}
              className="min-h-[52px] rounded-full bg-amber-600 px-5 py-2 font-semibold text-white disabled:opacity-60">
              🏆 Finish + claim my individual reward
            </button>
            <button disabled={busy}
              onClick={() => act("Vitals", () => godPost(
                `v1/starphone/party/${party.code}/vitals`,
                { health: 100, mana: 50 }, true))}
              className="min-h-[52px] rounded-full bg-slate-700 px-5 py-2 font-semibold text-white disabled:opacity-60">
              ❤️ Rest at checkpoint (health/mana)
            </button>
            <Link href={`/starphone?tab=calls&party=${party.code}`}
              className="inline-flex min-h-[52px] items-center rounded-full bg-slate-700 px-5 py-2 font-semibold text-white">
              📱 Party voice via Starphone
            </Link>
            {party.activity_kind === "theater" && (
              <Link href="/magic-theater-planet"
                className="inline-flex min-h-[52px] items-center rounded-full bg-slate-700 px-5 py-2 font-semibold text-white">
                🎬 Open Magic Theater Planet watch party
              </Link>
            )}
            <button disabled={busy}
              aria-label={`Leave party ${party.code} (free)`}
              onClick={() => act("Left party", async () => {
                const r = await godPost(
                  `v1/starphone/party/${party.code}/action`,
                  { action: "leave" }, true);
                if (r.live) setParty(null);
                return r;
              })}
              className="min-h-[52px] rounded-full bg-slate-800 px-5 py-2 font-semibold text-white disabled:opacity-60">
              Leave party (free)
            </button>
          </div>

          {friends.length > 0 && (
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <label className="text-xs text-slate-200">
                Invite a friend to this planet/party
                <select value={inviteFriend}
                  aria-label="Choose a friend to invite to this party"
                  onChange={(e) => setInviteFriend(e.target.value)}
                  className="mt-1 block min-h-[48px] rounded-2xl border border-white/15 bg-black/60 px-3 text-white">
                  <option value="">Choose friend…</option>
                  {friends.map((friend) => (
                    <option key={friend.id} value={friend.id}>
                      {friend.name}{friend.username
                        ? ` (@${friend.username})` : ""}
                    </option>
                  ))}
                </select>
              </label>
              <button disabled={busy || !inviteFriend}
                aria-label="Send Starphone party invite to the chosen friend (free)"
                onClick={() => act("Invite sent", () => godPost(
                  "v1/starphone/invites", {
                    recipient: inviteFriend, kind: "party",
                    planet_id: planetId, party_code: party.code,
                    message: `Join my co-op party on ${planetName}! ` +
                      `Code ${party.code}. If this planet is new to ` +
                      "you, fly your spaceship here first to unlock " +
                      "it; after that teleport via your map.",
                  }, true))}
                className="min-h-[52px] rounded-full bg-emerald-600 px-5 py-2 font-semibold text-white disabled:opacity-60">
                📩 Send Starphone invite (free; optional boost in Starphone)
              </button>
            </div>
          )}
          <p className="mt-3 text-xs text-slate-300">{party.note}{" "}
            Emotes/proximity chat live in the presence panel below;
            party chat + voice notes live on your Starphone. Blocked
            members stay mutually invisible; block never kicks/bans.
          </p>
        </div>
      )}
    </Card>
  );
}
