"use client";
/* Starstream presence chip (v42): honest realtime state over the
 * existing polling roster, which stays the record. Hosts
 * dynamic-import this (ssr:false) so first-load budgets hold; the
 * Apinator SDK itself loads only inside lib/starstream.ts after
 * the backend reports the lane enabled. Presence/chat/emotes are
 * free — realtime never charges credits. */
import { useEffect, useRef, useState } from "react";
import {
  connectStarstream, STARSTREAM_OFF_KEY,
  type StarstreamKind, type StarstreamMember, type StarstreamState,
} from "@/lib/starstream";

export interface StarstreamPresenceProps {
  kind: StarstreamKind;
  roomKey: string;
  planetId?: string;
  label?: string;
  visible?: boolean;
  onNudge?: (data: unknown) => void;
}

function chipText(state: StarstreamState, detail: string): string {
  switch (state) {
    case "live":
      return "✨ Starstream live presence (via Apinator)";
    case "reconnecting":
      return "Starstream reconnecting — polling presence meanwhile";
    case "connecting":
      return "Starstream connecting — polling presence meanwhile";
    case "off-data-saver":
      return detail === "toggle-off"
        ? "Starstream off (your toggle) — polling presence"
        : "Starstream off (data saver) — polling presence";
    default:
      return detail === "key-pending"
        ? "Starstream key-pending — polling presence"
        : "Starstream unavailable — polling presence";
  }
}

export default function StarstreamPresence({
  kind, roomKey, planetId, label, visible, onNudge,
}: StarstreamPresenceProps) {
  const [state, setState] = useState<StarstreamState>("connecting");
  const [detail, setDetail] = useState("");
  const [members, setMembers] = useState<StarstreamMember[]>([]);
  const [toggledOff, setToggledOff] = useState(false);
  const [epoch, setEpoch] = useState(0);
  const nudgeRef = useRef(onNudge);
  nudgeRef.current = onNudge;

  useEffect(() => {
    try { setToggledOff(localStorage.getItem(STARSTREAM_OFF_KEY) === "1"); }
    catch { /* storage blocked */ }
  }, [epoch]);

  useEffect(() => {
    if (!roomKey) return;
    setMembers([]);
    const handle = connectStarstream({
      kind, roomKey, planetId, visible,
      onMembers: setMembers,
      onNudge: (data) => nudgeRef.current?.(data),
      onState: (next, nextDetail) => {
        setState(next);
        setDetail(nextDetail ?? "");
        if (next !== "live") setMembers([]);
      },
    });
    return () => handle.disconnect();
  }, [kind, roomKey, planetId, visible, epoch]);

  if (!roomKey) return null;

  const toggle = () => {
    try {
      if (toggledOff) localStorage.removeItem(STARSTREAM_OFF_KEY);
      else localStorage.setItem(STARSTREAM_OFF_KEY, "1");
    } catch { /* storage blocked: epoch bump still retries */ }
    setEpoch((e) => e + 1);
  };

  return (
    <div className="mt-3 rounded-2xl border border-cyan-300/20 bg-cyan-500/5 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span role="status" aria-live="polite"
          className="rounded-full bg-black/40 px-3 py-1 text-xs font-bold text-cyan-100">
          {chipText(state, detail)}
        </span>
        {label && (
          <span className="text-xs text-slate-300">{label}</span>
        )}
        <button type="button" onClick={toggle}
          aria-label={toggledOff
            ? "Turn Starstream live presence on (free; polling presence stays either way)"
            : "Turn Starstream live presence off and use polling presence only (free)"}
          aria-pressed={toggledOff}
          className="min-h-[44px] rounded-full bg-white/10 px-4 py-1 text-xs font-bold text-white ring-1 ring-white/25">
          {toggledOff ? "Turn Starstream on" : "Turn Starstream off"}
        </button>
      </div>
      {state === "live" && members.length > 0 && (
        <ul aria-label="Starstream live roster (supplementary)"
          className="mt-2 flex flex-wrap gap-1.5">
          {members.map((m) => (
            <li key={m.userId}
              className="rounded-full bg-black/40 px-3 py-1 text-xs text-slate-100">
              👤 {m.name}
            </li>
          ))}
        </ul>
      )}
      {state === "live" && members.length === 0 && (
        <p className="mt-2 text-xs text-slate-300">
          Connected — no other visible explorers in this room on
          Starstream right now.
        </p>
      )}
      <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
        Supplementary realtime only: the polling roster/state here
        remains the record, and a Starstream nudge just refetches
        it. Presence, chat and emotes are free — realtime never
        charges credits. Appear-offline and blocked explorers are
        filtered from this roster.
      </p>
    </div>
  );
}
