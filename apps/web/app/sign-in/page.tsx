import Link from "next/link";
import { PublicHeader, PublicFooter } from "@/components/Public";
import { DEMO_ACCOUNTS } from "@/lib/auth";
import EmailAuthForm from "@/components/EmailAuthForm";
import InstallAppButton from "@/components/InstallAppButton";
import dynamic from "next/dynamic";
/* v46 rotating gameplay scene background, lazy chunk. */
const AuthSceneBackground = dynamic(() => import("@/components/AuthSceneBackground"), { ssr: false });
import Logo from "@/components/Logo";
import { demoSigninEnabled } from "@/lib/demoSignin";
import { safeNext } from "@/lib/safeNext";
import { APP_VERSION_LABEL } from "@/lib/version";

export const metadata = { title: "Sign in", description: "Sign in to Magic of AI Multiverse with your email and password.", alternates: { canonical: "/sign-in" } };

const DEMO_ORDER = ["u_nova", "u_owner"] as const;

const ERROR_TEXT: Record<string, string> = {
  unknown_account: "That demo account does not exist.",
  missing_account: "The sign-in link arrived without an account.",
  demo_disabled: "Demo sign-in is disabled on this deployment. Use your email and password.",
  backend_unreachable: "The auth service is unreachable right now. Please try again.",
};

export default function SignInPage({
  searchParams,
}: {
  searchParams?: { error?: string; next?: string };
}) {
  const next = safeNext(searchParams?.next);
  const demoEnabled = demoSigninEnabled();
  const error = searchParams?.error ? ERROR_TEXT[searchParams.error] ?? "Sign-in failed." : null;

  return (
    <>
      <AuthSceneBackground />
      <PublicHeader animatedLogo={false} />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-md px-4 py-16 sm:px-6">
        <div className="galaxy-panel glass-strong p-8">
          <div className="text-center">
            <Logo size="md" withWordmark={false} animated={false} />
            <h1 className="mt-4 text-2xl font-bold text-white">Welcome back</h1>
            <p className="mt-1 text-sm text-slate-400">
              Sign in to your creator universe — your AI assistant avatar + companion and the galaxy are waiting.
            </p>
            <p className="mt-3 rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/10 px-3 py-2 text-xs leading-relaxed text-fuchsia-100">
              ✨ New: Heartlight Haven companions & avatars + Orbit Life (life, tutor, meetings, journeys) · 80 skills · Nebula Songforge · Starframe Cinema · Lunachapter Tales · Echo Orbit · 250,153 app/tool planets (200,614 run/open inside · 49,539 launch-only) ·{" "}
              My Realm assistant, Avatar &amp; agent team ·{" "}
              <Link href="/pricing" className="font-semibold underline underline-offset-2">
                Multiverse $100
              </Link>{" "}
              · creator 90/10{" · "}
              <span className="mt-1 block font-semibold text-white">{APP_VERSION_LABEL}</span>
              <Link href="/update" className="mt-1 block font-semibold underline underline-offset-2">
                Seeing the old version? Tap to force update
              </Link>
            </p>
          </div>

          {error && (
            <p className="mt-6 rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-300">
              {error}
            </p>
          )}

          <div className="mt-8">
            <EmailAuthForm mode="in" next={next} />
          </div>

          <InstallAppButton className="mt-4" />

          {demoEnabled && (
            <>
              <div className="my-6 flex items-center gap-3 text-xs text-slate-500">
                <span className="h-px flex-1 bg-white/10" />
                Demo sign-in
                <span className="h-px flex-1 bg-white/10" />
              </div>

              <div className="space-y-2.5">
                {DEMO_ORDER.map((id) => {
                  const a = DEMO_ACCOUNTS[id];
                  return (
                    <a
                      key={id}
                      href={`/api/auth/demo?account=${id}${next ? `&next=${encodeURIComponent(next)}` : ""}`}
                      className="glass flex items-center gap-3 p-3 transition-[border-color,background-color] hover:border-fuchsia-500/40 hover:bg-white/[0.06]"
                    >
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600/60 to-cyan-500/60 text-sm font-bold text-white">
                        {a.name.split(" ").map((w) => w[0]).join("")}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-white">{a.name}</span>
                        <span className="block truncate text-xs text-slate-400">{a.email}</span>
                      </span>
                      <span className={`badge capitalize ${a.role === "owner" ? "badge-amber" : "badge-green"}`}>
                        {a.role}
                      </span>
                    </a>
                  );
                })}
              </div>
              <p className="mt-2 text-center text-[11px] text-slate-500">
                Demo sign-in for local development only — it turns off automatically
                in production. Real accounts use email + password above.
              </p>
            </>
          )}

          <div className="mt-6 flex items-center justify-between text-sm">
            <Link href="/forgot-password" className="text-slate-400 hover:text-white">Forgot password?</Link>
            <Link href={next ? `/register?next=${encodeURIComponent(next)}` : "/register"} className="font-medium text-fuchsia-300 hover:text-fuchsia-200">Create account</Link>
          </div>
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
