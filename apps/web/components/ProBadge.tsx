"use client";

import Link from "next/link";
import { useEntitlements } from "@/hooks/useEntitlements";
import { tierRank } from "@/lib/tiers";

/** Crown mark for the PRO pill (inline SVG, no emoji). */
function CrownIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M3 8.5 5.5 11 9 5.5 12 10l3-4.5L18.5 11 21 8.5 19.5 17h-15L3 8.5Z" />
    </svg>
  );
}

/**
 * Tier pill in the header.
 * - Creator / Owner / active trial (EVERYTHING, same as Universe $70) → violet gradient PRO pill.
 * - Starter → "Upgrade" affordance linking to /pricing.
 * While the tier is loading, renders nothing (avoids a flash of the wrong state).
 * Tier comes from the live entitlements endpoint when connected, else the
 * demo session tier (see hooks/useEntitlements).
 */
export default function ProBadge() {
  const { tier, loading } = useEntitlements();
  if (loading) return null;

  if (tierRank(tier) >= 2) {
    return (
      <span className="pro-badge" title={tier === "owner" ? "Owner — everything unlocked, free forever" : tier === "trial" ? "Free trial — EVERYTHING (same as Universe $70)" : tier === "multiverse" ? "Multiverse — $100/mo, all features + most credits/lowest costs/highest caps" : tier === "universe" ? "Universe — $70/mo, all features" : tier === "studio" ? "Studio — $50/mo" : tier === "pro" ? "Pro — $20/mo" : "Creator — $10/mo"}>
        <CrownIcon />
        PRO
      </span>
    );
  }

  return (
    <Link href="/pricing" className="upgrade-pill" title="Upgrade — Creator $10/mo, Pro $20/mo, Studio $50/mo, Universe $70/mo (all features), Multiverse $100/mo (most credits/lowest costs/highest caps)">
      <CrownIcon />
      Upgrade
    </Link>
  );
}
