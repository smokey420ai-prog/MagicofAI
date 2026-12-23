import { MyAssistantsClient } from "@/components/V11Clients";

export const metadata = { title: "Companion Forge" };

/* Companion Forge (Dec 21, 2026) — Galaxy theme, for all users. */
export default function Page() {
  return (
    <div className="relative space-y-8">
      <div className="pointer-events-none absolute inset-x-0 -top-6 -z-10 h-80 overflow-hidden" aria-hidden="true">
        <div className="galaxy-orb nebula-drift -left-8 top-0 h-60 w-60 bg-cyan-600/30" />
        <div className="galaxy-orb nebula-drift right-0 top-20 h-52 w-52 bg-violet-500/20" style={{ animationDelay: "-9s" }} />
      </div>
      <section className="text-center">
        <p className="hud-chip">Galaxy AI · Companion Forge</p>
        <h1 className="mx-auto mt-4 max-w-2xl text-4xl font-black uppercase leading-none tracking-tight sm:text-5xl">
          <span className="galaxy-heading">Companion Forge</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-slate-400">
          Build your own private AI assistants from 12 templates and chat with them.
          Credits: 10 to create, 2 per chat (higher tiers pay less; owner free).
        </p>
      </section>
      <MyAssistantsClient />
    </div>
  );
}
