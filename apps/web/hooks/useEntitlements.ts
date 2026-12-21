"use client";

import { useEffect, useState } from "react";
import { getEntitlements, type Entitlements } from "@/lib/api";
import { tierRank, type TierId } from "@/lib/tiers";

/* Reads the demo session cookie (acol_user) the mock auth flow sets.
   Only used as a fallback when the live entitlements endpoint is
   unavailable — the demo cookie is not a real subscription. */
function demoTierFromCookie(): TierId {
  if (typeof document === "undefined") return "starter";
  const match = document.cookie.match(/(?:^|; )acol_user=([^;]*)/);
  if (!match) return "starter";
  try {
    const user = JSON.parse(decodeURIComponent(match[1])) as { role?: string; plan?: string };
    if (user.role === "owner") return "owner";
    if (user.plan === "trial") return "trial";
    if (user.plan === "creator") return "creator";
    if (user.plan === "pro") return "pro";
    if (user.plan === "studio") return "studio";
    if (user.plan === "universe") return "universe";
    if (user.plan === "starter") return "starter";
    if (user.plan === "free" || user.plan === "locked") return "locked";
    return "starter";
  } catch {
    return "starter";
  }
}

export interface EntitlementState {
  tier: TierId;
  live: boolean; // true when GET /subscriptions/entitlements answered
  loading: boolean;
  entitlements: Entitlements | null;
}

/**
 * Tier state for the signed-in user.
 * 1. Try the live endpoint GET /subscriptions/entitlements.
 * 2. Fall back to the demo session cookie (trial = EVERYTHING, same
 *    as Universe $70, while active; owner = everything free forever).
 * When the backend is not connected, `live` is false and the UI
 * says so instead of pretending the tier was verified.
 */
export function useEntitlements(): EntitlementState {
  const [state, setState] = useState<EntitlementState>({
    tier: "starter",
    live: false,
    loading: true,
    entitlements: null,
  });

  useEffect(() => {
    let cancelled = false;
    getEntitlements()
      .then((ent) => {
        if (cancelled) return;
        if (ent && typeof ent.tier === "string") {
          setState({ tier: ent.tier, live: true, loading: false, entitlements: ent });
        } else {
          setState({ tier: demoTierFromCookie(), live: false, loading: false, entitlements: null });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setState({ tier: demoTierFromCookie(), live: false, loading: false, entitlements: null });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}

export { tierRank };
