/* 4K HD detail system (v35, Dec 24, 2026 — James: "Make it 4K HD detail").
 *
 * Honest resolution language, enforced in code + copy:
 * - "Resolution-independent": SVG artwork (planet heroes, portraits,
 *   scenes) scales cleanly to any screen/zoom — it is NOT a 4K raster
 *   and your phone screen itself is not claimed to be 4K.
 * - "Rendered 3840×2160": a canvas export actually rendered at those
 *   measured pixels on your device CPU (poster/frame/studio export).
 * - "Native 4K": ONLY a verified full 2160p source/render/stream
 *   (Theater badge rule). Frame proofs and posters never badge a film.
 * - "AI-enhanced / upscaled" and "HD" are labelled separately, never
 *   dressed up as native 4K.
 * Adaptive LOD: phones render 480/720/1080 by device power,
 * data-saver and battery; 2160 is an explicit export choice.
 * No giant per-planet assets: detail is seeded procedural layers
 * (stars, continents, city lights, texture speckle, parallax
 * ridges, atmosphere rim, material sheen) scaled by tier.
 */

export interface RenderTier {
  id: "480" | "720" | "1080" | "2160";
  label: string;
  width: number;
  height: number;
  detailScale: number; // micro-detail layer density multiplier
}

export const RENDER_TIERS: RenderTier[] = [
  { id: "480", label: "Fast 480p · 854×480", width: 854, height: 480, detailScale: 0.35 },
  { id: "720", label: "Balanced 720p HD · 1280×720", width: 1280, height: 720, detailScale: 0.6 },
  { id: "1080", label: "Quality 1080p Full HD · 1920×1080", width: 1920, height: 1080, detailScale: 1 },
  { id: "2160", label: "4K UHD render · 3840×2160", width: 3840, height: 2160, detailScale: 2.2 },
];

export interface DeviceSignals {
  cores?: number;
  memoryGb?: number;
  saveData?: boolean;
  batteryLevel?: number; // 0..1
  charging?: boolean;
  reducedMotion?: boolean;
  screenWidth?: number;
  dpr?: number;
}

/** Adaptive tier: never default a phone to a 2160 render. */
export function pickRenderTier(s: DeviceSignals = {}): RenderTier {
  const cores = s.cores ?? 4;
  const mem = s.memoryGb ?? 4;
  if (s.saveData || (s.batteryLevel !== undefined && s.batteryLevel < 0.2 && !s.charging)) {
    return RENDER_TIERS[0];
  }
  if (cores <= 4 || mem <= 3) return RENDER_TIERS[1];
  if (cores >= 8 && mem >= 8 && (s.screenWidth ?? 0) >= 1600) return RENDER_TIERS[3];
  return RENDER_TIERS[2];
}

export function deviceSignals(): DeviceSignals {
  if (typeof window === "undefined") return {};
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  return {
    cores: nav.hardwareConcurrency,
    memoryGb: nav.deviceMemory,
    saveData: Boolean(nav.connection?.saveData),
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    screenWidth: window.screen?.width,
    dpr: window.devicePixelRatio,
  };
}

export type ResolutionKind =
  | "native-4k" | "rendered-2160" | "enhanced" | "hd" | "resolution-independent";

export function resolutionLabel(kind: ResolutionKind, w?: number, h?: number): string {
  switch (kind) {
    case "native-4k": return "✅ Native 4K — verified full 2160p source/stream";
    case "rendered-2160": return `🖼️ Rendered ${w ?? 3840}×${h ?? 2160} on your device CPU (poster/frame export — not a native-4K film badge)`;
    case "enhanced": return "AI-enhanced / upscaled — labelled, not native 4K";
    case "hd": return `HD${w && h ? ` ${w}×${h}` : ""} — true resolution shown, no 4K claim`;
    default: return "Resolution-independent SVG detail — scales cleanly at any zoom; your screen shows it at its own resolution";
  }
}

/** A 4K claim is only true at measured >=3840×2160 (or 2160 tall). */
export function verifyDimensions(
  width: number, height: number, claimed: "4k" | "1080" | "720" | "480",
): boolean {
  const need = { "4k": [3840, 2160], "1080": [1920, 1080], "720": [1280, 720], "480": [854, 480] }[claimed];
  return width >= need[0] && height >= need[1];
}

