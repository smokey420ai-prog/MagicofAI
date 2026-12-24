/* Local-tool server receipt (Phase F fix sweep, Dec 23, 2026).
 *
 * Everything inside Magic of AI Multiverse costs credits (owner free
 * forever). Deterministic tools that run in the browser still need a
 * server receipt: this charges 1 credit through the Real Tools charge
 * endpoint (idempotent per run key, locked accounts blocked,
 * insufficient balance returns 402 — the CreditShortfallWatcher then
 * opens the current world's Credit Pack Store).
 *
 * Callers validate input and/or finish the local work first, then
 * charge, then reveal/apply/download the result — so failed, empty,
 * or cancelled runs are never charged. */
import { godPost } from "@/lib/god";

export interface LocalChargeResult {
  ok: boolean;
  creditsCharged: number;
  error: string;
}

export async function chargeLocalTool(tool: string): Promise<LocalChargeResult> {
  const key = `local:${tool}:${Date.now()}:${Math.random().toString(36).slice(2, 10)}`;
  const r = await godPost<{ ok: boolean; credits_charged: number }>(
    "tools/real-tool/charge", { tool, idempotency_key: key }, true);
  if (r.live && r.data?.ok) {
    return { ok: true, creditsCharged: r.data.credits_charged ?? 0, error: "" };
  }
  return {
    ok: false,
    creditsCharged: 0,
    error: r.error ||
      "Could not charge credits — sign in, check your balance/subscription, then retry. Nothing was charged.",
  };
}

export function localChargeNote(creditsCharged: number): string {
  return creditsCharged > 0
    ? "1 credit charged for this run."
    : "Owner/free: 0 credits charged.";
}
