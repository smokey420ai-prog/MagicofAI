import WorkforceClient from "@/components/WorkforceClient";

export const metadata = { title: "Agent Workforce" };

/**
 * Owner-only Agent Workforce (Dec 20, 2026): the whole agent team
 * — roster, ongoing duties, task board, Idea Agent pitches — plus
 * the Low-Risk Policy that decides what agents auto-do vs. what
 * waits for James's approval button. Members never see this page;
 * enforced by the owner layout and server-side.
 */
export default function Page() {
  return (
    <div className="relative space-y-8">
      <section className="text-center">
        <p className="hud-chip">Owner · Agent Workforce</p>
        <h1 className="mx-auto mt-4 max-w-2xl text-4xl font-black uppercase leading-none tracking-tight sm:text-5xl">
          <span className="galaxy-heading">Agent Workforce</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-slate-400">
          Your agents working for Magic of AI Multiverse — Builder, Tester, Researcher,
          Designer, Release and the Idea Agent. Low-risk work runs on its own;
          anything bigger waits for your approval button.
        </p>
      </section>
      <WorkforceClient />
    </div>
  );
}
