"use client";
/* Magic Royale AI human lobby (v40): queue with real humans,
 * labelled AI bots fill empty seats to 24, 45-second lobby,
 * synchronized drop on the server's start_at with a shared seed
 * and roster handed to the arena below, results reported back.
 *
 * Honest label (shown in the panel): "Human lobby, synchronized
 * drop and results; movement runs on your device." This is not
 * real-time position-synced multiplayer and never claims to be.
 *
 * Credits: queue / ready / leave-before-drop are FREE. Drop is
 * 1 credit shown first, charged by the server on drop success
 * (owner James 0) — the arena skips its local royale-match
 * charge for a dropped lobby match so nobody is double-charged.
 * Party voice is the existing Starphone group call (cap 4, host
 * 2 credits connect-only, joiners free) via /starphone prefill.
 *
 * Polling: visible-tab only, 1.5s base with backoff on failure;
 * heartbeat rides every 4th poll while in the lobby. */
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";

/* v42 Starstream: lazy realtime nudge lane for the lobby; a
 * nudge only refetches server lobby truth (polling stays). */
const StarstreamPresence = dynamic(
  () => import("@/components/StarstreamPresence"),
  { ssr: false });
import Card from "@/components/Card";
import { useIsOwner } from "@/lib/useIsOwner";
import {
  ROYALE_HONEST_LABEL, ROYALE_LOBBY_SIZE, ROYALE_MODES,
  clearRoyaleHandoff, getRoyaleMatch, getRoyaleStats,
  handoffFromMatch, loadRoyaleHandoff, queueRoyale, royaleAction,
  saveRoyaleHandoff,
  type RoyaleMatch, type RoyaleMode, type RoyaleResult,
  type RoyaleStats,
} from "@/lib/royaleLobby";

const TERMINAL = /finished|complete|ended|left|cancelled|canceled|closed/;

function mergeMatch(prev: RoyaleMatch | null, next: RoyaleMatch): RoyaleMatch {
  if (!prev || prev.code !== next.code) return next;
  // Delta polls (since_version/since_seq) may omit the roster —
  // keep the last full roster rather than blanking the lobby.
  const players = next.players.length ? next.players : prev.players;
  const seen = new Set(prev.events.map((e) => `${e.seq}|${e.text}`));
  const events = [...prev.events,
    ...next.events.filter((e) => !seen.has(`${e.seq}|${e.text}`))].slice(-30);
  return {
    ...next,
    players,
    events,
    startAt: next.startAt ?? prev.startAt,
    map: next.map || prev.map,
    seed: next.seed || prev.seed,
    clockSkewMs: next.clockSkewMs ?? prev.clockSkewMs,
  };
}

