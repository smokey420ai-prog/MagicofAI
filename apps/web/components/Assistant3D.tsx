"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import WizardAvatar from "./WizardAvatar";

export type AssistantState = "idle" | "thinking" | "speaking" | "working";

/**
 * On-screen 3D AI assistant — the Magic of AI wizard, built PROCEDURALLY
 * with Three.js r187 (MIT). No downloaded model, no copyrighted assets:
 * a cone robe, sphere head, cone hat, cylinder staff and emissive orb,
 * styled on the realistic wizard artwork in `public/logo-wizard.webp`
 * (weathered face, long grey beard, tall starry pointed hat, deep violet
 * robes, wooden staff with a glowing cyan orb). The 2D portrait used
 * for the chat avatar and loading states IS that artwork; this 3D
 * figure is the same character, rebuilt from primitives.
 *
 * Honest limits (also shown in the UI): a stylised primitive build —
 * no facial rig, no lip-sync phonemes (the mouth pulses when speaking
 * rather than shaping words), no motion capture. Gestures are a small
 * fixed set (staff raise, staff stir, think tilt).
 *
 * `state` is driven by the assistant chat state:
 * idle (bobbing, blinking, looking around) | thinking | speaking
 * (mouth movement + staff raise + orb flare) | working (staff stirs,
 * rune ring spins faster). `burstKey` increments whenever the assistant
 * delivers a result — the staff orb flares and a spell-burst of violet
 * sparks erupts (a short, lightweight effect).
 *
 * Accessibility: when `prefers-reduced-motion` is set, the wizard is
 * rendered as a static figure — glow intensity still follows the state
 * (brighter orb while thinking/speaking/working) but nothing bobs,
 * spins or bursts.
 */
