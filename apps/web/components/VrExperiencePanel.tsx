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
 * against motion sickness. Viewing this panel is free.
 * v45 comfort/interaction layer (all original, family-safe): smooth or
 * teleport locomotion, snap turn, tunneling-vignette strength, seated
 * mode + recenter, wrist-menu inventory, grab/pickup/aim/climb/steer
 * scene interactions, weather/time-of-day sky response with a gentle
 * physics bounce, an embodied companion beside you, an rAF frame-rate
 * meter with auto LOD particle scaling, and world-space HUD labels
 * drawn inside the skybox scene itself. */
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

type Locomotion = "smooth" | "teleport";
type Weather = "clear" | "rain" | "snow" | "sparkles";
type TimeOfDay = "dawn" | "day" | "dusk" | "night";
const WEATHERS: { id: Weather; label: string; icon: string }[] = [
  { id: "clear", label: "Clear", icon: "✨" },
  { id: "rain", label: "Rain", icon: "🌧️" },
  { id: "snow", label: "Snow", icon: "❄️" },
  { id: "sparkles", label: "Sparkles", icon: "🪄" },
];
const TIMES: { id: TimeOfDay; label: string; icon: string; sky: [string, string, string] }[] = [
  { id: "dawn", label: "Dawn", icon: "🌅", sky: ["#1b1040", "#7c2d5e", "#f59e0b"] },
  { id: "day", label: "Day", icon: "☀️", sky: ["#0b2a6b", "#2563eb", "#7dd3fc"] },
  { id: "dusk", label: "Dusk", icon: "🌇", sky: ["#12082e", "#5b21b6", "#db2777"] },
  { id: "night", label: "Night", icon: "🌙", sky: ["#040113", "#180b47", "#2a1160"] },
];
/* Deterministic weather particles (stable positions; no forced motion). */
const PARTICLES = Array.from({ length: 260 }, (_, i) => ({
  angle: (i * 97.31) % 360,
  y: ((i * 41) % 100) / 100,
  r: 1 + ((i * 7) % 10) / 5,
}));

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
  /* --- v45 locomotion / comfort / interaction / environment state --- */
  const [locomotion, setLocomotion] = useState<Locomotion>("smooth");
  const [viewpointAngle, setViewpointAngle] = useState(0);
  const [snapDegrees, setSnapDegrees] = useState<30 | 45>(30);
  const [vignetteStrength, setVignetteStrength] = useState(65);
  const [seated, setSeated] = useState(false);
  const [orbHeld, setOrbHeld] = useState(false);
  const [tokens, setTokens] = useState(0);
  const [aimAngle, setAimAngle] = useState<number | null>(null);
  const [climbHeight, setClimbHeight] = useState(0); // ledge levels 0-3
  const [shipLane, setShipLane] = useState(0); // lanes -2..2
  const [weather, setWeather] = useState<Weather>("clear");
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>("night");
  const [bounce, setBounce] = useState(0); // gentle physics bounce phase 0..1
  const [fps, setFps] = useState(0);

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

  /* --- v45 scene interactions (family-safe, affect skybox state) --- */
  const triggerBounce = useCallback(() => {
    /* Reduced motion: a single still offset instead of animated bounce. */
    setBounce(reducedMotion ? 0.35 : 1);
  }, [reducedMotion]);

  const teleportTo = useCallback((targetYaw: number, label?: string) => {
    const target = wrapDeg(targetYaw);
    setViewpointAngle(target);
    setLook(target, pitchRef.current); // instant jump: no swooping motion
    setStatus(`Teleported${label ? ` to ${label}` : ""}. Viewpoint marker moved to ${Math.round(target)}° — no smooth travel, so no motion sickness from moving.`);
    buzz([25, 30, 25]);
  }, [buzz, setLook]);

  const teleportJump = useCallback(() => {
    const next = LANDMARKS.find((lm) => angDiff(viewpointAngle, lm.angle) > 1) ?? LANDMARKS[0];
    teleportTo(next.angle, `${next.icon} ${next.name}`);
  }, [teleportTo, viewpointAngle]);

  const snapTurn = useCallback((dir: 1 | -1) => {
    setLook(yawRef.current + dir * snapDegrees, pitchRef.current);
    setStatus(`Snap turned ${dir > 0 ? "right" : "left"} ${snapDegrees}° to heading ${Math.round(wrapDeg(yawRef.current))}°. Snap turning avoids smooth-rotation motion sickness.`);
    buzz(20);
  }, [buzz, setLook, snapDegrees]);

  const recenter = useCallback(() => {
    setLook(viewpointAngle, 0);
    setStatus(`Recentered${seated ? " for seated mode" : ""}: facing your viewpoint marker at ${Math.round(viewpointAngle)}°, level horizon.`);
    buzz(20);
  }, [buzz, seated, setLook, viewpointAngle]);

  /* --- Frame-rate meter (rAF) + auto LOD particle scaling --- */
  useEffect(() => {
    let raf = 0;
    let frames = 0;
    let last = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      frames += 1;
      if (now - last >= 1000) {
        setFps(Math.round((frames * 1000) / (now - last)));
        frames = 0;
        last = now;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  const lod = fps === 0 ? { label: "Measuring…", particles: 140 }
    : fps >= 50 ? { label: "High", particles: 260 }
    : fps >= 30 ? { label: "Medium", particles: 140 }
    : { label: "Low", particles: 70 };

  /* Gentle physics bounce decay (skipped animation under reduced motion). */
  useEffect(() => {
    if (bounce <= 0 || reducedMotion) return;
    const id = window.setInterval(() => {
      setBounce((b) => (b <= 0.04 ? 0 : b * 0.82));
    }, 50);
    return () => window.clearInterval(id);
  }, [bounce > 0, reducedMotion]); // eslint-disable-line react-hooks/exhaustive-deps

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
      const skyStops = (TIMES.find((t) => t.id === timeOfDay) ?? TIMES[3]).sky;
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, skyStops[0]); sky.addColorStop(0.55, skyStops[1]); sky.addColorStop(1, skyStops[2]);
      ctx.fillStyle = sky; ctx.fillRect(ox, 0, w, H);
      const fov = 110; // degrees visible across one eye view
      /* Seated mode lowers eye height; each climb level raises it. */
      const horizon = H * (0.62 + pitch / 140 + (seated ? 0.07 : 0) - climbHeight * 0.045);
      const project = (angle: number, yFrac: number) => {
        const rel = angDiff(yaw + eyeOffsetDeg, angle);
        return { x: ox + w / 2 + (rel / fov) * w, y: horizon - (0.5 - yFrac) * H * 0.9, rel };
      };
      for (const s of STARS.slice(0, lod.particles)) {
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
      /* Weather particles (count scaled by auto LOD; positions stable). */
      if (weather !== "clear") {
        for (const pt of PARTICLES.slice(0, lod.particles)) {
          const p = project(pt.angle, pt.y);
          if (Math.abs(p.rel) > fov / 2 + 4) continue;
          ctx.fillStyle = weather === "rain" ? "rgba(147,197,253,.75)"
            : weather === "snow" ? "rgba(255,255,255,.9)" : "rgba(253,224,71,.85)";
          if (weather === "rain") ctx.fillRect(p.x, p.y, 1.6, 9);
          else { ctx.beginPath(); ctx.arc(p.x, p.y, pt.r, 0, Math.PI * 2); ctx.fill(); }
        }
      }
      const label = (x: number, y: number, text: string) => {
        ctx.font = "600 12px system-ui"; ctx.textAlign = "center";
        const tw = ctx.measureText(text).width + 14;
        ctx.fillStyle = "rgba(2,6,23,.72)";
        ctx.beginPath(); ctx.roundRect(x - tw / 2, y - 11, tw, 22, 11); ctx.fill();
        ctx.fillStyle = "#e0f2fe"; ctx.fillText(text, x, y + 4);
      };
      /* Viewpoint marker (where teleport puts you) on the ground. */
      {
        const p = project(viewpointAngle, 0.06);
        if (Math.abs(p.rel) <= fov / 2 + 6) {
          ctx.strokeStyle = "#22d3ee"; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.ellipse(p.x, horizon + 34, 30, 10, 0, 0, Math.PI * 2); ctx.stroke();
          label(p.x, horizon + 62, "📍 Viewpoint");
        }
      }
      /* Grabbable orb: floats at 45° until held, then rides in front of
         you and bounces gently when interactions give it a physics nudge. */
      {
        const orbAngle = orbHeld ? yaw : 45;
        const bounceY = Math.sin(bounce * Math.PI) * 26;
        const p = project(orbAngle, orbHeld ? 0.18 : 0.4);
        if (Math.abs(p.rel) <= fov / 2 + 6) {
          const oy = (orbHeld ? H - 78 : p.y) - bounceY;
          ctx.fillStyle = "#f0abfc"; ctx.shadowColor = "#e879f9"; ctx.shadowBlur = 22;
          ctx.beginPath(); ctx.arc(p.x, oy, 17, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0; ctx.font = "17px serif"; ctx.textAlign = "center";
          ctx.fillText("🔮", p.x, oy + 6);
          label(p.x, oy + 36, orbHeld ? "Orb held — in your hand" : "Orb — grab it");
        }
      }
      /* Climbable ledge at 90°: platform rises with climb level. */
      {
        const p = project(90, 0.16);
        if (Math.abs(p.rel) <= fov / 2 + 6) {
          const ly = horizon + 6 - climbHeight * 30;
          ctx.fillStyle = "rgba(56,189,248,.85)";
          ctx.beginPath(); ctx.roundRect(p.x - 52, ly, 104, 12, 6); ctx.fill();
          ctx.font = "20px serif"; ctx.textAlign = "center";
          ctx.fillText("🧗", p.x, ly - 8);
          label(p.x, ly + 30, `Ledge level ${climbHeight}/3`);
        }
      }
      /* Steerable star ship: lane -2..2 moves it across the sky at 150°. */
      {
        const p = project(150 + shipLane * 18, 0.55);
        if (Math.abs(p.rel) <= fov / 2 + 6) {
          ctx.font = "30px serif"; ctx.textAlign = "center";
          ctx.fillText("🚀", p.x, p.y);
          label(p.x, p.y + 30, `Ship lane ${shipLane > 0 ? "+" : ""}${shipLane}`);
        }
      }
      /* Aim marker where you last aimed the reticle. */
      if (aimAngle !== null) {
        const p = project(aimAngle, 0.42);
        if (Math.abs(p.rel) <= fov / 2 + 6) {
          ctx.strokeStyle = "#facc15"; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(p.x, p.y, 16, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(p.x - 24, p.y); ctx.lineTo(p.x + 24, p.y);
          ctx.moveTo(p.x, p.y - 24); ctx.lineTo(p.x, p.y + 24); ctx.stroke();
          label(p.x, p.y + 38, "🎯 Aimed here");
        }
      }
      /* Embodied companion standing beside you (always at your side). */
      {
        const p = project(yaw - 30, 0.14);
        ctx.font = "34px serif"; ctx.textAlign = "center";
        ctx.fillText("🧙", p.x, horizon + 30);
        label(p.x, horizon + 56, "Companion beside you");
      }
      /* Wrist menu: raise-your-wrist inventory, drawn in-world. */
      {
        const wx = ox + w - 118, wy = H - 58;
        ctx.fillStyle = "rgba(2,6,23,.78)";
        ctx.beginPath(); ctx.roundRect(wx, wy, 106, 46, 12); ctx.fill();
        ctx.strokeStyle = "rgba(103,232,249,.7)"; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.font = "600 11px system-ui"; ctx.textAlign = "left"; ctx.fillStyle = "#a5f3fc";
        ctx.fillText("⌚ Wrist menu", wx + 10, wy + 18);
        ctx.fillStyle = "#e2e8f0";
        ctx.fillText(`${orbHeld ? "🔮 Orb" : "✋ Empty hand"} · ⭐×${tokens}`, wx + 10, wy + 36);
      }
      /* World-space HUD strip inside the scene. */
      label(ox + w / 2, 24,
        `${Math.round(yaw)}° · ${locomotion === "teleport" ? "Teleport" : "Smooth"} · ${seated ? "Seated" : "Standing"} · ${weather} · ${timeOfDay} · LOD ${lod.label}`);
      ctx.restore();
    };

    if (stereo) {
      drawEye(0, W / 2, -2.2);
      drawEye(W / 2, W / 2, 2.2);
      ctx.fillStyle = "#000"; ctx.fillRect(W / 2 - 2, 0, 4, H);
    } else {
      drawEye(0, W, 0);
    }
  }, [yaw, pitch, stereo, timeOfDay, weather, seated, climbHeight, shipLane,
      orbHeld, tokens, aimAngle, viewpointAngle, bounce, locomotion, lod.label, lod.particles]);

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
          aria-label={`360 degree skybox preview. Heading ${Math.round(yaw)} degrees, ${locomotion} locomotion${seated ? ", seated mode" : ""}. Drag to look around, use arrow keys, then press Enter or tap Select to choose what the center reticle points at.${locomotion === "teleport" ? " Tap a point in the sky to teleport your viewpoint marker there." : ""}`}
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
          onClick={(e) => {
            /* A drag that looked around must not also gaze-select/teleport. */
            const moved = dragRef.current?.moved ?? 0;
            dragRef.current = null;
            if (moved > 6) return;
            if (locomotion === "teleport") {
              /* Tap a point in the sky: jump the viewpoint marker there. */
              const rect = e.currentTarget.getBoundingClientRect();
              const rel = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 110;
              teleportTo(yawRef.current + rel);
            } else {
              gazeSelect();
            }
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
            style={{ background: `radial-gradient(ellipse at center, transparent ${Math.max(8, 72 - vignetteStrength * 0.64)}%, rgba(0,0,0,${0.35 + vignetteStrength / 160}) 100%)` }} />
        )}
        <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-cyan-100">
          {inXrSession ? "Headset WebXR session" : stereo ? "Phone-browser stereo split view" : "Phone-browser VR-feeling sky"} · {Math.round(yaw)}°
        </span>
        <span aria-label={`Frame rate ${fps || "measuring"} frames per second, detail level ${lod.label}, ${lod.particles} particles`}
          className="absolute right-2 top-2 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-emerald-100">
          {fps ? `${fps} FPS` : "… FPS"} · LOD {lod.label} · {lod.particles} particles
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


      {/* --- v45 locomotion & comfort --- */}
      <h3 className="mt-4 text-sm font-bold uppercase tracking-wide text-cyan-200">Locomotion &amp; comfort</h3>
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2" role="group" aria-label="Locomotion mode">
        <button type="button" aria-pressed={locomotion === "smooth"}
          aria-label="Smooth locomotion — drag, tilt, or stick to look and move gradually"
          onClick={() => { setLocomotion("smooth"); setStatus("Smooth locomotion: drag, tilt, or use the stick to look around gradually. The comfort vignette helps if smooth turning feels odd."); buzz(15); }}
          className={`${toggleBtn} ${locomotion === "smooth" ? "bg-cyan-600" : "bg-white/10 hover:bg-violet-600/40"}`}>
          🚶 Smooth locomotion
        </button>
        <button type="button" aria-pressed={locomotion === "teleport"}
          aria-label="Teleport locomotion — tap a point in the sky to jump your viewpoint marker there instantly"
          onClick={() => { setLocomotion("teleport"); setStatus("Teleport locomotion: tap any point in the sky and your viewpoint marker jumps there instantly — no smooth travel, the gentlest option for motion sickness."); buzz(15); }}
          className={`${toggleBtn} ${locomotion === "teleport" ? "bg-cyan-600" : "bg-white/10 hover:bg-violet-600/40"}`}>
          ✨ Teleport locomotion
        </button>
        <button type="button" onClick={teleportJump}
          aria-label="Teleport jump to the next landmark — moves your viewpoint marker there"
          className={`${toggleBtn} bg-white/10 hover:bg-violet-600/40`}>
          📍 Teleport jump to next landmark
        </button>
        <button type="button" aria-pressed={seated}
          aria-label="Toggle seated mode — lowers eye height so the world fits playing from a chair"
          onClick={() => { setSeated((v) => !v); setStatus(seated ? "Standing mode: full eye height." : "Seated mode on: eye height lowered for playing from a chair. Tap Recenter to level your view."); buzz(15); }}
          className={`${toggleBtn} ${seated ? "bg-cyan-600" : "bg-white/10 hover:bg-violet-600/40"}`}>
          🪑 Seated mode: {seated ? "on" : "off"}
        </button>
        <button type="button" onClick={recenter}
          aria-label="Recenter view — face your viewpoint marker with a level horizon"
          className={`${toggleBtn} bg-white/10 hover:bg-violet-600/40`}>
          🧭 Recenter view
        </button>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Snap turn">
        {([30, 45] as const).map((deg) => (
          <button key={deg} type="button" aria-pressed={snapDegrees === deg}
            aria-label={`Snap turn amount ${deg} degrees`}
            onClick={() => { setSnapDegrees(deg); setStatus(`Snap turn set to ${deg}° per tap.`); }}
            className={`${toggleBtn} ${snapDegrees === deg ? "bg-cyan-600" : "bg-white/10 hover:bg-violet-600/40"}`}>
            {deg}°
          </button>
        ))}
        <button type="button" onClick={() => snapTurn(-1)}
          aria-label={`Snap turn left ${snapDegrees} degrees`}
          className={`${toggleBtn} bg-white/10 hover:bg-violet-600/40`}>
          ↩️ Snap left
        </button>
        <button type="button" onClick={() => snapTurn(1)}
          aria-label={`Snap turn right ${snapDegrees} degrees`}
          className={`${toggleBtn} bg-white/10 hover:bg-violet-600/40`}>
          Snap right ↪️
        </button>
      </div>
      <label className="mt-2 flex min-h-[44px] items-center gap-3 rounded-2xl bg-white/5 px-3 py-2 text-sm font-semibold text-slate-200">
        🌗 Comfort tunneling vignette strength: {vignetteStrength}%
        <input type="range" min={0} max={100} step={5} value={vignetteStrength}
          aria-label="Comfort tunneling vignette strength — higher narrows your view edges more to ease motion sickness"
          className="min-h-[44px] flex-1 accent-cyan-400"
          onChange={(e) => {
            const v = Number(e.target.value);
            setVignetteStrength(v);
            setVignette(v > 0);
          }} />
      </label>

      {/* --- v45 physical interactions + wrist-menu inventory --- */}
      <h3 className="mt-4 text-sm font-bold uppercase tracking-wide text-cyan-200">Hands-on interactions</h3>
      <p className="mt-1 text-[13px] text-slate-400">
        ⌚ <strong className="text-slate-200">Wrist menu / inventory:</strong> in the scene, your wrist menu
        (bottom-right of the sky) always shows what your hand holds — {orbHeld ? "the glowing orb" : "empty hand"} —
        plus ⭐×{tokens} star tokens. In a headset you would raise your wrist to open it; here it stays visible
        and these buttons do the same jobs. Everything is gentle and family-safe.
      </p>
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button type="button" aria-pressed={orbHeld}
          aria-label={orbHeld ? "Release the glowing orb back into the sky" : "Grab the glowing orb floating in the sky"}
          onClick={() => {
            setOrbHeld((v) => !v);
            triggerBounce();
            setStatus(orbHeld ? "Orb released — it floats back to its spot in the sky with a gentle bounce." : "Orb grabbed! It rides in front of you and shows in your wrist menu.");
            buzz([30, 30, 30]);
          }}
          className={`${toggleBtn} ${orbHeld ? "bg-fuchsia-600" : "bg-white/10 hover:bg-violet-600/40"}`}>
          {orbHeld ? "🔮 Release orb" : "✋ Grab orb"}
        </button>
        <button type="button"
          aria-label="Pick up a star token into your wrist-menu inventory"
          onClick={() => {
            setTokens((t) => Math.min(99, t + 1));
            triggerBounce();
            setStatus(`Picked up a star token — wrist menu now holds ⭐×${Math.min(99, tokens + 1)}.`);
            buzz(25);
          }}
          className={`${toggleBtn} bg-white/10 hover:bg-violet-600/40`}>
          ⭐ Pick up star token (⭐×{tokens})
        </button>
        <button type="button"
          aria-label="Aim at what the center reticle points at and mark it in the sky"
          onClick={() => {
            setAimAngle(Math.round(yawRef.current));
            setStatus(`Aimed at heading ${Math.round(yawRef.current)}° — the yellow aim marker is pinned in the sky there.`);
            buzz(20);
          }}
          className={`${toggleBtn} bg-white/10 hover:bg-violet-600/40`}>
          🎯 Aim at reticle{aimAngle !== null ? ` (${aimAngle}°)` : ""}
        </button>
        <button type="button"
          aria-label="Bounce the orb with a gentle physics nudge"
          onClick={() => { triggerBounce(); setStatus(reducedMotion ? "Orb nudged — shown as a still raised pose because reduced motion is on." : "Boing — the orb bounces with a gentle physics hop and settles."); buzz(35); }}
          className={`${toggleBtn} bg-white/10 hover:bg-violet-600/40`}>
          🏀 Bounce orb (physics)
        </button>
        <button type="button" disabled={climbHeight >= 3}
          aria-label={`Climb up one ledge level, currently level ${climbHeight} of 3`}
          onClick={() => { setClimbHeight((h) => Math.min(3, h + 1)); triggerBounce(); setStatus(`Climbed to ledge level ${Math.min(3, climbHeight + 1)}/3 — your viewpoint rises with the ledge.`); buzz(25); }}
          className={`${toggleBtn} bg-white/10 hover:bg-violet-600/40 disabled:opacity-40`}>
          🧗 Climb ledge up ({climbHeight}/3)
        </button>
        <button type="button" disabled={climbHeight <= 0}
          aria-label={`Climb down one ledge level, currently level ${climbHeight} of 3`}
          onClick={() => { setClimbHeight((h) => Math.max(0, h - 1)); setStatus(`Climbed down to ledge level ${Math.max(0, climbHeight - 1)}/3.`); buzz(20); }}
          className={`${toggleBtn} bg-white/10 hover:bg-violet-600/40 disabled:opacity-40`}>
          🪜 Climb ledge down
        </button>
        <button type="button" disabled={shipLane <= -2}
          aria-label={`Steer the star ship one lane left, currently lane ${shipLane}`}
          onClick={() => { setShipLane((l) => Math.max(-2, l - 1)); triggerBounce(); setStatus(`Ship steered to lane ${Math.max(-2, shipLane - 1)} — watch it glide across the sky.`); buzz(20); }}
          className={`${toggleBtn} bg-white/10 hover:bg-violet-600/40 disabled:opacity-40`}>
          🚀 Steer ship ◀ lane {shipLane}
        </button>
        <button type="button" disabled={shipLane >= 2}
          aria-label={`Steer the star ship one lane right, currently lane ${shipLane}`}
          onClick={() => { setShipLane((l) => Math.min(2, l + 1)); triggerBounce(); setStatus(`Ship steered to lane ${Math.min(2, shipLane + 1)} — watch it glide across the sky.`); buzz(20); }}
          className={`${toggleBtn} bg-white/10 hover:bg-violet-600/40 disabled:opacity-40`}>
          Steer ship lane {shipLane} ▶ 🚀
        </button>
      </div>

      {/* --- v45 environment: weather + time of day --- */}
      <h3 className="mt-4 text-sm font-bold uppercase tracking-wide text-cyan-200">Sky weather &amp; time</h3>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Weather">
        {WEATHERS.map((w) => (
          <button key={w.id} type="button" aria-pressed={weather === w.id}
            aria-label={`Set sky weather to ${w.label}`}
            onClick={() => { setWeather(w.id); triggerBounce(); setStatus(`Weather: ${w.label}. The sky ${w.id === "clear" ? "clears" : `fills with ${w.id}`} and the orb gives a little physics bounce in response.`); buzz(15); }}
            className={`${toggleBtn} ${weather === w.id ? "bg-cyan-600" : "bg-white/10 hover:bg-violet-600/40"}`}>
            {w.icon} {w.label}
          </button>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Time of day">
        {TIMES.map((t) => (
          <button key={t.id} type="button" aria-pressed={timeOfDay === t.id}
            aria-label={`Set time of day to ${t.label} — changes sky lighting`}
            onClick={() => { setTimeOfDay(t.id); setStatus(`Time of day: ${t.label}. Sky lighting changes across the whole skybox.`); buzz(15); }}
            className={`${toggleBtn} ${timeOfDay === t.id ? "bg-amber-600" : "bg-white/10 hover:bg-violet-600/40"}`}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[13px] text-slate-400">
        🧙 <strong className="text-slate-200">Presence:</strong> your companion stands embodied beside you in
        the scene (look to your left) with a world-space label, so you are never exploring alone. Labels for
        the viewpoint, orb, ledge, ship, aim marker, wrist menu, and a heading/weather/LOD strip are drawn
        inside the sky itself, not just on this page. Frame rate is measured live ({fps ? `${fps} FPS` : "measuring…"}) and
        detail auto-scales: LOD {lod.label} draws {lod.particles} stars/particles so slower phones stay smooth.
      </p>

      <ul className="mt-3 list-disc space-y-1 pl-5 text-[13px] text-slate-400">
        <li>
          Gamepad: {gamepadName
            ? <>connected — <span className="text-slate-200">{gamepadName}</span>. Right stick looks around, A/cross selects at the reticle, B/circle exits VR.</>
            : "none detected yet. Connect one and press any button; then the stick looks around, A/cross selects, B/circle exits. Buttons are polled only while this panel is on screen."}
        </li>
        <li>Motion-sickness safeguards: no forced or automatic motion ever, teleport + snap-turn options, adjustable comfort tunneling vignette, seated mode + recenter, reduced-motion respected (bounce shown still, particles never drift), and an instant Exit VR button (or Escape key) whenever any mode is on. Stop if you feel dizzy.</li>
        <li>Everything here is opt-in and free: motion permission, audio, and haptics start only when you tap their buttons, and stop the same way.</li>
      </ul>
    </section>
  );
}
