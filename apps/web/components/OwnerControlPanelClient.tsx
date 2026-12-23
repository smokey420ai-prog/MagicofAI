"use client";
/** Owner Control Panel — total command center (Dec 23, 2026).
 *
 * One screen for James: Money & Withdrawals / Control Everything /
 * Servers·Brain·Systems / Users, Moderation & Approvals.
 * Reads ONE aggregate: GET /owner/control-panel (owner-only,
 * read-only, secret-free — provider slots are present/missing only,
 * secret-like settings arrive redacted, Stripe is a live balance
 * read only when configured, MRR/locked are labelled estimates).
 * Writes go through the existing owner endpoints only, each behind
 * an explicit confirm step:
 *   POST  owner/withdrawals            (prepare = pending record only)
 *   PATCH owner/withdrawals/{id}       (approve needs owner passkey;
 *                                       passkey is sent only to that
 *                                       endpoint, never stored/logged)
 *   PATCH owner/flags/{key}            (flag toggle)
 *   PUT   owner/settings/{key}         (maintenance_mode /
 *                                       announcement_text — stored
 *                                       settings; enforcement note
 *                                       from the API is shown as-is)
 *   PATCH owner/users/{id} {is_active} (deactivate/reactivate)
 * No auto-withdrawal exists here. Nothing moves money on load.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import { godGet, godPatch, godPost, godPut } from "@/lib/god";

/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyRec = Record<string, any>;

const dollars = (cents: number | null | undefined) =>
  cents == null || Number.isNaN(Number(cents))
    ? "—"
    : `${Number(cents) < 0 ? "-" : ""}$${(Math.abs(Number(cents)) / 100).toLocaleString(
        undefined,
        { minimumFractionDigits: 2, maximumFractionDigits: 2 }
      )}`;
const num = (v: unknown) =>
  v == null || Number.isNaN(Number(v)) ? "—" : Number(v).toLocaleString();
const when = (v: unknown) =>
  typeof v === "string" && v ? v.slice(0, 16).replace("T", " ") : "—";
const isUnavailable = (v: any) => !!v && v.status === "unavailable";

const OWNER_LINKS: { href: string; label: string; hint: string }[] = [
  { href: "/owner", label: "Owner Overview", hint: "Headline numbers" },
  { href: "/owner/control-panel", label: "Control Panel", hint: "This command center" },
  { href: "/owner/revenue", label: "Revenue", hint: "Revenue ledger entries" },
  { href: "/owner/earnings", label: "Earnings", hint: "Earnings pile" },
  { href: "/owner/finance", label: "Finance", hint: "Ask the finance agent, tax, exports" },
  { href: "/owner/withdrawals", label: "Withdrawals", hint: "Payouts + debit-card instant flow" },
  { href: "/owner/payments", label: "Payments", hint: "Stripe payments" },
  { href: "/owner/subscriptions", label: "Subscriptions", hint: "Tiers, trials, subscribers" },
  { href: "/owner/users", label: "Users", hint: "Every account" },
  { href: "/owner/moderation", label: "Moderation", hint: "Reports queue" },
  { href: "/owner/approvals", label: "Approvals", hint: "Approval buttons + audit" },
  { href: "/owner/agents", label: "Agents", hint: "Owner agents" },
  { href: "/owner/workforce", label: "Workforce", hint: "20-agent workforce board" },
  { href: "/owner/builder-team", label: "Builder Team", hint: "Builder agents" },
  { href: "/owner/brain-core", label: "Brain Core", hint: "Brain cores + motherboard" },
  { href: "/owner/ai-network", label: "AI Network", hint: "Provider network" },
  { href: "/owner/command-center", label: "Command Center", hint: "God OS command center" },
  { href: "/owner/keyforge", label: "KeyForge", hint: "Key health (presence only)" },
  { href: "/owner/provider-keys", label: "Provider Keys", hint: "Key slots" },
  { href: "/owner/flags", label: "Feature Flags", hint: "Kill switches" },
  { href: "/owner/settings", label: "Settings", hint: "Platform settings" },
  { href: "/owner/analytics", label: "Analytics", hint: "Signups, revenue, usage" },
  { href: "/owner/marketing", label: "Marketing", hint: "Promo + campaigns" },
  { href: "/owner/rules", label: "Rules", hint: "Platform rules" },
  { href: "/owner/upgrades", label: "Upgrades", hint: "Upgrade proposals" },
  { href: "/owner/storage", label: "Storage", hint: "Cloud storage tiers" },
  { href: "/owner/free-ai", label: "Free AI", hint: "Free provider lanes" },
  { href: "/owner/mcp", label: "MCP Servers", hint: "Owner-connected MCP" },
  { href: "/owner/n8n", label: "n8n", hint: "Workflow automation" },
  { href: "/owner/sap", label: "SAP", hint: "Enterprise slots" },
  { href: "/owner/cerebras", label: "Cerebras", hint: "Provider page" },
  { href: "/owner/kimi", label: "Kimi", hint: "Provider page" },
  { href: "/owner/qwen", label: "Qwen", hint: "Provider page" },
  { href: "/owner/studio3d", label: "Studio 3D", hint: "3D studio owner tools" },
];

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</p>
      <p className="mt-1 break-words text-xl font-bold text-white">{value}</p>
      {sub && <p className="mt-1 text-xs leading-relaxed text-slate-400">{sub}</p>}
    </div>
  );
}

function Unavailable({ title, section }: { title: string; section: any }) {
  return (
    <Card title={title}>
      <p className="text-sm text-amber-200">
        Unavailable right now{section?.error ? ` (${section.error})` : ""}. The rest of
        the panel still works — refresh to retry. Nothing is faked in its place.
      </p>
    </Card>
  );
}

function Rows({ rows }: { rows: [string, string][] }) {
  if (!rows.length) return <p className="text-sm text-slate-400">No records yet.</p>;
  return (
    <ul className="divide-y divide-white/5">
      {rows.map(([k, v]) => (
        <li key={k} className="flex items-center justify-between gap-4 py-2 text-sm">
          <span className="min-w-0 break-words text-slate-300">{k}</span>
          <span className="shrink-0 font-semibold text-white">{v}</span>
        </li>
      ))}
    </ul>
  );
}

function LinkGrid({ links }: { links: typeof OWNER_LINKS }) {
  if (!links.length)
    return <p className="text-sm text-slate-400">No owner pages match your search.</p>;
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {links.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className="rounded-2xl border border-white/10 bg-white/[0.04] p-3 transition hover:border-violet-400/50 hover:bg-violet-500/10"
        >
          <span className="block text-sm font-semibold text-white">{l.label}</span>
          <span className="mt-0.5 block text-xs text-slate-400">{l.hint}</span>
          <span className="mt-1 block font-mono text-[11px] text-slate-500">{l.href}</span>
        </Link>
      ))}
    </div>
  );
}

type Tab = "money" | "control" | "systems" | "people";

export default function OwnerControlPanelClient() {
  const [data, setData] = useState<AnyRec | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [tab, setTab] = useState<Tab>("money");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  /** Inline two-step confirm: holds the key of the action awaiting confirm. */
  const [confirmKey, setConfirmKey] = useState<string | null>(null);

  // Withdrawal prepare + approve state. Passkey lives only in this
  // state, is sent only to PATCH owner/withdrawals/{id}, and is
  // cleared on submit/cancel. Never stored, logged, or displayed.
  const [amount, setAmount] = useState("");
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [passkey, setPasskey] = useState("");
  const [approveChecked, setApproveChecked] = useState(false);

  // Maintenance / announcement drafts (seeded from the aggregate).
  const [announcement, setAnnouncement] = useState("");

  const load = useCallback(async () => {
    const r = await godGet<AnyRec>("owner/control-panel", true);
    setLoading(false);
    if (r.live && r.data) {
      setData(r.data);
      setLoadError("");
      const ann = r.data?.control?.settings?.announcement_text;
      if (typeof ann === "string") setAnnouncement(ann);
    } else {
      setLoadError(
        `Control panel data didn't load (${r.error ?? r.status ?? "backend unreachable"}). ` +
          "No demo numbers are shown. Check the backend, then refresh."
      );
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const q = search.trim().toLowerCase();
  const filteredLinks = useMemo(
    () =>
      OWNER_LINKS.filter(
        (l) => !q || `${l.label} ${l.hint} ${l.href}`.toLowerCase().includes(q)
      ),
    [q]
  );

  async function run(key: string, fn: () => Promise<{ live: boolean; error?: string | null; status?: number }>, okMsg: string) {
    setBusy(key);
    setNotice("");
    setActionError("");
    const r = await fn();
    setBusy(null);
    setConfirmKey(null);
    if (r.live) {
      setNotice(okMsg);
      await load();
    } else {
      setActionError(`That didn't save (${r.error ?? r.status ?? "unreachable"}). Nothing was changed.`);
    }
    return r.live;
  }

  const money = data?.money ?? {};
  const control = data?.control ?? {};
  const systems = data?.systems ?? {};
  const people = data?.people ?? {};
  const finance = money.finance_summary ?? {};
  const withdrawals: any[] = money.withdrawals?.recent ?? [];
  const pendingWithdrawalsCents = (money.withdrawals?.by_status ?? [])
    .filter((r: any) => ["pending", "approved", "processing"].includes(r.status))
    .reduce((sum: number, r: any) => sum + Number(r.total_cents || 0), 0);
  const approvalsPending = control.approvals?.pending_count ?? 0;
  const moderationPending = control.moderation?.pending_count ?? 0;

  const amountCents = Math.round((parseFloat(amount) || 0) * 100);

  async function prepareWithdrawal() {
    const ok = await run(
      "prepare-withdrawal",
      () =>
        godPost("owner/withdrawals", {
          amount_cents: amountCents,
          destination: "Stripe business account",
          destination_type: "stripe_business",
        }, true),
      `Prepared a pending withdrawal of ${dollars(amountCents)}. No money has moved — ` +
        "it still needs your approval with passkey, then the Stripe payout."
    );
    if (ok) setAmount("");
  }

  async function approveWithdrawal(id: string) {
    const entered = passkey;
    setPasskey(""); // clear before anything else; never kept around
    const ok = await run(
      `approve-${id}`,
      () => godPatch(`owner/withdrawals/${id}`, { status: "approved", passkey: entered }, true),
      "Withdrawal approved. Approval alone does not send money — the Stripe payout " +
        "still has to execute into your Stripe business account."
    );
    if (ok) {
      setApprovingId(null);
      setApproveChecked(false);
    }
  }

  const tabs: { id: Tab; label: string; badge?: number }[] = [
    { id: "money", label: "💰 Money & Withdrawals" },
    { id: "control", label: "🎛️ Control Everything" },
    { id: "systems", label: "🛰️ Servers · Brain · Systems" },
    {
      id: "people",
      label: "👥 Users & Moderation",
      badge: Number(approvalsPending || 0) + Number(moderationPending || 0) || undefined,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="page-title">Owner Control Panel</h1>
        <p className="page-sub">
          Total command center — money, controls, systems, people. Owner-only.
          You get ALL planets: every current and future planet/galaxy/world,
          unlimited exploration, no allowance meter or lock, 0 credits.
          {data?.generated_at ? ` Updated ${when(data.generated_at)} UTC.` : ""}
          {data?.health?.status ? ` Health: ${data.health.status}.` : ""}
          {data?.version_label ? ` ${data.version_label}.` : ""}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          className="input min-w-0 flex-1"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search panel links, flags, settings, providers, skills…"
          aria-label="Search the control panel"
        />
        <button
          className="btn-ghost btn-sm"
          disabled={loading || busy === "refresh"}
          onClick={() => {
            setBusy("refresh");
            void load().finally(() => setBusy(null));
          }}
        >
          Refresh
        </button>
      </div>

      {notice && <p className="text-sm text-emerald-300" role="status">{notice}</p>}
      {actionError && <p className="text-sm text-red-300" role="alert">{actionError}</p>}
      {loadError && <p className="text-sm text-red-300" role="alert">{loadError}</p>}
      {loading && !data && <p className="text-sm text-slate-400">Loading your command center…</p>}

      <nav className="flex flex-wrap gap-2" aria-label="Control panel sections">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            aria-pressed={tab === t.id}
            className={
              tab === t.id
                ? "btn-primary btn-sm"
                : "btn-ghost btn-sm"
            }
          >
            {t.label}
            {t.badge ? <span className="badge badge-amber ml-2">{t.badge} waiting</span> : null}
          </button>
        ))}
      </nav>

      {data && tab === "money" && (
        <div className="space-y-6">
          {isUnavailable(money) ? (
            <Unavailable title="Money" section={money} />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Stat
                  label="Available to withdraw (ledger)"
                  value={dollars(finance.net?.available_to_withdraw_cents)}
                  sub={finance.net?.formula}
                />
                <Stat
                  label="Gross settled revenue"
                  value={dollars(finance.revenue?.gross_settled_cents)}
                  sub={finance.revenue?.reconciliation}
                />
                <Stat
                  label="MRR (estimate)"
                  value={dollars(money.subscribers?.mrr_estimate?.mrr_cents)}
                  sub="Estimate: active paid tiers × list price. Trial + owner pay $0. Collected money is the ledger/Stripe, not this."
                />
                <Stat
                  label="Withdrawals waiting"
                  value={dollars(pendingWithdrawalsCents)}
                  sub="Pending + approved + processing records. Preparing one moves no money."
                />
                {money.stripe?.status === "connected" ? (
                  <Stat
                    label={`Stripe balance available${money.stripe.livemode ? " (live)" : " (test mode)"}`}
                    value={(money.stripe.available ?? [])
                      .map((b: any) => `${dollars(b.amount_cents)} ${String(b.currency ?? "").toUpperCase()}`)
                      .join(" · ") || "—"}
                    sub={`Pending: ${(money.stripe.pending ?? [])
                      .map((b: any) => `${dollars(b.amount_cents)} ${String(b.currency ?? "").toUpperCase()}`)
                      .join(" · ") || "—"}. Live read from Stripe; reading moves no money.`}
                  />
                ) : (
                  <Stat
                    label="Stripe balance"
                    value="Not connected"
                    sub={money.stripe?.note ?? "No live Stripe balance is available to this panel. Nothing is faked."}
                  />
                )}
                <Stat
                  label="Creator commission (10%)"
                  value={dollars(money.creator_commission?.totals?.commission_cents)}
                  sub={`Collected ${dollars(money.creator_commission?.totals?.commission_collected_cents)} · pending ${dollars(money.creator_commission?.totals?.commission_pending_cents)} · due ${dollars(money.creator_commission?.totals?.commission_due_cents)} · ${num(money.creator_commission?.creations_total)} creations`}
                />
              </div>

              <Card title="Prepare a withdrawal" sub="Creates a pending record only — no money moves">
                <p className="text-sm leading-relaxed text-slate-300">
                  Payouts land in your <strong className="text-white">Stripe business account</strong>.
                  Your business Mastercard ending <strong className="text-white">8365</strong> spends
                  from that account — money cannot be paid directly to that card. There is no
                  auto-withdrawal: nothing moves until you approve below with your passkey and
                  the Stripe payout executes.
                </p>
                <div className="mt-4 flex flex-wrap items-end gap-3">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Amount (USD)
                    </span>
                    <input
                      className="input w-44"
                      inputMode="decimal"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="0.00"
                      aria-label="Withdrawal amount in dollars"
                    />
                  </label>
                  <div>
                    <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Destination
                    </span>
                    <p className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-white">
                      Stripe business account
                    </p>
                  </div>
                  {confirmKey === "prepare-withdrawal" ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm text-amber-200">
                        Prepare {dollars(amountCents)} as pending? No money moves yet.
                      </span>
                      <button
                        className="btn-primary btn-sm disabled:opacity-50"
                        disabled={busy === "prepare-withdrawal"}
                        onClick={() => void prepareWithdrawal()}
                      >
                        Yes, prepare it
                      </button>
                      <button className="btn-ghost btn-sm" onClick={() => setConfirmKey(null)}>
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      className="btn-primary btn-sm disabled:opacity-50"
                      disabled={amountCents <= 0}
                      onClick={() => setConfirmKey("prepare-withdrawal")}
                    >
                      Prepare withdrawal
                    </button>
                  )}
                </div>
                <p className="mt-3 text-xs text-slate-500">
                  For the debit-card instant payout flow, use{" "}
                  <Link className="underline" href="/owner/withdrawals">Withdrawals</Link>.
                </p>
              </Card>

              <Card title="Withdrawals" sub="Approve needs your passkey — approval alone does not send money">
                {isUnavailable(money.withdrawals) ? (
                  <p className="text-sm text-amber-200">Withdrawals unavailable ({money.withdrawals.error}).</p>
                ) : withdrawals.length === 0 ? (
                  <p className="text-sm text-slate-400">No withdrawal records yet.</p>
                ) : (
                  <ul className="divide-y divide-white/5">
                    {withdrawals.map((w: any) => (
                      <li key={w.id} className="py-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white">
                              {dollars(w.amount_cents)} → {w.destination}
                            </p>
                            <p className="text-xs text-slate-500">
                              {w.status} · requested {when(w.requested_at)}
                              {w.processed_at ? ` · processed ${when(w.processed_at)}` : ""}
                            </p>
                          </div>
                          {w.status === "pending" && approvingId !== w.id && (
                            <div className="flex gap-2">
                              <button
                                className="btn-primary btn-sm"
                                onClick={() => {
                                  setApprovingId(w.id);
                                  setPasskey("");
                                  setApproveChecked(false);
                                  setConfirmKey(null);
                                }}
                              >
                                Approve…
                              </button>
                              {confirmKey === `reject-${w.id}` ? (
                                <>
                                  <button
                                    className="btn-ghost btn-sm disabled:opacity-50"
                                    disabled={busy === `reject-${w.id}`}
                                    onClick={() =>
                                      void run(
                                        `reject-${w.id}`,
                                        () => godPatch(`owner/withdrawals/${w.id}`, { status: "rejected" }, true),
                                        "Withdrawal rejected. No money moved."
                                      )
                                    }
                                  >
                                    Confirm reject
                                  </button>
                                  <button className="btn-ghost btn-sm" onClick={() => setConfirmKey(null)}>
                                    Keep
                                  </button>
                                </>
                              ) : (
                                <button className="btn-ghost btn-sm" onClick={() => setConfirmKey(`reject-${w.id}`)}>
                                  Reject
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                        {w.status === "pending" && approvingId === w.id && (
                          <div className="mt-3 rounded-2xl border border-amber-400/30 bg-amber-500/10 p-4">
                            <p className="text-sm leading-relaxed text-amber-100">
                              Approving {dollars(w.amount_cents)} marks it approved. It does
                              not by itself send money — the Stripe payout still has to
                              execute into your Stripe business account (card ending 8365
                              spends from there; it cannot be paid directly). Your passkey
                              is sent only to the approval endpoint and is never stored,
                              logged, or shown.
                            </p>
                            <label className="mt-3 flex items-start gap-2 text-sm text-slate-200">
                              <input
                                type="checkbox"
                                className="mt-1"
                                checked={approveChecked}
                                onChange={(e) => setApproveChecked(e.target.checked)}
                              />
                              I confirm I want to approve this withdrawal.
                            </label>
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              <input
                                className="input w-52"
                                type="password"
                                autoComplete="off"
                                value={passkey}
                                onChange={(e) => setPasskey(e.target.value)}
                                placeholder="Owner passkey"
                                aria-label="Owner withdrawal passkey"
                              />
                              <button
                                className="btn-primary btn-sm disabled:opacity-50"
                                disabled={!approveChecked || !passkey || busy === `approve-${w.id}`}
                                onClick={() => void approveWithdrawal(w.id)}
                              >
                                Approve with passkey
                              </button>
                              <button
                                className="btn-ghost btn-sm"
                                onClick={() => {
                                  setApprovingId(null);
                                  setPasskey("");
                                  setApproveChecked(false);
                                }}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-3 text-xs leading-relaxed text-slate-500">{money.withdrawals?.note}</p>
              </Card>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Card title="Revenue streams" sub={money.revenue?.source}>
                  {isUnavailable(money.revenue) ? (
                    <p className="text-sm text-amber-200">Unavailable ({money.revenue.error}).</p>
                  ) : (
                    <>
                      <Rows
                        rows={(money.revenue?.by_kind_status ?? []).map((r: any) => [
                          `${r.kind} · ${r.status} (${num(r.count)})`,
                          dollars(r.total_cents),
                        ])}
                      />
                      {(money.revenue?.revenue_entries?.by_kind_status ?? []).length > 0 && (
                        <>
                          <p className="mb-1 mt-4 text-xs font-semibold uppercase tracking-wider text-slate-400">
                            {money.revenue.revenue_entries.source}
                          </p>
                          <Rows
                            rows={money.revenue.revenue_entries.by_kind_status.map((r: any) => [
                              `${r.kind} · ${r.status} (${num(r.count)})`,
                              dollars(r.total_cents),
                            ])}
                          />
                        </>
                      )}
                    </>
                  )}
                </Card>
                <Card title="Subscribers" sub="By plan + status, from the subscriptions table">
                  {isUnavailable(money.subscribers) ? (
                    <p className="text-sm text-amber-200">Unavailable ({money.subscribers.error}).</p>
                  ) : (
                    <>
                      <Rows
                        rows={[
                          ...(money.subscribers?.by_plan_status ?? []).map((r: any) => [
                            `${r.plan} · ${r.status}`,
                            num(r.count),
                          ] as [string, string]),
                          ["On trial", num(money.subscribers?.trial_count)],
                          [
                            "Locked after trial (estimate)",
                            money.subscribers?.locked?.count != null
                              ? num(money.subscribers.locked.count)
                              : "unavailable",
                          ],
                        ]}
                      />
                      <p className="mt-3 text-xs leading-relaxed text-slate-500">
                        {money.subscribers?.mrr_estimate?.note}{" "}
                        {money.subscribers?.locked?.method
                          ? `Locked method: ${money.subscribers.locked.method}.`
                          : ""}
                      </p>
                    </>
                  )}
                </Card>
                <Card title="Costs & net" sub="Finance agent summary — every total shows its parts">
                  {isUnavailable(finance) ? (
                    <p className="text-sm text-amber-200">Unavailable ({finance.error}).</p>
                  ) : (
                    <>
                      <Rows
                        rows={[
                          ["AI cost (all time)", dollars(finance.costs?.ai_cost_total_cents)],
                          ["…real provider cost", dollars(finance.costs?.real_provider_cost_cents)],
                          ["…would-be stub cost", dollars(finance.costs?.would_be_stub_cost_cents)],
                          ["Expenses (all time)", dollars(finance.costs?.expenses_total_cents)],
                          ["Net", dollars(finance.net?.net_cents)],
                          ["Finance flags", num(finance.flag_count)],
                        ]}
                      />
                      <p className="mt-3 text-xs leading-relaxed text-slate-500">
                        {finance.provider?.note} {money.refunds_note}
                      </p>
                    </>
                  )}
                </Card>
                <Card title="Money pages & export">
                  <div className="flex flex-wrap gap-2">
                    <a className="btn-primary btn-sm" href="/api/backend/finance/export.csv" download>
                      Export finance CSV
                    </a>
                    {OWNER_LINKS.filter((l) =>
                      ["/owner/revenue", "/owner/earnings", "/owner/finance", "/owner/withdrawals", "/owner/payments", "/owner/subscriptions"].includes(l.href)
                    ).map((l) => (
                      <Link key={l.href} className="btn-ghost btn-sm" href={l.href}>
                        {l.label}
                      </Link>
                    ))}
                  </div>
                  <p className="mt-3 text-xs text-slate-500">
                    CSV comes from the owner-only finance export through your signed-in session.
                  </p>
                </Card>
              </div>
            </>
          )}
        </div>
      )}

      {data && tab === "control" && (
        <div className="space-y-6">
          {isUnavailable(control) ? (
            <Unavailable title="Control Everything" section={control} />
          ) : (
            <>
              <Card title="Maintenance & announcement" sub="Stored settings — read the enforcement note">
                <p className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-3 text-sm leading-relaxed text-amber-100">
                  {control.settings?.enforcement_note ??
                    "These save as real settings. Site-wide enforcement is not wired yet."}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <p className="text-sm text-slate-300">
                    Maintenance mode:{" "}
                    <strong className="text-white">
                      {control.settings?.maintenance_mode === true
                        ? "ON (stored)"
                        : control.settings?.maintenance_mode === false
                          ? "OFF (stored)"
                          : "not set"}
                    </strong>
                  </p>
                  {confirmKey === "maintenance" ? (
                    <>
                      <span className="text-sm text-amber-200">
                        Save maintenance_mode = {control.settings?.maintenance_mode === true ? "false" : "true"}?
                      </span>
                      <button
                        className="btn-primary btn-sm disabled:opacity-50"
                        disabled={busy === "maintenance"}
                        onClick={() =>
                          void run(
                            "maintenance",
                            () =>
                              godPut("owner/settings/maintenance_mode", {
                                value: control.settings?.maintenance_mode !== true,
                                description: "Owner maintenance mode (stored setting; enforcement wiring pending)",
                              }, true),
                            "Maintenance setting saved. Reminder: enforcement is not wired yet, so users are not blocked by this alone."
                          )
                        }
                      >
                        Yes, save it
                      </button>
                      <button className="btn-ghost btn-sm" onClick={() => setConfirmKey(null)}>Cancel</button>
                    </>
                  ) : (
                    <button className="btn-ghost btn-sm" onClick={() => setConfirmKey("maintenance")}>
                      {control.settings?.maintenance_mode === true ? "Turn stored flag off…" : "Turn stored flag on…"}
                    </button>
                  )}
                </div>
                <label className="mt-5 block">
                  <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Announcement text (stored setting)
                  </span>
                  <textarea
                    className="input w-full"
                    rows={3}
                    value={announcement}
                    onChange={(e) => setAnnouncement(e.target.value)}
                    placeholder="Announcement for users (saved as announcement_text; banner display not wired yet)"
                    aria-label="Announcement text"
                  />
                </label>
                {confirmKey === "announcement" ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-sm text-amber-200">Save this announcement text?</span>
                    <button
                      className="btn-primary btn-sm disabled:opacity-50"
                      disabled={busy === "announcement"}
                      onClick={() =>
                        void run(
                          "announcement",
                          () =>
                            godPut("owner/settings/announcement_text", {
                              value: announcement,
                              description: "Owner announcement (stored setting; banner wiring pending)",
                            }, true),
                          "Announcement saved as a setting. Banner display is not wired yet."
                        )
                      }
                    >
                      Yes, save it
                    </button>
                    <button className="btn-ghost btn-sm" onClick={() => setConfirmKey(null)}>Cancel</button>
                  </div>
                ) : (
                  <button className="btn-primary btn-sm mt-3" onClick={() => setConfirmKey("announcement")}>
                    Save announcement…
                  </button>
                )}
              </Card>

              <Card
                title={`Feature flags (${num(control.flags?.enabled_count)}/${num(control.flags?.count)} on)`}
                sub="Real kill switches — toggling asks first, then saves to the backend"
              >
                {isUnavailable(control.flags) ? (
                  <p className="text-sm text-amber-200">Unavailable ({control.flags.error}).</p>
                ) : (
                  <ul className="divide-y divide-white/5">
                    {(control.flags?.items ?? [])
                      .filter((f: any) => !q || `${f.key} ${f.description ?? ""}`.toLowerCase().includes(q))
                      .map((f: any) => (
                        <li key={f.key} className="flex flex-wrap items-center justify-between gap-3 py-3">
                          <div className="min-w-0">
                            <p className="break-words text-sm font-semibold text-white">
                              {f.enabled ? "🚩" : "🏳️"} {f.key}
                            </p>
                            {f.description && <p className="text-xs text-slate-500">{f.description}</p>}
                            <p className="font-mono text-[11px] text-slate-600">
                              rollout {num(f.rollout_percentage)}% · updated {when(f.updated_at)}
                            </p>
                          </div>
                          {confirmKey === `flag-${f.key}` ? (
                            <div className="flex items-center gap-2">
                              <span className="text-sm text-amber-200">
                                Turn {f.enabled ? "OFF" : "ON"}?
                              </span>
                              <button
                                className="btn-primary btn-sm disabled:opacity-50"
                                disabled={busy === `flag-${f.key}`}
                                onClick={() =>
                                  void run(
                                    `flag-${f.key}`,
                                    () => godPatch(`owner/flags/${encodeURIComponent(f.key)}`, { enabled: !f.enabled }, true),
                                    `Flag ${f.key} is now ${f.enabled ? "off" : "on"}.`
                                  )
                                }
                              >
                                Confirm
                              </button>
                              <button className="btn-ghost btn-sm" onClick={() => setConfirmKey(null)}>Cancel</button>
                            </div>
                          ) : (
                            <button
                              role="switch"
                              aria-checked={!!f.enabled}
                              aria-label={`Toggle ${f.key}`}
                              onClick={() => setConfirmKey(`flag-${f.key}`)}
                              className={`relative h-6 w-11 shrink-0 rounded-full transition-[background-color] ${
                                f.enabled ? "bg-gradient-to-r from-violet-600 to-fuchsia-600" : "bg-white/10"
                              }`}
                            >
                              <span
                                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-[left] duration-200 ${
                                  f.enabled ? "left-[22px]" : "left-0.5"
                                }`}
                              />
                            </button>
                          )}
                        </li>
                      ))}
                  </ul>
                )}
              </Card>

              <Card title={`Settings (${num(control.settings?.count)})`} sub="Secret-like values arrive redacted from the API — never shown here">
                {isUnavailable(control.settings) ? (
                  <p className="text-sm text-amber-200">Unavailable ({control.settings.error}).</p>
                ) : (
                  <ul className="divide-y divide-white/5">
                    {(control.settings?.items ?? [])
                      .filter((s: any) => !q || `${s.key} ${s.description ?? ""}`.toLowerCase().includes(q))
                      .map((s: any) => (
                        <li key={s.key} className="py-2 text-sm">
                          <span className="font-semibold text-white">{s.key}</span>{" "}
                          {s.redacted ? (
                            <span className="badge badge-red">redacted</span>
                          ) : (
                            <span className="break-words text-slate-300">
                              = {typeof s.value === "string" ? s.value : JSON.stringify(s.value)}
                            </span>
                          )}
                          {s.description && <span className="block text-xs text-slate-500">{s.description}</span>}
                        </li>
                      ))}
                  </ul>
                )}
                <p className="mt-3 text-xs text-slate-500">
                  Edit other settings on <Link className="underline" href="/owner/settings">Settings</Link>.
                  Pricing and trial live in Stripe/plans and are not edited here.
                </p>
              </Card>

              <Card title="Every owner page" sub="Search above filters this grid">
                <LinkGrid links={filteredLinks} />
              </Card>
            </>
          )}
        </div>
      )}

      {data && tab === "systems" && (
        <div className="space-y-6">
          {isUnavailable(systems) ? (
            <Unavailable title="Servers · Brain · Systems" section={systems} />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Stat
                  label="Environment / health"
                  value={`${systems.environment?.env ?? "—"} · ${systems.environment?.health?.status ?? "—"}`}
                  sub={`${systems.environment?.version_label ?? ""} Checked ${when(systems.environment?.health?.timestamp)} UTC.`}
                />
                <Stat
                  label="Tools (catalog)"
                  value={num(systems.directory?.grand_total)}
                  sub={`${num(systems.directory?.in_app_tools)} in-app + ${num(systems.directory?.directory_total)} directory. Runs inside: ${num(systems.directory?.runs_inside_total)} (in-app + embed-verified). External launch: ${num(systems.directory?.external_only)}. Planet types: ${num(systems.directory?.grand_by_planet_type?.ai_app)} AI apps · ${num(systems.directory?.grand_by_planet_type?.ai_tool)} AI tools · ${num(systems.directory?.grand_by_planet_type?.tool)} tools. Cast: ${num(systems.directory?.cast_coverage?.planets_with_cast)}/${num(systems.directory?.cast_coverage?.planets)} directory planets, ${num(systems.directory?.cast_coverage?.total_characters)} characters, missing ${num(systems.directory?.cast_coverage?.missing_cast)}. You get ALL planets.`}
                />
                <Stat
                  label="Skills taxonomy"
                  value={num(systems.directory?.skills?.taxonomy_size)}
                  sub={`${num(systems.directory?.skills?.tools_tagged)} tools tagged (${systems.directory?.skills?.tagged_pct ?? "—"}%). Gaps (no inside embed): ${(systems.directory?.skills?.gaps_external_only_embed ?? []).length}.`}
                />
                <Stat
                  label="Brain cores (registry)"
                  value={num(systems.brain?.core_count)}
                  sub={Object.entries(systems.brain?.by_status ?? {})
                    .map(([k, v]) => `${k}: ${num(v)}`)
                    .join(" · ")}
                />
                <Stat
                  label="Workforce agents"
                  value={`${num(systems.workforce?.agents_active)} active / ${num(systems.workforce?.agents_total)} in DB`}
                  sub={`Registry roster: ${num(systems.workforce?.registry_team_size)}. Tasks: ${Object.entries(
                    systems.workforce?.tasks_by_status ?? {}
                  )
                    .map(([k, v]) => `${k} ${num(v)}`)
                    .join(" · ") || "none"}.`}
                />
                <Stat
                  label="Provider key slots"
                  value={`${num(systems.provider_key_slots?.fully_present)} present · ${num(systems.provider_key_slots?.partial)} partial · ${num(systems.provider_key_slots?.missing)} missing`}
                  sub="Names + present/missing only. Present does not prove a key works — health lives in KeyForge."
                />
                <Stat
                  label="Backups"
                  value={
                    systems.backup?.status === "local_records_only"
                      ? `${num(systems.backup.records)} DB records`
                      : "Not connected"
                  }
                  sub={
                    systems.backup?.latest
                      ? `Latest: ${systems.backup.latest.kind} · ${systems.backup.latest.status} · ${when(systems.backup.latest.created_at)}. ${systems.backup.note}`
                      : systems.backup?.note
                  }
                />
                <Stat
                  label="Directory built"
                  value={String(systems.directory?.built ?? "—")}
                  sub={systems.directory?.note}
                />
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Card title="Database counts" sub="Row counts only — no record contents">
                  {isUnavailable(systems.database) ? (
                    <p className="text-sm text-amber-200">Unavailable ({systems.database.error}).</p>
                  ) : (
                    <Rows
                      rows={Object.entries(systems.database?.counts ?? {}).map(([k, v]: [string, any]) => [
                        k.replaceAll("_", " "),
                        typeof v === "number" ? num(v) : v?.status === "not_connected" ? "not connected" : "unavailable",
                      ])}
                    />
                  )}
                </Card>
                <Card title="Tools by source" sub="Catalog counts, not routed/live counts">
                  <Rows
                    rows={Object.entries(systems.directory?.by_source ?? {})
                      .sort((a: any, b: any) => Number(b[1]) - Number(a[1]))
                      .slice(0, 14)
                      .map(([k, v]: [string, any]) => [k, num(v)])}
                  />
                  <p className="mb-1 mt-4 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Top categories
                  </p>
                  <Rows
                    rows={Object.entries(systems.directory?.by_category ?? {})
                      .sort((a: any, b: any) => Number(b[1]) - Number(a[1]))
                      .slice(0, 10)
                      .map(([k, v]: [string, any]) => [k, num(v)])}
                  />
                </Card>
              </div>

              <Card title="Skills" sub="Taxonomy from core.tool_skills — search above filters">
                <div className="flex flex-wrap gap-2">
                  {(systems.directory?.skills?.taxonomy ?? [])
                    .filter((s: any) => !q || `${s.id} ${s.label} ${s.group}`.toLowerCase().includes(q))
                    .slice(0, 80)
                    .map((s: any) => (
                      <span
                        key={s.id}
                        className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-slate-200"
                        title={s.in_app_surface ? `In-app surface: ${s.in_app_surface}` : "No in-app surface"}
                      >
                        {s.label} <span className="text-slate-500">· {s.group}</span>
                        {s.in_app_surface ? <span className="text-emerald-300"> · inside</span> : null}
                      </span>
                    ))}
                </div>
              </Card>

              <Card
                title={`Provider key slots (${num(systems.provider_key_slots?.slot_count)})`}
                sub="Present/missing only — values stay in Vercel env and are never shown"
              >
                {isUnavailable(systems.provider_key_slots) ? (
                  <p className="text-sm text-amber-200">Unavailable ({systems.provider_key_slots.error}).</p>
                ) : (
                  <ul className="divide-y divide-white/5">
                    {(systems.provider_key_slots?.slots ?? [])
                      .filter(
                        (s: any) =>
                          !q ||
                          `${s.provider} ${s.display_name} ${s.category} ${s.state}`.toLowerCase().includes(q)
                      )
                      .map((s: any) => (
                        <li key={s.provider} className="py-2">
                          <p className="text-sm">
                            <span className="font-semibold text-white">{s.display_name}</span>{" "}
                            <span className="text-xs text-slate-500">
                              {s.provider} · {s.category}
                            </span>{" "}
                            <span
                              className={`badge ${
                                s.state === "present"
                                  ? "badge-green"
                                  : s.state === "partial"
                                    ? "badge-amber"
                                    : "badge-red"
                              }`}
                            >
                              {s.state}
                            </span>
                          </p>
                          {s.env_vars?.length > 0 && (
                            <p className="mt-1 flex flex-wrap gap-1">
                              {s.env_vars.map((e: any) => (
                                <span
                                  key={e.name}
                                  className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                                    e.present
                                      ? "bg-emerald-500/15 text-emerald-200"
                                      : "bg-white/5 text-slate-500"
                                  }`}
                                >
                                  {e.name}: {e.present ? "present" : "missing"}
                                </span>
                              ))}
                            </p>
                          )}
                        </li>
                      ))}
                  </ul>
                )}
              </Card>

              <Card title="System pages">
                <LinkGrid
                  links={OWNER_LINKS.filter((l) =>
                    ["/owner/brain-core", "/owner/workforce", "/owner/keyforge", "/owner/provider-keys", "/owner/storage", "/owner/ai-network", "/owner/command-center", "/owner/agents", "/owner/builder-team", "/owner/free-ai"].includes(l.href)
                  )}
                />
              </Card>
            </>
          )}
        </div>
      )}

      {data && tab === "people" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Users total" value={num(people.users?.total)} sub={`${num(people.users?.owners)} owner · ${num(people.users?.inactive)} inactive`} />
            <Stat label="Signups (7 days)" value={num(people.users?.signups_last_7d)} />
            <Stat label="Moderation waiting" value={num(moderationPending)} sub="Open + pending reports" />
            <Stat label="Approvals waiting" value={num(approvalsPending)} sub="Decide on the Approvals page — approving there executes within hard bounds" />
          </div>

          <Card title="Recent users" sub={people.users?.note}>
            {isUnavailable(people.users) ? (
              <p className="text-sm text-amber-200">Unavailable ({people.users.error}).</p>
            ) : (
              <ul className="divide-y divide-white/5">
                {(people.users?.recent ?? []).map((u: any) => (
                  <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold text-white">
                        {u.name || u.email}{" "}
                        <span className={`badge ${u.is_active ? "badge-green" : "badge-red"}`}>
                          {u.is_active ? "active" : "inactive"}
                        </span>
                        {u.role === "owner" && <span className="badge badge-violet ml-1">owner</span>}
                      </p>
                      <p className="break-words text-xs text-slate-500">
                        {u.email} · joined {when(u.created_at)}
                        {u.trial_ends_at ? ` · trial ends ${when(u.trial_ends_at)}` : ""}
                      </p>
                    </div>
                    {u.role !== "owner" &&
                      (confirmKey === `user-${u.id}` ? (
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-amber-200">
                            {u.is_active ? "Deactivate" : "Reactivate"} {u.email}?
                          </span>
                          <button
                            className="btn-primary btn-sm disabled:opacity-50"
                            disabled={busy === `user-${u.id}`}
                            onClick={() =>
                              void run(
                                `user-${u.id}`,
                                () => godPatch(`owner/users/${u.id}`, { is_active: !u.is_active }, true),
                                `${u.email} is now ${u.is_active ? "inactive" : "active"}.`
                              )
                            }
                          >
                            Confirm
                          </button>
                          <button className="btn-ghost btn-sm" onClick={() => setConfirmKey(null)}>Cancel</button>
                        </div>
                      ) : (
                        <button className="btn-ghost btn-sm" onClick={() => setConfirmKey(`user-${u.id}`)}>
                          {u.is_active ? "Deactivate…" : "Reactivate…"}
                        </button>
                      ))}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-slate-500">
              Full user management (roles, search) on{" "}
              <Link className="underline" href="/owner/users">Users</Link>. Credit balances are
              not adjustable from this panel — the user endpoint has no credit field.
            </p>
          </Card>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card title={`Moderation (${num(moderationPending)} waiting)`}>
              {isUnavailable(control.moderation) ? (
                <p className="text-sm text-amber-200">Unavailable ({control.moderation.error}).</p>
              ) : (
                <>
                  <Rows
                    rows={Object.entries(control.moderation?.by_status ?? {}).map(
                      ([k, v]: [string, any]) => [k, num(v)]
                    )}
                  />
                  {(control.moderation?.recent_open ?? []).length > 0 && (
                    <ul className="mt-3 space-y-2">
                      {control.moderation.recent_open.map((r: any) => (
                        <li key={r.id} className="rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-sm">
                          <span className="font-semibold text-white">{r.target_type}</span>{" "}
                          <span className="text-slate-300">{r.reason}</span>
                          <span className="block text-xs text-slate-500">
                            {r.status}
                            {r.severity ? ` · ${r.severity}` : ""} · {when(r.created_at)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
              <Link className="btn-ghost btn-sm mt-4 inline-block" href="/owner/moderation">
                Open moderation queue
              </Link>
            </Card>

            <Card title={`Approvals & workforce (${num(approvalsPending)} waiting)`} sub={control.approvals?.note}>
              {isUnavailable(control.approvals) ? (
                <p className="text-sm text-amber-200">Unavailable ({control.approvals.error}).</p>
              ) : (
                <>
                  <Rows
                    rows={Object.entries(control.approvals?.by_status ?? {}).map(
                      ([k, v]: [string, any]) => [k, num(v)]
                    )}
                  />
                  {(control.approvals?.recent_pending ?? []).length > 0 && (
                    <ul className="mt-3 space-y-2">
                      {control.approvals.recent_pending.map((a: any) => (
                        <li key={a.id} className="rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-sm">
                          <span className="font-semibold text-white">{a.title}</span>
                          <span className="block text-xs text-slate-500">
                            {a.kind}
                            {a.risk ? ` · risk ${a.risk}` : ""}
                            {a.requested_by ? ` · by ${a.requested_by}` : ""} · {when(a.created_at)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                <Link className="btn-primary btn-sm" href="/owner/approvals">Open approvals</Link>
                <Link className="btn-ghost btn-sm" href="/owner/workforce">Workforce</Link>
                <Link className="btn-ghost btn-sm" href="/owner/agents">Agents</Link>
              </div>
            </Card>
          </div>

          <Card title="Support">
            {isUnavailable(control.support) ? (
              <p className="text-sm text-amber-200">Unavailable ({control.support.error}).</p>
            ) : control.support?.status === "not_connected" ? (
              <p className="text-sm text-slate-300">Not connected — {control.support.note}</p>
            ) : (
              <>
                <Rows
                  rows={[
                    ...Object.entries(control.support?.by_status ?? {}).map(
                      ([k, v]: [string, any]) => [`tickets · ${k}`, num(v)] as [string, string]
                    ),
                    ["open tickets", num(control.support?.open_count)],
                    ...(control.support?.deletion_requests_pending != null
                      ? [["deletion requests waiting", num(control.support.deletion_requests_pending)] as [string, string]]
                      : []),
                  ]}
                />
                <p className="mt-3 text-xs text-slate-500">
                  Feedback: not connected — {control.support?.feedback?.note}
                </p>
              </>
            )}
          </Card>
        </div>
      )}

      {!data && !loading && (
        <Card title="Every owner page" sub="The aggregate didn't load, but every owner page is still reachable">
          <LinkGrid links={filteredLinks} />
        </Card>
      )}
    </div>
  );
}
