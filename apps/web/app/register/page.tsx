import Link from "next/link";
import { PublicHeader, PublicFooter } from "@/components/Public";
import EmailAuthForm from "@/components/EmailAuthForm";
import InstallAppButton from "@/components/InstallAppButton";
import Logo from "@/components/Logo";
import { demoSigninEnabled } from "@/lib/demoSignin";
import { safeNext } from "@/lib/safeNext";

export const metadata = { title: "Create your account", description: "Start a 7-day free trial of Magic of AI — full Creator access, 10,000 credits, no card required.", alternates: { canonical: "/register" } };

export default function RegisterPage({ searchParams }: { searchParams?: { next?: string } }) {
  const demoEnabled = demoSigninEnabled();
  const next = safeNext(searchParams?.next);

  return (
    <>
      <PublicHeader animatedLogo={false} />
      <main className="mx-auto max-w-md px-4 py-16 sm:px-6">
        <div className="galaxy-panel glass-strong p-8">
          <div className="text-center">
            <Logo size="md" withWordmark={false} animated={false} />
            <h1 className="mt-4 text-2xl font-bold text-white">Create your account</h1>
            <p className="mt-1 text-sm text-slate-400">
              7-day free trial with full Creator access · no card required · then Starter $5, Creator $10, Pro $20 or Studio $50/mo (Studio = everything).
              Gody the wizard guides you from your first creation.
            </p>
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
