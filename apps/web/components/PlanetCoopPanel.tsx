"use client";
/* Same-planet co-op panel (v38): meet friends in scene/presence,
 * party formation via Starphone/in-person code, shared quest/story/
 * mini-game/boss/Theater objectives, health/mana bars, revive/help,
 * individual anti-farm rewards. Cross-planet voice only through
 * Starphone; same-planet talk in person/proximity chat (presence
 * panel). Hosting 2 credits, entry per player shown first
 * success-only, joining free social, owner James 0. Party state is
 * server rows + polling; presence is opt-in heartbeat — realtime
 * is never overstated. Blocked members stay mutually invisible. */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import { godGet, godPost } from "@/lib/god";

interface PartyMemberRow {
  user: { id: string; name: string; username: string } | null;
  role: string; health: number; mana: number; status: string;
}
interface Party {
  code: string; planet_id: string; activity_kind: string;
  activity_ref: string; title: string; status: string;
  state: { objective?: string; progress?: number; goal?: number;
           checkpoint?: string };
  members: PartyMemberRow[]; is_host: boolean; note: string;
}
interface FriendRow { id: string; name: string; username: string }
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
              <select value={kind} onChange={(e) => setKind(e.target.value)}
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
              <input value={title} onChange={(e) => setTitle(e.target.value)}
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
              <input value={joinCode}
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
            aria-valuenow={party.state.progress ?? 0}
            aria-valuemax={party.state.goal ?? 3}>
            <div className="h-full bg-emerald-300 transition-all"
              style={{ width: `${Math.min(100,
                ((party.state.progress ?? 0) /
                 Math.max(1, party.state.goal ?? 3)) * 100)}%` }} />
          </div>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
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

          <div className="mt-3 flex flex-wrap gap-2">
            <button disabled={busy}
              onClick={() => act("Co-op started", () => godPost(
                `v1/starphone/party/${party.code}/start`, {}, true))}
              className="min-h-[52px] rounded-full bg-fuchsia-600 px-5 py-2 font-bold text-white disabled:opacity-60">
              ▶️ Start together — your entry shown first
              ({party.activity_kind === "boss" ? "2" : "1"} credit,
              success-only, owner free)
            </button>
            <button disabled={busy}
              onClick={() => act("Objective", () => godPost(
                `v1/starphone/party/${party.code}/action`,
                { action: "objective" }, true))}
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
