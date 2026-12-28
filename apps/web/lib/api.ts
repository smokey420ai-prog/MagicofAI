"use client";

/* ============================================================
   API client for the web app.
   - tryFetch paths are this Next.js app's own /api/* routes
     (same origin; they proxy to the FastAPI backend server-side
     with the session token). Backend resources go through
     lib/backend.ts helpers -> /api/backend proxy. Never call the
     FastAPI origin directly from the browser (no auth reaches it).
   - When the backend is unreachable, calls return honest
     unavailable states (Cycle 2: local mock fallbacks retired).
   ============================================================ */



async function tryFetch<T>(path: string, init: RequestInit, fallback: () => Promise<T> | T): Promise<T> {
  try {
    const res = await fetch(path, init);
    if (!res.ok) throw new Error(`API ${res.status}`);
    return (await res.json()) as T;
  } catch {
    return fallback();
  }
}

/* ---------- assistant ---------- */
export interface ChatMsg {
  role: "user" | "assistant";
  text: string;
}

/** The wizard's thinking panel, returned by the real backend brain
 * (POST /assistant/chat). Absent when the brain is unreachable. */
export interface AssistantPlanStep {
  id: string;
  title: string;
  detail: string;
  kind: string;
  status: string;
}

export interface AssistantCitation {
  kind: string;
  source?: string | null;
  title?: string | null;
  snippet: string;
  score: number;
  document_id?: string | null;
}

export interface AssistantBrain {
  stub: boolean;
  provider?: string | null;
  model?: string | null;
  cost_cents?: number | null;
  plan_steps: AssistantPlanStep[];
  citations: AssistantCitation[];
  explanation: string[];
  agent_run_id?: string | null;
  intent: string;
  department?: string | null;
  /** AI Makers (continue-builds 5 + 6): when Gody generates a
   * creation from chat (logo/sticker/meme/profile picture/
   * wallpaper/background/thumbnail/book cover/ringtone/names/
   * enhanced prompt), the creation rides here for inline display. */
  creation?: {
    id: string;
    kind: string;
    title?: string | null;
    prompt?: string;
    image_path?: string | null;
    audio_path?: string | null;
    download_path?: string | null;
  } | null;
  /** Fast mode (Gemini-first): requested by the caller, ready only when
   * a fast provider key is configured. `fast_note` is the honest UI string.
   * `fast_provider` names the provider Fast mode would use (null for
   * non-owners / when none is configured). */
  fast_mode?: boolean;
  fast_available?: boolean | null;
  fast_provider?: string | null;
  fast_note?: string | null;
}

export interface AssistantReply {
  reply: string;
  brain?: AssistantBrain | null;
  conversation_id?: string | null;
}

/** Fast-mode capability from GET /assistant/status (real backend). */
export interface AssistantStatus {
  wizard?: string;
  real_model_connected?: boolean;
  fast?: {
    available: boolean;
    provider?: string | null;
    model?: string | null;
    note?: string | null;
  } | null;
}

export function getAssistantStatus(): Promise<AssistantStatus> {
  return tryFetch(
    "/api/assistant/status",
    { method: "GET" },
    () => ({
      wizard: "Your avatar assistant",
      real_model_connected: false,
      fast: {
        available: false,
        provider: "gemini",
        model: "gemini-2.5-flash",
        note: "Fast mode needs the backend — and a Gemini key once it is connected.",
      },
    })
  );
}

export function chatAssistant(
  message: string,
  history: ChatMsg[],
  opts?: { fast?: boolean; conversationId?: string | null }
): Promise<AssistantReply> {
  return tryFetch(
    "/api/assistant/chat",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // conversation_id threads the backend conversation (history is
      // loaded server-side from it); history rides along so a fresh
      // conversation can be seeded with prior turns.
      body: JSON.stringify({
        message,
        history,
        fast: !!opts?.fast,
        conversation_id: opts?.conversationId ?? null,
      }),
    },
    () => ({
      reply: "Your avatar assistant's brain is unreachable right now — no reply was generated. Please try again in a moment.",
      brain: { stub: true, provider: null, model: null, plan_steps: [], citations: [], explanation: ["Backend unreachable — honest unavailable state, no demo reply."], intent: "unavailable" },
      conversation_id: null,
    })
  );
}

