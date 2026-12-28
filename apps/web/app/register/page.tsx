import Link from "next/link";
import { PublicHeader, PublicFooter } from "@/components/Public";
import EmailAuthForm from "@/components/EmailAuthForm";
import InstallAppButton from "@/components/InstallAppButton";
import dynamic from "next/dynamic";
/* v46 rotating gameplay scene background, lazy chunk. */
const AuthSceneBackground = dynamic(() => import("@/components/AuthSceneBackground"), { ssr: false });
import Logo from "@/components/Logo";
import { demoSigninEnabled } from "@/lib/demoSignin";
import { safeNext } from "@/lib/safeNext";
import { TIERS, TRIAL } from "@/lib/tiers";

/** Plans the pricing page can preselect via /register?plan=… (owner/free are never selectable). */
const PLAN_IDS = ["trial", "starter", "creator", "pro", "studio", "universe"] as const;
type PlanId = (typeof PLAN_IDS)[number];

function parsePlan(raw: string | undefined): PlanId | null {
  return (PLAN_IDS as readonly string[]).includes(raw ?? "") ? (raw as PlanId) : null;
}

export const metadata = { title: "Create your account", description: "Start a 7-day free trial of Magic of AI Multiverse — EVERYTHING (same as Universe $70), 15,000 credits, no card required.", alternates: { canonical: "/register" } };

export default function RegisterPage({ searchParams }: { searchParams?: { next?: string; plan?: string } }) {
  const demoEnabled = demoSigninEnabled();
  const plan = parsePlan(searchParams?.plan);
  // Preserve a paid-plan pick through signup: land on Subscription with the
  // plan preselected in the URL. An explicit safe `next` always wins. The
  // 7-day trial still starts first — nothing is charged at registration.
  const next =
    safeNext(searchParams?.next) ??
    (plan && plan !== "trial" ? `/subscription?plan=${plan}` : null);
  const planLabel =
    plan === "trial"
      ? `${TRIAL.name} — ${TRIAL.priceLabel}`
      : plan
        ? `${TIERS[plan].name} — ${TIERS[plan].priceLabel}`
        : null;

  return (
    <>
      <AuthSceneBackground />
      <PublicHeader animatedLogo={false} />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-md px-4 py-16 sm:px-6">
        <div className="galaxy-panel glass-strong p-8">
          <div className="text-center">
            <Logo size="md" withWordmark={false} animated={false} />
            <h1 className="mt-4 text-2xl font-bold text-white">Create your account</h1>
            <p className="mt-1 text-sm text-slate-400">
              7-day free trial with EVERYTHING (same as Universe $70) · no card required · then Starter $5, Creator $10, Pro $20, Studio $50, Universe $70/mo (all features) or Multiverse $100/mo (all features + most credits/lowest costs/highest caps).
              Your own AI assistant avatar + companion guides you from your first creation — say “I summon Magic of AI”, “Magic of AI, I summon you” or “Magic of AI summon” to call your avatar assistant anytime.
            </p>
            {plan && planLabel && (
              <p className="mt-3 rounded-xl border border-fuchsia-500/30 bg-fuchsia-500/10 px-3 py-2 text-sm text-fuchsia-100">
                You picked <b>{planLabel}</b>.{" "}
                {plan === "trial"
                  ? "Your 7-day free trial with EVERYTHING (same as Universe $70) starts right away — no card required."
                  : "Your 7-day free trial starts first — no card and no charge today. After signup you’ll land on Subscription to confirm this plan; nothing is charged until you complete checkout (all sales final — no refunds)."}
              </p>
            )}
          </div>

          <div className="mt-8">
            <EmailAuthForm mode="up" next={next} />
          </div>

          <InstallAppButton className="mt-4" />

          <p className="mt-6 text-center text-sm text-slate-400">
            Already have an account?{" "}
            <Link href={next ? `/sign-in?next=${encodeURIComponent(next)}` : "/sign-in"} className="font-medium text-fuchsia-300 hover:text-fuchsia-200">Sign in</Link>
          </p>
          {demoEnabled && (
            <p className="mt-2 text-center text-xs text-slate-500">
              Or try a{" "}
              <Link href="/sign-in" className="text-fuchsia-300 hover:text-fuchsia-200">
                demo sign-in
              </Link>{" "}
              — no account needed (local development only).
            </p>
          )}
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
