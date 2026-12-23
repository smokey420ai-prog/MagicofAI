"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import {
  cancelMySubscription,
  changeMyPlan,
  createCheckout,
  getBillingPortal,
  getEntitlements,
  getMySubscription,
  getPlans,
  reactivateMySubscription,
  type MySubscription,
  type Plan,
} from "@/lib/api";
import { TIERS, TRIAL, tierLabel, type TierId } from "@/lib/tiers";

function demoTierFromCookie(): { tier: TierId; trialDaysLeft: number } {
  if (typeof document === "undefined") return { tier: "starter", trialDaysLeft: 0 };
  const match = document.cookie.match(/(?:^|; )acol_user=([^;]*)/);
  if (!match) return { tier: "starter", trialDaysLeft: 0 };
  try {
    const user = JSON.parse(decodeURIComponent(match[1])) as {
      role?: string;
      plan?: string;
      trialDaysLeft?: number;
    };
    if (user.role === "owner") return { tier: "owner", trialDaysLeft: 0 };
    if (user.plan === "trial") return { tier: "trial", trialDaysLeft: user.trialDaysLeft ?? 7 };
    if (user.plan === "creator" || user.plan === "pro" || user.plan === "studio" || user.plan === "universe" || user.plan === "multiverse") return { tier: user.plan, trialDaysLeft: 0 };
    if (user.plan === "free" || user.plan === "locked") return { tier: "locked", trialDaysLeft: 0 };
    return { tier: "starter", trialDaysLeft: 0 };
  } catch {
    return { tier: "starter", trialDaysLeft: 0 };
  }
}

