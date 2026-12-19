"use client";

import { useCallback, useEffect, useState } from "react";
import Card from "@/components/Card";
import DataTable from "@/components/DataTable";
import { godGet, godPost } from "@/lib/god";
import type {
  BrainWithdrawal,
  DebitCardStatus,
  WithdrawalDestinationType,
} from "@/lib/brain";

const dollars = (cents: number | null | undefined) =>
  cents == null ? "—" : `$${(cents / 100).toFixed(2)}`;

/** Stripe's US Instant Payout fee (verified from Stripe's own support
 *  article, Dec 10, 2026): 1.5% of the payout, min $0.50. Display
 *  estimate only — the fee Stripe actually charges comes back with
 *  the payout and is shown in the history. */
const estimateFeeCents = (amountCents: number) =>
  Math.max(50, Math.round(amountCents * 0.015));

const BLOCKER_TEXT: Record<string, string> = {
  no_stripe_keys:
    "No Stripe keys are configured — withdrawals can only queue. Live keys are needed for real payouts (test keys work for test-mode verification only).",
  stripe_unreachable:
    "Stripe could not be reached — check the connection and try again.",
  payouts_not_enabled:
    "Payouts are not enabled on this Stripe account — finish activation in the Stripe Dashboard.",
  no_debit_card_on_file:
    "No debit card is on file in Stripe. Add your debit card in the Stripe Dashboard before a debit-card withdrawal can execute.",
  no_instant_eligible_card:
    "A card is on file, but none of them is Instant eligible. Add an eligible Visa or Mastercard debit card (prepaid cards are not supported in the US).",
  cards_unreachable:
    "Stripe's card list could not be read — try again.",
  insufficient_stripe_balance:
    "Your Stripe balance is lower than this withdrawal. The app ledger and the Stripe balance are different numbers — only the Stripe balance can actually leave.",
  zero_balance:
    "The Stripe available balance is $0.00, so there is nothing to pay out yet.",
  balance_below_fee_minimum:
    "The Stripe available balance does not cover the Instant Payout fee (min $0.50), so there is nothing to pay out yet.",
  stripe_rejected_payout:
    "Stripe refused the payout — nothing was sent. A new account that isn't Instant-Payout eligible yet is the usual cause.",
};

const ROUTE_LABEL: Record<string, string> = {
  instant_payout_manual: "Instant · manual",
  stripe_business_settlement: "Stripe business · settlement",
  external_manual: "External · manual (historical)",
};

const STATUS_BADGE: Record<string, string> = {
  queued: "badge-amber",
  approved: "badge-violet",
  submitted: "badge-blue",
  paid: "badge-green",
  failed: "badge-red",
  completed: "badge-green",
};

