import Link from "next/link";
import { BuilderTeamClient } from "@/components/BuilderTeamClient";

export const metadata = { title: "Builder Agent Team" };

/* Owner-only builder team (Dec 13, 2026): agents that help build and
   work on the app and website, with tasks, tests, voices, and ongoing
   duties that continue after launch. Enforced server-side. */
export default function Page() {
  return (
    <div className="relative space-y-8">
      <section className="text-center">
        <p className="hud-chip">Owner · Builder Team</p>
        <h1 className="mx-auto mt-4 max-w-2xl text-4xl font-black uppercase leading-none tracking-tight sm:text-5xl">
          <span className="galaxy-heading">Builder Agent Team</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-slate-400">
          Five agents building and testing Magic of AI Multiverse with you — Builder,
          Tester, Researcher, Designer and Release. They keep working after
          launch. Members never see this page.
        </p>
      </section>
      <Link
        href="/owner/workforce"
        className="glass epic-card flex flex-wrap items-center justify-between gap-3 p-4 transition hover:border-fuchsia-500/40"
      >
        <span>
          <span className="font-semibold text-white">🤖 Agent Workforce</span>
          <span className="mt-0.5 block text-sm text-slate-400">
            The whole team in one place — task board, Idea Agent pitches,
            low-risk policy and your approval buttons.
          </span>
        </span>
        <span className="font-medium text-fuchsia-300">Open workforce →</span>
      </Link>
      <BuilderTeamClient />
    </div>
  );
}
