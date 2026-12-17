"use client";

/* ============================================================
   AppBackground — the signed-in user's chosen app background
   (Dec 11, 2026). Renders the preset Galaxy gradient or the
   user's AI-generated image as a fixed layer below the
   starfield (see .app-background in globals.css). The default
   Galaxy theme renders nothing — the body nebula shows through.
   Refetches when the picker/maker fires BACKGROUND_CHANGED_EVENT.
   Backend unreachable -> default theme, never a broken page.
   ============================================================ */

import { useCallback, useEffect, useState } from "react";
import {
  BACKGROUND_CHANGED_EVENT,
  fetchBackground,
  wallpaperImageUrl,
  type BackgroundState,
} from "@/lib/wallpapers";

export default function AppBackground() {
  const [state, setState] = useState<BackgroundState | null>(null);

  const load = useCallback(async () => {
    const res = await fetchBackground();
    if (res.live && res.data) setState(res.data);
  }, []);

  useEffect(() => {
    void load();
    window.addEventListener(BACKGROUND_CHANGED_EVENT, load);
    return () => window.removeEventListener(BACKGROUND_CHANGED_EVENT, load);
  }, [load]);

  if (!state || state.kind === "default") return null;

  if (state.kind === "preset" && state.preset) {
    return (
      <div
        className="app-background"
        aria-hidden="true"
        style={{ background: state.preset.css }}
      />
    );
  }

  if (state.kind === "wallpaper" && state.wallpaper) {
    return (
      <div className="app-background" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={wallpaperImageUrl(state.wallpaper)} alt="" />
      </div>
    );
  }

  return null;
}
