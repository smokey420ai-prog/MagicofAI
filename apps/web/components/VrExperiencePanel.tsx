"use client";
/* VR experience panel (v45): free, PWA-friendly, honest VR tech.
 * - Headset WebXR: the Enter VR button appears ONLY after
 *   navigator.xr.isSessionSupported("immersive-vr") resolves true, and
 *   tapping it calls requestSession for real. Never faked.
 * - Phone-browser VR-feeling (no hardware required): opt-in
 *   device-orientation look-around, stereo/cardboard split view of the
 *   same 360 skybox canvas, gaze reticle + tap, gamepad polling,
 *   spatial-audio panning demo, and haptics — every one opt-in.
 * No forced motion: the sky only moves when you drag, tilt (after you
 * opt in), or use a gamepad. Comfort vignette + instant Exit VR guard
 * against motion sickness. Viewing this panel is free. */
import { useCallback, useEffect, useRef, useState } from "react";

interface XrSessionLike {
  end: () => Promise<void>;
  addEventListener?: (type: string, cb: () => void) => void;
}
interface XrLike {
  isSessionSupported: (mode: string) => Promise<boolean>;
  requestSession: (mode: string, init?: unknown) => Promise<XrSessionLike>;
}

function getXr(): XrLike | null {
  if (typeof navigator === "undefined") return null;
  const xr = (navigator as unknown as { xr?: XrLike }).xr;
  return xr && typeof xr.isSessionSupported === "function" ? xr : null;
}

/* Skybox landmarks placed by compass angle (degrees) + height. */
const LANDMARKS = [
  { name: "Starlight Portal", angle: 0, y: 0.42, icon: "🌀", hue: 265 },
  { name: "Comet World", angle: 60, y: 0.3, icon: "☄️", hue: 190 },
  { name: "Aurora World", angle: 120, y: 0.48, icon: "🌌", hue: 150 },
  { name: "Magic Theater", angle: 180, y: 0.38, icon: "🎬", hue: 320 },
  { name: "Creator Studios", angle: 240, y: 0.45, icon: "🎨", hue: 35 },
  { name: "Home Galaxy", angle: 300, y: 0.34, icon: "🏰", hue: 215 },
];

/* Deterministic starfield so the sky is stable while you look around. */
const STARS = Array.from({ length: 260 }, (_, i) => {
  const a = (i * 137.508) % 360;
  const y = ((i * 53) % 100) / 100;
  return { angle: a, y, r: 0.8 + ((i * 7) % 10) / 6, tw: 0.35 + ((i * 11) % 10) / 16 };
});

const wrapDeg = (d: number) => ((d % 360) + 360) % 360;
/** Shortest signed angular distance from a to b, in [-180, 180]. */
const angDiff = (a: number, b: number) => ((b - a + 540) % 360) - 180;

