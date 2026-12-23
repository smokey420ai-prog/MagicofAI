import { AiNetworkClient } from "@/components/V11Clients";

export const metadata = { title: "AI Network Control Center" };

/* V11.0 owner control center (continue-build 9): all nodes incl.
   GOD AI + 72 cores, pause/quarantine, emergency kill switch.
   Owner-only, enforced server-side. */
export default function Page() {
  return (
    <div className="relative space-y-8">
      <section className="text-center">
        <p className="hud-chip">Owner · AI Network</p>
        <h1 className="mx-auto mt-4 max-w-2xl text-4xl font-black uppercase leading-none tracking-tight sm:text-5xl">
          <span className="galaxy-heading">AI Network Control</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-slate-400">
          Every node, core and provider in one place. Pause, quarantine or
          hit the kill switch — members never see this page.
        </p>
      </section>
      <AiNetworkClient owner />
    </div>
  );
}
