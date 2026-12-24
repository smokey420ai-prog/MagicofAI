"use client";
/* Starphone HUD (v39): the phone on each avatar, floating on every
 * signed-in page. Badges for friend requests/invites/ringing calls,
 * quick links to friends/calls/map/flight/party, incoming-call
 * banner. Polling badges (45s) — presence/transport honesty: voice
 * audio is WebRTC peer-to-peer when browsers connect, voice notes
 * are the labelled fallback; nothing here fakes realtime. */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { godGet } from "@/lib/god";

interface HudShape {
  friend_code: string;
  settings: { do_not_disturb: boolean; friend_only: boolean;
              stranger_calls: boolean; location_sharing: string };
  incoming_requests: number; pending_invites: number;
  ringing: { id: string; group_call: boolean;
             other: { name: string } | null }[];
  badge: number;
}

export default function StarphoneHud() {
  const [hud, setHud] = useState<HudShape | null>(null);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    const r = await godGet<HudShape>("v1/starphone/hud", true);
    if (r.live && r.data) setHud(r.data);
  }, []);

  useEffect(() => {
    void load();
    const id = window.setInterval(() => void load(), 45000);
    return () => window.clearInterval(id);
  }, [load]);

  const ringing = hud?.ringing?.[0];

  return (
    <div className="fixed bottom-24 right-3 z-50 flex flex-col items-end gap-2 sm:bottom-28">
      {ringing && (
        <div role="alert"
          className="max-w-[300px] rounded-3xl border border-emerald-300/50 bg-emerald-950/95 p-3 text-sm text-emerald-50 shadow-2xl">
          <p className="font-bold">
            📞 {ringing.group_call ? "Group call" : "Starphone call"}{" "}
            from {ringing.other?.name ?? "a friend"}
          </p>
          <p className="mt-1 text-xs">
            Voice-to-voice across the Multiverse through your
            Starphone{ringing.group_call
              ? " — group mesh, up to 4 people" : ""}. Caller/
            group host pays only when voice actually connects;
            you pay nothing to answer or join, and declined/
            missed/failed-before-connect calls are never
            charged. Owner James free.
          </p>
          <Link href="/starphone?tab=calls"
            className="mt-2 inline-flex min-h-[48px] items-center rounded-full bg-emerald-500 px-5 py-2 font-bold text-white">
{ringing.group_call ? "Join group / decline"
              : "Answer / decline"}
          </Link>
        </div>
      )}
      {open && (
        <nav aria-label="Starphone quick menu"
          className="w-[280px] rounded-3xl border border-white/15 bg-slate-950/95 p-3 text-sm text-slate-100 shadow-2xl">
          <p className="font-bold text-white">📱 Starphone — your avatar phone</p>
          <p className="mt-1 text-xs text-slate-300">
            {hud ? `Your friend code ${hud.friend_code}. ` : ""}
            Call friends voice-to-voice across the Multiverse,
            navigate your personal map, teleport to unlocked
            planets, fly your spaceship to new planets, party up
            on the same planet.
            {hud?.settings.do_not_disturb
              ? " 🌙 Do-not-disturb is ON." : ""}
          </p>
          <div className="mt-2 grid gap-1">
            {[
              ["/starphone?tab=friends", `👥 Friends & requests${hud?.incoming_requests ? ` (${hud.incoming_requests} new)` : ""}`],
              ["/starphone?tab=calls", "📞 Calls & voice notes"],
              ["/starphone?tab=invites", `📩 Invites${hud?.pending_invites ? ` (${hud.pending_invites} pending)` : ""}`],
              ["/starphone?tab=map", "🗺️ My map — unlock & teleport"],
              ["/starphone?tab=flight", "🚀 Fly spaceship to a new planet"],
              ["/starphone?tab=party", "🎮 Party co-op quests & mini-games"],
              ["/starphone?tab=settings", "🛡️ Safety, DND, location sharing"],
            ].map(([href, label]) => (
              <Link key={href} href={href} onClick={() => setOpen(false)}
                className="flex min-h-[48px] items-center rounded-2xl bg-white/5 px-3 py-2 font-semibold text-white hover:bg-white/10">
                {label}
              </Link>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-slate-400">
            Friend-only by default, stranger calls off, no real
            phone numbers, location planet-level opt-in only.
            Teleport/flight/scan/calls cost credits shown first,
            success-only; owner James 0/all unlocked.
          </p>
        </nav>
      )}
      <button onClick={() => { setOpen((v) => !v); void load(); }}
        aria-expanded={open}
        aria-label={`Open Starphone, your avatar phone${hud?.badge ? `, ${hud.badge} waiting` : ""}`}
        className="relative flex min-h-[60px] min-w-[60px] items-center justify-center rounded-full border border-fuchsia-300/50 bg-fuchsia-700 text-2xl shadow-2xl">
        <span aria-hidden>📱</span>
        {Boolean(hud?.badge) && (
          <span className="absolute -right-1 -top-1 flex min-h-[24px] min-w-[24px] items-center justify-center rounded-full bg-rose-500 px-1 text-xs font-bold text-white"
            aria-hidden>
            {hud?.badge}
          </span>
        )}
      </button>
    </div>
  );
}
