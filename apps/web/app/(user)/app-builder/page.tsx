import Link from "next/link";
import FeaturePage from "@/components/FeaturePage";

export const metadata = { title: "AI App Builder" };

/**
 * AI App Builder — the 13-step builder (V4 §15). Output state is
 * always labelled: specification vs visual prototype vs generated
 * source vs tested build vs deployed application. The builder
 * backend (code generation + deployment) is not built yet; this
 * page is the working spec + the steps you can do today.
 */
const STEPS = [
  ["Requirements discovery", "What should the app do, for whom, on which devices?"],
  ["Roles & journeys", "Who uses it, and what does each person do first?"],
  ["Feature inventory + acceptance criteria", "Every feature with a test that proves it works."],
  ["Page / nav plan", "Pages, navigation, and what links to what."],
  ["Responsive design system", "Galaxy theme tokens, radii, type scale, touch targets."],
  ["DB schema + security rules", "Tables, who can read/write what, and how secrets stay server-side."],
  ["API / provider plan", "Which endpoints, which providers, what each costs ($0 here)."],
  ["Code generation + review", "Generated source, reviewed line by line — never blindly trusted."],
  ["Testing & debugging", "Unit, integration, browser/E2E, accessibility, performance."],
  ["Preview + version history", "A preview you can tap, with every version kept."],
  ["Deployment prep", "Build clean, env checked, rollback planned."],
  ["Owner approval + release", "Nothing deploys without the owner's explicit approval."],
  ["Monitoring / rollback / maintenance", "Health checks, and a way back if it regresses."],
];

const OUTPUT_STATES = [
  ["Specification", "Words and acceptance criteria. Not an app."],
  ["Visual prototype", "Screens you can tap. No real data behind them."],
  ["Generated source", "Code that exists. Not yet tested."],
  ["Tested build", "Builds clean, tests pass. Not yet deployed."],
  ["Deployed application", "Live, monitored, with a rollback plan."],
];

export default function Page() {
  return (
    <FeaturePage
      icon="🛠️"
      title="AI App Builder"
      sub="Turn an idea into a working app — Creator plan"
      status={{ kind: "planned", detail: "AI App Builder is specified (§54) but not built yet — no app-generation or deployment endpoints exist in this build. The 13 steps below are the builder's working spec." }}
      tierFeature="ai-app-builder" tierFeatureName="AI App Builder"
      links={[{ href: "/command-center", label: "Plan it in the Command Center", primary: true }, { href: "/projects", label: "Project Library" }]}
    >
      <section className="galaxy-panel p-5">
        <h2 className="text-lg font-bold text-white">The 13 steps</h2>
        <ol className="mt-3 space-y-2">
          {STEPS.map(([step, detail], i) => (
            <li key={step} className="flex items-baseline gap-3 rounded-xl bg-black/30 p-3">
              <span className="badge badge-violet shrink-0">{i + 1}</span>
              <p className="text-sm text-slate-300"><b className="text-white">{step}:</b> {detail}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="galaxy-panel p-5">
        <h2 className="text-lg font-bold text-white">Output states — say what it is</h2>
        <ul className="mt-3 space-y-2">
          {OUTPUT_STATES.map(([state, detail]) => (
            <li key={state} className="rounded-xl bg-black/30 p-3 text-sm text-slate-300"><b className="text-white">{state}:</b> {detail}</li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-slate-400">
          The Owner AI Coding Assistant follows the same lifecycle as Code Factory: inspect the
          authorized repo → plan + tests → controlled branch → checks + review → diff/risk summary →
          approval for sensitive changes → deploy via an authorized workflow → verify health →
          preserve rollback. It never exposes secrets or silently changes permissions, balances,
          financial rules or production infrastructure.
        </p>
      </section>
    </FeaturePage>
  );
}
