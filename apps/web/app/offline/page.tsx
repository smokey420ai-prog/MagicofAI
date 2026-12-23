import Link from "next/link";
import Logo from "@/components/Logo";

/**
 * Offline fallback page. Served by the service worker when a navigation
 * fails and no cached copy exists. Static and public (no auth layout),
 * so it is precached at install and always available offline.
 * Honest about what works offline vs what needs a connection.
 */
export const dynamic = "force-static";

export const metadata = {
  title: "You're offline · Magic of AI Multiverse",
  description: "Magic of AI Multiverse offline — saved pages and creator tools keep working from cache.",
};

const OFFLINE_OK = ["Home feed", "Discover", "Create hub", "My Movies / Projects", "Rewards"];
const NEEDS_CONNECTION = ["AI generation & studios", "Gody live chat & voice", "Marketplace checkout"];

export default function OfflinePage() {
  return (
    <main id="main-content" tabIndex={-1} className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 py-10 text-center">
      <Logo variant="lockup" size="xl" />
      <div>
        <h1 className="galaxy-heading text-3xl font-bold">You&rsquo;re offline</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-400">
          No connection right now. Pages you&rsquo;ve already visited are saved on this device
          and keep working — AI features will be back as soon as you&rsquo;re online.
        </p>
      </div>

      <div className="grid w-full max-w-md gap-3 text-left sm:grid-cols-2">
        <div className="glass rounded-2xl p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-emerald-300">
            Works offline
          </h2>
          <ul className="mt-2 space-y-1 text-sm text-slate-300">
            {OFFLINE_OK.map((item) => (
              <li key={item}>✓ {item}</li>
            ))}
          </ul>
        </div>
        <div className="glass rounded-2xl p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-amber-300">
            Needs a connection
          </h2>
          <ul className="mt-2 space-y-1 text-sm text-slate-300">
            {NEEDS_CONNECTION.map((item) => (
              <li key={item}>• {item}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link href="/home" className="btn-primary px-5 py-3">
          Try again
        </Link>
        <Link href="/projects" className="btn-ghost px-5 py-3">
          Open My Movies
        </Link>
      </div>
    </main>
  );
}
