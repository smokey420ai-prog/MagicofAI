"use client";
/* Phone game controls (v45): reusable on-screen analog stick + action
 * buttons for walkable scenes, plus keyboard (WASD/arrows/Space/Shift/
 * E/F/T) emitting the same callbacks. The consumer owns game state;
 * this component only reports input. Left-handed layout and control
 * size persist on-device in localStorage "moa-controls-v45". */
import { useCallback, useEffect, useRef, useState } from "react";

export interface PhoneGameControlsProps {
  /** Analog move vector, x/y in [-1, 1] (y down-positive, screen space). */
  onMove: (x: number, y: number, running: boolean) => void;
  onJump?: () => void;
  onAttack?: () => void;
  onHold?: () => void;
  onRunToggle?: (running: boolean) => void;
  onPickup?: () => void;
  onShoot?: () => void;
  onTalk?: () => void;
  /** Show the contextual Pick Up button only when something is near. */
  pickupAvailable?: boolean;
  /** Set false when the scene already handles the keyboard itself. */
  keyboard?: boolean;
  className?: string;
}

type ControlSize = "compact" | "regular" | "large";
interface ControlSettings { leftHanded: boolean; size: ControlSize }

const SETTINGS_KEY = "moa-controls-v45";
const SIZES: Record<ControlSize, { stick: number; btn: number }> = {
  compact: { stick: 104, btn: 52 },
  regular: { stick: 128, btn: 60 },
  large: { stick: 152, btn: 72 },
};

function loadSettings(): ControlSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null");
    if (raw && typeof raw === "object") {
      return {
        leftHanded: raw.leftHanded === true,
        size: raw.size === "compact" || raw.size === "large" ? raw.size : "regular",
      };
    }
  } catch { /* on-device defaults below */ }
  return { leftHanded: false, size: "regular" };
}