/** Voice transcription result from POST /voice/transcribe (real backend). */
export interface TranscribeResult {
  transcribed: boolean;
  text?: string | null;
  stub?: boolean;
  provider?: string | null;
  detail?: string;
}

export function transcribeVoice(audioB64: string, filename = "audio.webm"): Promise<TranscribeResult> {
  return tryFetch(
    "/api/voice/transcribe",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ audio_b64: audioB64, filename }),
    },
    () => ({
      transcribed: false,
      text: null,
      stub: true,
      detail: "Voice input needs the backend — transcription is unavailable right now.",
    })
  );
}

/* ---------- studios ---------- */
export type JobStatus = "queued" | "running" | "completed" | "failed";

export interface StudioJob {
  id: string;
  type: string;
  prompt: string;
  status: JobStatus;
  progress: number;
  result?: unknown;
  error?: string;
  /** true = simulated demo generation, not a real model call. */
  demo?: boolean;
}

/**
 * RETIRED Dec 20, 2026 (NO DEMOS): simulated studio jobs are gone.
 * Real generation: AI Makers / Nebula Songforge / TV & Movie makers.
 */
export async function createStudioJob(_type: string, _prompt: string): Promise<StudioJob> {
  throw new Error(
    "Simulated studio jobs were retired — use the real AI Makers, Nebula Songforge or TV & Movie makers."
  );
}

export async function getStudioJob(_id: string): Promise<StudioJob> {
  throw new Error("Simulated studio jobs were retired — see AI Makers for real generations.");
}

/* ---------- projects (Project Library) ---------- */
export interface ProjectItem {
  id: string;
  title: string;
  type?: string;
  status?: string;
  updated_at?: string;
  created_at?: string;
  [key: string]: unknown;
}

/**
 * The user's saved projects, from the backend's projects endpoint.
 * Returns `null` when the backend is not configured or the endpoint
 * is not implemented yet — callers must show an honest empty state,
 * never invented projects. (Proof-pipeline projects: GET /pipeline/projects, user-scoped.)
 */
export async function getMyProjects(): Promise<ProjectItem[] | null> {
  const r = await backendGet<ProjectItem[] | { projects?: ProjectItem[] }>("/pipeline/projects");
  if (!r.live || !r.data) return null;
  if (Array.isArray(r.data)) return r.data;
  return r.data.projects ?? [];
}

/* ---------- marketplace (real backend, no fake receipts) ---------- */
/** A real product row from GET /products (via the signed-in proxy). */
export interface MarketplaceProduct {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  price_cents: number;
  currency: string;
  status: string;
  created_at: string;
}

/** A real order row from GET /marketplace/orders. */
export interface MarketplaceOrder {
  id: string;
  product_id: string | null;
  amount_cents: number;
  currency: string;
  status: string;
  created_at: string;
}

export interface CheckoutResult {
  session_id: string;
  checkout_url: string;
  product: MarketplaceProduct;
}