/* Deterministic seeded RNG (same planet = same poster, every tier). */
function rng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  let state = h >>> 0;
  return () => {
    state = Math.imul(state ^ (state >>> 15), 2246822507);
    state ^= state >>> 13;
    return ((state >>> 0) % 100000) / 100000;
  };
}

export interface HdPosterOptions {
  seed: string;
  title: string;
  subtitle: string;
  kind: "planet" | "ship" | "portrait" | "theater";
  palette: { skyDeep: string; skyMid: string; nebulaA: string; nebulaB: string;
             glow: string; ocean: string; land: string; accent: string };
  tier: RenderTier;
}

/** Layered micro-detail canvas render at the tier's real pixels.
 * Returns measured dimensions — callers must label from these,
 * never from the requested tier alone. CPU only, no GPU, no keys. */
export function renderHdPoster(
  canvas: HTMLCanvasElement, opts: HdPosterOptions,
): { width: number; height: number; label: string } {
  const { width: W, height: H, detailScale } = opts.tier;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return { width: 0, height: 0, label: "Canvas unavailable — nothing rendered, nothing charged" };
  const rand = rng(`${opts.seed}|${opts.kind}`);
  const p = opts.palette;

  // Nebula sky + layered glow fields
  const sky = ctx.createRadialGradient(W / 2, H * 0.38, 10, W / 2, H / 2, W * 0.75);
  sky.addColorStop(0, p.skyMid); sky.addColorStop(0.55, p.skyDeep);
  sky.addColorStop(1, "#02020a");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  for (const [x, y, r, c] of [
    [0.24, 0.22, 0.34, p.nebulaA], [0.8, 0.78, 0.38, p.nebulaB],
    [0.82, 0.16, 0.2, p.accent], [0.12, 0.85, 0.24, p.nebulaB],
  ] as const) {
    const g = ctx.createRadialGradient(W * x, H * y, 0, W * x, H * y, W * r);
    g.addColorStop(0, c); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = 0.32; ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
  }
  // Stars (density scales with tier — micro-detail at 4K)
  const starCount = Math.round(420 * detailScale);
  for (let i = 0; i < starCount; i++) {
    const x = rand() * W, y = rand() * H;
    const r = (0.6 + rand() * 1.8) * (W / 1920);
    ctx.globalAlpha = 0.25 + rand() * 0.75;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    if (rand() > 0.97) { // sparkle cross on brightest stars
      ctx.globalAlpha *= 0.7;
      ctx.fillRect(x - r * 5, y - r * 0.4, r * 10, r * 0.8);
      ctx.fillRect(x - r * 0.4, y - r * 5, r * 0.8, r * 10);
    }
  }
  ctx.globalAlpha = 1;

  const cx = W / 2, cy = H * 0.46, R = Math.min(W, H) * 0.31;
  if (opts.kind === "planet" || opts.kind === "portrait") {
    // Sphere with material sheen + terminator
    const sphere = ctx.createRadialGradient(cx - R * 0.38, cy - R * 0.42, R * 0.1, cx, cy, R * 1.15);
    sphere.addColorStop(0, p.glow); sphere.addColorStop(0.38, p.ocean);
    sphere.addColorStop(0.78, p.skyMid); sphere.addColorStop(1, p.skyDeep);
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = sphere; ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
    // Continents + texture speckle + city lights (micro-detail layers)
    for (let i = 0; i < 9; i++) {
      const x = cx + (rand() - 0.5) * R * 1.5, y = cy + (rand() - 0.5) * R * 1.4;
      ctx.globalAlpha = 0.5 + rand() * 0.4; ctx.fillStyle = p.land;
      ctx.beginPath();
      ctx.ellipse(x, y, R * (0.14 + rand() * 0.24), R * (0.08 + rand() * 0.16),
        rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    const speckle = Math.round(900 * detailScale);
    for (let i = 0; i < speckle; i++) {
      const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * R;
      ctx.globalAlpha = 0.08 + rand() * 0.3;
      ctx.fillStyle = rand() > 0.5 ? "#ffffff" : p.accent;
      ctx.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d,
        Math.max(1, W / 1600), Math.max(1, W / 1600));
    }
    const lights = Math.round(160 * detailScale);
    ctx.fillStyle = "#ffe9a8";
    for (let i = 0; i < lights; i++) { // city lights on night side
      const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * R * 0.95;
      const x = cx + Math.cos(a) * d;
      if (x < cx + R * 0.08) continue;
      ctx.globalAlpha = 0.35 + rand() * 0.65;
      ctx.beginPath();
      ctx.arc(x, cy + Math.sin(a) * d, Math.max(1, W / 1400), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const term = ctx.createLinearGradient(cx - R, cy, cx + R, cy + R * 0.35);
    term.addColorStop(0.52, "rgba(0,0,0,0)");
    term.addColorStop(0.82, "rgba(0,0,10,0.55)");
    term.addColorStop(1, "rgba(0,0,10,0.88)");
    ctx.fillStyle = term; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    ctx.restore();
    // Atmosphere rim + ring + moons
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.015, 0, Math.PI * 2);
    ctx.strokeStyle = p.glow; ctx.globalAlpha = 0.55;
    ctx.lineWidth = Math.max(2, W / 640); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.32);
    ctx.beginPath(); ctx.ellipse(0, 0, R * 1.55, R * 0.34, 0, 0, Math.PI * 2);
    ctx.strokeStyle = p.accent; ctx.globalAlpha = 0.5;
    ctx.lineWidth = Math.max(2, W / 420); ctx.stroke(); ctx.restore();
    ctx.globalAlpha = 1;
    for (let i = 0; i < 3; i++) {
      const mx = cx + (rand() - 0.5) * W * 0.78, my = cy - R - rand() * H * 0.22;
      const mr = R * (0.05 + rand() * 0.07);
      const mg = ctx.createRadialGradient(mx - mr * 0.4, my - mr * 0.4, 1, mx, my, mr * 1.2);
      mg.addColorStop(0, "#ffffff"); mg.addColorStop(1, p.skyMid);
      ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fillStyle = mg; ctx.fill();
    }
  } else if (opts.kind === "ship") {
    // Original seeded ship silhouette: hull, wings, engine glow, lights
    ctx.save(); ctx.translate(cx, cy);
    const s = R / 300;
    const hull = ctx.createLinearGradient(-260 * s, 0, 300 * s, 0);
    hull.addColorStop(0, p.skyMid); hull.addColorStop(0.5, p.ocean);
    hull.addColorStop(1, p.glow);
    ctx.fillStyle = hull;
    ctx.beginPath();
    ctx.moveTo(320 * s, 0); ctx.quadraticCurveTo(120 * s, -95 * s, -180 * s, -60 * s);
    ctx.lineTo(-300 * s, -190 * s); ctx.lineTo(-215 * s, -18 * s);
    ctx.lineTo(-215 * s, 18 * s); ctx.lineTo(-300 * s, 190 * s);
    ctx.lineTo(-180 * s, 60 * s); ctx.quadraticCurveTo(120 * s, 95 * s, 320 * s, 0);
    ctx.fill();
    ctx.strokeStyle = p.accent; ctx.lineWidth = Math.max(2, W / 700);
    ctx.globalAlpha = 0.8; ctx.stroke(); ctx.globalAlpha = 1;
    // Hull panel seams + windows (micro-detail)
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = Math.max(1, W / 1600);
    const panels = Math.round(14 * detailScale);
    for (let i = 0; i < panels; i++) {
      const x = (-200 + i * (480 / panels)) * s;
      ctx.beginPath(); ctx.moveTo(x, -52 * s); ctx.lineTo(x + 26 * s, 52 * s); ctx.stroke();
    }
    ctx.fillStyle = "#ffe9a8";
    const wins = Math.round(60 * detailScale);
    for (let i = 0; i < wins; i++) {
      ctx.globalAlpha = 0.4 + rand() * 0.6;
      ctx.fillRect((-190 + rand() * 430) * s, (rand() - 0.5) * 80 * s,
        Math.max(2, W / 900), Math.max(2, W / 1400));
    }
    ctx.globalAlpha = 1;
    const engine = ctx.createRadialGradient(-300 * s, 0, 2, -300 * s, 0, 190 * s);
    engine.addColorStop(0, "#ffffff"); engine.addColorStop(0.3, p.glow);
    engine.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = engine;
    ctx.beginPath(); ctx.ellipse(-330 * s, 0, 190 * s, 52 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  } else {
    // Theater marquee: screen glow, curtain folds, bulb rows
    const sw = W * 0.72, sh = H * 0.52, sx = cx - sw / 2, sy = H * 0.14;
    const screen = ctx.createRadialGradient(cx, sy + sh / 2, 10, cx, sy + sh / 2, sw * 0.7);
    screen.addColorStop(0, p.glow); screen.addColorStop(0.6, p.ocean);
    screen.addColorStop(1, p.skyDeep);
    ctx.fillStyle = screen; ctx.fillRect(sx, sy, sw, sh);
    const folds = Math.round(26 * detailScale);
    for (let i = 0; i < folds; i++) {
      ctx.globalAlpha = 0.12 + (i % 2) * 0.1; ctx.fillStyle = "#1a0525";
      ctx.fillRect(sx + (i * sw) / folds, sy, sw / folds / 2, sh);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = p.accent; ctx.lineWidth = Math.max(3, W / 480);
    ctx.strokeRect(sx, sy, sw, sh);
    const bulbs = Math.round(48 * detailScale);
    ctx.fillStyle = "#ffe9a8";
    for (let i = 0; i <= bulbs; i++) {
      const x = sx + (i * sw) / bulbs;
      for (const y of [sy - H * 0.025, sy + sh + H * 0.025]) {
        ctx.globalAlpha = 0.55 + ((i % 2) ? 0.45 : 0);
        ctx.beginPath(); ctx.arc(x, y, Math.max(2, W / 700), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  // Parallax foreground ridge + vignette + caption band
  ctx.fillStyle = "rgba(3,3,18,0.85)";
  ctx.beginPath(); ctx.moveTo(0, H);
  const ridge = Math.round(24 * detailScale);
  for (let i = 0; i <= ridge; i++) {
    ctx.lineTo((i * W) / ridge, H * (0.9 + Math.sin(i * 1.7 + rand()) * 0.025));
  }
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  const vig = ctx.createRadialGradient(cx, H / 2, H * 0.35, cx, H / 2, W * 0.72);
  vig.addColorStop(0, "rgba(0,0,0,0)"); vig.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);

  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 ${Math.round(H * 0.052)}px system-ui, sans-serif`;
  ctx.fillText(opts.title, cx, H * 0.9, W * 0.92);
  ctx.font = `500 ${Math.round(H * 0.026)}px system-ui, sans-serif`;
  ctx.globalAlpha = 0.92;
  ctx.fillText(opts.subtitle, cx, H * 0.945, W * 0.92);
  ctx.globalAlpha = 1;

  const measured = { width: canvas.width, height: canvas.height };
  return {
    ...measured,
    label: verifyDimensions(measured.width, measured.height, "4k")
      ? resolutionLabel("rendered-2160", measured.width, measured.height)
      : resolutionLabel("hd", measured.width, measured.height),
  };
}

/** HD fine-detail description lines (content detail, not pixels). */
export function hdDetailLines(input: {
  name: string; biome: string; paletteName: string; weather: string;
  architecture: string; flora: string; fauna: string; fingerprint: string;
}): string[] {
  return [
    `Material & light: ${input.paletteName} palette over ${input.biome} — layered nebula glow, terminator shading, atmosphere rim light, city-light speckle on the night side, ${input.weather} drifting through the scene.`,
    `Micro-detail at high zoom: seeded continents, texture speckle, lit windows, parallax ridges and star sparkle scale with render tier (480/720/1080 adaptive on phones, 3840×2160 export on demand) — resolution-independent SVG in-page, measured pixels on export.`,
    `Built world: ${input.architecture}; living detail in ${input.flora} and ${input.fauna}. Visual fingerprint ${input.fingerprint} — this exact world, different from the last planet.`,
  ];
}