export default function SubscriptionManager() {
  const [live, setLive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [tier, setTier] = useState<TierId>("starter");
  const [trialDaysLeft, setTrialDaysLeft] = useState(0);
  const [sub, setSub] = useState<MySubscription | null>(null);
  const [portalUrl, setPortalUrl] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [caps, setCaps] = useState<{ key: string; label: string; value: number | null }[]>([]);
  const [pickedPlan, setPickedPlan] = useState<string | null>(null);

  useEffect(() => {
    // Plan preselected on /pricing -> /register?plan=… -> here. Highlight
    // only: landing here never charges or switches anything by itself.
    const picked = new URLSearchParams(window.location.search).get("plan");
    if (picked && ["starter", "creator", "pro", "studio", "universe", "multiverse"].includes(picked)) {
      setPickedPlan(picked);
    }
    let cancelled = false;
    (async () => {
      const [ent, me, pl] = await Promise.all([
        getEntitlements(),
        getMySubscription(),
        getPlans(),
      ]);
      if (cancelled) return;
      if (ent) {
        setLive(true);
        setTier(ent.tier);
        setTrialDaysLeft(ent.trial_days_left ?? 0);
        setCaps(ent.caps ?? []);
      } else {
        const demo = demoTierFromCookie();
        setTier(demo.tier);
        setTrialDaysLeft(demo.trialDaysLeft);
      }
      if (me) setSub(me);
      if (pl) setPlans(pl);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const refresh = async () => {
    const [ent, me] = await Promise.all([getEntitlements(), getMySubscription()]);
    if (ent) {
      setLive(true);
      setTier(ent.tier);
      setTrialDaysLeft(ent.trial_days_left ?? 0);
      setCaps(ent.caps ?? []);
    }
    if (me) setSub(me);
  };

  const checkout = async (planId: string) => {
    setBusy(planId);
    setNotice(null);
    const session = await createCheckout(planId);
    setBusy(null);
    if (!session) {
      setNotice("Checkout could not be started — the backend did not answer. No charge was made.");
      return;
    }
    const url = session.checkout_url ?? session.url;
    if (!session.stub && url) {
      // Real Stripe Checkout (7-day trial, then the plan price).
      setNotice("Opening secure Stripe checkout…");
      window.location.href = url;
      return;
    }
    setNotice(
      "Checkout isn't available right now — no real charge was made and no payment method was collected. Please try again shortly."
    );
    await refresh();
  };

  const changePlan = async (planId: string) => {
    setBusy(planId);
    setNotice(null);
    const result = await changeMyPlan(planId);
    setBusy(null);
    if (!result) {
      setNotice("Plan change could not be completed — no charge was made. If you have no active subscription yet, use checkout to subscribe.");
      return;
    }
    setNotice(`Plan changed to ${tierLabel(planId)}. Your access updated right away.`);
    await refresh();
  };

  const reactivate = async () => {
    setBusy("reactivate");
    setNotice(null);
    const result = await reactivateMySubscription();
    setBusy(null);
    if (!result) {
      setNotice("Reactivation could not be completed — if your Stripe subscription already ended, subscribe again with checkout.");
      return;
    }
    setNotice("Subscription reactivated — it will renew as normal.");
    await refresh();
  };

  const cancel = async () => {
    setBusy("cancel");
    setNotice(null);
    const result = await cancelMySubscription();
    setBusy(null);
    if (!result) {
      setNotice("Cancel could not be completed — the backend did not answer. Nothing changed.");
      return;
    }
    setNotice(
      result.status === "canceled"
        ? "Subscription cancelled."
        : "Cancellation scheduled — you keep access until the end of the current period, then it stops renewing."
    );
    await refresh();
  };

  const openPortal = async () => {
    setBusy("portal");
    const portal = await getBillingPortal();
    setBusy(null);
    if (!portal) {
      setNotice("Billing portal is not available yet — complete a real Stripe checkout first, then manage billing here.");
      return;
    }
    if (portal.stub) {
      setNotice("The billing portal isn't available for this account yet — complete a Stripe checkout first, then manage billing here.");
      return;
    }
    const url = portal.url ?? portal.portal_url;
    if (url) window.open(url, "_blank", "noopener");
    else setNotice("The billing portal didn't return a link. Please try again shortly.");
  };

  const currentLabel = tierLabel(tier);
  const isTrial = tier === "trial";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="page-title">Subscription</h1>
        <p className="page-sub">Your plan, trial & billing — Starter $5 · Creator $10 · Pro $20 · Studio $50 · Universe $70 (all features) · Multiverse $100/mo (all features + most credits/lowest costs/highest caps) · cloud network, no device connected</p>
      </div>

      {!live && !loading && (
        <div className="rounded-xl border border-amber-400/30 bg-amber-400/[0.07] p-4">
          <p className="text-sm font-semibold text-amber-200">⚠️ Couldn&apos;t verify your subscription right now</p>
          <p className="mt-1 text-sm text-slate-300">
            The subscription service didn&apos;t answer, so the plan below is unverified and may be
            out of date. Checkout, cancel and the billing portal may be unavailable until the
            connection is restored — please try again shortly. No charge is made by retrying.
          </p>
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
          <p className="text-sm text-slate-200">{notice}</p>
        </div>
      )}

      <Card title="Current plan" sub={live ? "Verified by /subscriptions/entitlements" : "Unverified — subscription service unreachable"}>
        <p className="text-2xl font-bold text-white">{currentLabel}</p>
        {isTrial && (
          <p className="mt-2 text-sm text-amber-200">
            ⏳ Trial: {trialDaysLeft} day{trialDaysLeft === 1 ? "" : "s"} left of EVERYTHING (same as Universe $70).
            When it ends your account locks until you pick Starter ($5/mo), Creator ($10/mo), Pro ($20/mo), Studio ($50/mo), Universe ($70/mo — all features) or Multiverse ($100/mo — all features + most credits/lowest costs/highest caps).
          </p>
        )}
        {tier === "locked" && (
          <p className="mt-2 text-sm text-amber-200">
            🔒 Account locked — your 7-day trial ended. Pick a plan below to unlock
            everything immediately when payment succeeds.
          </p>
        )}
        {tier === "owner" && (
          <p className="mt-2 text-sm text-amber-200">
            👑 Owner account — everything free forever, uncapped, no trial and no payment method, ever.
          </p>
        )}
        {sub?.status && tier !== "owner" && (
          <p className="mt-2 text-sm text-slate-400">
            Status: {sub.status}
            {sub.auto_renew === false && sub.status !== "canceled"
              ? " · cancels at period end"
              : ""}
          </p>
        )}
        {sub?.current_period_end && (
          <p className="mt-1 text-sm text-slate-400">Current period ends: {sub.current_period_end}</p>
        )}
        <div className="mt-5 flex flex-wrap gap-3">
          <button onClick={openPortal} disabled={busy === "portal"} className="btn-ghost disabled:opacity-50">
            {busy === "portal" ? "Opening…" : "Billing portal"}
          </button>
          {tier !== "owner" && tier !== "trial" && sub?.status !== "canceled" && sub?.auto_renew !== false && (
            <button
              onClick={cancel}
              disabled={busy === "cancel"}
              className="btn-ghost disabled:opacity-50"
            >
              {busy === "cancel" ? "Cancelling…" : "Cancel plan"}
            </button>
          )}
          {tier !== "owner" && (sub?.status === "canceled" || sub?.auto_renew === false) && (
            <button
              onClick={reactivate}
              disabled={busy === "reactivate"}
              className="btn-primary disabled:opacity-50"
            >
              {busy === "reactivate" ? "Reactivating…" : "Reactivate plan"}
            </button>
          )}
          <Link href="/pricing" className="btn-ghost">Compare plans</Link>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Cancellation is clear and never intentionally difficult — you keep access until the period ends.
        </p>
      </Card>

      {caps.length > 0 && (
        <Card title="Your daily caps" sub="What your current plan includes, verified by the server">
          <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            {caps.map((c) => (
              <div key={c.key} className="flex items-baseline justify-between gap-3 border-b border-white/5 pb-1">
                <dt className="text-slate-400">{c.label}</dt>
                <dd className="font-semibold text-white">{c.value === null ? "Unlimited" : c.value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-slate-500">
            Free accounts get background presets, Phone Studio theme packs and
            1 AI background generation a day. Starter ($5/mo), Creator
            ($10/mo), Pro ($20/mo), Studio ($50/mo) and Universe ($70/mo — all features) and Multiverse ($100/mo — highest caps) raise every cap; the owner account is uncapped, free forever.
          </p>
        </Card>
      )}

      {pickedPlan && tier !== pickedPlan && tier !== "owner" && (
        <div className="rounded-xl border border-fuchsia-500/30 bg-fuchsia-500/10 p-4">
          <p className="text-sm text-fuchsia-100">
            You picked <b>{tierLabel(pickedPlan)}</b> — it&apos;s highlighted below. Confirm it with
            that plan&apos;s button; landing on this page doesn&apos;t charge or switch anything by
            itself. All sales final — no refunds.
          </p>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        {(["starter", "creator", "pro", "studio", "universe", "multiverse"] as const).map((id) => {
          const def = TIERS[id];
          const isCurrent = tier === id;
          const livePlan = plans?.find((p) => p.id === id || p.name?.toLowerCase().includes(id));
          return (
            <Card
              key={id}
              title={def.name}
              sub={`${def.priceLabel} · ${isCurrent ? "current plan" : "Stripe · cancel anytime"}`}
              className={pickedPlan === id ? "!border-fuchsia-400 shadow-glow" : id === "creator" ? "!border-fuchsia-500/40" : ""}
            >
              <p className="mb-3 space-y-1 text-xs text-slate-400">
                <span className="block"><b className="text-slate-200">Designs:</b> {def.ladder.designs}</span>
                <span className="block"><b className="text-slate-200">Features:</b> {def.ladder.features}</span>
                <span className="block"><b className="text-slate-200">Skills:</b> {def.ladder.skills}</span>
              </p>
              <ul className="space-y-2 text-sm text-slate-300">
                {def.features.slice(0, 6).map((f) => (
                  <li key={f} className="flex gap-2"><span className="text-fuchsia-300">✦</span> {f}</li>
                ))}
                <li className="text-xs text-slate-500">…and more — see /pricing for the full split.</li>
              </ul>
              <button
                onClick={() =>
                  ["starter", "creator", "pro", "studio", "universe", "multiverse"].includes(tier)
                    ? void changePlan(livePlan?.id ?? id)
                    : void checkout(livePlan?.id ?? id)
                }
                disabled={isCurrent || busy === (livePlan?.id ?? id) || livePlan?.checkout_available === false}
                className={isCurrent ? "btn-ghost mt-5 w-full disabled:opacity-50" : "btn-primary mt-5 w-full disabled:opacity-50"}
              >
                {livePlan?.checkout_available === false && !isCurrent
                  ? `${def.name} activating — checkout opening soon`
                  : isCurrent
                  ? "Current plan"
                  : busy === (livePlan?.id ?? id)
                    ? "Working…"
                    : ["starter", "creator", "pro", "studio", "universe", "multiverse"].includes(tier)
                      ? `Switch to ${def.name} — ${def.priceLabel}`
                      : `Choose ${def.name} — ${def.priceLabel}`}
              </button>
              <p className="mt-2 text-center text-[11px] text-slate-500">
                Pay for subscriptions with any card or Cash App Pay (Apple Pay, Google Pay and Link where available) — Stripe shows the methods you're eligible for at checkout. Buy-now-pay-later options such as Klarna, Affirm or Afterpay, when Stripe shows them, are for eligible one-time purchases (like credit packs), not subscriptions (any card: Visa, Mastercard, Amex, Discover…) — secure Stripe checkout in the app, 7-day free trial first, no charge during the trial. Prices exclude tax; sales tax/VAT is calculated at checkout based on your location and shown before you pay. All sales are final: no refunds. Cancel anytime to stop future billing.
              </p>
            </Card>
          );
        })}
      </div>

      <Card title="Free trial" sub={`${TRIAL.priceLabel} · EVERYTHING (same as Universe $70)`}>
        <p className="text-sm text-slate-300">
          Every new account starts with a 7-day free trial with EVERYTHING (same as Universe $70) and 15,000 credits — no card
          required. When the trial ends your account locks until you pick Starter ($5/mo), Creator ($10/mo), Pro ($20/mo), Studio ($50/mo), Universe ($70/mo — all features) or Multiverse ($100/mo — all features + most credits/lowest costs/highest caps). The owner
          account is free forever with everything unlocked.
        </p>
      </Card>
    </div>
  );
}
