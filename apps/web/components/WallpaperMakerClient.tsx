"use client";

/* ============================================================
   AI Wallpaper Maker (Dec 11, 2026) — phone wallpapers in the
   Galaxy theme. Prompt + style presets + aspect ratios
   (9:16 Starter; 9:19.5 tall phones + 16:9 desktop on
   Creator), own gallery, real download to the phone, and
   "set as app background". Generation is real only
   (Pollinations free tier via the backend); errors are shown
   verbatim — nothing is faked.
   ============================================================ */

import { useCallback, useEffect, useState } from "react";
import { atLeastTier } from "@/lib/tier";
import Card from "@/components/Card";
import BackgroundPicker from "@/components/BackgroundPicker";
import {
  deleteWallpaper,
  fetchBackground,
  fetchPresets,
  fetchWallpapers,
  generateWallpaper,
  setBackground,
  wallpaperDownloadUrl,
  wallpaperImageUrl,
  type BackgroundState,
  type Wallpaper,
} from "@/lib/wallpapers";

const ASPECT_LABELS: Record<string, string> = {
  "9:16": "9:16 · Phone",
  "9:19.5": "9:19.5 · Tall phone",
  "16:9": "16:9 · Desktop",
};

export default function WallpaperMakerClient() {
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState("galaxy");
  const [aspect, setAspect] = useState("9:16");
  const [styles, setStyles] = useState<{ id: string; label: string }[]>([]);
  const [aspects, setAspects] = useState<
    { id: string; width: number; height: number; starter: boolean }[]
  >([]);
  const [gallery, setGallery] = useState<Wallpaper[]>([]);
  const [state, setState] = useState<BackgroundState | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [backendDown, setBackendDown] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const [p, b, g] = await Promise.all([
      fetchPresets(),
      fetchBackground(),
      fetchWallpapers(),
    ]);
    if (p.live && p.data) {
      setStyles(p.data.styles);
      setAspects(p.data.aspects);
    }
    if (b.live && b.data) setState(b.data);
    if (g.live && g.data) setGallery(g.data.items);
    if (!p.live && !b.live && !g.live) setBackendDown(true);
    setLoaded(true);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const tier = state?.tier ?? "free";
  const isCreatorTier = atLeastTier(tier, "creator"); // pro/studio/owner included
  const canGenerate = tier !== "free";
  const cap = state?.generations_limit;
  const used = state?.generations_used_today ?? 0;

  async function generate() {
    if (!prompt.trim()) {
      setError("Describe the wallpaper you want first.");
      return;
    }
    setBusy("generate");
    setError(null);
    setNotice(null);
    const res = await generateWallpaper(prompt.trim(), style, aspect);
    setBusy(null);
    if (res.live && res.data) {
      setGallery((prev) => [res.data!.wallpaper, ...prev]);
      setState((prev) =>
        prev
          ? {
              ...prev,
              generations_used_today: res.data!.generations_used_today,
              generations_limit: res.data!.generations_limit,
            }
          : prev,
      );
      setNotice("Wallpaper ready — download it to your phone below.");
    } else {
      setError(
        res.error ??
          "Generation failed — no image was made. Nothing was faked; try again in a minute.",
      );
    }
  }

  async function applyAsBackground(w: Wallpaper) {
    setBusy(`bg-${w.id}`);
    setError(null);
    setNotice(null);
    const res = await setBackground({ kind: "wallpaper", wallpaper_id: w.id });
    setBusy(null);
    if (res.live && res.data) {
      setState(res.data);
      setNotice("Set as your app background — it applies across the whole app.");
    } else {
      setError(res.error ?? "Could not set that background. Nothing was changed.");
    }
  }

  async function remove(w: Wallpaper) {
    setBusy(`del-${w.id}`);
    setError(null);
    setNotice(null);
    const res = await deleteWallpaper(w.id);
    setBusy(null);
    if (res.live) {
      setGallery((prev) => prev.filter((x) => x.id !== w.id));
      void load();
    } else {
      setError(res.error ?? "Could not delete that wallpaper.");
    }
  }

  if (backendDown) {
    return (
      <Card title="Backend not connected">
        <p className="text-sm text-slate-400">
          The Wallpaper Maker needs the API running to generate and save wallpapers.
          Nothing here is faked — start the backend and reload.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card
        title="Make a phone wallpaper"
        sub={
          canGenerate
            ? cap === null || cap === undefined
              ? "Unlimited generations on your account."
              : `Generations today: ${used}/${cap} (backgrounds + wallpapers share the allowance).`
            : "Presets are free for everyone; AI generation is included with Starter ($5/mo)."
        }
      >
        {canGenerate ? (
          <div className="space-y-4">
            <div>
              <label className="label" htmlFor="wp-prompt">
                Describe your wallpaper
              </label>
              <input
                id="wp-prompt"
                className="input"
                placeholder="e.g. a wise wizard with a glowing orb staff under a violet galaxy"
                value={prompt}
                maxLength={400}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void generate();
                }}
              />
            </div>

            <div>
              <p className="label">Style</p>
              <div className="flex flex-wrap gap-2">
                {styles.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStyle(s.id)}
                    aria-pressed={style === s.id}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-[border-color,background-color] ${
                      style === s.id
                        ? "border-fuchsia-400/70 bg-fuchsia-500/15 text-white"
                        : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-fuchsia-500/40"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="label">Size</p>
              <div className="flex flex-wrap gap-2">
                {aspects.map((a) => {
                  const locked = !a.starter && !isCreatorTier;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      disabled={locked}
                      onClick={() => setAspect(a.id)}
                      aria-pressed={aspect === a.id}
                      title={
                        locked
                          ? "Creator ($10/mo) unlocks every size"
                          : `${a.width}×${a.height}px`
                      }
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-[border-color,background-color] ${
                        aspect === a.id
                          ? "border-cyan-400/70 bg-cyan-500/15 text-white"
                          : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-cyan-500/40"
                      } ${locked ? "cursor-not-allowed opacity-50" : ""}`}
                    >
                      {ASPECT_LABELS[a.id] ?? a.id} · {a.width}×{a.height}
                      {locked ? " · Creator" : ""}
                    </button>
                  );
                })}
              </div>
              {!isCreatorTier && (
                <p className="mt-2 text-xs text-slate-500">
                  Starter includes 9:16 phone wallpapers. Creator ($10/mo) unlocks
                  9:19.5 tall phones, 16:9 desktop, and 50 generations/day.
                </p>
              )}
            </div>

            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void generate()}
              className="btn-primary"
            >
              {busy === "generate" ? "Generating… (up to a minute)" : "✨ Generate wallpaper"}
            </button>
            <p className="text-xs text-slate-500">
              {state?.provider_note} The free provider allows one image at a time,
              about 45 seconds apart — if it is busy you will see an honest error,
              never a fake image.
            </p>
          </div>
        ) : (
          <p className="text-sm text-slate-400">
            AI wallpaper generation is included with{" "}
            <span className="font-semibold text-white">Starter ($5/mo)</span> — 9:16
            phone wallpapers, 5 generations/day.{" "}
            <span className="font-semibold text-white">Creator ($10/mo)</span> adds
            every size and 50 generations/day. Galaxy preset backgrounds below are
            free for everyone.
          </p>
        )}

        {error && (
          <p className="mt-4 rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-300">
            {error}
          </p>
        )}
        {notice && (
          <p className="mt-4 rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-sm text-emerald-300">
            {notice}
          </p>
        )}
      </Card>

      <Card
        title="Your wallpapers"
        sub="Download to your phone, or set one as your app background."
      >
        {!loaded ? (
          <p className="text-sm text-slate-400">Loading your gallery…</p>
        ) : gallery.length === 0 ? (
          <p className="text-sm text-slate-400">
            No wallpapers yet — generate your first one above and it will live here.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {gallery.map((w) => {
              const isCurrent =
                state?.kind === "wallpaper" && state.wallpaper?.id === w.id;
              return (
                <figure
                  key={w.id}
                  className={`overflow-hidden rounded-2xl border ${
                    isCurrent ? "border-fuchsia-400/70" : "border-white/10"
                  } bg-black/30`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={wallpaperImageUrl(w)}
                    alt={w.prompt}
                    loading="lazy"
                    className={`w-full object-cover ${
                      w.aspect === "16:9" ? "aspect-video" : "aspect-[9/16]"
                    }`}
                  />
                  <figcaption className="space-y-2 p-3">
                    <p className="line-clamp-2 text-xs text-slate-300">{w.prompt}</p>
                    <p className="text-[11px] text-slate-500">
                      {w.aspect} · {w.width}×{w.height} · {w.style ?? "galaxy"}
                      {w.purpose === "background" ? " · background" : ""}
                      {isCurrent ? " · current background ✓" : ""}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <a
                        href={wallpaperDownloadUrl(w)}
                        download
                        className="btn-primary btn-sm"
                      >
                        ⬇ Download
                      </a>
                      <button
                        type="button"
                        disabled={busy !== null || isCurrent}
                        onClick={() => void applyAsBackground(w)}
                        className="btn-ghost btn-sm"
                      >
                        {busy === `bg-${w.id}` ? "Setting…" : "Set as background"}
                      </button>
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() => void remove(w)}
                        className="btn-ghost btn-sm !border-red-400/30 !text-red-300"
                      >
                        {busy === `del-${w.id}` ? "Deleting…" : "Delete"}
                      </button>
                    </div>
                  </figcaption>
                </figure>
              );
            })}
          </div>
        )}
      </Card>

      <Card
        title="App background"
        sub="Change the background of the whole app — Galaxy presets for everyone, or make your own with AI."
      >
        <BackgroundPicker />
      </Card>
    </div>
  );
}