export default function PhoneGameControls({
  onMove, onJump, onAttack, onHold, onRunToggle, onPickup, onShoot, onTalk,
  pickupAvailable = false, keyboard = true, className = "",
}: PhoneGameControlsProps) {
  const [settings, setSettings] = useState<ControlSettings>({ leftHanded: false, size: "regular" });
  const [running, setRunning] = useState(false);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [showSettings, setShowSettings] = useState(false);
  const stickRef = useRef<HTMLDivElement>(null);
  const pointerId = useRef<number | null>(null);
  const keys = useRef<Set<string>>(new Set());
  // Latest callbacks/running for the keyboard listener without re-binding.
  const cb = useRef({ onMove, onJump, onAttack, onHold, onPickup, onShoot, onTalk, running });
  cb.current = { onMove, onJump, onAttack, onHold, onPickup, onShoot, onTalk, running };

  useEffect(() => { setSettings(loadSettings()); }, []);
  const save = (next: ControlSettings) => {
    setSettings(next);
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  };

  const toggleRun = useCallback(() => {
    setRunning((r) => { onRunToggle?.(!r); return !r; });
  }, [onRunToggle]);

  /* ---- analog stick (pointer events, works for touch + mouse) ---- */
  const stickMove = (e: React.PointerEvent) => {
    const el = stickRef.current;
    if (!el || pointerId.current !== e.pointerId) return;
    const rect = el.getBoundingClientRect();
    const radius = rect.width / 2;
    let dx = (e.clientX - (rect.left + radius)) / radius;
    let dy = (e.clientY - (rect.top + radius)) / radius;
    const mag = Math.hypot(dx, dy);
    if (mag > 1) { dx /= mag; dy /= mag; }
    if (Math.hypot(dx, dy) < 0.12) { dx = 0; dy = 0; } // dead zone
    setKnob({ x: dx, y: dy });
    onMove(dx, dy, running);
  };
  const stickEnd = (e: React.PointerEvent) => {
    if (pointerId.current !== e.pointerId) return;
    pointerId.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0, running);
  };

  /* ---- keyboard: WASD/arrows move, Space jump, Shift run-toggle,
   * E pick up, F attack, T talk. Ignored while typing. ---- */
  useEffect(() => {
    if (!keyboard) return;
    const typing = () => {
      const a = document.activeElement;
      return !!a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" ||
        a.tagName === "SELECT" || (a as HTMLElement).isContentEditable);
    };
    const emitKeys = () => {
      const k = keys.current;
      const x = (k.has("d") || k.has("arrowright") ? 1 : 0) - (k.has("a") || k.has("arrowleft") ? 1 : 0);
      const y = (k.has("s") || k.has("arrowdown") ? 1 : 0) - (k.has("w") || k.has("arrowup") ? 1 : 0);
      const mag = Math.hypot(x, y) || 1;
      cb.current.onMove(x / mag, y / mag, cb.current.running);
    };
    const down = (e: KeyboardEvent) => {
      if (typing() || e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
        keys.current.add(key); emitKeys();
      } else if (e.repeat) return;
      else if (key === " ") { e.preventDefault(); cb.current.onJump?.(); }
      else if (key === "shift") toggleRun();
      else if (key === "e") cb.current.onPickup?.();
      else if (key === "f") cb.current.onAttack?.();
      else if (key === "t") cb.current.onTalk?.();
    };
    const up = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (keys.current.delete(key)) emitKeys();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, [keyboard, toggleRun]);

  const { stick, btn } = SIZES[settings.size];
  const stickSide = settings.leftHanded ? "right-3" : "left-3";
  const buttonsSide = settings.leftHanded ? "left-3" : "right-3";

  const actionBtn = (
    label: string, icon: string, fn: (() => void) | undefined, extra = "",
  ) => (
    <button type="button" aria-label={label} title={label}
      onPointerDown={(e) => { e.preventDefault(); fn?.(); }}
      className={`pointer-events-auto grid touch-none select-none place-items-center rounded-full border border-white/25 bg-[#160b33]/80 text-white shadow-lg backdrop-blur active:bg-violet-600/80 ${extra}`}
      style={{ width: Math.max(48, btn), height: Math.max(48, btn), minWidth: 48, minHeight: 48 }}>
      <span aria-hidden className="text-xl leading-none">{icon}</span>
      <span className="sr-only">{label}</span>
    </button>
  );

  return (
    <div className={`pointer-events-none fixed inset-x-0 bottom-28 z-40 ${className}`}
      aria-label="Phone game controls">
      {/* analog stick */}
      <div ref={stickRef} role="application" aria-label="Move stick — drag to move"
        className={`pointer-events-auto absolute bottom-0 ${stickSide} touch-none select-none rounded-full border border-white/25 bg-white/10 backdrop-blur`}
        style={{ width: stick, height: stick }}
        onPointerDown={(e) => {
          pointerId.current = e.pointerId;
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
          stickMove(e);
        }}
        onPointerMove={stickMove}
        onPointerUp={stickEnd}
        onPointerCancel={stickEnd}>
        <div aria-hidden className="absolute rounded-full bg-violet-400/80 shadow-glow"
          style={{
            width: stick * 0.42, height: stick * 0.42,
            left: `calc(50% - ${stick * 0.21}px + ${knob.x * stick * 0.26}px)`,
            top: `calc(50% - ${stick * 0.21}px + ${knob.y * stick * 0.26}px)`,
          }} />
      </div>

      {/* action buttons */}
      <div className={`absolute bottom-0 ${buttonsSide} flex flex-col items-end gap-2`}>
        {pickupAvailable && (
          <button type="button" aria-label="Pick up" onPointerDown={(e) => { e.preventDefault(); onPickup?.(); }}
            className="pointer-events-auto min-h-[48px] touch-none select-none rounded-full border border-amber-300/60 bg-amber-500/90 px-4 font-semibold text-white shadow-lg">
            ✋ Pick Up
          </button>
        )}
        <div className="grid grid-cols-3 gap-2">
          {actionBtn("Talk", "💬", onTalk)}
          {actionBtn("Shoot", "✨", onShoot)}
          {actionBtn(running ? "Run on — tap to walk" : "Run — tap to run", "🏃", toggleRun,
            running ? "border-emerald-300/70 bg-emerald-600/80" : "")}
          {actionBtn("Hold", "✊", onHold)}
          {actionBtn("Attack", "⚔️", onAttack)}
          {actionBtn("Jump", "⬆️", onJump)}
        </div>
        <button type="button" aria-label="Control settings" aria-expanded={showSettings}
          onClick={() => setShowSettings((s) => !s)}
          className="pointer-events-auto min-h-[48px] rounded-full border border-white/20 bg-[#160b33]/80 px-4 text-sm text-white backdrop-blur">
          ⚙️ Controls
        </button>
        {showSettings && (
          <div className="pointer-events-auto w-56 rounded-2xl border border-white/15 bg-[#120826]/95 p-3 text-sm text-white shadow-2xl">
            <label className="flex min-h-[48px] items-center justify-between gap-2">
              Left-handed
              <input type="checkbox" className="h-6 w-6" checked={settings.leftHanded}
                onChange={(e) => save({ ...settings, leftHanded: e.target.checked })} />
            </label>
            <label className="flex min-h-[48px] items-center justify-between gap-2">
              Size
              <select aria-label="Control size" className="min-h-[48px] rounded-lg bg-white/10 px-2"
                value={settings.size}
                onChange={(e) => save({ ...settings, size: e.target.value as ControlSize })}>
                <option value="compact">Compact</option>
                <option value="regular">Regular</option>
                <option value="large">Large</option>
              </select>
            </label>
            <p className="text-xs text-slate-400">
              Keyboard: WASD/arrows move · Space jump · Shift run · E pick up · F attack · T talk.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