/** Real catalog; null = backend unreachable (honest empty state). */
export async function listMarketplaceProducts(): Promise<MarketplaceProduct[] | null> {
  try {
    const res = await fetch("/api/backend/products", { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as MarketplaceProduct[];
  } catch {
    return null;
  }
}

/** The signed-in user's real orders; null = backend unreachable. */
export async function listMyOrders(): Promise<MarketplaceOrder[] | null> {
  try {
    const res = await fetch("/api/backend/marketplace/orders", { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as MarketplaceOrder[];
  } catch {
    return null;
  }
}

/**
 * Start a real backend checkout: creates a real pending order.
 * Payment itself stays gated until Stripe is live — this never
 * fabricates a receipt or a completed purchase. Throws on failure
 * so the UI can say so honestly.
 */
export async function checkoutProduct(productId: string): Promise<CheckoutResult> {
  const res = await fetch("/api/backend/marketplace/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ product_id: productId }),
  });
  if (!res.ok) throw new Error(`Checkout failed (${res.status})`);
  return (await res.json()) as CheckoutResult;
}

/* ============================================================
   Subscriptions + entitlements (Stripe only, Dec 16, 2026).
   Calls go through the signed-in /api/backend proxy so the real
   session token is forwarded; each call resolves to `null` when
   the backend does not answer — the UI shows "not connected yet",
   never a fake live subscription. Checkout is a real Stripe
   Checkout Session when Stripe keys are configured (stub=false,
   redirect to checkout_url); otherwise an honest labelled stub.
   ============================================================ */

import { backendGet, backendPost } from "./backend";
import type { TierId } from "./tiers";

export interface Plan {
  id: string;
  name: string;
  price_cents?: number;
  price?: number;
  currency?: string;
  interval?: string;
  features?: string[];
  [key: string]: unknown;
  checkout_available?: boolean;
  checkout_state?: string;
}

export interface Entitlements {
  tier: TierId;
  locked?: boolean;
  unlock?: string | null;
  tier_name?: string;
  caps?: { key: string; label: string; value: number | null }[];
  features: string[];
  trial_ends_at?: string | null;
  trial_days_left?: number | null;
  [key: string]: unknown;
}

export interface MySubscription {
  tier?: TierId;
  plan_id?: string;
  status?: string;
  trial_ends_at?: string | null;
  current_period_end?: string | null;
  cancel_at_period_end?: boolean;
  [key: string]: unknown;
}

export interface CheckoutSession {
  checkout_url?: string;
  session_id?: string;
  url?: string;
  id?: string;
  stub?: boolean;
  note?: string;
  [key: string]: unknown;
}

async function proxyGet<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`/api/backend/${path}`, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function proxyPost<T>(path: string, body: unknown): Promise<T | null> {
  try {
    const res = await fetch(`/api/backend/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function getPlans(): Promise<Plan[] | null> {
  // Plans are public; the signed-in proxy also serves them.
  const viaProxy = await proxyGet<Plan[]>("subscriptions/plans");
  if (viaProxy) return viaProxy;
  const r = await backendGet<Plan[]>("/subscriptions/plans");
  return r.live ? r.data : null;
}

export async function getEntitlements(): Promise<Entitlements | null> {
  return proxyGet<Entitlements>("subscriptions/entitlements");
}

export async function getMySubscription(): Promise<MySubscription | null> {
  return proxyGet<MySubscription>("subscriptions/me");
}

export async function createCheckout(planId: string): Promise<CheckoutSession | null> {
  return proxyPost<CheckoutSession>("subscriptions/checkout", {
    plan: planId,
    provider: "stripe",
    success_url: `${window.location.origin}/subscription?checkout=success`,
    cancel_url: `${window.location.origin}/subscription?checkout=canceled`,
  });
}

export async function cancelMySubscription(): Promise<MySubscription | null> {
  return proxyPost<MySubscription>("subscriptions/cancel", {});
}

export async function reactivateMySubscription(): Promise<MySubscription | null> {
  return proxyPost<MySubscription>("subscriptions/reactivate", {});
}

export async function changeMyPlan(planId: string): Promise<MySubscription | null> {
  return proxyPost<MySubscription>("subscriptions/change-plan", { plan: planId });
}

export async function getBillingPortal(): Promise<{ url?: string; portal_url?: string; stub?: boolean } | null> {
  return proxyGet<{ url?: string; portal_url?: string; stub?: boolean }>("subscriptions/portal");
}

/* ---------- owner (client-side; server pages use lib/ownerApi) ---------- */

export async function getOwnerOverview(): Promise<Record<string, unknown> | null> {
  const r = await backendGet<Record<string, unknown>>("/owner/overview");
  return r.live ? r.data : null;
}

export async function getOwnerRevenue(): Promise<Record<string, unknown> | null> {
  const r = await backendGet<Record<string, unknown>>("/owner/revenue");
  return r.live ? r.data : null;
}

export async function getOwnerWithdrawals(): Promise<unknown | null> {
  const r = await backendGet<unknown>("/owner/withdrawals");
  return r.live ? r.data : null;
}

export async function getOwnerAnalytics(): Promise<Record<string, unknown> | null> {
  const r = await backendGet<Record<string, unknown>>("/owner/analytics");
  return r.live ? r.data : null;
}

export async function getOwnerUsers(): Promise<unknown | null> {
  const r = await backendGet<unknown>("/owner/users");
  return r.live ? r.data : null;
}

export async function getOwnerModeration(): Promise<unknown | null> {
  const r = await backendGet<unknown>("/owner/moderation");
  return r.live ? r.data : null;
}

export async function getOwnerAgents(): Promise<unknown | null> {
  const r = await backendGet<unknown>("/owner/agents");
  return r.live ? r.data : null;
}

export async function getOwnerTasks(): Promise<unknown | null> {
  const r = await backendGet<unknown>("/owner/tasks");
  return r.live ? r.data : null;
}

export async function getOwnerApprovals(): Promise<unknown | null> {
  const r = await backendGet<unknown>("/owner/approvals");
  return r.live ? r.data : null;
}

export async function getOwnerFlags(): Promise<unknown | null> {
  const r = await backendGet<unknown>("/owner/flags");
  return r.live ? r.data : null;
}

export async function getOwnerSettings(): Promise<unknown | null> {
  const r = await backendGet<unknown>("/owner/settings");
  return r.live ? r.data : null;
}

/* ---------- model gateway (Part XIV stub endpoints) ---------- */

export async function getGatewayHealth(): Promise<Record<string, unknown> | null> {
  const r = await backendGet<Record<string, unknown>>("/gateway/health");
  return r.live ? r.data : null;
}

export async function getGatewayRoutes(): Promise<unknown | null> {
  const r = await backendGet<unknown>("/gateway/routes");
  return r.live ? r.data : null;
}

/* ---------- evals + cost (Part XIV stub endpoints) ---------- */

export async function getEvalRuns(): Promise<unknown | null> {
  const r = await backendGet<unknown>("/evals/runs");
  return r.live ? r.data : null;
}

export async function getCostUsage(): Promise<Record<string, unknown> | null> {
  const r = await backendGet<Record<string, unknown>>("/cost/usage");
  return r.live ? r.data : null;
}

export async function getCostBudgets(): Promise<unknown | null> {
  const r = await backendGet<unknown>("/cost/budgets");
  return r.live ? r.data : null;
}

export async function getCostQuotas(): Promise<Record<string, unknown> | null> {
  const r = await backendGet<Record<string, unknown>>("/cost/quotas");
  return r.live ? r.data : null;
}


export interface CreditsStatus {
  tier: string; unlimited: boolean; balance: number | null;
  monthly_allowance: number | null;
  packs: { credits: number; price_cents: number; credits_per_dollar: number; checkout_available?: boolean; checkout_state?: string }[];
  costs: Record<string, number>;
  your_costs?: Record<string, number>;
  tier_credit_rate?: number;
  free_exceptions?: string[];
  history: { amount: number; kind: string; note: string | null; created_at: string | null }[];
  note: string;
}
export async function getCredits(): Promise<CreditsStatus | null> {
  return proxyGet<CreditsStatus>("v1/credits");
}
/** Buy a credit pack from any world. returnTo is an internal path
 * (validated server-side) so Stripe checkout returns the user to
 * the exact world they bought from; idempotencyKey makes duplicate
 * clicks/retries reuse one Stripe Checkout Session. Credits grant
 * only after the verified Stripe webhook — never here. */
export async function buyCredits(
  credits: number,
  opts?: { returnTo?: string; idempotencyKey?: string },
): Promise<{ checkout_url: string } | null> {
  return proxyPost<{ checkout_url: string }>("v1/credits/checkout", {
    credits,
    return_to: opts?.returnTo,
    idempotency_key: opts?.idempotencyKey,
  });
}
export interface PlanetAllowanceStatus {
  tier: string;
  allowance: number | null;
  explored_count: number;
  remaining: number | null;
  reset_date: string;
  unlimited: boolean;
  all_planets?: boolean;
  credits?: { balance: number | null; monthly_allowance: number | null };
}
export async function getPlanetAllowance(): Promise<PlanetAllowanceStatus | null> {
  return proxyGet<PlanetAllowanceStatus>("tools/planet-allowance");
}
