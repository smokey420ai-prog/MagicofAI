import HarmonyRouter from "@/components/HarmonyRouter";
import WorkbenchClient from "@/components/WorkbenchClient";

export const metadata = { title: "Galaxy Workbench" };

/* Galaxy Workbench + Dreamweave Router (Dec 23, 2026): writing canvas,
   slide deck, data charts, study deck, campaign kit, code playground,
   accessibility pack and templates — plus the universal dream router
   that chains every studio/tool in harmony. One Magic of AI Multiverse. */
export default function WorkbenchPage() {
  return (
    <div className="relative space-y-8">
      <section className="text-center">
        <p className="hud-chip">Galaxy Workbench · Everything working together</p>
        <h1 className="mx-auto mt-4 max-w-3xl text-4xl font-black uppercase leading-none tracking-tight sm:text-5xl">
          <span className="text-white">One app for</span>{" "}
          <span className="galaxy-heading">everything AI</span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-slate-400">
          Write, present, chart, study, campaign, code and caption — then send
          each creation to any other studio. Describe a dream below and Magic
          of AI assembles the tools to build it, in harmony.
        </p>
      </section>
      <HarmonyRouter />
      <WorkbenchClient />
    </div>
  );
}
