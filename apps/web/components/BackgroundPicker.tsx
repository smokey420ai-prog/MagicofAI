"use client";

/* ============================================================
   BackgroundPicker — change your app background (Dec 11, 2026).
   Every signed-in user: Galaxy preset gallery + reset to the
   default Galaxy theme, plus AI-generate a custom background
   (free tier 1/day since build 10; paid tiers raise the cap).
   background from a prompt (real Pollinations generation,
   honest errors). The choice persists per user server-side and
   applies across the app via AppBackground.
   ============================================================ */

import { useCallback, useEffect, useState } from "react";
import {
  fetchBackground,
  fetchPresets,
  generateBackground,
  setBackground,
  wallpaperImageUrl,
  type BackgroundPreset,
  type BackgroundState,
} from "@/lib/wallpapers";

export default function BackgroundPicker() {
  const [presets, setPresets] = useState<BackgroundPreset[]>([]);
  const [styles, setStyles] = useState<{ id: string; label: string }[]>([]);
  const [state, setState] = useState<BackgroundState | null>(null);
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState("galaxy");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [backendDown, setBackendDown] = useState(false);

  const load = useCallback(async () => {
    const [p, b] = await Promise.all([fetchPresets(), fetchBackground()]);
    if (p.live && p.data) {
      setPresets(p.data.presets);
      setStyles(p.data.styles);
    }
    if (b.live && b.data) setState(b.data);
    if (!p.live && !b.live) setBackendDown(true);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function apply(
    choice:
      | { kind: "default" }
      | { kind: "preset"; preset_id: string }
      | { kind: "wallpaper"; wallpaper_id: string },
    label: string,
  ) {
    setBusy(label);
    setError(null);
    setNotice(null);
    const res = await setBackground(choice);
    setBusy(null);
    if (res.live && res.data) {
      setState(res.data);
      setNotice("Background updated — it applies across the whole app.");
    } else {
      setError(res.error ?? "Could not change the background. Nothing was changed.");
    }
  }

  async function generate() {
    if (!prompt.trim()) {
      setError("Describe the background you want first.");
      return;
    }
    setBusy("generate");
    setError(null);
    setNotice(null);
    const res = await generateBackground(prompt.trim(), style);
    setBusy(null);
    if (res.live && res.data) {
      setState(res.data.background);
      setNotice("Your AI background is live across the app.");
    } else {
      setError(
        res.error ??
          "Generation failed — no image was made and your background was not changed.",
      );
    }
  }

  if (backendDown) {
    return (
      <p className="text-sm text-slate-400">
        Backend not connected — backgrounds need the API running. Your current
        background is unchanged.
      </p>
    );
  }

  const cap = state?.generations_limit;
  const used = state?.generations_used_today ?? 0;
  const canGenerate = state !== null; // build 10: background control for all users

  return (
    <div className="space-y-5">
      {/* Current background */}
      <div className="flex items-center gap-4">
        <div className="relative h-16 w-28 shrink-0 overflow-hidden rounded-xl border border-white/15">
          {state?.kind === "wallpaper" && state.wallpaper ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={wallpaperImageUrl(state.wallpaper)}
              alt="Current background" loading="lazy" decoding="async"
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              className="h-full w-full"
              style={{
                background:
                  state?.kind === "preset" && state.preset
                    ? state.preset.css
                    : "var(--acol-nebula), linear-gradient(180deg, #0a0a18, #07070f)",
              }}
            />
          )}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white">
            {state?.kind === "wallpaper"
              ? "Your AI background"
              : state?.kind === "preset" && state.preset
                ? state.preset.name
                : "Default Galaxy theme"}
          </p>
          <p className="text-xs text-slate-400">
            Applies across the whole app and website, saved to your account.
            {cap !== null && cap !== undefined
              ? ` AI generations today: ${used}/${cap}.`
              : " AI generations: unlimited."}
          </p>
        </div>
      </div>

      {/* Preset gallery — every signed-in user */}
      <div>
        <p className="label">Galaxy presets</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {presets.map((preset) => {
            const active = state?.kind === "preset" && state.preset?.id === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                disabled={busy !== null}
                onClick={() => void apply({ kind: "preset", preset_id: preset.id }, preset.id)}
                className={`group overflow-hidden rounded-xl border text-left transition-[border-color] ${
                  active
                    ? "border-fuchsia-400/70"
                    : "border-white/10 hover:border-fuchsia-500/40"
                }`}
                aria-pressed={active}
              >
                <span className="block h-14 w-full" style={{ background: preset.css }} />
                <span className="block bg-black/40 px-2.5 py-2">
                  <span className="block text-xs font-semibold text-white">
                    {preset.name}
                    {active ? " ✓" : ""}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-slate-400">
                    {preset.description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          disabled={busy !== null || state?.kind === "default"}
          onClick={() => void apply({ kind: "default" }, "default")}
          className="btn-ghost btn-sm mt-3"
        >
          Reset to default Galaxy theme
        </button>
      </div>

      {/* AI generation — every user (free 1/day, paid tiers higher) */}
      <div>
        <p className="label">Make your own with AI</p>
        {canGenerate ? (
          <>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                className="input flex-1"
                placeholder="Describe your background — e.g. a wizard castle floating in a violet galaxy"
                value={prompt}
                maxLength={400}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void generate();
                }}
              />
              <select
                className="input sm:w-44"
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                aria-label="Style"
              >
                {styles.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void generate()}
                className="btn-primary shrink-0"
              >
                {busy === "generate" ? "Generating…" : "✨ Generate background"}
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              {state?.provider_note} Generation can take up to a minute; the free
              provider allows one image at a time.
            </p>
          </>
        ) : (
          <p className="text-sm text-slate-400">
            AI background generation is free for everyone (1 a day on the free
            plan). <span className="font-semibold text-white">Starter ($5/mo)</span>{" "}
            raises it to 5 a day; Creator ($10/mo) to 50, with every wallpaper size.
          </p>
        )}
      </div>

      {error && (
        <p className="rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-300">
          {error}
        </p>
      )}
      {notice && (
        <p className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-sm text-emerald-300">
          {notice}
        </p>
      )}
    </div>
  );
}