export default function RoyaleLobbyPanel() {
  const isOwner = useIsOwner();
  const [mode, setMode] = useState<RoyaleMode>("solo");
  const [partyCode, setPartyCode] = useState("");
  const [match, setMatch] = useState<RoyaleMatch | null>(null);
  const [stats, setStats] = useState<RoyaleStats | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [announce, setAnnounce] = useState("");
  const matchRef = useRef<RoyaleMatch | null>(null);
  matchRef.current = match;
  const announcedRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    let live = true;
    getRoyaleStats().then((s) => { if (live) setStats(s); }).catch(() => {});
    return () => { live = false; };
  }, []);

  const applyResult = useCallback(async (
    r: RoyaleResult, opts: { dropped?: boolean } = {},
  ): Promise<RoyaleMatch | null> => {
    let next = r.match;
    if (r.live && !next && matchRef.current) {
      // Partial action response ({ok:true,…}) — refetch full state.
      const full = await getRoyaleMatch(matchRef.current.code);
      next = full.match;
    }
    if (next) {
      const merged = mergeMatch(matchRef.current, next);
      setMatch(merged);
      if (!TERMINAL.test(merged.status)) {
        // Dropped only on the server drop action (or a handoff
        // that already recorded it) — never inferred from a
        // polled status, so the arena charge gate stays exact.
        const already = loadRoyaleHandoff();
        saveRoyaleHandoff(handoffFromMatch(merged,
          Boolean(opts.dropped)
            || Boolean(already?.code === merged.code && already.dropped),
          Boolean(already?.code === merged.code && already.arenaStarted)));
      }
      return merged;
    }
    return null;
  }, []);

  /* Visible-only polling with backoff + heartbeat. */
  useEffect(() => {
    if (!match || TERMINAL.test(match.status)) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let failures = 0;
    let polls = 0;
    const code = match.code;
    const tick = async () => {
      if (cancelled) return;
      if (document.visibilityState !== "visible") {
        timer = setTimeout(tick, 1500);
        return;
      }
      polls++;
      const cur = matchRef.current;
      const sinceSeq = cur?.events.length
        ? Math.max(...cur.events.map((e) => e.seq)) : 0;
      const r = await getRoyaleMatch(code, cur?.version ?? 0, sinceSeq)
        .catch(() => null);
      if (cancelled) return;
      if (r?.live && r.match) {
        failures = 0;
        setMatch((prev) => mergeMatch(prev, r.match as RoyaleMatch));
        if (polls % 4 === 0 && !TERMINAL.test(r.match.status)) {
          void royaleAction(code, "heartbeat").catch(() => {});
        }
      } else {
        failures++;
      }
      const delay = Math.min(12000, 1500 * 2 ** failures);
      timer = setTimeout(tick, delay);
    };
    timer = setTimeout(tick, 1500);
    return () => { cancelled = true; clearTimeout(timer); };
    // Re-arm only when the match identity/terminal state changes;
    // version/seq are read from matchRef inside the loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match?.code, match ? TERMINAL.test(match.status) : false]);

  /* Countdown clock (only while a start_at is pending). */
  const startAt = match?.startAt ?? null;
  useEffect(() => {
    if (!startAt) return;
    const id = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(id);
  }, [startAt]);

  const skewMs = match?.clockSkewMs ?? 0;
  const secondsLeft = startAt !== null
    ? Math.ceil((startAt - (nowMs + skewMs)) / 1000) : null;

  useEffect(() => {
    if (secondsLeft === null) return;
    for (const mark of [30, 10, 5, 0]) {
      if (secondsLeft <= mark && !announcedRef.current.has(mark)) {
        announcedRef.current.add(mark);
        setAnnounce(mark === 0
          ? "Drop time — synchronized drop is open."
          : `Synchronized drop in ${mark} seconds.`);
      }
    }
  }, [secondsLeft]);

  async function run(label: string, fn: () => Promise<RoyaleResult>,
                     opts: { dropped?: boolean } = {}) {
    if (busy) return null;
    setBusy(label);
    try {
      const r = await fn();
      if (!r.live) {
        setNote(r.status === 404
          ? `${label} failed — the human-lobby backend isn't reachable yet (404). Nothing charged. The solo AI-bot arena below still works exactly as before.`
          : `${label} failed — ${r.error || "backend unreachable"}. Nothing was charged for a blocked/failed action.`);
        return null;
      }
      const merged = await applyResult(r, opts);
      return { r, merged };
    } catch {
      setNote(`${label} failed — network error. Nothing was charged.`);
      return null;
    } finally {
      setBusy("");
    }
  }

  const humans = match?.players.filter((p) => !p.isBot) ?? [];
  const bots = match?.players.filter((p) => p.isBot) ?? [];
  const inLobby = Boolean(match && !TERMINAL.test(match.status));
  const dropped = Boolean(match
    && /dropped|live|running|playing|finished|complete/.test(match.status));
  const dropCost = isOwner ? "0 credits (owner free)" : "1 credit";

  return (
    <Card title="👥 Magic Royale AI — human lobby"
      sub={`${ROYALE_HONEST_LABEL} Queue free with real humans; labelled AI bots fill empty seats to ${ROYALE_LOBBY_SIZE}. 45-second lobby, then a synchronized drop on the server countdown with a shared seed and roster. Drop ${dropCost} shown first, charged by the server on drop success; leave free before you drop.`}>
      <p className="text-sm text-slate-300">
        Solo AI-bot matches in the arena below are unchanged and
        labelled. This lobby adds real humans 👤 beside labelled
        AI bots 🤖 — bots are never passed off as people.
        {stats && (stats.matches !== null || stats.wins !== null) && (
          <> Your lobby record: {stats.matches ?? "—"} matches ·{" "}
            {stats.wins ?? "—"} wins
            {stats.bestPlacement ? ` · best #${stats.bestPlacement}` : ""}
            {stats.kills !== null ? ` · ${stats.kills} eliminations` : ""}.</>
        )}
      </p>

      {!inLobby && (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Lobby mode">
            {ROYALE_MODES.map((m) => (
              <button key={m} type="button" aria-pressed={mode === m}
                onClick={() => setMode(m)}
                className={`min-h-[48px] rounded-full px-4 text-sm font-bold capitalize ${mode === m
                  ? "bg-amber-400 text-black"
                  : "bg-white/10 text-white hover:bg-white/20"}`}>
                {m === "rumble" ? "Team Rumble" : m}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-sm text-slate-200">
              Party code (optional — queue with friends)
              <input value={partyCode}
                onChange={(e) => setPartyCode(e.target.value.toUpperCase())}
                placeholder="PARTY-XXXXXX" maxLength={32}
                className="mt-1 block min-h-[48px] rounded-2xl border border-white/15 bg-black/60 px-3 text-white" />
            </label>
            <button type="button" disabled={Boolean(busy)}
              onClick={async () => {
                announcedRef.current = new Set();
                const out = await run("Queue",
                  () => queueRoyale(mode, partyCode));
                if (out?.merged) {
                  setNote(`✅ In lobby ${out.merged.code} (${out.merged.mode}${out.merged.map ? ` · ${out.merged.map}` : ""}) — queue was free. Humans have up to 45 seconds to join; labelled AI bots fill the rest. Ready up, then drop for ${dropCost}.`);
                } else if (out) {
                  setNote("Queued — waiting for the lobby state from the server…");
                }
              }}
              className="btn-primary min-h-[48px] px-5 text-sm font-black disabled:opacity-60">
              {busy === "Queue" ? "Queueing…" : "🎟️ Queue for human lobby (free)"}
            </button>
          </div>
        </div>
      )}

      {match && (
        <div className="mt-3 rounded-2xl border border-fuchsia-300/25 bg-fuchsia-500/10 p-4">
          <div aria-live="polite">
            <h3 className="font-bold text-white">
              Lobby {match.code} · {match.mode}
              {match.map ? ` · ${match.map}` : ""} · {match.status}
            </h3>
            <p className="mt-1 text-sm text-slate-100">
              👤 {humans.length} human{humans.length === 1 ? "" : "s"} ·{" "}
              🤖 {bots.length} AI bot{bots.length === 1 ? "" : "s"} ·{" "}
              {match.players.length}/{ROYALE_LOBBY_SIZE} seats
              {match.players.length < ROYALE_LOBBY_SIZE
                ? ` — ${ROYALE_LOBBY_SIZE - match.players.length} open seat(s) will be filled by labelled AI bots at drop` : ""}
            </p>
            {secondsLeft !== null && secondsLeft > 0 ? (
              <p className="mt-1 text-lg font-black text-amber-200"
                role="timer"
                aria-label={`Synchronized drop in ${secondsLeft} seconds`}>
                ⏱️ Synchronized drop in {Math.floor(secondsLeft / 60)}:
                {String(secondsLeft % 60).padStart(2, "0")}
              </p>
            ) : secondsLeft !== null ? (
              <p className="mt-1 text-lg font-black text-emerald-200">
                🪂 Drop window open — drop now to land with your lobby.
              </p>
            ) : inLobby ? (
              <p className="mt-1 text-sm text-slate-200">
                ⏱️ 45-second lobby: waiting for humans / host start —
                the server countdown appears here when the drop is set.
              </p>
            ) : null}
            {Math.abs(skewMs) > 2000 && (
              <p className="mt-1 text-xs text-amber-100">
                Note: your device clock differs from the server by
                about {Math.round(Math.abs(skewMs) / 1000)}s — the
                countdown above is corrected to server time.
              </p>
            )}
          </div>
          <p className="sr-only" aria-live="polite">{announce}</p>

          <ul aria-label="Lobby roster — humans and labelled AI bots"
            className="mt-3 grid gap-1.5 sm:grid-cols-2">
            {match.players.slice(0, ROYALE_LOBBY_SIZE).map((p, i) => (
              <li key={`${p.displayName}-${i}`}
                className="flex min-h-[44px] items-center gap-2 rounded-xl bg-black/30 px-3 py-2 text-sm text-slate-100">
                <span aria-hidden="true">{p.isBot ? "🤖" : "👤"}</span>
                <b className="text-white">{p.displayName}</b>
                <span className="text-xs text-slate-300">
                  {p.isBot ? "(AI bot)" : "(human)"}
                  {p.isMe ? " · you" : ""}
                  {p.team ? ` · team ${p.team}` : ""}
                  {p.ready ? " · ready ✓" : ` · ${p.status}`}
                  {p.placement ? ` · finished #${p.placement}` : ""}
                  {p.kills !== null && p.placement
                    ? ` · ${p.kills} eliminations` : ""}
                </span>
              </li>
            ))}
            {match.players.length === 0 && (
              <li className="text-sm text-slate-300">
                Roster loading from the server…
              </li>
            )}
          </ul>

          {match.events.length > 0 && (
            <ul aria-label="Lobby events" aria-live="polite"
              className="mt-2 space-y-0.5 text-xs text-slate-300">
              {match.events.slice(-5).map((e, i) => (
                <li key={`${e.seq}-${i}`}>• {e.text}</li>
              ))}
            </ul>
          )}

          {inLobby && (
            <StarstreamPresence
              kind="royale"
              roomKey={match.code}
              label={`Lobby ${match.code} realtime — server lobby polling above is the record`}
              onNudge={() => {
                const cur = matchRef.current;
                if (!cur) return;
                const sinceSeq = cur.events.length
                  ? Math.max(...cur.events.map((e) => e.seq)) : 0;
                void getRoyaleMatch(cur.code, cur.version ?? 0, sinceSeq)
                  .then((r) => {
                    if (r.live && r.match) {
                      setMatch((prev) => mergeMatch(prev, r.match as RoyaleMatch));
                    }
                  })
                  .catch(() => { /* polling remains the record */ });
              }}
            />
          )}

          {inLobby && (
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" disabled={Boolean(busy)}
                onClick={async () => {
                  const out = await run("Ready",
                    () => royaleAction(match.code, "ready"));
                  if (out) setNote("✅ You're marked ready (free).");
                }}
                className="min-h-[48px] rounded-full bg-emerald-600 px-5 py-2 font-bold text-white disabled:opacity-60">
                ✓ Ready (free)
              </button>
              <button type="button" disabled={Boolean(busy)}
                onClick={async () => {
                  const out = await run("Start",
                    () => royaleAction(match.code, "start"));
                  if (out) setNote("▶️ Start requested — watch the server countdown above; everyone drops together at zero.");
                }}
                className="min-h-[48px] rounded-full bg-indigo-600 px-5 py-2 font-bold text-white disabled:opacity-60">
                ▶️ Start countdown (host)
              </button>
              <button type="button" disabled={Boolean(busy) || dropped}
                onClick={async () => {
                  const out = await run("Drop",
                    () => royaleAction(match.code, "drop"),
                    { dropped: true });
                  if (out) {
                    const charged = out.merged?.creditsCharged;
                    setNote(`🪂 Drop confirmed by the server${charged !== null && charged !== undefined
                      ? ` — ${charged} credit(s) charged` : ` — ${dropCost}`}. The arena below now uses your lobby seed + roster and will NOT charge again. Tap “Drop in” in the arena to land.`);
                    document.getElementById("magic-royale-arena")
                      ?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }
                }}
                className="btn-primary min-h-[48px] px-5 text-sm font-black disabled:opacity-60">
                {dropped ? "🪂 Dropped — land in the arena below"
                  : `🪂 Drop — ${dropCost}, server-charged on success`}
              </button>
              <Link
                href={`/starphone?tab=calls&party=${encodeURIComponent(partyCode.trim() || match.code)}`}
                className="inline-flex min-h-[48px] items-center rounded-full bg-slate-700 px-5 py-2 font-semibold text-white">
                📱 Party voice via Starphone (group cap 4 · host 2
                credits connect-only · joiners free)
              </Link>
              <button type="button" disabled={Boolean(busy) || dropped}
                onClick={async () => {
                  const out = await run("Leave",
                    () => royaleAction(match.code, "leave"));
                  if (out) {
                    clearRoyaleHandoff();
                    setMatch(null);
                    setNote("Left the lobby — free, nothing charged. Solo AI-bot arena below is unchanged.");
                  }
                }}
                className="min-h-[48px] rounded-full bg-slate-800 px-5 py-2 font-semibold text-white disabled:opacity-60">
                Leave lobby (free before drop)
              </button>
            </div>
          )}
          {TERMINAL.test(match.status) && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <p className="text-sm text-slate-100" aria-live="polite">
                🏁 Match {match.status} — placements above are the
                server-reported results.
              </p>
              <button type="button"
                onClick={() => { clearRoyaleHandoff(); setMatch(null); setNote(""); }}
                className="min-h-[48px] rounded-full bg-white/10 px-5 py-2 font-semibold text-white ring-1 ring-white/25">
                Queue again (free)
              </button>
            </div>
          )}
          {match.note && (
            <p className="mt-2 text-xs text-slate-300">{match.note}</p>
          )}
        </div>
      )}

      {note && <p className="mt-3 text-sm text-cyan-100" role="status">{note}</p>}
      <p className="mt-2 text-xs text-slate-400">
        {ROYALE_HONEST_LABEL} Everyone in the lobby shares the same
        seed, roster and drop moment; fighting happens on your
        device and your placement/eliminations are reported back
        for the shared results. No pay-to-win; cosmetics only.
      </p>
    </Card>
  );
}
