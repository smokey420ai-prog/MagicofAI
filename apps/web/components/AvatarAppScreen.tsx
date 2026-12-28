"use client";
/* Avatar app screen (v46): the translucent bluish VR mini screen that
 * pops up in front of your eyes when you tell your AI assistant avatar
 * (voice or text, via the command deck / wrist phone) what app to
 * launch or what you are trying to do. The avatar auto-launches the
 * app/tool on this screen — same style as the v45 video screen.
 * Inside tools run inside (same-origin frame); launch-only tools are
 * labelled and hand off to the official site from the launcher page,
 * never faked as running here. Nothing is charged by this screen:
 * actions inside show cost first, charge only on success, owner
 * James always 0.
 *
 * Controls: analog stick = mouse cursor on the screen, bottom button
 * = clicker (hold + stick = drag), scroll toggle, mini on-screen
 * keyboard on phone; on computer the real mouse moves the cursor and
 * the real keyboard types. Gamepad: left stick cursor, A click,
 * B close, Y keyboard. Esc closes. Reduced-motion: no pop animation. */
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export interface AppScreenRequest { label: string; href: string; note?: string }
export const APP_SCREEN_EVENT = "moa:app-screen";

const KEYS = [
  "1234567890", "qwertyuiop", "asdfghjkl", "zxcvbnm",
];

