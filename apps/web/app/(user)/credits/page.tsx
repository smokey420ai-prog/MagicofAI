"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import { buyCredits, getCredits, type CreditsStatus } from "@/lib/api";

/** Buy Credits — in-app purchase, no Stripe dashboard visits.
 *  Monthly subscription credits + 7-day trial (15,000, same as Universe $70)
 *  + purchasable packs. Credits grant only on verified payment.
 *  All sales final (no-refunds policy). Owner unlimited. */
export default function CreditsPage() {
  const [st, setSt] = useState<CreditsStatus | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { getCredits().then(setSt); }, []);

  const buy = async (credits: number) => {
    setBusy(credits); setError(null);
    const res = await buyCredits(credits);
    if (res?.checkout_url) { window.location.href = res.checkout_url; return; }
    setBusy(null);
    setError("Checkout could not start — nothing was charged and no credits were granted.");
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="hud-chip">🪙 Credits</p>
        <h1 className="page-title mt-2">Buy Credits</h1>
        <p className="page-sub">
          Every subscription includes credits every month (everything you do costs credits; owner James always free) — Starter 500 ·
          Creator 1,500 · Pro 4,000 · Studio 10,000 · Universe 15,000 · Multiverse 30,000.
          Ten packs from 500/$3 to 200,000/$300. The 7-day free trial
          includes 15,000 credits, the same as Universe ($70). Need more this month?
          Buy a pack right here in the app.
        </p>
      </div>
      <Card>
        {st === null ? <p>Loading your credits…</p> : st.unlimited ? (
          <p className="text-lg">👑 Owner account — <strong>unlimited credits</strong>, free forever. You never need to buy credits.</p>
        ) : (
          <>
            <p className="text-lg">Your balance: <strong>{(st.balance ?? 0).toLocaleString()} credits</strong>
              {st.monthly_allowance ? <> · monthly allowance {st.monthly_allowance.toLocaleString()}</> : null}</p>
            <p className="mt-1 text-sm opacity-80">{st.note}</p>
            <p className="mt-1 text-sm opacity-80">Costs: launcher handoff 1 · Wonder Tool 1 · workflow plan 2 · text 1 · image maker 5 · music 10 · video 25 (base; higher tiers pay less, Multiverse 15%, owner free). Browsing is free.</p>
          </>
        )}
      </Card>
      {st?.tier === "locked" && (
        <p className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
          🔒 Account locked — your trial ended. <Link href="/subscription" className="font-semibold underline">Subscribe ($5–$100/mo)</Link> to
          unlock first; credit packs can be bought once your subscription is active. Your balance is kept.
        </p>
      )}
      {error && <p className="text-red-300">{error}</p>}
      {st && !st.unlimited && (
        <div className="grid gap-4 md:grid-cols-3">
          {st.packs.map((pack) => (
            <Card key={pack.credits}>
              <p className="text-2xl font-bold">{pack.credits.toLocaleString()} credits</p>
              <p className="mt-1 text-xl">${(pack.price_cents / 100).toFixed(0)}</p>
              <p className="mt-1 text-sm opacity-80">{pack.credits_per_dollar.toLocaleString()} credits per $1 — bigger packs, better value</p>
              <button className="btn-primary mt-4 w-full" disabled={busy === pack.credits || st.tier === "locked" || pack.checkout_available === false}
                onClick={() => buy(pack.credits)}>
                {pack.checkout_available === false ? "Activating — checkout opening soon" : busy === pack.credits ? "Opening checkout…" : "Buy in app"}
              </button>
              {pack.checkout_available === false && <p className="mt-1 text-xs opacity-70">This new pack is being activated in Stripe — no fake checkout, nothing charged.</p>}
            </Card>
          ))}
        </div>
      )}
      <p className="text-sm opacity-80">
        Pay with any card, Cash App Pay, Apple Pay, Google Pay, Link, Klarna, Affirm, Afterpay, Amazon Pay, bank payment (ACH) and more — every payment option Stripe offers for your location and purchase is shown at checkout. Prices shown exclude tax; sales tax/VAT is calculated at checkout based on your location and shown before you pay. All sales are final — no refunds on credit purchases or anything else
        paid in the app. See the <Link href="/legal/refunds" className="underline">No-Refunds Policy</Link>.
        Credits are added only after your payment is verified.
      </p>
      {st && st.history.length > 0 && (
        <Card>
          <h2 className="font-semibold">Recent credit activity</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {st.history.map((h, i) => (
              <li key={i}>{h.amount > 0 ? "+" : ""}{h.amount.toLocaleString()} · {h.note ?? h.kind}</li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
