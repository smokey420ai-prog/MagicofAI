"use client";

/** Creator commission dashboard: 90% creator / 10% Magic of AI Multiverse.
 * Browsing is free; publish/monetize costs 1 credit (owner free);
 * checkout itself costs no credits. External revenue cannot be
 * auto-taken — report it here and pay the 10% due via checkout. */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { godGet, godPost } from "@/lib/god";

interface Creation {
  id: string; kind: string; name: string; url: string; status: string;
  monetization_status: string; owner_exempt: boolean;
  commission_percent: number; creator_percent: number;
  connected_account_id?: string;
}
interface LedgerEntry {
  id: string; creation_name: string; source: string; status: string;
  period?: string; gross_cents: number; commission_cents: number;
  stripe_fee_cents: number; tax_cents: number; creator_net_cents: number;
  payout_status?: string; created_at: string;
}
interface Dashboard {
  terms_accepted: boolean; owner_exempt: boolean;
  commission_percent: number; creator_percent: number;
  creations: Creation[]; ledger: LedgerEntry[];
  totals: Record<string, number>;
  connect: { stripe_connect_configured: boolean; note: string; james_steps: string[] };
  flow: string;
  owner?: { totals: Record<string, number>; creations_total: number;
            creators: { creator_email: string; creations: number;
                        totals: Record<string, number> }[]; note: string };
}

const money = (cents: number) => `$${((cents || 0) / 100).toFixed(2)}`;

