"use client";

import { useEffect, useRef } from "react";
import { BACKGROUND_CHANGED_EVENT, fetchBackground } from "@/lib/wallpapers";

/* ================================================================
   Living 3D Galaxy (Dec 16, 2026) — the screen as a window into
   realistic deep space. WebGL (three.js, already a dependency,
   lazy-loaded so it never blocks first paint):
   - Stars in true 3D space with perspective: near stars larger
     and brighter, far stars dimmer (natural brightness falloff,
     realistic stellar colors, soft photographic point sprites).
   - A spiral galaxy in 3D: bright warm core bulge, two
     logarithmic arms, dark dust lanes, sparse halo — slowly
     rotating with differential motion, tilted like a real disc.
   - Volumetric-feeling nebula glow sprites (violet/cyan/magenta)
     drifting with slow color breathing.
   - Slow camera drift/orbit through the starfield + gentle
     scroll/pointer parallax. Occasional shooting stars (2D
     overlay logic in the fallback; streak sprites in 3D).
   Fallbacks: no WebGL / import failure -> animated 2D canvas
   galaxy (run2D below); prefers-reduced-motion -> one static
   realistic frame; tab hidden -> paused; DPR + particle counts
   capped for phones/battery; pointer-events none, behind the
   glass UI so text stays readable. User-chosen preset/custom
   backgrounds still override: nebula + spiral yield, only a
   faint star overlay remains.
   ================================================================ */

export type GalaxyQuality="low"|"medium"|"high"|"ultra";
export interface GalaxyProfile{quality:GalaxyQuality;dpr:number;field:number;spiral:number;dust:number;nebulae:number;planetSegments:number;fpsCap:number}
export function galaxyProfile(nav:any=typeof navigator!=="undefined"?navigator:{},win:any=typeof window!=="undefined"?window:{innerWidth:390,innerHeight:844,devicePixelRatio:2}):GalaxyProfile{
 const cores=nav.hardwareConcurrency||4, mem=nav.deviceMemory||4, save=Boolean(nav.connection?.saveData), mobile=Math.min(win.innerWidth,win.innerHeight)<640;
 let score=(cores>=8?2:cores>=6?1:0)+(mem>=8?2:mem>=6?1:mem<=3?-2:0)+(mobile?0:2)-(save?3:0);
 const quality:GalaxyQuality=score>=5?"ultra":score>=3?"high":score>=1?"medium":"low";
 const t={low:{dpr:1,field:650,spiral:1100,dust:180,nebulae:2,planetSegments:20,fpsCap:30},medium:{dpr:1.25,field:1400,spiral:2600,dust:500,nebulae:3,planetSegments:28,fpsCap:60},high:{dpr:1.5,field:2200,spiral:4200,dust:800,nebulae:4,planetSegments:36,fpsCap:60},ultra:{dpr:2,field:3200,spiral:6500,dust:1200,nebulae:4,planetSegments:48,fpsCap:60}}[quality];
 return {quality,...t,dpr:Math.min(win.devicePixelRatio||1,t.dpr)};
}
interface Star {
  x: number; y: number; r: number; depth: number;
  tw: number; twSpeed: number; base: number; color: string;
}
interface SpiralStar { angle: number; radius: number; size: number; alpha: number; color: string; }
interface Nebula { x: number; y: number; r: number; hue: number; drift: number; alpha: number; }
interface Meteor { x: number; y: number; vx: number; vy: number; life: number; maxLife: number; }

// Realistic stellar colors: mostly white/blue-white, some warm.
const STAR_COLORS = [
  "#ffffff", "#f4f6ff", "#dbe7ff", "#c9d8ff", "#e9e4ff",
  "#fff3e0", "#ffe9c9", "#c4b5fd", "#a5f3fc", "#f5d0fe",
];
const SPIRAL_COLORS = ["#ffffff", "#e8ecff", "#cfd9ff", "#ffe9c9", "#c4b5fd", "#a5f3fc"];