export default function Assistant3D({
  state,
  height = 340,
  burstKey = 0,
}: {
  state: AssistantState;
  height?: number;
  /** Increment to play the spell-burst (result delivered). */
  burstKey?: number;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<AssistantState>(state);
  const burstKeyRef = useRef(burstKey);
  const reducedRef = useRef(false);
  const staticRenderRef = useRef<(() => void) | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  stateRef.current = state;
  burstKeyRef.current = burstKey;

  // Reduced-motion mode: re-render the static frame when the state changes.
  useEffect(() => {
    if (reducedRef.current) staticRenderRef.current?.();
  }, [state, burstKey]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setWebglFailed(true);
      return;
    }
    const W = mount.clientWidth || 320;
    const H = height;
    renderer.setSize(W, H);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, W / H, 0.1, 100);
    camera.position.set(0, 1.7, 6.2);
    camera.lookAt(0, 1.5, 0);

    // ---- lights: galaxy violet key + cyan rim ----
    scene.add(new THREE.HemisphereLight(0x8b5cf6, 0x05060f, 0.9));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(2, 4, 3);
    scene.add(key);
    const rim = new THREE.PointLight(0x22d3ee, 12, 12);
    rim.position.set(-2.5, 2, -1.5);
    scene.add(rim);
    const violetGlow = new THREE.PointLight(0xe879f9, 8, 10);
    violetGlow.position.set(2.5, 0.5, -1);
    scene.add(violetGlow);

    // ---- starfield backdrop ----
    const starGeo = new THREE.BufferGeometry();
    const starCount = 350;
    const positions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 6 + Math.random() * 8;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(ph) * Math.cos(th);
      positions[i * 3 + 1] = Math.abs(r * Math.cos(ph)) * 0.9 - 1;
      positions[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th) - 4;
    }
    starGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xffffff, size: 0.045, transparent: true, opacity: 0.9 })
    );
    scene.add(stars);

    // ---- platform: glowing ring ----
    const platform = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 1.15, 0.08, 48),
      new THREE.MeshStandardMaterial({ color: 0x0b0d1d, roughness: 0.4, metalness: 0.6 })
    );
    platform.position.y = -0.04;
    scene.add(platform);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.05, 0.025, 12, 64),
      new THREE.MeshStandardMaterial({ color: 0x8b5cf6, emissive: 0x8b5cf6, emissiveIntensity: 1.6 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(ring);

    // ---- the wizard (primitives only) ----
    const skin = new THREE.MeshStandardMaterial({ color: 0xc09a7a, roughness: 0.85 });
    const robeMat = new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.9 });
    const robeDark = new THREE.MeshStandardMaterial({ color: 0x3b1478, roughness: 0.9 });
    const hatMat = new THREE.MeshStandardMaterial({ color: 0x5b21b6, roughness: 0.9 });
    const greyHair = new THREE.MeshStandardMaterial({ color: 0x9a9a9a, roughness: 0.95 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.9 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.4, metalness: 0.7 });
    const starMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.2 });
    const cyanGlow = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 2.2 });
    const violetGlowMat = new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0xa855f7, emissiveIntensity: 1.8 });

    const figure = new THREE.Group();
    scene.add(figure);

    const add = (mesh: THREE.Mesh, x = 0, y = 0, z = 0) => {
      mesh.position.set(x, y, z);
      figure.add(mesh);
      return mesh;
    };

    // robes: flared cone, deep violet
    const robe = add(new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.78, 1.95, 24), robeMat), 0, 0.98, 0);
    void robe;
    // robe hem trim
    const hem = add(new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.03, 10, 48), gold), 0, 0.06, 0);
    hem.rotation.x = Math.PI / 2;
    // belt
    const belt = add(new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.035, 10, 48), gold), 0, 1.15, 0);
    belt.rotation.x = Math.PI / 2;
    // star embroidery on the robe front
    const robeStars: THREE.Mesh[] = [];
    for (let i = 0; i < 9; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), i % 3 === 0 ? cyanGlow : starMat);
      const a = -0.7 + (i % 3) * 0.7;
      s.position.set(a * 0.35, 0.55 + Math.floor(i / 3) * 0.45, 0.62 - Math.abs(a) * 0.12);
      figure.add(s);
      robeStars.push(s);
    }
    void robeStars;

    // left arm: robe sleeve, resting
    const armL = new THREE.Group();
    armL.position.set(-0.48, 1.78, 0);
    const sleeveL = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.5, 6, 12), robeDark);
    sleeveL.position.y = -0.32;
    armL.add(sleeveL);
    const handL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), skin);
    handL.position.y = -0.66;
    armL.add(handL);
    figure.add(armL);

    // right arm + wooden staff with glowing cyan orb (staff moves with the arm)
    const armR = new THREE.Group();
    armR.position.set(0.5, 1.78, 0);
    const sleeveR = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.5, 6, 12), robeDark);
    sleeveR.position.y = -0.32;
    armR.add(sleeveR);
    const handR = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), skin);
    handR.position.set(0.1, -0.62, 0.1);
    armR.add(handR);
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.4, 10), wood);
    staff.position.set(0.12, 0.35, 0.1);
    armR.add(staff);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 20), cyanGlow);
    orb.position.set(0.12, 1.62, 0.1);
    armR.add(orb);
    const orbLight = new THREE.PointLight(0x22d3ee, 10, 6);
    orbLight.position.copy(orb.position);
    armR.add(orbLight);
    // rune ring around the orb — the casting spell
    const runeRing = new THREE.Group();
    runeRing.position.copy(orb.position);
    const runeTorus = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.014, 8, 48),
      violetGlowMat
    );
    runeRing.add(runeTorus);
    for (let i = 0; i < 6; i++) {
      const rune = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.02), i % 2 === 0 ? cyanGlow : violetGlowMat);
      const a = (i / 6) * Math.PI * 2;
      rune.position.set(Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0);
      rune.rotation.z = a;
      runeRing.add(rune);
    }
    armR.add(runeRing);
    figure.add(armR);

    // spell-burst sparks (hidden until a result is delivered)
    const burstCount = 90;
    const burstGeo = new THREE.BufferGeometry();
    const burstPos = new Float32Array(burstCount * 3);
    const burstVel = new Float32Array(burstCount * 3);
    for (let i = 0; i < burstCount; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const sp = 0.8 + Math.random() * 1.8;
      burstVel[i * 3] = Math.sin(ph) * Math.cos(th) * sp;
      burstVel[i * 3 + 1] = Math.cos(ph) * sp;
      burstVel[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * sp;
    }
    burstGeo.setAttribute("position", new THREE.BufferAttribute(burstPos, 3));
    const burstMat = new THREE.PointsMaterial({ color: 0xa855f7, size: 0.07, transparent: true, opacity: 0 });
    const burst = new THREE.Points(burstGeo, burstMat);
    burst.position.set(0.62, 3.4, 0.1); // at the staff orb
    figure.add(burst);

    // head group (blinks, looks around, tilts)
    const head = new THREE.Group();
    head.position.set(0, 2.22, 0);
    figure.add(head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.33, 24, 24), skin);
    head.add(skull);
    // nose
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 8), skin);
    nose.rotation.x = Math.PI / 2.2;
    nose.position.set(0, -0.02, 0.33);
    head.add(nose);
    // long grey beard: cone flowing down the chest
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.85, 16), greyHair);
    beard.rotation.x = Math.PI; // tip down
    beard.position.set(0, -0.5, 0.16);
    beard.scale.set(1, 1, 0.55);
    head.add(beard);
    // mustache
    const mustache = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 12), greyHair);
    mustache.scale.set(1.6, 0.5, 0.7);
    mustache.position.set(0, -0.13, 0.3);
    head.add(mustache);
    // grey hair at the sides
    for (const side of [-1, 1]) {
      const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.35, 4, 8), greyHair);
      lock.position.set(side * 0.3, -0.18, 0.05);
      lock.rotation.z = side * 0.15;
      head.add(lock);
    }
    // bushy grey eyebrows
    const browGeo = new THREE.BoxGeometry(0.15, 0.045, 0.04);
    const browL = new THREE.Mesh(browGeo, greyHair);
    browL.position.set(-0.13, 0.18, 0.3);
    browL.rotation.z = 0.12;
    head.add(browL);
    const browR = new THREE.Mesh(browGeo, greyHair);
    browR.position.set(0.13, 0.18, 0.3);
    browR.rotation.z = -0.12;
    head.add(browR);
    // eyes (white + pupils, so blinking reads)
    const eyeGeo = new THREE.SphereGeometry(0.07, 16, 16);
    const eyeWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
    const pupilGeo = new THREE.SphereGeometry(0.032, 12, 12);
    const pupilMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.2 });
    const eyeL = new THREE.Group();
    eyeL.position.set(-0.12, 0.07, 0.29);
    eyeL.add(new THREE.Mesh(eyeGeo, eyeWhite));
    const pupilL = new THREE.Mesh(pupilGeo, pupilMat);
    pupilL.position.z = 0.05;
    eyeL.add(pupilL);
    head.add(eyeL);
    const eyeR = new THREE.Group();
    eyeR.position.set(0.12, 0.07, 0.29);
    eyeR.add(new THREE.Mesh(eyeGeo, eyeWhite));
    const pupilR = new THREE.Mesh(pupilGeo, pupilMat);
    pupilR.position.z = 0.05;
    eyeR.add(pupilR);
    head.add(eyeR);
    // mouth: small, above the beard — pulses when speaking (not phoneme lip-sync)
    const mouth = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.025, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x6b2d1a, roughness: 0.6 })
    );
    mouth.position.set(0, -0.2, 0.3);
    head.add(mouth);
    // tall starry pointed hat: wide brim + leaning cone + star speckles
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.05, 32), hatMat);
    brim.position.set(0, 0.3, 0);
    head.add(brim);
    const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.0, 24), hatMat);
    hatCone.position.set(0.06, 0.8, 0);
    hatCone.rotation.z = -0.14;
    head.add(hatCone);
    const hatTip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.35, 12), hatMat);
    hatTip.position.set(0.22, 1.38, 0);
    hatTip.rotation.z = -0.55;
    head.add(hatTip);
    for (let i = 0; i < 7; i++) {
      const s = new THREE.Mesh(
        new THREE.SphereGeometry(0.02, 6, 6),
        i % 2 === 0 ? starMat : cyanGlow
      );
      const yy = 0.5 + (i % 4) * 0.22;
      const rr = 0.4 * (1 - (yy - 0.3) / 1.1);
      const aa = i * 1.7;
      s.position.set(0.06 + Math.cos(aa) * rr * 0.9, yy, Math.sin(aa) * rr * 0.9 + 0.05);
      head.add(s);
    }

    // ---- animation loop ----
    const clock = new THREE.Clock();
    let raf = 0;
    let disposed = false;
    let lastBurstKey = burstKeyRef.current;
    let burstStart = -10;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    reducedRef.current = reduced;

    const stateGlow = (s: AssistantState) => (s === "thinking" ? 4 : s === "idle" ? 8 : 14);

    /** Static frame for prefers-reduced-motion: pose frozen, glow follows state. */
    const renderStatic = () => {
      figure.position.y = 0;
      figure.rotation.y = 0;
      head.rotation.set(0, 0, 0);
      eyeL.scale.y = 1;
      eyeR.scale.y = 1;
      mouth.scale.set(1, 1, 1);
      armR.rotation.set(0, 0, -0.08);
      armL.rotation.set(0, 0, 0.3);
      orb.scale.setScalar(1);
      orbLight.intensity = stateGlow(stateRef.current);
      (orb.material as THREE.MeshStandardMaterial).emissiveIntensity = 2.2;
      burstMat.opacity = 0;
      runeRing.rotation.set(0, 0, 0);
      runeRing.scale.setScalar(1);
      (ring.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.4;
      renderer.render(scene, camera);
    };
    staticRenderRef.current = renderStatic;

    const animate = () => {
      if (disposed) return;
      raf = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const s = stateRef.current;

      // spell-burst: a fresh burstKey flares the orb and erupts sparks for ~1.4s
      if (burstKeyRef.current !== lastBurstKey) {
        lastBurstKey = burstKeyRef.current;
        burstStart = t;
      }
      const burstAge = t - burstStart;
      const burstK = burstAge >= 0 && burstAge < 1.4 ? 1 - burstAge / 1.4 : 0;
      if (burstK > 0) {
        for (let i = 0; i < burstCount; i++) {
          burstPos[i * 3] = burstVel[i * 3] * burstAge;
          burstPos[i * 3 + 1] = burstVel[i * 3 + 1] * burstAge;
          burstPos[i * 3 + 2] = burstVel[i * 3 + 2] * burstAge;
        }
        burstGeo.attributes.position.needsUpdate = true;
        burstMat.opacity = 0.95 * burstK;
      } else {
        burstMat.opacity = 0;
      }

      // gentle bobbing (all states, faster when speaking/working)
      const speed = s === "speaking" ? 2 : s === "working" ? 2.6 : s === "thinking" ? 0.7 : 1;
      figure.position.y = Math.abs(Math.sin(t * 1.4 * speed)) * 0.045;
      figure.rotation.y = Math.sin(t * 0.25) * 0.1;

      // blinking: brief eye squash every ~3s
      const blinkPhase = (t % 3.1) / 3.1;
      const blink = blinkPhase > 0.96 ? 0.12 : 1;
      eyeL.scale.y = blink;
      eyeR.scale.y = blink;

      // head: look around (idle), tilt (thinking), nod (speaking), down (working)
      if (s === "thinking") {
        head.rotation.z = 0.16;
        head.rotation.y = Math.sin(t * 0.5) * 0.15;
        head.rotation.x = 0.06;
      } else if (s === "speaking") {
        head.rotation.z = 0;
        head.rotation.y = Math.sin(t * 1.1) * 0.22;
        head.rotation.x = Math.sin(t * 4.4) * 0.04;
      } else if (s === "working") {
        head.rotation.z = 0;
        head.rotation.y = Math.sin(t * 0.8) * 0.1;
        head.rotation.x = 0.18;
      } else {
        head.rotation.z = 0;
        head.rotation.y = Math.sin(t * 0.45) * 0.32;
        head.rotation.x = 0;
      }

      // mouth: speaking pulse (not phoneme lip-sync — honest limit)
      const mouthOpen = s === "speaking" ? 0.5 + 0.5 * Math.abs(Math.sin(t * 11)) : 0;
      mouth.scale.y = 1 + mouthOpen * 4;
      mouth.scale.x = 1 + mouthOpen * 0.3;

      // staff arm + orb + rune ring per state
      const orbPulse = 1 + Math.sin(t * (s === "speaking" ? 7 : s === "working" ? 5 : 2)) * 0.18;
      orb.scale.setScalar(orbPulse * (1 + 0.5 * burstK));
      orbLight.intensity = stateGlow(s) * (1 + burstK);
      (orb.material as THREE.MeshStandardMaterial).emissiveIntensity = s === "thinking" ? 1.2 : 2.2 + (s === "speaking" ? Math.abs(Math.sin(t * 7)) : 0) + burstK * 2;
      runeRing.rotation.z += 0.008 * (s === "working" ? 6 : s === "speaking" ? 3 : 1);
      runeRing.rotation.x = Math.sin(t * 0.8) * 0.25;
      runeRing.scale.setScalar(1 + 0.6 * burstK);
      if (s === "speaking") {
        // staff raise — casting as he talks
        armR.rotation.z = -0.35 + Math.sin(t * 2) * 0.08;
        armR.rotation.x = -0.25;
        armL.rotation.z = 0.3;
      } else if (s === "working") {
        // staff stirs a slow spell circle
        armR.rotation.z = -0.2 + Math.sin(t * 3.2) * 0.22;
        armR.rotation.x = -0.15 + Math.cos(t * 3.2) * 0.18;
        armL.rotation.z = 0.3;
      } else if (s === "thinking") {
        // staff lowered, head tilted
        armR.rotation.z = 0.08;
        armR.rotation.x = 0.05;
        armL.rotation.z = 0.3;
      } else {
        armR.rotation.z = -0.08 + Math.sin(t * 1.1) * 0.04;
        armR.rotation.x = 0;
        armL.rotation.z = 0.3 + Math.sin(t * 1.3) * 0.03;
      }

      // glow ring pulses with state
      const pulse = 1.4 + Math.sin(t * (s === "speaking" ? 6 : 2)) * 0.5;
      (ring.material as THREE.MeshStandardMaterial).emissiveIntensity = pulse;
      stars.rotation.y = t * 0.01;

      renderer.render(scene, camera);
    };
    if (reduced) {
      renderStatic();
    } else {
      animate();
    }

    const onResize = () => {
      const w = mount.clientWidth || 320;
      camera.aspect = w / height;
      camera.updateProjectionMatrix();
      renderer.setSize(w, height);
    };
    window.addEventListener("resize", onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
      mount.removeChild(renderer.domElement);
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mat = obj.material;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat.dispose();
        }
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [height]);

  const stateLabel: Record<AssistantState, string> = {
    idle: "Idle — bobbing, blinking, looking around",
    thinking: "Thinking…",
    speaking: "Speaking",
    working: "Working on it…",
  };

  if (webglFailed) {
    return (
      <div className="glass overflow-hidden shadow-glow">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-wizard.webp" alt="Gody, the Magic of AI wizard" className="h-64 w-full object-cover object-[50%_18%]" />
        <div className="flex items-center justify-between border-t border-white/10 px-4 py-2.5">
          <p className="text-xs font-medium text-slate-200">Gody · the Magic of AI wizard</p>
          <p className="text-[11px] text-slate-400">3D needs WebGL — showing the wizard portrait instead</p>
        </div>
      </div>
    );
  }

  return (
    <div className="glass overflow-hidden shadow-glow">
      <div ref={mountRef} style={{ height }} className="w-full [&_canvas]:block" aria-label={`3D AI assistant Gody, the Magic of AI wizard, ${stateLabel[state]}`} />
      <div className="flex items-center justify-between gap-3 border-t border-white/10 px-4 py-2.5">
        <p className="flex items-center gap-2 text-xs font-medium text-slate-200">
          <WizardAvatar size="sm" label="Gody, the Magic of AI wizard" />
          <span>
            <span className="mr-1.5 inline-block h-2 w-2 animate-pulse rounded-full bg-cyan-400" />
            Gody · {stateLabel[state]}
          </span>
        </p>
        <p className="text-right text-[11px] text-slate-400">Procedural 3D wizard — stylised preview of the Magic of AI wizard</p>
      </div>
    </div>
  );
}
