import Logo from "@/components/Logo";

/** Splash / loading screen — shown while routes load. The full wizard
    artwork floats over the starfield with a breathing nebula glow. */
export default function Loading() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 text-center">
      <Logo variant="lockup" size="xl" />
      <p className="text-sm text-slate-400">Summoning your universe…</p>
      <div className="galaxy-skeleton h-2 w-48" aria-hidden="true" />
    </main>
  );
}
