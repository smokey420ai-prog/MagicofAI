/* ============================================================
   AI Wallpaper Maker + customizable backgrounds (Dec 11, 2026)

   Client for /v1/wallpapers + /v1/backgrounds through the signed-in
   /api/backend proxy. Generation is real only (Pollinations free
   tier, server-side); errors surface verbatim — never fake a result.
   Tier gates are enforced server-side; the UI labels Starter vs
   Creator honestly from the background state the API returns.
   ============================================================ */

import { godDelete, godGet, godPatch, godPost, type ApiResult } from "@/lib/god";

export interface Wallpaper {
  id: string;
  purpose: "wallpaper" | "background";
  prompt: string;
  style: string | null;
  aspect: string;
  width: number;
  height: number;
  provider: string;
  provider_note: string;
  license: string | null;
  content_type: string;
  bytes: number;
  image_path: string;
  download_path: string;
  created_at: string | null;
}

export interface BackgroundPreset {
  id: string;
  name: string;
  description: string;
  css: string;
}

export interface BackgroundState {
  kind: "default" | "preset" | "wallpaper";
  preset: BackgroundPreset | null;
  wallpaper: Wallpaper | null;
  tier: string;
  generations_used_today: number;
  generations_limit: number | null;
  provider_note: string;
}

export interface PresetsPayload {
  presets: BackgroundPreset[];
  styles: { id: string; label: string }[];
  aspects: { id: string; width: number; height: number; starter: boolean }[];
  provider_note: string;
}

/** Fired after the background choice changes so AppBackground refetches. */
export const BACKGROUND_CHANGED_EVENT = "acol:background-changed";

export function notifyBackgroundChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(BACKGROUND_CHANGED_EVENT));
  }
}

/** Browser URL for a wallpaper image / download through the proxy. */
export function wallpaperImageUrl(w: Wallpaper): string {
  return `/api/backend/${w.image_path}`;
}

export function wallpaperDownloadUrl(w: Wallpaper): string {
  return `/api/backend/${w.download_path}`;
}

export function fetchPresets(): Promise<ApiResult<PresetsPayload>> {
  return godGet<PresetsPayload>("v1/backgrounds/presets", true);
}

export function fetchBackground(): Promise<ApiResult<BackgroundState>> {
  return godGet<BackgroundState>("v1/backgrounds/me", true);
}

export async function setBackground(
  choice:
    | { kind: "default" }
    | { kind: "preset"; preset_id: string }
    | { kind: "wallpaper"; wallpaper_id: string },
): Promise<ApiResult<BackgroundState>> {
  const res = await godPatch<BackgroundState>("v1/backgrounds/me", choice, true);
  if (res.live) notifyBackgroundChanged();
  return res;
}

export async function generateBackground(
  prompt: string,
  style: string,
): Promise<ApiResult<{ wallpaper: Wallpaper; background: BackgroundState }>> {
  const res = await godPost<{ wallpaper: Wallpaper; background: BackgroundState }>(
    "v1/backgrounds/generate",
    { prompt, style },
    true,
  );
  if (res.live) notifyBackgroundChanged();
  return res;
}

export function generateWallpaper(
  prompt: string,
  style: string,
  aspect: string,
): Promise<
  ApiResult<{
    wallpaper: Wallpaper;
    generations_used_today: number;
    generations_limit: number | null;
  }>
> {
  return godPost("v1/wallpapers/generate", { prompt, style, aspect }, true);
}

export function fetchWallpapers(): Promise<
  ApiResult<{ items: Wallpaper[]; total: number }>
> {
  return godGet("v1/wallpapers?limit=60", true);
}

export async function deleteWallpaper(id: string): Promise<ApiResult<null>> {
  const res = await godDelete<null>(`v1/wallpapers/${id}`, true);
  if (res.live) notifyBackgroundChanged();
  return res;
}