export default function CreatorCommissionClient() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [kind, setKind] = useState("app");
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [accept, setAccept] = useState(false);
  const [report, setReport] = useState<Record<string, { gross: string; period: string }>>({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await godGet<Dashboard>("creator-commission/dashboard", true);
    if (r.live && r.data) setData(r.data);
    else setError(r.error || "Sign in to see your creator commission dashboard.");
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function act(fn: () => Promise<{ live: boolean; data?: unknown; error?: string | null }>,
                     ok: string) {
    setBusy(true); setError(""); setNotice("");
    const r = await fn();
    setBusy(false);
    if (r.live) { setNotice(ok); await load(); }
    else setError(r.error || "That did not go through — nothing was charged or recorded.");
    return r;
  }

  async function register() {
    if (!name.trim()) { setError("Name your app/website first."); return; }
    const r = await act(() => godPost("creator-commission/creations",
      { kind, name: name.trim(), url: url.trim(), accept_terms: accept }, true),
      "Registered as draft. Publish/monetize below when ready (1 credit, owner free).");
    if (r.live) { setName(""); setUrl(""); }
  }

  async function publish(c: Creation) {
    await act(() => godPost(`creator-commission/creations/${c.id}/publish`,
      { monetize: true, accept_terms: accept }, true),
      accept || data?.terms_accepted || data?.owner_exempt
        ? `“${c.name}” is published/monetized — 90% you / 10% Magic of AI Multiverse.`
        : "Accept the terms first.");
  }

  async function reportExternal(c: Creation) {
    const v = report[c.id] || { gross: "", period: "" };
    const grossCents = Math.round(parseFloat(v.gross || "0") * 100);
    if (!grossCents || !v.period.trim()) {
      setError("Enter the external revenue amount and period (e.g. 2026-12).");
      return;
    }
    await act(() => godPost(`creator-commission/creations/${c.id}/external-revenue`,
      { gross_cents: grossCents, period: v.period.trim() }, true),
      "External revenue reported — 10% due is in your ledger below. Pay it via commission checkout.");
  }

  async function payDue(entry: LedgerEntry) {
    const r = await godPost<{ checkout_url?: string; already_paid?: boolean }>(
      `creator-commission/external-revenue/${entry.id}/checkout`, {}, true);
    if (r.live && r.data?.checkout_url) window.location.href = r.data.checkout_url;
    else if (r.live && r.data?.already_paid) { setNotice("Already paid."); await load(); }
    else setError(r.error || "Commission checkout could not start — due amount stays recorded.");
  }

  if (!data) return <p className="text-sm text-slate-300">{error || "Loading creator dashboard…"}</p>;
  const t = data.totals;
  return (
    <div className="space-y-5">
      <section className="galaxy-panel p-5">
        <h2 className="font-bold text-white">
          💸 Creator split: {data.creator_percent}% you / {data.commission_percent}% Magic of AI Multiverse
        </h2>
        <p className="mt-1 text-sm text-slate-300">{data.flow}</p>
        <p className="mt-2 text-xs text-slate-400">
          {data.connect.note}{" "}
          <Link className="text-violet-300 underline" href="/legal/creator-commission">
            Read the Creator Commission Terms</Link>
          {data.owner_exempt ? " · Owner exempt: your apps/sites are 100% yours." :
            data.terms_accepted ? " · Terms accepted ✓" : " · Terms not accepted yet — accept before monetizing."}
        </p>
        {notice && <p className="mt-2 rounded-lg border border-emerald-400/30 bg-emerald-500/10 p-2 text-xs text-emerald-100">{notice}</p>}
        {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
        <div className="mt-3 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
          {[["Gross", t.gross_cents], ["10% commission", t.commission_cents],
            ["Your net", t.creator_net_cents], ["Commission due", t.commission_due_cents]
          ].map(([label, v]) => (
            <div key={String(label)} className="rounded-xl border border-white/10 bg-black/30 p-3">
              <p className="text-lg font-bold text-white">{money(Number(v))}</p>
              <p className="text-[11px] text-slate-400">{label}</p>
            </div>))}
        </div>
      </section>

      <section className="galaxy-panel p-5">
        <h2 className="font-bold text-white">Register an app/website you made here</h2>
        <p className="mt-0.5 text-xs text-slate-400">
          Registration is a draft record. Publishing/monetizing costs 1 credit
          (owner free) and requires accepting the 10% terms — existing work is
          never retroactively bound.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <select className="input" value={kind} aria-label="Creation kind"
            onChange={(e) => setKind(e.target.value)}>
            <option value="app">App</option><option value="website">Website</option>
          </select>
          <input className="input min-w-[200px] flex-1" value={name}
            placeholder="App/website name" aria-label="App or website name"
            onChange={(e) => setName(e.target.value)} />
          <input className="input min-w-[200px] flex-1" value={url}
            placeholder="URL (optional)" aria-label="Creation URL"
            onChange={(e) => setUrl(e.target.value)} />
          <button className="btn-primary btn-sm" disabled={busy} onClick={() => void register()}>
            Register creation
          </button>
        </div>
        {!data.owner_exempt && (
          <label className="mt-3 flex items-start gap-2 text-xs text-slate-300">
            <input type="checkbox" checked={accept}
              onChange={(e) => setAccept(e.target.checked)} />
            <span>
              I accept the <Link className="underline" href="/legal/creator-commission">
              Creator Commission Terms</Link>: Magic of AI Multiverse receives 10% of revenue
              from apps/websites I publish/monetize through Magic of AI Multiverse; I keep 90%
              before Stripe fees/tax (shown separately). External revenue I collect
              myself must be reported here and the 10% paid via commission checkout.
            </span>
          </label>
        )}
      </section>

      <section className="galaxy-panel p-5">
        <h2 className="font-bold text-white">Your apps & websites</h2>
        {data.creations.length === 0 &&
          <p className="mt-2 text-sm text-slate-400">None registered yet — make one in the App Builder/makers, then register it here.</p>}
        <ul className="mt-3 space-y-3">
          {data.creations.map((c) => (
            <li key={c.id} className="rounded-xl border border-white/10 bg-black/30 p-3">
              <p className="font-semibold text-white">{c.kind === "app" ? "📱" : "🌐"} {c.name}
                <span className="ml-2 text-xs font-normal text-slate-400">
                  {c.status} · {c.monetization_status} · {c.creator_percent}% you / {c.commission_percent}% Magic of AI Multiverse
                </span></p>
              {c.url && <p className="text-xs text-slate-500">{c.url}</p>}
              <div className="mt-2 flex flex-wrap items-end gap-2">
                {c.monetization_status === "not_monetized" && (
                  <button className="btn-primary btn-sm" disabled={busy}
                    onClick={() => void publish(c)}>
                    Publish & monetize · 1 credit
                  </button>)}
                {c.monetization_status === "monetized" && (
                  <>
                    <label className="text-xs text-slate-400">External revenue $
                      <input className="input ml-1 w-28" inputMode="decimal" placeholder="100.00"
                        aria-label={`External revenue for ${c.name}`}
                        value={report[c.id]?.gross || ""}
                        onChange={(e) => setReport({ ...report, [c.id]: { gross: e.target.value, period: report[c.id]?.period || "" } })} />
                    </label>
                    <label className="text-xs text-slate-400">Period
                      <input className="input ml-1 w-28" placeholder="2026-12"
                        aria-label={`Revenue period for ${c.name}`}
                        value={report[c.id]?.period || ""}
                        onChange={(e) => setReport({ ...report, [c.id]: { gross: report[c.id]?.gross || "", period: e.target.value } })} />
                    </label>
                    <button className="btn-ghost btn-sm" disabled={busy}
                      onClick={() => void reportExternal(c)}>
                      Report external revenue (10% due)
                    </button>
                  </>)}
              </div>
            </li>))}
        </ul>
      </section>

      <section className="galaxy-panel p-5">
        <h2 className="font-bold text-white">Commission ledger</h2>
        <p className="mt-0.5 text-xs text-slate-400">
          Gross, 10% commission, Stripe fees and tax are always separate lines.
          Creator net = 90% of gross minus Stripe fees.
        </p>
        {data.ledger.length === 0 &&
          <p className="mt-2 text-sm text-slate-400">No sales or reports yet.</p>}
        <ul className="mt-3 space-y-2 text-sm">
          {data.ledger.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/30 p-3">
              <span className="text-slate-200">
                {e.creation_name} · {e.source === "external_report" ? `external ${e.period || ""}` : "Magic checkout"}
                <span className="block text-xs text-slate-400">
                  Gross {money(e.gross_cents)} · commission {money(e.commission_cents)} ·
                  Stripe fee {money(e.stripe_fee_cents)} · tax {money(e.tax_cents)} ·
                  your net {money(e.creator_net_cents)} · {e.status}
                  {e.payout_status ? ` · payout: ${e.payout_status.replaceAll("_", " ")}` : ""}
                </span>
              </span>
              {e.source === "external_report" && e.status === "due" && (
                <button className="btn-primary btn-sm" onClick={() => void payDue(e)}>
                  Pay {money(e.commission_cents)} commission
                </button>)}
            </li>))}
        </ul>
      </section>

      {data.owner && (
        <section className="galaxy-panel p-5">
          <h2 className="font-bold text-white">👑 Owner commission totals (only you see this)</h2>
          <p className="mt-1 text-sm text-slate-300">
            {data.owner.creations_total} registered creations · commission earned{" "}
            {money(data.owner.totals.commission_cents)} · collected{" "}
            {money(data.owner.totals.commission_collected_cents)} · due{" "}
            {money(data.owner.totals.commission_due_cents)} · creator payable{" "}
            {money(data.owner.totals.creator_payable_cents)}
          </p>
          <p className="mt-1 text-xs text-slate-400">{data.owner.note}</p>
          {!data.connect.stripe_connect_configured && (
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs text-slate-300">
              {data.connect.james_steps.map((s) => <li key={s}>{s}</li>)}
            </ol>)}
          <ul className="mt-3 space-y-1 text-sm text-slate-300">
            {data.owner.creators.map((c) => (
              <li key={c.creator_email || ""}>
                {c.creator_email}: {c.creations} creations · gross {money(c.totals.gross_cents)} ·
                commission {money(c.totals.commission_cents)} · due {money(c.totals.commission_due_cents)}
              </li>))}
          </ul>
        </section>
      )}
    </div>
  );
}
