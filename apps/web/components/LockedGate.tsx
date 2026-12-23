"use client";

/**
 * Trial-ended lock (Dec 21, 2026): after the 7-day trial (EVERYTHING,
 * same as Universe $70, 15,000 credits) the account locks until a
 * subscription ($5/$10/$20/$50/$70/$100) is paid. When the live
 * entitlements check says tier=locked, user-app pages redirect to
 * /subscription (the unlock path); account/support/billing pages stay
 * reachable. Owner is never locked. If entitlements cannot be
 * verified, nothing redirects — the server still enforces every gate.
 */
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useEntitlements } from "@/hooks/useEntitlements";

const ALLOWED_WHEN_LOCKED = [
  "/subscription",
  "/billing",
  "/credits",
  "/wallet",
  "/profile",
  "/settings",
  "/support",
];

export default function LockedGate() {
  const { tier, live, loading } = useEntitlements();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (loading || !live || tier !== "locked") return;
    if (ALLOWED_WHEN_LOCKED.some((p) => pathname === p || pathname.startsWith(p + "/"))) return;
    router.replace("/subscription?locked=1");
  }, [tier, live, loading, pathname, router]);

  if (live && tier === "locked") {
    return (
      <div
        role="alert"
        className="mx-auto mt-4 max-w-7xl px-4 sm:px-6"
      >
        <p className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-center text-sm text-amber-100">
          🔒 Your 7-day free trial ended and your account is locked.{" "}
          <a href="/subscription" className="font-semibold underline">
            Subscribe ($5–$100/mo)
          </a>{" "}
          to unlock everything — it unlocks immediately when payment succeeds.
          Your creations and credit balance are kept.
        </p>
      </div>
    );
  }
  return null;
}
