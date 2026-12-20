"use client";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

export interface Companion3DProps {
  name: string; form: string; effect: string;
  colors: { primary: string; accent: string };
  state?: "idle" | "thinking" | "speaking"; height?: number;
}
const EFFECT_COLORS: Record<string, number> = {
  arcane: 0xa855f7, fire: 0xf97316, ice: 0x67e8f9, nature: 0x4ade80, cosmic: 0x818cf8,
  holy: 0xfacc15, lightning: 0xfde047, shadow: 0x6366f1, water: 0x38bdf8, earth: 0xa16207,
  bloodmoon: 0xef4444, aurora: 0x2dd4bf, void: 0x7c3aed, venom: 0x84cc16,
};

/** Stylized real-time 3D companion (three.js primitives, original).
 * Idle bob/blink, speaking mouth+arm, effect aura particles, drag to
 * orbit, wheel/pinch buttons to zoom. Honest: not rigged photoreal. */
export default function Companion3D({ name, form, effect, colors, state = "idle", height = 380 }: Companion3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef(state); stateRef.current = state;
  const viewRef = useRef({ yaw: 0, pitch: 0.08, dist: 6.4 });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const mount = mountRef.current; if (!mount) return;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
    catch { setFailed(true); return; }
    const W = mount.clientWidth || 360;
    renderer.setSize(W, height); renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, W / height, 0.1, 100);
    scene.add(new THREE.HemisphereLight(0x8b5cf6, 0x05060f, 1.0));
    const key = new THREE.DirectionalLight(0xffffff, 1.7); key.position.set(2, 4, 3); scene.add(key);
    const auraColor = EFFECT_COLORS[effect] ?? 0xa855f7;
    const rim = new THREE.PointLight(auraColor, 14, 14); rim.position.set(-2.5, 2, -1.5); scene.add(rim);

    // stars
    const sg = new THREE.BufferGeometry(); const sp = new Float32Array(400 * 3);
    for (let i = 0; i < 400; i++) { const r = 7 + Math.random() * 8, th = Math.random() * 6.28, ph = Math.acos(2 * Math.random() - 1);
      sp.set([r * Math.sin(ph) * Math.cos(th), Math.abs(r * Math.cos(ph)) - 1, r * Math.sin(ph) * Math.sin(th) - 4], i * 3); }
    sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
    scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.045, transparent: true, opacity: 0.9 })));

    const primary = new THREE.Color(colors.primary || "#4c1d95");
    const accent = new THREE.Color(colors.accent || "#22d3ee");
    const robe = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.85 });
    const robeDark = new THREE.MeshStandardMaterial({ color: primary.clone().multiplyScalar(0.65), roughness: 0.9 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xc09a7a, roughness: 0.85 });
    const glow = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 2.2 });
    const auraMat = new THREE.MeshStandardMaterial({ color: auraColor, emissive: auraColor, emissiveIntensity: 1.8, transparent: true, opacity: 0.9 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.4, metalness: 0.7 });
    const grey = new THREE.MeshStandardMaterial({ color: 0x9a9a9a, roughness: 0.95 });

    const fig = new THREE.Group(); scene.add(fig);
    const add = (m: THREE.Mesh, x = 0, y = 0, z = 0, parent: THREE.Object3D = fig) => { m.position.set(x, y, z); parent.add(m); return m; };
    // platform + aura rings
    add(new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.18, 0.09, 48),
      new THREE.MeshStandardMaterial({ color: 0x0b0d1d, roughness: 0.4, metalness: 0.6 })), 0, -0.05, 0);
    const ring = add(new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.028, 12, 64), auraMat), 0, 0.02, 0);
    ring.rotation.x = Math.PI / 2;
    const ring2 = add(new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.016, 10, 64), glow), 0, 0.9, 0);
    ring2.rotation.x = Math.PI / 2.3;
    // aura particles
    const pg = new THREE.BufferGeometry(); const pp = new Float32Array(140 * 3);
    for (let i = 0; i < 140; i++) { const a = Math.random() * 6.28, r = 0.9 + Math.random() * 0.7;
      pp.set([Math.cos(a) * r, Math.random() * 3.2, Math.sin(a) * r], i * 3); }
    pg.setAttribute("position", new THREE.BufferAttribute(pp, 3));
    const particles = new THREE.Points(pg, new THREE.PointsMaterial({ color: auraColor, size: 0.06, transparent: true, opacity: 0.95 }));
    fig.add(particles);

    const scale = form === "guardian" ? 1.14 : form === "sprite" ? 0.82 : 1;
    fig.scale.setScalar(scale);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.8, 1.95, 24), robe), 0, 0.98, 0);
    const hem = add(new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.03, 10, 48), gold), 0, 0.07, 0); hem.rotation.x = Math.PI / 2;
    const belt = add(new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.035, 10, 48), glow), 0, 1.16, 0); belt.rotation.x = Math.PI / 2;
    for (let i = 0; i < 9; i++) { const a = -0.7 + (i % 3) * 0.7;
      add(new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), i % 3 ? glow : auraMat), a * 0.35, 0.55 + Math.floor(i / 3) * 0.45, 0.63 - Math.abs(a) * 0.12); }
    if (form === "guardian") for (const s of [-1, 1]) {
      const pad = add(new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), gold), s * 0.52, 1.86, 0); pad.scale.set(1, 0.7, 1); }
    // wings (dragon rider / sprite)
    const wings: THREE.Mesh[] = [];
    if (form === "dragon_rider" || form === "sprite") for (const s of [-1, 1]) {
      const w = add(new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.5, 4),
        new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.5, transparent: true, opacity: 0.75, side: THREE.DoubleSide })), s * 0.85, 1.85, -0.3);
      w.rotation.z = s * 1.15; w.scale.set(1, 1, 0.18); wings.push(w); }
    // arms; right holds glowing orb staff
    const armL = new THREE.Group(); armL.position.set(-0.48, 1.78, 0); fig.add(armL);
    add(new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.5, 6, 12), robeDark), 0, -0.32, 0, armL);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), skin), 0, -0.66, 0, armL);
    const armR = new THREE.Group(); armR.position.set(0.5, 1.78, 0); fig.add(armR);
    add(new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.5, 6, 12), robeDark), 0, -0.32, 0, armR);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), skin), 0.1, -0.62, 0.1, armR);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.4, 10),
      new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.9 })), 0.12, 0.35, 0.1, armR);
    const orb = add(new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 20), glow), 0.12, 1.62, 0.1, armR);
    const orbLight = new THREE.PointLight(accent, 10, 7); orbLight.position.copy(orb.position); armR.add(orbLight);

    const head = new THREE.Group(); head.position.set(0, 2.22, 0); fig.add(head);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.33, 24, 24), skin), 0, 0, 0, head);
    const eyeW = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
    const pupilM = new THREE.MeshStandardMaterial({ color: 0x1a1a1a });
    const eyes: THREE.Group[] = [];
    for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(s * 0.12, 0.07, 0.29); head.add(e);
      e.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 16), eyeW));
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 12), pupilM); p.position.z = 0.05; e.add(p); eyes.push(e); }
    const mouth = add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x6b2d1a })), 0, -0.2, 0.3, head);
    if (form === "wizard" || form === "scholar") {
      const beard = add(new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.85, 16), grey), 0, -0.5, 0.16, head);
      beard.rotation.x = Math.PI; beard.scale.set(1, 1, 0.55);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.05, 32), robe), 0, 0.3, 0, head);
      const cone = add(new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.0, 24), robe), 0.06, 0.8, 0, head); cone.rotation.z = -0.14;
      for (let i = 0; i < 7; i++) { const y = 0.5 + (i % 4) * 0.22, r = 0.4 * (1 - (y - 0.3) / 1.1), a = i * 1.7;
        add(new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), glow), 0.06 + Math.cos(a) * r * 0.9, y, Math.sin(a) * r * 0.9 + 0.05, head); }
    } else if (form === "guardian" || form === "dragon_rider") {
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.22, 24), gold), 0, 0.3, 0, head);
      for (const s of [-1, 1]) { const horn = add(new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.42, 8), gold), s * 0.34, 0.42, 0, head); horn.rotation.z = -s * 0.7; }
      add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 12), glow), 0, 0.42, 0.3, head);
    } else { // explorer / sprite: hood + ears
      const hood = add(new THREE.Mesh(new THREE.ConeGeometry(0.44, 0.75, 24, 1, true),
        new THREE.MeshStandardMaterial({ color: primary, roughness: 0.9, side: THREE.DoubleSide })), 0, 0.28, -0.04, head);
      hood.rotation.x = -0.18;
      for (const s of [-1, 1]) { const ear = add(new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 8), skin), s * 0.36, 0.12, 0, head); ear.rotation.z = -s * 1.2; }
      add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 12), glow), 0, 0.34, 0.3, head);
    }

    const clock = new THREE.Clock(); let raf = 0; let disposed = false;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const render = () => { const v = viewRef.current;
      camera.position.set(Math.sin(v.yaw) * v.dist, 1.7 + v.pitch * 3, Math.cos(v.yaw) * v.dist);
      camera.lookAt(0, 1.55, 0); renderer.render(scene, camera); };
    const animate = () => { if (disposed) return; raf = requestAnimationFrame(animate);
      const t = clock.getElapsedTime(), s = stateRef.current;
      fig.position.y = Math.abs(Math.sin(t * (s === "speaking" ? 2.6 : 1.4))) * 0.05;
      head.rotation.y = Math.sin(t * (s === "speaking" ? 1.1 : 0.45)) * (s === "speaking" ? 0.22 : 0.3);
      head.rotation.z = s === "thinking" ? 0.16 : 0;
      const blink = (t % 3.1) / 3.1 > 0.96 ? 0.12 : 1; eyes.forEach((e) => (e.scale.y = blink));
      mouth.scale.y = 1 + (s === "speaking" ? (0.5 + 0.5 * Math.abs(Math.sin(t * 11))) * 4 : 0);
      armR.rotation.z = s === "speaking" ? -0.35 + Math.sin(t * 2) * 0.08 : -0.08 + Math.sin(t * 1.1) * 0.04;
      armL.rotation.z = 0.3 + Math.sin(t * 1.3) * 0.03;
      orb.scale.setScalar(1 + Math.sin(t * (s === "speaking" ? 7 : 2)) * 0.18);
      orbLight.intensity = s === "idle" ? 8 : 15;
      particles.rotation.y = t * (s === "speaking" ? 0.9 : 0.35);
      ring2.rotation.z = t * 0.6; auraMat.emissiveIntensity = 1.5 + Math.sin(t * 3) * 0.6;
      wings.forEach((w, i) => (w.rotation.x = Math.sin(t * 3 + i) * 0.18));
      render(); };
    if (reduced) render(); else animate();

    // orbit drag + wheel zoom
    let drag: { x: number; y: number } | null = null;
    const el = renderer.domElement; el.style.touchAction = "none"; el.style.cursor = "grab";
    const down = (e: PointerEvent) => { drag = { x: e.clientX, y: e.clientY }; el.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => { if (!drag) return;
      viewRef.current.yaw -= (e.clientX - drag.x) * 0.01;
      viewRef.current.pitch = Math.max(-0.25, Math.min(0.5, viewRef.current.pitch + (e.clientY - drag.y) * 0.005));
      drag = { x: e.clientX, y: e.clientY }; if (reduced) render(); };
    const up = () => (drag = null);
    const wheel = (e: WheelEvent) => { e.preventDefault();
      viewRef.current.dist = Math.max(4, Math.min(9.5, viewRef.current.dist + e.deltaY * 0.01)); if (reduced) render(); };
    el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up); el.addEventListener("wheel", wheel, { passive: false });
    const resize = () => { const w = mount.clientWidth || 360; camera.aspect = w / height;
      camera.updateProjectionMatrix(); renderer.setSize(w, height); };
    addEventListener("resize", resize);
    return () => { disposed = true; cancelAnimationFrame(raf); removeEventListener("resize", resize);
      el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up); el.removeEventListener("wheel", wheel);
      renderer.dispose(); mount.removeChild(el); };
  }, [form, effect, colors.primary, colors.accent, height]);

  if (failed) return <div className="glass p-6 text-center text-slate-300">3D needs WebGL — {name} is still saved and chat works below.</div>;
  return (
    <div className="glass overflow-hidden shadow-glow">
      <div ref={mountRef} style={{ height }} className="w-full [&_canvas]:block"
        aria-label={`3D companion ${name}, ${state}. Drag to orbit, scroll to zoom.`} />
      <div className="flex items-center justify-between gap-2 border-t border-white/10 px-4 py-2.5">
        <p className="text-xs font-medium text-slate-200"><span className="mr-1.5 inline-block h-2 w-2 animate-pulse rounded-full bg-cyan-400" />{name} · {state}</p>
        <div className="flex items-center gap-1">
          <button className="btn-ghost btn-sm min-h-[40px]" aria-label="Zoom in"
            onClick={() => (viewRef.current.dist = Math.max(4, viewRef.current.dist - 0.8))}>＋</button>
          <button className="btn-ghost btn-sm min-h-[40px]" aria-label="Zoom out"
            onClick={() => (viewRef.current.dist = Math.min(9.5, viewRef.current.dist + 0.8))}>－</button>
          <span className="hidden text-[11px] text-slate-400 sm:inline">Drag to orbit · stylized 3D, not photoreal</span>
        </div>
      </div>
    </div>
  );
}