export default function VrExperiencePanel() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sessionRef = useRef<XrSessionLike | null>(null);
  const audioRef = useRef<{
    ctx: AudioContext; osc: OscillatorNode; gain: GainNode; panner: StereoPannerNode;
  } | null>(null);
  const dragRef = useRef<{ x: number; y: number; moved: number } | null>(null);
  const padButtonsRef = useRef<boolean[]>([]);

  const [xrSupported, setXrSupported] = useState<boolean | null>(null);
  const [inXrSession, setInXrSession] = useState(false);
  const [stereo, setStereo] = useState(false);
  const [orientationOn, setOrientationOn] = useState(false);
  const [hapticsOn, setHapticsOn] = useState(false);
  const [audioOn, setAudioOn] = useState(false);
  const [vignette, setVignette] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [gamepadName, setGamepadName] = useState<string | null>(null);
  const [yaw, setYaw] = useState(0);
  const [pitch, setPitch] = useState(0);
  const [status, setStatus] = useState(
    "Drag the sky to look around, or opt in below. Nothing moves on its own.",
  );

  const yawRef = useRef(0);
  const pitchRef = useRef(0);
  const setLook = useCallback((nextYaw: number, nextPitch: number) => {
    const y = wrapDeg(nextYaw);
    const p = Math.max(-45, Math.min(45, nextPitch));
    yawRef.current = y; pitchRef.current = p;
    setYaw(y); setPitch(p);
  }, []);

  /* --- WebXR feature-detect (honest: button only when truly supported) --- */
  useEffect(() => {
    let cancelled = false;
    const xr = getXr();
    if (!xr) { setXrSupported(false); return; }
    xr.isSessionSupported("immersive-vr")
      .then((ok) => { if (!cancelled) setXrSupported(ok === true); })
      .catch(() => { if (!cancelled) setXrSupported(false); });
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    if (mq.matches) setVignette(true);
    const onMq = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.("change", onMq);
    return () => { cancelled = true; mq.removeEventListener?.("change", onMq); };
  }, []);

  const buzz = useCallback((pattern: number | number[]) => {
    if (!hapticsOn) return;
    try { navigator.vibrate?.(pattern); } catch { /* unsupported: stay silent */ }
  }, [hapticsOn]);

  const enterVr = async () => {
    const xr = getXr();
    if (!xr || xrSupported !== true) return; // never fake a session
    try {
      const session = await xr.requestSession("immersive-vr", {
        optionalFeatures: ["local-floor", "bounded-floor"],
      });
      sessionRef.current = session;
      setInXrSession(true);
      setStatus("Headset WebXR session started. Use Exit VR here or your headset controls to leave.");
      buzz(40);
      session.addEventListener?.("end", () => {
        sessionRef.current = null;
        setInXrSession(false);
        setStatus("WebXR session ended. You are back in the phone-browser sky.");
      });
    } catch {
      setInXrSession(false);
      setStatus("The headset refused the WebXR session — no VR was started. The phone-browser sky below still works.");
    }
  };

  const exitVr = useCallback(async () => {
    /* Instant exit: end any headset session and every phone mode. */
    const session = sessionRef.current;
    sessionRef.current = null;
    setInXrSession(false);
    setStereo(false);
    setOrientationOn(false);
    try { await session?.end(); } catch { /* already ended */ }
    setStatus("Exited VR. All look-around modes are off — the sky is still.");
  }, []);

  /* --- Device-orientation look-around (opt-in, permission where needed) --- */
  useEffect(() => {
    if (!orientationOn) return;
    const onOrient = (e: DeviceOrientationEvent) => {
      if (e.alpha === null) return;
      /* alpha = compass heading; beta = front/back tilt. */
      setLook(360 - e.alpha, ((e.beta ?? 45) - 45) * 0.7);
    };
    window.addEventListener("deviceorientation", onOrient);
    return () => window.removeEventListener("deviceorientation", onOrient);
  }, [orientationOn, setLook]);

  const toggleOrientation = async () => {
    if (orientationOn) {
      setOrientationOn(false);
      setStatus("Device-orientation look-around off. Drag the sky instead.");
      return;
    }
    const doe = window.DeviceOrientationEvent as unknown as
      | { requestPermission?: () => Promise<string> }
      | undefined;
    if (!doe) {
      setStatus("This browser has no device-orientation sensor access — drag the sky or use a gamepad.");
      return;
    }
    try {
      if (typeof doe.requestPermission === "function") {
        const answer = await doe.requestPermission();
        if (answer !== "granted") {
          setStatus("Motion permission was not granted, so look-around stays off. Dragging still works.");
          return;
        }
      }
      setOrientationOn(true);
      setStatus("Look-around on: turn and tilt your phone to look around the sky. Tap Exit VR anytime to stop.");
      buzz(25);
    } catch {
      setStatus("Motion permission could not be requested here — look-around stays off. Dragging still works.");
    }
  };

  /* --- Spatial audio panning demo (WebAudio StereoPannerNode, opt-in) --- */
  const stopAudio = useCallback(() => {
    const a = audioRef.current;
    audioRef.current = null;
    if (!a) return;
    try { a.osc.stop(); } catch { /* already stopped */ }
    void a.ctx.close().catch(() => undefined);
  }, []);

  const toggleAudio = async () => {
    if (audioOn) {
      stopAudio();
      setAudioOn(false);
      setStatus("Spatial audio demo off.");
      return;
    }
    try {
      const Ctor = window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) { setStatus("WebAudio is not available in this browser, so the spatial audio demo cannot play."); return; }
      const ctx = new Ctor();
      await ctx.resume();
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = 392;
      const gain = ctx.createGain();
      gain.gain.value = 0.05;
      const panner = ctx.createStereoPanner();
      osc.connect(gain).connect(panner).connect(ctx.destination);
      osc.start();
      audioRef.current = { ctx, osc, gain, panner };
      setAudioOn(true);
      setStatus("Spatial audio demo on: a soft tone pans left/right as you turn toward or away from the Starlight Portal. Headphones show it best.");
    } catch {
      setStatus("Audio could not start here — nothing is playing.");
    }
  };

  /* Pan follows where the portal sits relative to your gaze. */
  useEffect(() => {
    const a = audioRef.current;
    if (!a || !audioOn) return;
    const rel = angDiff(yaw, LANDMARKS[0].angle);
    a.panner.pan.setTargetAtTime(
      Math.max(-1, Math.min(1, Math.sin((rel * Math.PI) / 180))),
      a.ctx.currentTime, 0.08,
    );
  }, [yaw, audioOn]);

  useEffect(() => () => stopAudio(), [stopAudio]);

  /* --- Gaze select: center reticle + tap --- */
  const gazeSelect = useCallback(() => {
    let best: (typeof LANDMARKS)[number] | null = null;
    let bestDist = 999;
    for (const lm of LANDMARKS) {
      const d = Math.abs(angDiff(yawRef.current, lm.angle));
      if (d < bestDist) { bestDist = d; best = lm; }
    }
    if (best && bestDist <= 18) {
      setStatus(`Gaze selected: ${best.icon} ${best.name}. This preview only names what you are looking at — step through its portal card on the hub to visit.`);
      buzz([30, 40, 30]);
    } else if (best) {
      setStatus(`Nothing centered in the reticle. Nearest landmark: ${best.icon} ${best.name}, ${Math.round(bestDist)}° away — turn toward it and tap again.`);
      buzz(15);
    }
  }, [buzz]);

  /* --- Gamepad: poll buttons/axes while mounted (note shown below) --- */
  useEffect(() => {
    let raf = 0;
    const poll = () => {
      raf = requestAnimationFrame(poll);
      let pads: (Gamepad | null)[] = [];
      try { pads = navigator.getGamepads ? Array.from(navigator.getGamepads()) : []; } catch { pads = []; }
      const pad = pads.find((p) => p && p.connected) || null;
      setGamepadName((prev) => (pad ? pad.id.slice(0, 60) : prev === null ? prev : null));
      if (!pad) return;
      const ax = pad.axes[2] ?? pad.axes[0] ?? 0;
      const ay = pad.axes[3] ?? pad.axes[1] ?? 0;
      if (Math.abs(ax) > 0.18 || Math.abs(ay) > 0.18) {
        setLook(yawRef.current + ax * 1.6, pitchRef.current - ay * 1.1);
      }
      const pressed = pad.buttons.map((b) => b.pressed);
      const was = padButtonsRef.current;
      if (pressed[0] && !was[0]) gazeSelect();           // A / cross: select
      if (pressed[1] && !was[1]) void exitVr();          // B / circle: exit
      padButtonsRef.current = pressed;
    };
    raf = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(raf);
  }, [gazeSelect, exitVr, setLook]);

  /* --- 360 skybox canvas (drawn once, or twice side-by-side in stereo) --- */
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const W = canvas.width, H = canvas.height;

    const drawEye = (ox: number, w: number, eyeOffsetDeg: number) => {
      ctx.save();
      ctx.beginPath(); ctx.rect(ox, 0, w, H); ctx.clip();
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#040113"); sky.addColorStop(0.55, "#180b47"); sky.addColorStop(1, "#2a1160");
      ctx.fillStyle = sky; ctx.fillRect(ox, 0, w, H);
      const fov = 110; // degrees visible across one eye view
      const horizon = H * (0.62 + pitch / 140);
      const project = (angle: number, yFrac: number) => {
        const rel = angDiff(yaw + eyeOffsetDeg, angle);
        return { x: ox + w / 2 + (rel / fov) * w, y: horizon - (0.5 - yFrac) * H * 0.9, rel };
      };
      for (const s of STARS) {
        const p = project(s.angle, s.y);
        if (Math.abs(p.rel) > fov / 2 + 4) continue;
        ctx.fillStyle = `rgba(255,255,255,${s.tw})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, s.r, 0, Math.PI * 2); ctx.fill();
      }
      /* ground glow band */
      const ground = ctx.createLinearGradient(0, horizon, 0, H);
      ground.addColorStop(0, "rgba(124,58,237,.0)"); ground.addColorStop(1, "rgba(124,58,237,.45)");
      ctx.fillStyle = ground; ctx.fillRect(ox, horizon, w, H - horizon);
      for (const lm of LANDMARKS) {
        const p = project(lm.angle, lm.y);
        if (Math.abs(p.rel) > fov / 2 + 6) continue;
        const centered = Math.abs(angDiff(yaw, lm.angle)) <= 18;
        ctx.strokeStyle = `hsl(${lm.hue} 95% ${centered ? 82 : 68}%)`;
        ctx.lineWidth = centered ? 4 : 2.5;
        ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = centered ? 26 : 14;
        ctx.beginPath(); ctx.arc(p.x, p.y, centered ? 34 : 28, 0, Math.PI * 2); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.font = "26px serif"; ctx.textAlign = "center";
        ctx.fillText(lm.icon, p.x, p.y + 9);
        ctx.font = "600 12px system-ui"; ctx.fillStyle = "#e2e8f0";
        ctx.fillText(lm.name, p.x, p.y + 52);
      }
      ctx.restore();
    };

    if (stereo) {
      drawEye(0, W / 2, -2.2);
      drawEye(W / 2, W / 2, 2.2);
      ctx.fillStyle = "#000"; ctx.fillRect(W / 2 - 2, 0, 4, H);
    } else {
      drawEye(0, W, 0);
    }
  }, [yaw, pitch, stereo]);

  const anyImmersive = inXrSession || stereo || orientationOn;
  const toggleBtn =
    "flex min-h-[44px] items-center justify-center gap-2 rounded-2xl px-3 py-2 text-sm font-semibold text-white";

  return (
    <section aria-label="VR experience — headset WebXR and phone-browser look-around"
      className="glass rounded-3xl p-4">
      <h2 className="text-xl font-extrabold text-white">🥽 VR Experience</h2>
      <p className="mt-1 text-sm text-slate-300">
        Free, and <strong className="text-white">no hardware required</strong>. Two honest modes:{" "}
        <strong className="text-white">headset WebXR</strong> (real immersive VR, only offered when your
        browser and headset truly support it) and the{" "}
        <strong className="text-white">phone-browser VR-feeling</strong> sky below — look around by dragging,
        tilting your phone, or a gamepad, with an optional stereo/cardboard split view. The phone sky is a
        look-around preview, not headset VR, and we label it that way.
      </p>
      {reducedMotion && (
        <p className="mt-1 text-sm text-amber-200">
          Your device asks for reduced motion, so the comfort vignette is on and nothing here moves unless
          you move it.
        </p>
      )}

      <div className="relative mt-3 overflow-hidden rounded-3xl border border-white/15">
        <canvas ref={canvasRef} width={960} height={420} tabIndex={0}
          role="application"
          aria-label={`360 degree skybox preview. Heading ${Math.round(yaw)} degrees. Drag to look around, use arrow keys, then press Enter or tap Select to choose what the center reticle points at.`}
          className="block h-auto w-full cursor-grab touch-none focus:outline-none focus:ring-2 focus:ring-cyan-300 active:cursor-grabbing"
          onPointerDown={(e) => { dragRef.current = { x: e.clientX, y: e.clientY, moved: 0 }; }}
          onPointerMove={(e) => {
            const d = dragRef.current;
            if (!d) return;
            setLook(yawRef.current - (e.clientX - d.x) * 0.25, pitchRef.current + (e.clientY - d.y) * 0.18);
            dragRef.current = {
              x: e.clientX, y: e.clientY,
              moved: d.moved + Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y),
            };
          }}
          onPointerCancel={() => { dragRef.current = null; }}
          onClick={() => {
            /* A drag that looked around must not also gaze-select. */
            const moved = dragRef.current?.moved ?? 0;
            dragRef.current = null;
            if (moved <= 6) gazeSelect();
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") { setLook(yawRef.current - 8, pitchRef.current); e.preventDefault(); }
            else if (e.key === "ArrowRight") { setLook(yawRef.current + 8, pitchRef.current); e.preventDefault(); }
            else if (e.key === "ArrowUp") { setLook(yawRef.current, pitchRef.current + 6); e.preventDefault(); }
            else if (e.key === "ArrowDown") { setLook(yawRef.current, pitchRef.current - 6); e.preventDefault(); }
            else if (e.key === "Enter" || e.key === " ") { gazeSelect(); e.preventDefault(); }
            else if (e.key === "Escape") { void exitVr(); }
          }}
        />
        {/* gaze center reticle */}
        <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="grid h-10 w-10 place-items-center rounded-full border-2 border-cyan-200/80">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-100" />
          </span>
        </div>
        {vignette && (
          <div aria-hidden className="pointer-events-none absolute inset-0"
            style={{ background: "radial-gradient(ellipse at center, transparent 52%, rgba(0,0,0,.72) 100%)" }} />
        )}
        <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-cyan-100">
          {inXrSession ? "Headset WebXR session" : stereo ? "Phone-browser stereo split view" : "Phone-browser VR-feeling sky"} · {Math.round(yaw)}°
        </span>
      </div>

      <p role="status" aria-live="polite" className="mt-2 rounded-2xl bg-white/5 px-3 py-2 text-sm text-slate-200">
        {status}
      </p>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {xrSupported === true && !inXrSession && (
          <button type="button" onClick={() => void enterVr()}
            aria-label="Enter VR — start a real immersive WebXR session on your headset"
            className={`${toggleBtn} bg-fuchsia-600 hover:bg-fuchsia-500`}>
            🥽 Enter VR (headset WebXR)
          </button>
        )}
        {xrSupported === false && (
          <p className="flex min-h-[44px] items-center rounded-2xl bg-white/5 px-3 py-2 text-sm text-slate-400">
            Headset WebXR isn&apos;t supported in this browser, so no Enter VR button is shown — the
            phone-browser sky below needs no hardware.
          </p>
        )}
        {xrSupported === null && (
          <p className="flex min-h-[44px] items-center rounded-2xl bg-white/5 px-3 py-2 text-sm text-slate-400">
            Checking whether this browser supports headset WebXR…
          </p>
        )}
        {anyImmersive && (
          <button type="button" onClick={() => void exitVr()}
            aria-label="Exit VR instantly — end the headset session and turn off all look-around modes"
            className={`${toggleBtn} bg-red-600 hover:bg-red-500`}>
            ⏹️ Exit VR
          </button>
        )}
        <button type="button" onClick={() => void toggleOrientation()} aria-pressed={orientationOn}
          aria-label="Toggle device-orientation look-around — tilt and turn your phone to look around"
          className={`${toggleBtn} ${orientationOn ? "bg-cyan-600" : "bg-white/10 hover:bg-violet-600/40"}`}>
          📱 Look around by tilting phone: {orientationOn ? "on" : "off"}
        </button>
        <button type="button" aria-pressed={stereo}
          aria-label="Toggle stereo cardboard split view — the sky rendered twice, side by side"
          onClick={() => {
            setStereo((s) => !s);
            setStatus(stereo
              ? "Stereo split view off — back to one full sky."
              : "Stereo/cardboard split view on: the same sky renders twice, side by side, for a phone cardboard viewer. Tap Exit VR to leave instantly.");
            buzz(20);
          }}
          className={`${toggleBtn} ${stereo ? "bg-cyan-600" : "bg-white/10 hover:bg-violet-600/40"}`}>
          👓 Stereo / cardboard split view: {stereo ? "on" : "off"}
        </button>
        <button type="button" onClick={gazeSelect}
          aria-label="Select what the center gaze reticle points at"
          className={`${toggleBtn} bg-white/10 hover:bg-violet-600/40`}>
          🎯 Select at reticle (or tap the sky)
        </button>
        <button type="button" onClick={() => void toggleAudio()} aria-pressed={audioOn}
          aria-label="Toggle spatial audio panning demo"
          className={`${toggleBtn} ${audioOn ? "bg-cyan-600" : "bg-white/10 hover:bg-violet-600/40"}`}>
          🔊 Spatial audio demo: {audioOn ? "on" : "off"}
        </button>
        <button type="button" aria-pressed={hapticsOn}
          aria-label="Toggle haptic vibration feedback"
          onClick={() => {
            const next = !hapticsOn;
            setHapticsOn(next);
            if (next) {
              try { navigator.vibrate?.(30); } catch { /* unsupported */ }
              setStatus("Haptics on: short vibrations confirm selections, where your device supports them.");
            } else {
              try { navigator.vibrate?.(0); } catch { /* unsupported */ }
              setStatus("Haptics off.");
            }
          }}
          className={`${toggleBtn} ${hapticsOn ? "bg-cyan-600" : "bg-white/10 hover:bg-violet-600/40"}`}>
          📳 Haptics: {hapticsOn ? "on" : "off"}
        </button>
        <button type="button" aria-pressed={vignette}
          aria-label="Toggle comfort vignette — darkened edges that ease motion sickness"
          onClick={() => {
            setVignette((v) => !v);
            setStatus(vignette
              ? "Comfort vignette off."
              : "Comfort vignette on: darkened edges ease motion sickness while you look around.");
          }}
          className={`${toggleBtn} ${vignette ? "bg-cyan-600" : "bg-white/10 hover:bg-violet-600/40"}`}>
          🌗 Comfort vignette: {vignette ? "on" : "off"}
        </button>
      </div>

      <ul className="mt-3 list-disc space-y-1 pl-5 text-[13px] text-slate-400">
        <li>
          Gamepad: {gamepadName
            ? <>connected — <span className="text-slate-200">{gamepadName}</span>. Right stick looks around, A/cross selects at the reticle, B/circle exits VR.</>
            : "none detected yet. Connect one and press any button; then the stick looks around, A/cross selects, B/circle exits. Buttons are polled only while this panel is on screen."}
        </li>
        <li>Motion-sickness safeguards: no forced or automatic motion ever, comfort vignette, reduced-motion respected, and an instant Exit VR button (or Escape key) whenever any mode is on. Stop if you feel dizzy.</li>
        <li>Everything here is opt-in and free: motion permission, audio, and haptics start only when you tap their buttons, and stop the same way.</li>
      </ul>
    </section>
  );
}
