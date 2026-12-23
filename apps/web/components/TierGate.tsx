"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useEntitlements } from "@/hooks/useEntitlements";
import { tierCanAccess, tierLabel, type FeatureKey } from "@/lib/tiers";

/** Upgrade card shown to Starter users on Creator-only features;
 *  locked (trial-ended) users get the subscribe-to-unlock card. */
export function UpgradePrompt({ featureName, locked = false }: { featureName: string; locked?: boolean }) {
  if (locked) {
    return (
      <div className="glass-strong mx-auto max-w-lg p-8 text-center">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-fuchsia-600 text-3xl shadow-glow">
          🔒
        </span>
        <h2 className="mt-4 text-xl font-bold text-white">Account locked — trial ended</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          Your 7-day free trial (everything, same as Universe $70) has ended.
          Subscribe — Starter $5, Creator $10, Pro $20, Studio $50 or
          Universe $70/mo (all features) or Multiverse $100/mo (all features + most credits/lowest costs/highest caps) — to unlock <b className="text-slate-200">{featureName}</b> and
          the whole app. It unlocks immediately when payment succeeds.
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link href="/subscription" className="btn-primary">
            Subscribe to unlock
          </Link>
          <Link href="/pricing" className="btn-ghost">
            Compare plans
          </Link>
        </div>
        <p className="mt-4 text-xs text-slate-500">
          Secure checkout by Stripe inside Magic of AI. All sales final — no refunds.
        </p>
      </div>
    );
  }
  return (
    <div className="glass-strong mx-auto max-w-lg p-8 text-center">
      <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-fuchsia-600 text-3xl shadow-glow">
        🔒
      </span>
      <h2 className="mt-4 text-xl font-bold text-white">Creator plan required</h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-400">
        <b className="text-slate-200">{featureName}</b> is included in the Creator plan
        ($10/mo). Your current plan is Starter ($5/mo), which covers the essentials —
        Story, Image, Music, Voice (basic), Comic, Character Forge (up to 5) and more.
      </p>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
        <Link href="/subscription" className="btn-primary">
          Upgrade to Creator — $10/mo
        </Link>
        <Link href="/pricing" className="btn-ghost">
          Compare plans
        </Link>
      </div>
      <p className="mt-4 text-xs text-slate-500">
        Secure checkout by Stripe inside Magic of AI. All sales final — no refunds.
      </p>
    </div>
  );
}

/**
 * Gate a Creator-only feature behind the live entitlements check.
 * While the check is loading, children render (no flash of a lock).
 * When entitlements cannot be verified, a small note says so honestly.
 */
export default function TierGate({
  feature,
  featureName,
  children,
}: {
  feature: FeatureKey;
  featureName: string;
  children: ReactNode;
}) {
  const { tier, live, loading } = useEntitlements();

  if (loading) return <>{children}</>;
  if (!tierCanAccess(tier, feature)) {
    return (
      <div className="space-y-4">
        <UpgradePrompt featureName={featureName} locked={tier === "locked"} />
        <p className="text-center text-xs text-slate-500">
          Signed in as {tierLabel(tier)}
          {live ? " (verified by /subscriptions/entitlements)" : " (unverified — entitlements check unavailable)"}
        </p>
      </div>
    );
  }
  return (
    <>
      {!live && (
        <p className="mb-4 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2 text-center text-xs text-slate-500">
          Plan shown: {tierLabel(tier)} — the entitlements check could not be verified
          just now, so access may change on refresh.
        </p>
      )}
      {children}
    </>
  );
}
