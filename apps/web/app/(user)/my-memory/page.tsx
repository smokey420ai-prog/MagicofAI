import { MyMemoryClient } from "@/components/V11Clients";

export const metadata = { title: "Personal Memory" };

/* V11.0 (continue-build 9, Dec 13, 2026) — Galaxy theme. */
export default function Page() {
  return (
    <div className="relative space-y-8">
      <div className="pointer-events-none absolute inset-x-0 -top-6 -z-10 h-80 overflow-hidden" aria-hidden="true">
        <div className="galaxy-orb nebula-drift -left-8 top-0 h-60 w-60 bg-violet-600/30" />
        <div className="galaxy-orb nebula-drift right-0 top-20 h-52 w-52 bg-pink-500/20" style={{ animationDelay: "-9s" }} />
      </div>
      <section className="text-center">
        <p className="hud-chip">Galaxy AI · Personal Memory</p>
        <h1 className="mx-auto mt-4 max-w-2xl text-4xl font-black uppercase leading-none tracking-tight sm:text-5xl">
          <span className="galaxy-heading">Personal Memory</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-slate-400">What Magic of AI Multiverse remembers for you — pin, search, export, disable or delete any time.</p>
      </section>
      <MyMemoryClient />
    </div>
  );
}