export default function WithdrawalsPage() {
  const [status, setStatus] = useState<DebitCardStatus | null>(null);
  const [history, setHistory] = useState<BrainWithdrawal[]>([]);
  const [loading, setLoading] = useState(true);
  const [backendDown, setBackendDown] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [dest, setDest] = useState<WithdrawalDestinationType>("debit_card");
  const [amount, setAmount] = useState("");
  const [pending, setPending] = useState<BrainWithdrawal | null>(null);
  const [outcome, setOutcome] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [passkey, setPasskey] = useState("");

  const load = useCallback(async () => {
    const s = await godGet<DebitCardStatus>("v1/brain/withdrawals/debit-card", true);
    const h = await godGet<{ withdrawals: BrainWithdrawal[] }>("v1/brain/withdrawals", true);
    if (!s.live || !h.live) {
      setBackendDown(true);
      setLoading(false);
      return;
    }
    setBackendDown(false);
    setStatus(s.data);
    setHistory(h.data?.withdrawals ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const amountCents = Math.round((parseFloat(amount) || 0) * 100);
  const localAvailable = status?.local_available_cents ?? 0;
  const overLocal = amountCents > 0 && amountCents > localAvailable;
  const isDebit = dest === "debit_card";
  const feeCents = isDebit ? estimateFeeCents(amountCents) : 0;

  const request = async () => {
    if (!amountCents || amountCents <= 0 || overLocal) return;
    setBusy(true);
    setError(null);
    setOutcome(null);
    const r = await godPost<BrainWithdrawal>("v1/brain/withdrawals", {
      amount_cents: amountCents,
      destination_type: dest,
    }, true);
    setBusy(false);
    if (!r.live || !r.data) {
      setError(r.error ?? "Request failed — the backend did not answer.");
      return;
    }
    setPending(r.data);
    setAmount("");
    await load();
  };

  const approve = async (id: string) => {
    setBusy(true);
    setError(null);
    const r = await godPost<BrainWithdrawal & { reason?: string | null; note?: string | null }>(
      `v1/brain/withdrawals/${id}/approve`, { passkey }, true
    );
    setBusy(false);
    if (!r.live || !r.data) {
      setError(r.error ?? "Approval failed — the backend did not answer.");
      return;
    }
    const d = r.data;
    if (d.status === "paid") {
      setOutcome(`Paid — ${dollars(d.amount_cents)} is on its way to the debit card (Stripe payout ${d.stripe_payout_id ?? ""}). Funds typically arrive within 30 minutes.`);
    } else if (d.status === "submitted") {
      setOutcome(`Submitted to Stripe (${d.stripe_payout_id ?? ""}) — use Refresh on the row below to follow it to paid.`);
    } else if (d.status === "failed") {
      setOutcome(`Failed — ${d.failure_reason ?? d.reason ?? "Stripe refused the payout"}. No money moved.`);
    } else if (d.status === "approved") {
      setOutcome(`Approved, but not executed yet: ${d.reason ?? "setup incomplete"}. ${d.note ?? "Fix the setup in the Stripe Dashboard, then approve again to retry."}`);
    } else {
      setOutcome(`Status: ${d.status}. ${d.note ?? ""}`);
    }
    setPending(null);
    await load();
  };

  const refresh = async (id: string) => {
    setBusy(true);
    const r = await godPost<BrainWithdrawal & { stripe_status?: string | null }>(
      `v1/brain/withdrawals/${id}/refresh`, {}, true
    );
    setBusy(false);
    if (r.live && r.data) {
      setOutcome(`Refreshed — status is now ${r.data.status}${r.data.stripe_status ? ` (Stripe: ${r.data.stripe_status})` : ""}.`);
      await load();
    } else {
      setError(r.error ?? "Refresh failed.");
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <h1 className="page-title">Withdrawals</h1>
        <p className="page-sub">Loading live withdrawal data…</p>
      </div>
    );
  }

  if (backendDown) {
    return (
      <div className="space-y-6">
        <h1 className="page-title">Withdrawals</h1>
        <p className="page-sub">Debit-card payouts via Stripe Instant Payouts</p>
        <Card title="Backend not connected" sub="Live data unavailable">
          <p className="text-sm text-slate-400">
            The API is not answering right now, so no live balances or withdrawal history can be
            shown. Nothing here is demo data — start the API and reload this page.
          </p>
        </Card>
      </div>
    );
  }

  const blockers = status?.blockers ?? [];
  const mode = status?.mode ?? "unconfigured";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Withdrawals</h1>
        <p className="page-sub">
          Move earnings onto your debit card · Stripe Instant Payouts · every withdrawal needs your
          explicit approval
        </p>
      </div>

      {error && (
        <p className="rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-200">{error}</p>
      )}
      {outcome && (
        <p className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-3 text-sm text-emerald-200">{outcome}</p>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card
          title="Available balance"
          sub={mode === "live" ? "Live Stripe mode" : mode === "test" ? "Test mode — no real money moves" : "Stripe not configured"}
        >
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-400">Available in the app ledger</dt>
              <dd className="font-semibold text-white">{dollars(status?.local_available_cents)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Available in Stripe</dt>
              <dd className="font-semibold text-white">{dollars(status?.stripe_available_cents)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Available for Instant Payout</dt>
              <dd className="font-semibold text-white">{dollars(status?.stripe_instant_available_cents)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Payouts enabled on Stripe</dt>
              <dd className="font-semibold text-white">
                {status?.payouts_enabled == null ? "—" : status.payouts_enabled ? "Yes" : "No"}
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-slate-500">
            The app ledger and the Stripe balance are different numbers. A withdrawal is validated
            against the app ledger when you request it, and against the Stripe balance when it
            executes — only the Stripe balance can actually leave.
          </p>
          {status?.fee_note && <p className="mt-2 text-xs text-slate-500">{status.fee_note}</p>}
        </Card>

        <Card title="Debit cards on file" sub="From your Stripe account — last 4 only">
          {status?.cards?.length ? (
            <ul className="space-y-3">
              {status.cards.map((c) => (
                <li key={c.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/5 text-lg">💳</span>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-white">
                      {c.brand ?? "Card"} •••• {c.last4 ?? "????"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {c.instant_eligible ? "Instant eligible" : "Not Instant eligible"}
                      {c.status ? ` · ${c.status}` : ""}
                    </p>
                  </div>
                  {c.instant_eligible && <span className="badge badge-green">Instant</span>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-400">No debit card on file in Stripe yet.</p>
          )}
          <p className="mt-3 text-xs text-slate-500">
            {status?.setup?.add_card_steps ?? ""}
          </p>
          {status?.setup?.add_card_url && (
            <a className="btn-ghost btn-sm mt-3 inline-block" href={status.setup.add_card_url} target="_blank" rel="noreferrer">
              Open Stripe Payout settings →
            </a>
          )}
        </Card>
      </div>

      {blockers.length > 0 && (
        <Card title="Setup needed before a debit-card payout can execute" sub="Nothing is blocked from queuing — only from executing">
          <ul className="space-y-2 text-sm text-amber-200">
            {blockers.map((b) => (
              <li key={b}>• {BLOCKER_TEXT[b] ?? b}</li>
            ))}
          </ul>
          {status?.eligibility_note && <p className="mt-3 text-xs text-slate-500">{status.eligibility_note}</p>}
          {status?.setup?.live_keys_note && mode !== "live" && (
            <p className="mt-2 text-xs text-slate-500">{status.setup.live_keys_note}</p>
          )}
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Request withdrawal" sub={`Available in app ledger: ${dollars(localAvailable)}`}>
          <div className="space-y-4">
            <div>
              <label className="label" htmlFor="dest">Destination</label>
              <select id="dest" className="input" value={dest} onChange={(e) => setDest(e.target.value as WithdrawalDestinationType)}>
                <option value="debit_card">Debit card — Stripe Instant Payout (typically within 30 min)</option>
                <option value="stripe_business">Stripe business account — daily settlement (business debit card ••••8365 spends from it)</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="amt">Amount (USD)</label>
              <input
                id="amt"
                type="number"
                min="1"
                step="0.01"
                className="input"
                placeholder="25.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              {overLocal && (
                <p className="mt-1 text-xs text-red-300">
                  Only {dollars(localAvailable)} is available to withdraw in the app ledger.
                </p>
              )}
              {isDebit && amountCents > 0 && !overLocal && (
                <p className="mt-1 text-xs text-slate-500">
                  Stripe Instant Payout fee ≈ {dollars(feeCents)} (1.5% US, min $0.50) — taken from
                  your Stripe balance; you receive the full {dollars(amountCents)}.
                </p>
              )}
            </div>
            <button
              onClick={() => void request()}
              disabled={busy || !amountCents || amountCents <= 0 || overLocal}
              className="btn-primary disabled:opacity-50"
            >
              Request withdrawal
            </button>
            <p className="text-xs text-slate-500">
              Requesting only queues the withdrawal. Nothing moves until you approve this specific
              withdrawal in the confirmation below.
            </p>
          </div>
        </Card>

        <Card title="Confirm & approve" sub="This specific manual withdrawal — never automatic">
          {!pending ? (
            <p className="text-sm text-slate-400">
              No withdrawal waiting for approval. Request one on the left — it will appear here for
              your explicit approval before anything executes.
            </p>
          ) : (
            <div className="space-y-4">
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-400">Amount</dt>
                  <dd className="font-semibold text-white">{dollars(pending.amount_cents)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Destination</dt>
                  <dd className="font-semibold text-white">{pending.destination_type}</dd>
                </div>
                {pending.destination_type === "debit_card" && (
                  <div className="flex justify-between">
                    <dt className="text-slate-400">Stripe fee (est.)</dt>
                    <dd className="font-semibold text-white">{dollars(estimateFeeCents(pending.amount_cents))}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-slate-400">Status</dt>
                  <dd className="font-semibold text-white">{pending.status}</dd>
                </div>
              </dl>
              <label className="block text-sm">
                <span className="text-slate-400">Withdrawal passkey (required to approve)</span>
                <input type="password" inputMode="numeric" autoComplete="off" value={passkey}
                  onChange={(e) => setPasskey(e.target.value)} placeholder="Enter your passkey"
                  className="input mt-1 w-full" />
              </label>
              <button onClick={() => void approve(pending.id)} disabled={busy || !passkey} className="btn-primary disabled:opacity-50">
                Approve &amp; send {dollars(pending.amount_cents)}
              </button>
              <p className="text-xs text-slate-500">Wrong passkey = no approval, no money moves. Attempts are logged; 5 wrong tries locks approval for 15 minutes.</p>
              <p className="text-xs text-slate-500">
                {pending.destination_type === "debit_card"
                  ? "Approving executes a real Stripe Instant Payout to your debit card. This cannot be undone once Stripe accepts it."
                  : "Approving records this withdrawal against the Stripe business account — earnings settle there daily and your business debit card ••••8365 spends from it."}
              </p>
            </div>
          )}
        </Card>
      </div>

      <Card title="History" sub="Every withdrawal, live status — refresh a submitted one to follow it">
        <DataTable
          columns={[
            { key: "id", label: "ID", render: (r) => <code className="text-xs text-slate-400">{r.id.slice(0, 8)}…</code> },
            { key: "created_at", label: "Date", render: (r) => (r.created_at ? r.created_at.slice(0, 10) : "—") },
            { key: "destination_label", label: "Destination", render: (r) => r.destination_label ?? r.destination_type },
            { key: "route", label: "Route", render: (r) => ROUTE_LABEL[r.route ?? ""] ?? r.route ?? "—" },
            { key: "amount_cents", label: "Amount", className: "text-right", render: (r) => dollars(r.amount_cents) },
            { key: "fee_cents", label: "Stripe fee", className: "text-right", render: (r) => dollars(r.fee_cents) },
            { key: "status", label: "Status", render: (r) => <span className={`badge ${STATUS_BADGE[r.status] ?? "badge-amber"}`}>{r.status}</span> },
            { key: "stripe_payout_id", label: "Stripe payout", render: (r) => r.stripe_payout_id ? <code className="text-xs text-slate-400">{r.stripe_payout_id}</code> : "—" },
            { key: "failure_reason", label: "Failure", render: (r) => r.failure_reason ? <span className="text-xs text-red-300">{r.failure_reason.slice(0, 80)}</span> : "—" },
            { key: "actions", label: "", render: (r) => r.status === "submitted" ? (
              <button className="btn-ghost btn-sm" disabled={busy} onClick={() => void refresh(r.id)}>Refresh</button>
            ) : r.status === "approved" ? (
              <button className="btn-ghost btn-sm" disabled={busy} onClick={() => void approve(r.id)}>Retry</button>
            ) : null },
          ]}
          rows={history}
          rowKey={(r) => r.id}
        />
        {history.length === 0 && (
          <p className="mt-3 text-sm text-slate-400">No withdrawals yet — request your first one above.</p>
        )}
      </Card>
    </div>
  );
}
