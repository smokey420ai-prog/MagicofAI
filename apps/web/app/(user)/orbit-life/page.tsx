import LifeWorldClient from "@/components/LifeWorldClient";
import CreditPackStore from "@/components/CreditPackStore";

export const metadata = { title: "🪐 Orbit Life — Life, Learning & Planning" };

/* Orbit Life (Dec 23, 2026 feature-gap cycle): Life OS goals/habits/
   journal/day planner, Tutor Orbit, Meeting Moon, Knowledge Nebula
   second brain, Starlane Recipes, Journey Planner, Family Starship
   and the What-If Simulator. Deterministic local tools; data stays
   on-device; local generations charge 1 credit via orbit-* ids. */
export default function OrbitLifePage() {
  return (
    <div className="relative space-y-8">
      <section className="text-center">
        <p className="hud-chip">Orbit Life · Life, learning &amp; planning</p>
        <h1 className="page-title mx-auto mt-4 max-w-3xl text-4xl font-black uppercase leading-none tracking-tight sm:text-5xl">
          <span className="text-white">Your life, in</span>{" "}
          <span className="galaxy-heading">orbit</span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-slate-400">
          Goals, habits and journaling, a tutor that quizzes you from your own notes,
          meeting packs, a second brain, automation recipes, journey plans, a family
          starship and a what-if simulator — all running locally in Magic of AI Multiverse,
          with your data staying on this device.
        </p>
      </section>
      <LifeWorldClient />
      <CreditPackStore worldName="Orbit Life" returnTo="/orbit-life" />
    </div>
  );
}
