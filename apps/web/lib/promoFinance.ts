/* Promoting Assistant + Financial Agent API client.
 * Calls go to the FastAPI backend via lib/backend helpers and degrade
 * gracefully: when the backend is not configured or returns an error the
 * call resolves to { live: false }, so the UI shows an honest
 * "not connected yet" state instead of pretending data is live.
 * Auth: the backend requires a signed-in user (promo) or the owner role
 * (finance); without a session the calls resolve live:false.
 */

import { backendGet, backendPost, type BackendResult } from "./backend";

export interface PromoPersona {
  id: string;
  name: string;
  title: string;
  role_key: string;
  specialty: string;
  tagline: string;
  greeting: string;
  capabilities: string[];
  works_with: string;
  note: string;
}

export interface PromoDraft {
  id: string;
  kind: string;
  channel: string | null;
  topic: string;
  text: string;
  stub: boolean;
  provider?: string | null;
  model?: string | null;
  cost_cents: number;
  campaign_id: string | null;
  published: boolean;
  approval_item_id: string | null;
  approval_status: string | null;
  publish_blocked: boolean;
  created_at: string | null;
  publication_id?: string;
  posted_externally?: boolean;
  note?: string;
}

export interface PromoCapabilities {
  persona: PromoPersona;
  tier: string;
  allowed_kinds: string[];
  drafts_per_day: number | null;
  drafts_today: number;
  max_calendar_weeks: number;
  channels: string[];
  approval_gate: string;
}

export interface CalendarEntry {
  date: string;
  weekday: string;
  channel: string;
  kind: string;
  topic: string;
  status: string;
  note: string;
}

export interface FinanceSummary {
  as_of: string;
  days: number;
  provider: { provider: string; real_payments: boolean; stub: boolean; note: string };
  revenue: {
    gross_settled_cents: number;
    gross_settled: string;
    ledger_entries_settled_cents: number;
    ledger_entries_pending_cents: number;
    ledger_by_kind_cents: Record<string, number>;
    revenue_entries_settled_cents: number;
    revenue_entries_pending_cents: number;
    pending_revenue_cents: number;
    pending_revenue: string;
    reconciliation: string;
  };
  subscriptions: {
    by_plan: Record<string, number>;
    starter_active: number;
    creator_active: number;
    trialing: number;
    total_users: number;
    mrr_cents: number;
    mrr: string;
    mrr_note: string;
  };
  costs: {
    ai_cost_total_cents: number;
    ai_cost_total: string;
    ai_cost_last_30d_cents: number;
    ai_cost_today_cents: number;
    would_be_stub_cost_cents: number;
    real_provider_cost_cents: number;
    real_cost_note: string;
    by_provider_cents: Record<string, number>;
    by_job_type_cents: Record<string, number>;
    expenses_total_cents: number;
    expenses_last_30d_cents: number;
    expenses_by_category_cents: Record<string, number>;
    reconciliation: string;
  };
  refunds: { completed_cents: number; pending_cents: number; pending_count: number };
  payouts: {
    withdrawn_completed_cents: number;
    owner_withdrawals_completed_cents: number;
    withdrawals_pending_cents: number;
    owner_earnings_available_cents: number;
  };
  net: {
    net_cents: number;
    net: string;
    available_to_withdraw_cents: number;
    available_to_withdraw: string;
    formula: string;
    reconciliation: string;
  };
  flags: FinanceFlag[];
  flag_count: number;
}

export interface FinanceFlag {
  code: string;
  severity: string;
  title: string;
  explanation: string;
  suggested_fix: string;
  count?: number;
  amount_cents?: number;
}

export const PROMO_KINDS = [
  "social_post",
  "app_store_copy",
  "ad_idea",
  "seo_title",
  "seo_description",
  "launch_announcement",
  "outreach",
  "campaign_brief",
] as const;

export function promoPersona(): Promise<BackendResult<PromoPersona>> {
  return backendGet<PromoPersona>("/promo/persona");
}

export function promoCapabilities(): Promise<BackendResult<PromoCapabilities>> {
  return backendGet<PromoCapabilities>("/promo/capabilities");
}

export function createPromoDraft(body: {
  kind: string;
  topic: string;
  channel?: string | null;
  audience?: string | null;
  tone?: string | null;
  campaign_id?: string | null;
}): Promise<BackendResult<PromoDraft>> {
  return backendPost<PromoDraft>("/promo/drafts", body, { timeoutMs: 60000 });
}

export function promoDrafts(): Promise<BackendResult<PromoDraft[]>> {
  return backendGet<PromoDraft[]>("/promo/drafts");
}

export function publishPromoDraft(draftId: string): Promise<BackendResult<PromoDraft>> {
  return backendPost<PromoDraft>(`/promo/drafts/${draftId}/publish`, {});
}

export function promoCalendar(weeks: number): Promise<BackendResult<{ weeks: number; entries: CalendarEntry[]; paid_spend_cents: number; note: string }>> {
  return backendPost("/promo/calendar", { weeks });
}

export function financeSummary(): Promise<BackendResult<FinanceSummary>> {
  return backendGet<FinanceSummary>("/finance/summary");
}

export function financeAsk(question: string): Promise<BackendResult<{ question: string; answer: string; flags: FinanceFlag[] }>> {
  return backendPost("/finance/ask", { question });
}

export function money(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}$${Math.floor(abs / 100).toLocaleString()}.${String(abs % 100).padStart(2, "0")}`;
}
