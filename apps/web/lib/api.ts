"use client";

/* ============================================================
   API client for the web app.
   - tryFetch paths are this Next.js app's own /api/* routes
     (same origin; they proxy to the FastAPI backend server-side
     with the session token). Backend resources go through
     lib/backend.ts helpers -> /api/backend proxy. Never call the
     FastAPI origin directly from the browser (no auth reaches it).
   - When the backend is unreachable, each call gracefully falls
     back to the local mock implementations so the UI keeps working.
   ============================================================ */

import { lyraReply } from "./mock";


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
 * (POST /assistant/chat). Absent on the mock fallback path. */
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
      wizard: "Gody",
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
      // conversation can be seeded / the mock fallback stays honest.
      body: JSON.stringify({
        message,
        history,
        fast: !!opts?.fast,
        conversation_id: opts?.conversationId ?? null,
      }),
    },
    () =>
      new Promise((resolve) =>
        setTimeout(() => resolve({ reply: lyraReply(message), brain: { stub: true, provider: null, model: null, plan_steps: [], citations: [], explanation: ["Backend unreachable — local demo reply, no model connected."], intent: "demo" } }), 600)
      )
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
      detail: "Voice input needs the backend — transcription is unavailable in the offline mock.",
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

const jobStore = new Map<string, StudioJob>();

function localJobResult(type: string, prompt: string) {
  switch (type) {
    case "text":
      return {
        title: "“Starlight Rebellion” — draft",
        body: `Logline: ${prompt || "A crew of dream-cartographers maps the last uncharted nebula."}\n\nBeat 1 — We open on a drifting observatory above a violet storm. Our cartographer finds a star that isn't on any chart.\nBeat 2 — The crew debates: log it, or follow it? The signal answers in a voice like wind chimes.\nBeat 3 — They follow. The nebula unfolds like a paper flower, and inside is a map of every story ever told — with one blank page.\nBeat 4 — Someone has to draw the next one. (That's you.)`,
      };
    case "image":
      return {
        svg: `data:image/svg+xml,${encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><defs><radialGradient id="g" cx="30%" cy="20%"><stop offset="0%" stop-color="#7c3aed"/><stop offset="60%" stop-color="#1e1b4b"/><stop offset="100%" stop-color="#05060f"/></radialGradient></defs><rect width="640" height="360" fill="url(#g)"/><circle cx="180" cy="90" r="46" fill="#e879f9" opacity="0.85"/><circle cx="470" cy="240" r="70" fill="#22d3ee" opacity="0.35"/><g fill="#fff">${Array.from({ length: 60 }, (_, i) => `<circle cx="${(i * 97) % 640}" cy="${(i * 53) % 360}" r="${1 + (i % 3)}" opacity="${0.4 + (i % 5) / 10}"/>`).join("")}</g><text x="32" y="330" fill="#fff" font-size="22" font-family="sans-serif" opacity="0.9">${prompt.slice(0, 48) || "Neon Harbor"}</text></svg>`
        )}`,
      };
    case "music":
      return { title: prompt || "Midnight Nebula (demo mix)", duration: "2:47", bpm: 92, seed: Math.floor(Math.random() * 99999) };
    case "voice":
      return { script: prompt || "Welcome to Magic of AI.", voice: "Velvet Voice", duration: "0:18", languages: 32 };
    case "audiobook":
      return { title: prompt || "Chapter One", chapters: 3, duration: "14:32", narrator: "Oracle Voice" };
    case "avatar":
      return { name: prompt || "Gody", personality: "Creative partner", traits: ["Remembers your projects", "Voice + text"] };
    default:
      return { note: "Mock result" };
  }
}

export function createStudioJob(type: string, prompt: string): Promise<StudioJob> {
  return tryFetch(
    "/api/studios/jobs",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, prompt }),
    },
    () => {
      const job: StudioJob = {
        id: `job_${Date.now()}`,
        type,
        prompt,
        status: "running",
        progress: 5,
        demo: true,
      };
      jobStore.set(job.id, job);
      const tick = () => {
        const j = jobStore.get(job.id);
        if (!j) return;
        j.progress = Math.min(100, j.progress + 12 + Math.random() * 15);
        if (j.progress >= 100) {
          j.status = "completed";
          j.result = localJobResult(type, prompt);
        } else {
          setTimeout(tick, 500);
        }
      };
      setTimeout(tick, 500);
      return { ...job };
    }
  );
}

export function getStudioJob(id: string): Promise<StudioJob> {
  return tryFetch(`/api/studios/jobs?id=${encodeURIComponent(id)}`, {}, () => {
    const job = jobStore.get(id);
    if (!job) throw new Error("Job not found");
    return { ...job };
  });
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
}

export interface Entitlements {
  tier: TierId;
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
  packs: { credits: number; price_cents: number }[];
  costs: Record<string, number>;
  history: { amount: number; kind: string; note: string | null; created_at: string | null }[];
  note: string;
}
export async function getCredits(): Promise<CreditsStatus | null> {
  return proxyGet<CreditsStatus>("v1/credits");
}
export async function buyCredits(credits: number): Promise<{ checkout_url: string } | null> {
  return proxyPost<{ checkout_url: string }>("v1/credits/checkout", { credits });
}