export default function AvatarAppScreen() {
  const router = useRouter();
  const [req, setReq] = useState<AppScreenRequest | null>(null);
  const [cursor, setCursor] = useState({ x: 50, y: 40 }); // % of screen
  const [scrollMode, setScrollMode] = useState(false);
  const [keyboard, setKeyboard] = useState(false);
  const [shift, setShift] = useState(false);
  const [pressed, setPressed] = useState(false);
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const screenRef = useRef<HTMLDivElement | null>(null);
  const stickRef = useRef<HTMLDivElement | null>(null);
  const vel = useRef({ x: 0, y: 0 });
  const raf = useRef<number | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  const close = useCallback(() => setReq(null), []);

  useEffect(() => {
    const onReq = (e: Event) => {
      const detail = (e as CustomEvent<AppScreenRequest>).detail;
      if (detail?.href) { setReq(detail); setCursor({ x: 50, y: 40 }); }
    };
    window.addEventListener(APP_SCREEN_EVENT, onReq);
    return () => window.removeEventListener(APP_SCREEN_EVENT, onReq);
  }, []);

  useEffect(() => {
    if (req) closeRef.current?.focus();
  }, [req]);

  /* Cursor motion loop driven by stick velocity (touch stick or gamepad). */
  const tick = useCallback(() => {
    const v = vel.current;
    if (v.x || v.y) {
      if (scrollMode) {
        try { frameRef.current?.contentWindow?.scrollBy(v.x * 14, v.y * 14); } catch { /* cross-origin guard */ }
      } else {
        setCursor((c) => ({
          x: Math.min(98, Math.max(2, c.x + v.x * 1.6)),
          y: Math.min(96, Math.max(4, c.y + v.y * 1.6)),
        }));
        if (pressed) dragMove();
      }
    }
    raf.current = requestAnimationFrame(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrollMode, pressed, cursor]);

  useEffect(() => {
    if (!req) return;
    raf.current = requestAnimationFrame(tick);
    return () => { if (raf.current) cancelAnimationFrame(raf.current); };
  }, [req, tick]);

  /* Gamepad parity: left stick cursor, A click, B close, Y keyboard. */
  useEffect(() => {
    if (!req) return;
    let rafId = 0; let prevA = false; let prevB = false; let prevY = false;
    const poll = () => {
      const gp = navigator.getGamepads?.().find(Boolean);
      if (gp) {
        const dz = (n: number) => (Math.abs(n) < 0.18 ? 0 : n);
        if (!vel.current.x && !vel.current.y) {
          vel.current = { x: dz(gp.axes[0] ?? 0), y: dz(gp.axes[1] ?? 0) };
          setTimeout(() => { vel.current = { x: 0, y: 0 }; }, 30);
        }
        const a = !!gp.buttons[0]?.pressed, b = !!gp.buttons[1]?.pressed, y = !!gp.buttons[3]?.pressed;
        if (a && !prevA) clickAtCursor();
        if (b && !prevB) close();
        if (y && !prevY) setKeyboard((k) => !k);
        prevA = a; prevB = b; prevY = y;
      }
      rafId = requestAnimationFrame(poll);
    };
    rafId = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [req, cursor, close]);

  const framePoint = () => {
    const f = frameRef.current; if (!f) return null;
    const r = f.getBoundingClientRect();
    return { x: (cursor.x / 100) * r.width, y: (cursor.y / 100) * r.height };
  };

  const targetEl = (): HTMLElement | null => {
    try {
      const doc = frameRef.current?.contentDocument; const p = framePoint();
      if (!doc || !p) return null;
      return doc.elementFromPoint(p.x, p.y) as HTMLElement | null;
    } catch { return null; }
  };

  const clickAtCursor = () => {
    const el = targetEl();
    if (!el) return;
    const clickable = (el.closest("a,button,input,select,textarea,[role='button'],label") as HTMLElement | null) ?? el;
    clickable.focus?.();
    clickable.click?.();
  };

  const dragMove = () => {
    const el = targetEl(); const p = framePoint();
    if (!el || !p) return;
    el.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientX: p.x, clientY: p.y }));
  };

  const pressDown = () => {
    setPressed(true);
    const el = targetEl(); const p = framePoint();
    if (el && p) el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, clientX: p.x, clientY: p.y }));
  };
  const pressUp = () => {
    setPressed(false);
    const el = targetEl(); const p = framePoint();
    if (el && p) el.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, clientX: p.x, clientY: p.y }));
  };

  /* Mini keyboard types into the focused field inside the screen. */
  const typeKey = (key: string) => {
    try {
      const doc = frameRef.current?.contentDocument;
      const el = doc?.activeElement as HTMLInputElement | HTMLTextAreaElement | null;
      if (!doc || !el || !("value" in el)) return;
      const start = el.selectionStart ?? el.value.length;
      const end = el.selectionEnd ?? start;
      if (key === "⌫") {
        el.value = el.value.slice(0, Math.max(0, start - 1)) + el.value.slice(end);
        el.setSelectionRange(Math.max(0, start - 1), Math.max(0, start - 1));
      } else if (key === "⏎") {
        el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
        (el as HTMLInputElement).form?.requestSubmit?.();
        return;
      } else {
        const ch = key === "␣" ? " " : shift ? key.toUpperCase() : key;
        el.value = el.value.slice(0, start) + ch + el.value.slice(end);
        el.setSelectionRange(start + 1, start + 1);
      }
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    } catch { /* same-origin only; ignore */ }
  };

  const stickMove = (clientX: number, clientY: number) => {
    const el = stickRef.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const dx = (clientX - (r.left + r.width / 2)) / (r.width / 2);
    const dy = (clientY - (r.top + r.height / 2)) / (r.height / 2);
    const clamp = (n: number) => Math.max(-1, Math.min(1, n));
    vel.current = { x: clamp(dx), y: clamp(dy) };
  };

  if (!req) return null;
  const src = req.href + (req.href.includes("?") ? "&" : "?") + "vr-screen=1";

  return (
    <div role="dialog" aria-modal="true" aria-label={`Avatar app screen: ${req.label}`}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-2 backdrop-blur-[2px]"
      onKeyDown={(e) => { if (e.key === "Escape") close(); }}>
      <div ref={screenRef}
        className="flex max-h-[96dvh] w-[min(96vw,860px)] flex-col rounded-[1.6rem] border border-cyan-200/50 bg-cyan-400/10 shadow-[0_0_60px_rgba(34,211,238,0.35)] backdrop-blur-md motion-safe:animate-[moa-pop_.25s_ease-out]">
        <style>{`@keyframes moa-pop{from{transform:scale(.94);opacity:.4}to{transform:scale(1);opacity:1}}`}</style>
        <div className="flex items-center gap-2 px-3 py-2 text-white">
          <span aria-hidden>🖥️</span>
          <p className="min-w-0 flex-1 truncate text-sm font-semibold">{req.label}</p>
          <button type="button" aria-label="Open full page instead"
            onClick={() => { const href = req.href; close(); router.push(href); }}
            className="min-h-[44px] rounded-full bg-white/15 px-3 text-sm">Full page</button>
          <button ref={closeRef} type="button" aria-label="Close app screen" onClick={close}
            className="grid min-h-[44px] min-w-[44px] place-items-center rounded-full bg-white/15">✕</button>
        </div>
        {req.note && <p className="px-3 pb-1 text-xs text-cyan-100/90">{req.note}</p>}
        <p className="px-3 pb-1 text-xs text-cyan-100/80" aria-live="polite">
          Your avatar launched this for you. Analog stick = mouse, CLICK = clicker, Esc closes.
          Actions inside show cost first, charged only on success; owner James 0.
        </p>
        <div className="relative mx-2 flex-1 overflow-hidden rounded-2xl border border-cyan-100/30 bg-[#0b0620]/85"
          onMouseMove={(e) => {
            const r = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
            setCursor({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
          }}>
          <iframe ref={frameRef} src={src} title={req.label}
            className="h-[52dvh] w-full border-0 sm:h-[56dvh]" />
          {/* stick-as-mouse cursor */}
          <div aria-hidden className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2 text-xl drop-shadow-[0_0_6px_rgba(34,211,238,0.9)]"
            style={{ left: `${cursor.x}%`, top: `${cursor.y}%` }}>➤</div>
        </div>

        {keyboard && (
          <div aria-label="Mini keyboard" className="mx-2 mt-2 space-y-1 rounded-2xl bg-black/45 p-2">
            {KEYS.map((row) => (
              <div key={row} className="flex justify-center gap-1">
                {row.split("").map((k) => (
                  <button key={k} type="button" aria-label={`Type ${k}`} onClick={() => typeKey(k)}
                    className="min-h-[44px] min-w-[34px] flex-1 rounded-lg bg-white/15 text-white">
                    {shift ? k.toUpperCase() : k}
                  </button>
                ))}
              </div>
            ))}
            <div className="flex gap-1">
              <button type="button" aria-label="Shift" aria-pressed={shift} onClick={() => setShift((s) => !s)}
                className="min-h-[44px] flex-1 rounded-lg bg-white/15 text-white">⇧</button>
              <button type="button" aria-label="Space" onClick={() => typeKey("␣")}
                className="min-h-[44px] flex-[3] rounded-lg bg-white/15 text-white">space</button>
              <button type="button" aria-label="Backspace" onClick={() => typeKey("⌫")}
                className="min-h-[44px] flex-1 rounded-lg bg-white/15 text-white">⌫</button>
              <button type="button" aria-label="Enter" onClick={() => typeKey("⏎")}
                className="min-h-[44px] flex-1 rounded-lg bg-cyan-600 text-white">⏎</button>
            </div>
          </div>
        )}

        {/* control cluster: stick (mouse) + bottom clicker button */}
        <div className="flex items-end justify-between gap-3 px-3 py-3 text-white">
          <div ref={stickRef} role="slider" aria-label="Analog stick mouse — drag to move cursor"
            aria-valuetext={`Cursor ${Math.round(cursor.x)} percent across, ${Math.round(cursor.y)} percent down`}
            tabIndex={0}
            onKeyDown={(e) => {
              const step = e.shiftKey ? 6 : 2;
              if (e.key === "ArrowLeft") setCursor((c) => ({ ...c, x: Math.max(2, c.x - step) }));
              if (e.key === "ArrowRight") setCursor((c) => ({ ...c, x: Math.min(98, c.x + step) }));
              if (e.key === "ArrowUp") setCursor((c) => ({ ...c, y: Math.max(4, c.y - step) }));
              if (e.key === "ArrowDown") setCursor((c) => ({ ...c, y: Math.min(96, c.y + step) }));
              if (e.key === "Enter" || e.key === " ") { e.preventDefault(); clickAtCursor(); }
            }}
            onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); stickMove(e.clientX, e.clientY); }}
            onPointerMove={(e) => { if (e.buttons) stickMove(e.clientX, e.clientY); }}
            onPointerUp={() => { vel.current = { x: 0, y: 0 }; }}
            onPointerCancel={() => { vel.current = { x: 0, y: 0 }; }}
            className="grid h-24 w-24 shrink-0 touch-none place-items-center rounded-full border border-cyan-200/50 bg-white/10 text-2xl">
            🕹️
          </div>
          <div className="flex flex-col items-center gap-2">
            <div className="flex gap-2">
              <button type="button" aria-label="Toggle scroll mode" aria-pressed={scrollMode}
                onClick={() => setScrollMode((s) => !s)}
                className={`min-h-[44px] rounded-full px-3 text-sm ${scrollMode ? "bg-cyan-600" : "bg-white/15"}`}>⇅ Scroll</button>
              <button type="button" aria-label="Toggle mini keyboard" aria-pressed={keyboard}
                onClick={() => setKeyboard((k) => !k)}
                className={`min-h-[44px] rounded-full px-3 text-sm ${keyboard ? "bg-cyan-600" : "bg-white/15"}`}>⌨️ Keys</button>
            </div>
            <p className="max-w-[16rem] text-center text-[11px] text-cyan-100/80">
              Stick = mouse · bottom button = click (hold + stick = drag) · computer mouse &amp; keyboard work too
            </p>
          </div>
          <button type="button" aria-label="Click at cursor"
            onPointerDown={pressDown}
            onPointerUp={() => { pressUp(); clickAtCursor(); }}
            onPointerCancel={pressUp}
            className={`grid h-24 w-24 shrink-0 touch-none place-items-center rounded-full border text-sm font-bold ${pressed ? "border-cyan-100 bg-cyan-500" : "border-cyan-200/50 bg-cyan-600/80"}`}>
            CLICK
          </button>
        </div>
      </div>
    </div>
  );
}