function makeNebulaSprite(hue: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  // Layered offset radial gradients = cloudy, non-uniform nebula.
  const blobs: [number, number, number, number][] = [
    [128, 128, 128, 0.55], [92, 104, 84, 0.4], [168, 148, 92, 0.38],
    [118, 168, 70, 0.3], [160, 92, 64, 0.3], [84, 150, 56, 0.26],
  ];
  for (const [x, y, r, a] of blobs) {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `hsla(${hue}, 85%, 62%, ${a})`);
    grad.addColorStop(0.55, `hsla(${hue}, 80%, 48%, ${a * 0.45})`);
    grad.addColorStop(1, `hsla(${hue}, 80%, 40%, 0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
  }
  return c;
}

/** Animated 2D canvas galaxy — fallback when WebGL is unavailable. */
function run2D(canvas: HTMLCanvasElement): () => void {
    const ctx = canvas.getContext("2d");
    if (!ctx) return () => {};

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let customBg = false; // user preset/wallpaper -> yield nebula+spiral

    let w = 0;
    let h = 0;
    let stars: Star[] = [];
    let spiral: SpiralStar[] = [];
    let nebulae: Nebula[] = [];
    let sprites: HTMLCanvasElement[] = [];
    let meteors: Meteor[] = [];
    let raf = 0;
    let running = false;
    let last = performance.now();
    let t = 0;
    let scrollY = window.scrollY || 0;
    let pointerX = 0;
    let pointerY = 0;
    let smoothPX = 0;
    let smoothPY = 0;
    let nextMeteor = 4 + Math.random() * 7;

    const build = () => {
      const profile=galaxyProfile(); const dpr=profile.dpr; canvas.dataset.galaxyQuality=profile.quality;
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const area = w * h;
      const count = Math.min(profile.field/4, Math.max(90, Math.round(area / 5200 * (profile.quality==="low"?.45:profile.quality==="medium"?.75:1))));
      stars = Array.from({ length: count }, () => {
        const depth = Math.pow(Math.random(), 1.6); // most stars far away
        return {
          x: Math.random(),
          y: Math.random(),
          r: 0.3 + depth * 1.5 + (Math.random() < 0.03 ? 0.9 : 0),
          depth,
          tw: Math.random() * Math.PI * 2,
          twSpeed: 0.4 + Math.random() * 1.6,
          base: 0.18 + depth * 0.75,
          color: STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)],
        };
      });

      // Spiral galaxy: two logarithmic arms + core bulge + halo.
      spiral = [];
      const arms = 2;
      const spiralCount = Math.min(profile.spiral/3, Math.max(220, Math.round(area / 2600 * (profile.quality==="low"?.4:profile.quality==="medium"?.7:1))));
      for (let i = 0; i < spiralCount; i++) {
        const kind = Math.random();
        let angle: number;
        let radius: number;
        if (kind < 0.3) {
          // Core bulge: dense, warm-white, tight falloff.
          radius = Math.pow(Math.random(), 2.2) * 0.22;
          angle = Math.random() * Math.PI * 2;
        } else if (kind < 0.9) {
          // Arms: radius grows along the arm with gaussian scatter.
          const arm = Math.floor(Math.random() * arms);
          radius = Math.pow(Math.random(), 0.75);
          const scatter = (Math.random() + Math.random() - 1) * (0.16 + radius * 0.35);
          angle = arm * Math.PI + radius * 3.4 + scatter;
        } else {
          radius = 0.25 + Math.random() * 0.85; // sparse halo
          angle = Math.random() * Math.PI * 2;
        }
        spiral.push({
          angle,
          radius,
          size: 0.3 + Math.random() * (radius < 0.25 ? 1.1 : 0.8),
          alpha: Math.max(0.05, (1 - radius * 0.82)) * (0.35 + Math.random() * 0.65),
          color: SPIRAL_COLORS[Math.floor(Math.random() * SPIRAL_COLORS.length)],
        });
      }

      nebulae = [
        { x: 0.78, y: 0.16, r: 0.85, hue: 265, drift: 0.006, alpha: 0.5 },  // violet
        { x: 0.12, y: 0.82, r: 0.75, hue: 315, drift: -0.005, alpha: 0.38 }, // magenta
        { x: 0.88, y: 0.88, r: 0.65, hue: 195, drift: 0.004, alpha: 0.32 },  // cyan
        { x: 0.3, y: 0.1, r: 0.55, hue: 230, drift: -0.004, alpha: 0.3 },    // blue
      ];
      nebulae=nebulae.slice(0,profile.nebulae); sprites = nebulae.map((n) => makeNebulaSprite(n.hue));
    };

    const draw = (dt: number) => {
      t += dt;
      smoothPX += (pointerX - smoothPX) * Math.min(1, dt * 2.2);
      smoothPY += (pointerY - smoothPY) * Math.min(1, dt * 2.2);
      ctx.clearRect(0, 0, w, h);
      const maxDim = Math.max(w, h);

      if (!customBg) {
        // --- Nebula clouds: slow drift + hue breathing ---
        ctx.globalCompositeOperation = "screen";
        nebulae.forEach((n, i) => {
          const driftX = Math.sin(t * n.drift * Math.PI * 2 + i * 1.7) * 0.035;
          const driftY = Math.cos(t * n.drift * Math.PI * 1.6 + i) * 0.028;
          const size = n.r * maxDim * (1 + Math.sin(t * 0.05 + i * 2.1) * 0.04);
          const x = (n.x + driftX) * w - size / 2 - smoothPX * 14;
          const y = (n.y + driftY) * h - size / 2 - smoothPY * 10 - (scrollY * 0.02) % 40;
          ctx.globalAlpha = n.alpha * (0.88 + Math.sin(t * 0.07 + i * 1.3) * 0.12);
          ctx.drawImage(sprites[i], x, y, size, size);
        });
        ctx.globalAlpha = 1;

        // --- Rotating spiral galaxy (upper right, tilted) ---
        const gx = w * 0.8 - smoothPX * 22;
        const gy = h * 0.2 - smoothPY * 16 - (scrollY * 0.045) % 60;
        const gr = Math.min(w, h) * 0.42;
        const rot = t * 0.016; // one revolution ~6.5 minutes: alive, not dizzy
        // Core glow
        const core = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr * 0.42);
        core.addColorStop(0, "rgba(255,244,220,0.5)");
        core.addColorStop(0.35, "rgba(216,180,254,0.22)");
        core.addColorStop(1, "rgba(124,58,237,0)");
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(gx, gy, gr * 0.42, 0, Math.PI * 2);
        ctx.fill();
        // Spiral stars, squashed for a tilted-disc look
        for (const s of spiral) {
          const a = s.angle + rot * (1.15 - s.radius * 0.55); // differential rotation
          const x = gx + Math.cos(a) * s.radius * gr;
          const y = gy + Math.sin(a) * s.radius * gr * 0.52;
          if (x < -4 || x > w + 4 || y < -4 || y > h + 4) continue;
          ctx.globalAlpha = s.alpha * 0.85;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(x, y, s.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
      }

      // --- Parallax star layers: drift + scroll/pointer parallax ---
      const dim = customBg ? 0.55 : 1;
      for (const st of stars) {
        st.tw += dt * st.twSpeed;
        if (!reduced) {
          st.x -= dt * 0.0016 * (0.25 + st.depth); // slow galactic drift
          if (st.x < -0.01) st.x = 1.01;
        }
        const px = st.x * w - smoothPX * (4 + st.depth * 26);
        const py =
          (((st.y * h - scrollY * (0.015 + st.depth * 0.06)) % (h + 8)) + h + 8) % (h + 8) -
          4 -
          smoothPY * (3 + st.depth * 18);
        const tw = 0.72 + Math.sin(st.tw) * 0.28;
        ctx.globalAlpha = Math.min(1, st.base * tw * dim);
        ctx.fillStyle = st.color;
        ctx.beginPath();
        ctx.arc(px, py, st.r, 0, Math.PI * 2);
        ctx.fill();
        // Bright near stars get a soft photographic halo.
        if (st.r > 1.45) {
          ctx.globalAlpha = 0.14 * tw * dim;
          ctx.beginPath();
          ctx.arc(px, py, st.r * 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      // --- Occasional shooting stars ---
      if (!reduced && !customBg) {
        nextMeteor -= dt;
        if (nextMeteor <= 0 && meteors.length < 2) {
          nextMeteor = 5 + Math.random() * 9;
          const fromLeft = Math.random() < 0.5;
          meteors.push({
            x: w * (0.15 + Math.random() * 0.7),
            y: h * Math.random() * 0.35,
            vx: (fromLeft ? 1 : -1) * (380 + Math.random() * 320),
            vy: 200 + Math.random() * 160,
            life: 0,
            maxLife: 0.9 + Math.random() * 0.5,
          });
        }
        meteors = meteors.filter((m) => m.life < m.maxLife);
        for (const m of meteors) {
          m.life += dt;
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          const fade = Math.sin((m.life / m.maxLife) * Math.PI);
          const tailX = m.x - m.vx * 0.16;
          const tailY = m.y - m.vy * 0.16;
          const grad = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
          grad.addColorStop(0, `rgba(255,255,255,${0.9 * fade})`);
          grad.addColorStop(0.4, `rgba(165,243,252,${0.45 * fade})`);
          grad.addColorStop(1, "rgba(168,85,247,0)");
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.8;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(m.x, m.y);
          ctx.lineTo(tailX, tailY);
          ctx.stroke();
        }
      }
    };

    const frame = (now: number) => {
      if (!running) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      draw(dt);
      raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (running || reduced) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    build();
    if (reduced) {
      draw(0); // static realistic galaxy
    } else {
      start();
    }

    const onResize = () => {
      build();
      if (reduced) draw(0);
    };
    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };
    const onScroll = () => {
      scrollY = window.scrollY || 0;
    };
    const onPointer = (e: PointerEvent) => {
      pointerX = (e.clientX / Math.max(1, w) - 0.5) * 2;
      pointerY = (e.clientY / Math.max(1, h) - 0.5) * 2;
    };
    const checkCustomBg = async () => {
      try {
        const res = await fetchBackground();
        customBg = Boolean(res.live && res.data && res.data.kind !== "default");
        if (reduced) draw(0);
      } catch {
        customBg = false;
      }
    };
    void checkCustomBg();

    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener(BACKGROUND_CHANGED_EVENT, checkCustomBg);
    return () => {
      stop();
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener(BACKGROUND_CHANGED_EVENT, checkCustomBg);
    };
}

/* ---------------- WebGL 3D galaxy (three.js, lazy) ---------------- */

function starSprite(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "rgba(255,255,255,0.85)");
  grad.addColorStop(0.55, "rgba(255,255,255,0.22)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
}

async function run3D(
  canvas: HTMLCanvasElement,
  reduced: boolean,
  isCustomBg: () => boolean
): Promise<() => void> {
  const THREE = await import("three");
  const renderer = new THREE.WebGLRenderer({
    canvas, alpha: true, antialias: false, powerPreference: "low-power",
  });
  const profile=galaxyProfile(); const dpr=profile.dpr; canvas.dataset.galaxyQuality=profile.quality;
  renderer.setPixelRatio(dpr);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 400);
  camera.position.set(0, 0, 60);

  const mobile = Math.min(window.innerWidth, window.innerHeight) < 640; void mobile;
  const tex = new THREE.CanvasTexture(starSprite());
  const rand = (a: number, b: number) => a + Math.random() * (b - a);
  const stellar = () => {
    const r = Math.random();
    if (r < 0.55) return new THREE.Color(0xffffff).lerp(new THREE.Color(0xdbe7ff), Math.random());
    if (r < 0.75) return new THREE.Color(0xfff3e0);
    if (r < 0.88) return new THREE.Color(0xc4b5fd);
    return new THREE.Color(0xa5f3fc);
  };

  // --- Field stars in a deep 3D volume around the camera path ---
  const fieldCount = profile.field;
  const fPos = new Float32Array(fieldCount * 3);
  const fCol = new Float32Array(fieldCount * 3);
  const fSize = new Float32Array(fieldCount);
  for (let i = 0; i < fieldCount; i++) {
    // Shell distribution: depth from just ahead to far away.
    const z = -Math.pow(Math.random(), 0.8) * 220 + 25;
    const spread = 55 + Math.abs(z) * 0.75;
    fPos.set([rand(-spread, spread), rand(-spread * 0.62, spread * 0.62), z], i * 3);
    const c = stellar();
    const dim = 0.35 + Math.random() * 0.65;
    fCol.set([c.r * dim, c.g * dim, c.b * dim], i * 3);
    fSize[i] = rand(0.5, 1.6) + (Math.random() < 0.025 ? 1.6 : 0);
  }
  const fieldGeo = new THREE.BufferGeometry();
  fieldGeo.setAttribute("position", new THREE.BufferAttribute(fPos, 3));
  fieldGeo.setAttribute("color", new THREE.BufferAttribute(fCol, 3));
  const fieldMat = new THREE.PointsMaterial({
    size: 1.15, map: tex, vertexColors: true, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  });
  const field = new THREE.Points(fieldGeo, fieldMat);
  scene.add(field);

  // --- Spiral galaxy: core bulge + arms + dust lanes + halo ---
  const galaxy = new THREE.Group();
  const spiralCount = profile.spiral;
  const sPos = new Float32Array(spiralCount * 3);
  const sCol = new Float32Array(spiralCount * 3);
  for (let i = 0; i < spiralCount; i++) {
    const kind = Math.random();
    let x = 0, y = 0, z = 0;
    let color: InstanceType<(typeof import("three"))["Color"]>;
    if (kind < 0.32) {
      // Core bulge: dense warm-white sphere, tight falloff.
      const r = Math.pow(Math.random(), 2.1) * 7;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(rand(-1, 1));
      x = r * Math.sin(ph) * Math.cos(th);
      y = r * Math.cos(ph) * 0.72;
      z = r * Math.sin(ph) * Math.sin(th);
      color = new THREE.Color(0xfff1d6).lerp(new THREE.Color(0xe9d5ff), Math.random() * 0.6);
    } else if (kind < 0.92) {
      // Logarithmic arms with scatter + thin disc thickness.
      const arm = Math.floor(Math.random() * 2);
      const radius = Math.pow(Math.random(), 0.72) * 30;
      const scatter = (Math.random() + Math.random() - 1) * (1.1 + radius * 0.16);
      const angle = arm * Math.PI + radius * 0.115 + scatter * 0.06;
      x = Math.cos(angle) * (radius + scatter);
      z = Math.sin(angle) * (radius + scatter);
      y = (Math.random() + Math.random() - 1) * (0.9 - Math.min(0.7, radius * 0.018));
      color = stellar();
      if (radius > 12 && Math.random() < 0.3) color = new THREE.Color(0xa5f3fc); // young blue arm stars
      const fade = Math.max(0.12, 1 - radius / 36);
      color.multiplyScalar(fade * rand(0.5, 1));
    } else {
      const r = rand(10, 38);
      const th = Math.random() * Math.PI * 2;
      x = Math.cos(th) * r; z = Math.sin(th) * r; y = rand(-7, 7);
      color = stellar().multiplyScalar(0.4);
    }
    sPos.set([x, y, z], i * 3);
    sCol.set([color.r, color.g, color.b], i * 3);
  }
  const spiralGeo = new THREE.BufferGeometry();
  spiralGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
  spiralGeo.setAttribute("color", new THREE.BufferAttribute(sCol, 3));
  const spiral = new THREE.Points(spiralGeo, new THREE.PointsMaterial({
    size: 0.85, map: tex, vertexColors: true, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  }));
  galaxy.add(spiral);

  // Dust lanes: dark, soft points hugging the inner arm edges.
  const dustCount = profile.dust;
  const dPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const arm = Math.floor(Math.random() * 2);
    const radius = 4 + Math.pow(Math.random(), 0.8) * 24;
    const angle = arm * Math.PI + radius * 0.115 - 0.16 + (Math.random() - 0.5) * 0.14;
    dPos.set([
      Math.cos(angle) * radius,
      (Math.random() - 0.5) * 0.8,
      Math.sin(angle) * radius,
    ], i * 3);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    size: 3.4, map: tex, color: 0x05030d, transparent: true, opacity: 0.34,
    depthWrite: false, blending: THREE.NormalBlending, sizeAttenuation: true,
  }));
  galaxy.add(dust);

  // Core glow sprite.
  const coreTex = new THREE.CanvasTexture(makeNebulaSprite(42));
  const core = new THREE.Sprite(new THREE.SpriteMaterial({
    map: coreTex, color: 0xffe9c4, transparent: true, opacity: 0.55,
    depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  core.scale.setScalar(34);
  galaxy.add(core);

  galaxy.position.set(34, 17, -95);
  galaxy.rotation.set(1.08, 0, -0.42); // tilted disc, cinematic angle
  scene.add(galaxy);


  // --- Solar system: glowing sun + planets orbiting it ---
  // Realistic shading: a point light at the sun lights each
  // planet's sun-facing side; the far side falls to darkness.
  const planetTexture = (kind: "rocky" | "gas" | "ice" | "lava") => {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 128;
    const g = c.getContext("2d")!;
    if (kind === "gas") {
      const bands = ["#d8b48f", "#b98a5e", "#e8d3ae", "#a97a52", "#e2c491", "#c49a6b", "#dcc09c"];
      bands.forEach((col, i) => { g.fillStyle = col; g.fillRect(0, (128 / bands.length) * i, 256, 128 / bands.length + 1); });
      g.fillStyle = "rgba(196,90,60,0.75)"; // great storm spot
      g.beginPath(); g.ellipse(172, 78, 26, 11, 0, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < 260; i++) {
        g.fillStyle = `rgba(255,244,220,${Math.random() * 0.16})`;
        g.fillRect(Math.random() * 256, Math.random() * 128, 14 + Math.random() * 30, 1.4);
      }
    } else {
      const base = { rocky: "#8a7a68", ice: "#b9d6e8", lava: "#4a3436" }[kind];
      g.fillStyle = base; g.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 900; i++) {
        const shades = {
          rocky: ["#6e5f4f", "#9c8a74", "#7d6c58", "#a89478"],
          ice: ["#e8f4fb", "#9fc4dc", "#cfe6f4", "#8fb8d4"],
          lava: ["#ff7a33", "#ffb347", "#5c3a3a", "#2e2126"],
        }[kind];
        g.fillStyle = shades[Math.floor(Math.random() * shades.length)];
        g.globalAlpha = 0.25 + Math.random() * 0.55;
        const r = 1 + Math.random() * (kind === "lava" ? 3 : 6);
        g.beginPath(); g.arc(Math.random() * 256, Math.random() * 128, r, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
      if (kind === "ice") { // polar caps
        g.fillStyle = "rgba(255,255,255,0.9)";
        g.fillRect(0, 0, 256, 12); g.fillRect(0, 116, 256, 12);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  const solar = new THREE.Group();
  const sunLight = new THREE.PointLight(0xffe3b3, 2600, 0, 1.9);
  solar.add(sunLight);
  solar.add(new THREE.AmbientLight(0x334, 0.35));
  const sunCore = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, profile.planetSegments, profile.planetSegments),
    new THREE.MeshBasicMaterial({ color: 0xffdf9e })
  );
  solar.add(sunCore);
  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(makeNebulaSprite(38)),
    color: 0xffc873, transparent: true, opacity: 0.85,
    depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  sunGlow.scale.setScalar(17);
  solar.add(sunGlow);
  const sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex, color: 0xffb85c, transparent: true, opacity: 0.5,
    depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  sunHalo.scale.setScalar(11);
  solar.add(sunHalo);

  interface Planet {
    mesh: InstanceType<(typeof import("three"))["Mesh"]>;
    radius: number; speed: number; angle: number; spin: number;
  }
  const planets: Planet[] = [];
  const planetDefs = [
    { kind: "lava" as const, size: 0.85, radius: 6.5, speed: 0.42 },
    { kind: "rocky" as const, size: 1.25, radius: 10.5, speed: 0.27 },
    { kind: "ice" as const, size: 1.5, radius: 15, speed: 0.185 },
    { kind: "gas" as const, size: 2.7, radius: 21, speed: 0.115 },
    { kind: "rocky" as const, size: 1.9, radius: 27.5, speed: 0.08, ring: true },
  ];
  for (const d of planetDefs) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(d.size, profile.planetSegments, profile.planetSegments),
      new THREE.MeshStandardMaterial({
        map: planetTexture(d.kind), roughness: 0.92, metalness: 0.02,
      })
    );
    if (d.ring) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(d.size * 1.45, d.size * 2.35, 64),
        new THREE.MeshBasicMaterial({
          color: 0xd9c9a8, transparent: true, opacity: 0.5,
          side: THREE.DoubleSide, depthWrite: false,
        })
      );
      ring.rotation.x = Math.PI / 2.35;
      mesh.add(ring);
    }
    solar.add(mesh);
    // Subtle orbit path.
    const pts: InstanceType<(typeof import("three"))["Vector3"]>[] = [];
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * d.radius, 0, Math.sin(a) * d.radius));
    }
    const orbit = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: 0x9db8ff, transparent: true, opacity: 0.16 })
    );
    solar.add(orbit);
    planets.push({
      mesh, radius: d.radius, speed: d.speed,
      angle: Math.random() * Math.PI * 2, spin: rand(0.15, 0.5),
    });
  }
  solar.position.set(-30, -13, -72);
  solar.rotation.set(0.62, 0, 0.18); // tilted orbital plane, cinematic
  scene.add(solar);

  // --- Nebula glow sprites (volumetric feel, slow breathing) ---
  const nebulaGroup = new THREE.Group();
  const nebulaDefs = [
    { hue: 265, pos: [-52, 26, -130], scale: 150, opacity: 0.5 },
    { hue: 315, pos: [-38, -34, -115], scale: 125, opacity: 0.38 },
    { hue: 195, pos: [58, -30, -125], scale: 115, opacity: 0.34 },
    { hue: 230, pos: [8, 44, -140], scale: 105, opacity: 0.3 },
  ] as const;
  const nebulaSprites = nebulaDefs.slice(0,profile.nebulae).map((d, i) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(makeNebulaSprite(d.hue)),
      transparent: true, opacity: d.opacity, depthWrite: false,
      blending: THREE.AdditiveBlending, rotation: i * 1.3,
    }));
    sp.position.set(d.pos[0], d.pos[1], d.pos[2]);
    sp.scale.setScalar(d.scale);
    nebulaGroup.add(sp);
    return { sp, base: d.opacity, phase: i * 1.7 };
  });
  scene.add(nebulaGroup);

  // --- Shooting stars: streak sprites crossing the field ---
  interface Streak { sp: InstanceType<(typeof import("three"))["Sprite"]>; vx: number; vy: number; life: number; max: number; }
  let streaks: Streak[] = [];
  let nextStreak = rand(4, 10);

  let w = window.innerWidth;
  let h = window.innerHeight;
  const resize = () => {
    w = window.innerWidth; h = window.innerHeight;
    renderer.setSize(w, h, false);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    if (reduced) render(0);
  };

  let pointerX = 0, pointerY = 0, smoothPX = 0, smoothPY = 0;
  let scrollY = window.scrollY || 0;
  let t = 0;
  const render = (dt: number) => {
    t += dt;
    smoothPX += (pointerX - smoothPX) * Math.min(1, dt * 1.8 + 0.001);
    smoothPY += (pointerY - smoothPY) * Math.min(1, dt * 1.8 + 0.001);
    const custom = isCustomBg();
    galaxy.visible = !custom;
    nebulaGroup.visible = !custom;
    solar.visible = !custom;
    fieldMat.opacity = custom ? 0.55 : 1;

    // Slow camera drift/orbit through space + parallax.
    const driftX = Math.sin(t * 0.021) * 5.5;
    const driftY = Math.cos(t * 0.016) * 3.2;
    camera.position.set(
      driftX + smoothPX * 6,
      driftY - smoothPY * 4 - Math.min(10, scrollY * 0.008),
      60 + Math.sin(t * 0.011) * 4
    );
    camera.lookAt(smoothPX * 10, -smoothPY * 6, -60);

    // Galaxy rotation (disc spins around its own axis) + field drift.
    spiral.rotation.y = t * 0.014;
    dust.rotation.y = t * 0.014;
    field.rotation.y = t * 0.0022;
    field.rotation.x = Math.sin(t * 0.008) * 0.02;


    // Planets orbit the sun; sun glow breathes like a real star.
    for (const pl of planets) {
      pl.angle += dt * pl.speed;
      pl.mesh.position.set(Math.cos(pl.angle) * pl.radius, 0, Math.sin(pl.angle) * pl.radius);
      pl.mesh.rotation.y += dt * pl.spin;
    }
    const pulse = 1 + Math.sin(t * 0.9) * 0.035 + Math.sin(t * 2.3) * 0.015;
    sunGlow.scale.setScalar(17 * pulse);
    sunHalo.scale.setScalar(11 * pulse);
    solar.rotation.y = Math.sin(t * 0.013) * 0.14;

    // Nebula breathing / color drift.
    for (const n of nebulaSprites) {
      const m = n.sp.material as InstanceType<(typeof import("three"))["SpriteMaterial"]>;
      m.opacity = n.base * (0.86 + Math.sin(t * 0.06 + n.phase) * 0.14);
      m.rotation += dt * 0.004;
    }

    // Shooting stars.
    if (!reduced && !custom) {
      nextStreak -= dt;
      if (nextStreak <= 0 && streaks.length < 2) {
        nextStreak = rand(5, 13);
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({
          map: tex, color: 0xdff6ff, transparent: true, opacity: 0,
          depthWrite: false, blending: THREE.AdditiveBlending,
        }));
        sp.position.set(rand(-45, 45), rand(12, 38), rand(-70, -35));
        sp.scale.set(9, 0.55, 1);
        scene.add(sp);
        const dir = Math.random() < 0.5 ? 1 : -1;
        streaks.push({ sp, vx: dir * rand(55, 85), vy: -rand(26, 42), life: 0, max: rand(0.8, 1.2) });
      }
      streaks = streaks.filter((s) => {
        s.life += dt;
        if (s.life >= s.max) { scene.remove(s.sp); return false; }
        s.sp.position.x += s.vx * dt;
        s.sp.position.y += s.vy * dt;
        (s.sp.material as InstanceType<(typeof import("three"))["SpriteMaterial"]>).opacity =
          Math.sin((s.life / s.max) * Math.PI) * 0.85;
        (s.sp.material as InstanceType<(typeof import("three"))["SpriteMaterial"]>).rotation =
          Math.atan2(s.vy, s.vx);
        return true;
      });
    }
    renderer.render(scene, camera);
  };

  resize();
  let raf = 0;
  let running = false;
  let last = performance.now();
  let slowFrames=0;
  const frame = (now: number) => {
    if (!running) return;
    const raw=(now-last)/1000;
    if(raw < 1/profile.fpsCap - 0.001){raf=requestAnimationFrame(frame);return;}
    const dt = Math.min(0.05, raw);
    last = now;
    // Adaptive: sustained slow frames -> lower render resolution (scene stays complete)
    if(raw>0.034 && profile.dpr>0.75){ if(++slowFrames>45){profile.dpr=Math.max(0.75,profile.dpr-0.25);renderer.setPixelRatio(profile.dpr);resize();slowFrames=0;canvas.dataset.galaxyQuality=profile.quality+"-adaptive";} } else slowFrames=Math.max(0,slowFrames-1);
    render(dt);
    raf = requestAnimationFrame(frame);
  };
  const start = () => {
    if (running || reduced) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  const stop = () => { running = false; cancelAnimationFrame(raf); };
  if (reduced) { render(0.016); } else start();

  const onVisibility = () => { if (document.hidden) stop(); else start(); };
  const onScroll = () => { scrollY = window.scrollY || 0; };
  const onPointer = (e: PointerEvent) => {
    pointerX = (e.clientX / Math.max(1, w) - 0.5) * 2;
    pointerY = (e.clientY / Math.max(1, h) - 0.5) * 2;
  };
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("pointermove", onPointer, { passive: true });
  return () => {
    stop();
    window.removeEventListener("resize", resize);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("pointermove", onPointer);
    renderer.dispose();
  };
}

export default function Starfield() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let customBg = false;
    let cleanup: (() => void) | null = null;
    let cancelled = false;

    const checkCustomBg = async () => {
      try {
        const res = await fetchBackground();
        customBg = Boolean(res.live && res.data && res.data.kind !== "default");
      } catch {
        customBg = false;
      }
    };
    void checkCustomBg();
    window.addEventListener(BACKGROUND_CHANGED_EVENT, checkCustomBg);

    // Prefer the realistic WebGL 3D galaxy; fall back to 2D canvas.
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (gl) {
      run3D(canvas, reduced, () => customBg)
        .then((fn) => {
          if (cancelled) fn();
          else cleanup = fn;
        })
        .catch(() => {
          if (!cancelled) cleanup = run2D(canvas);
        });
    } else {
      cleanup = run2D(canvas);
    }
    return () => {
      cancelled = true;
      window.removeEventListener(BACKGROUND_CHANGED_EVENT, checkCustomBg);
      cleanup?.();
    };
  }, []);

  return <canvas ref={ref} className="starfield-canvas" aria-hidden="true" />;
}
