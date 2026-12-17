import WallpaperMakerClient from "@/components/WallpaperMakerClient";

export const metadata = { title: "AI Wallpaper Maker" };

/* ============================================================
   AI Wallpaper Maker (Dec 11, 2026) — phone wallpapers +
   customizable app backgrounds in the Galaxy theme.
   ============================================================ */

export default function WallpapersPage() {
  return (
    <div className="relative space-y-8">
      {/* Nebula orbs */}
      <div className="pointer-events-none absolute inset-x-0 -top-6 -z-10 h-80 overflow-hidden" aria-hidden="true">
        <div className="galaxy-orb nebula-drift -left-8 top-0 h-60 w-60 bg-violet-600/30" />
        <div className="galaxy-orb nebula-drift right-0 top-20 h-52 w-52 bg-cyan-500/20" style={{ animationDelay: "-9s" }} />
      </div>

      <section className="text-center">
        <p className="hud-chip">Galaxy AI · Wallpaper Maker</p>
        <h1 className="mx-auto mt-4 max-w-2xl text-4xl font-black uppercase leading-none tracking-tight sm:text-5xl">
          <span className="text-white">AI Wallpaper</span>{" "}
          <span className="galaxy-heading">Maker</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-slate-400">
          Make wallpapers for your phone and backgrounds for the whole app —
          describe anything, pick a style, and download it straight to your phone.
        </p>
      </section>

      <WallpaperMakerClient />
    </div>
  );
}
