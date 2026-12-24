"use client";

/* Credit Pack Store on EVERY world (Dec 23, 2026, James direction:
 * "there are credits pack stores on every world so users can buy
 * credits on every world").
 *
 * One shared store rendered by the planet-detail template (all
 * 1,000,153 base planets + James-published additions), every flagship
 * world, home galaxy, My Realm and world-listing surfaces. Shows
 * balance, tier and planet allowance; the exact ten packs; locked
 * accounts must renew a subscription first (packs cannot be bought
 * or spent while locked); owner sees unlimited/free, no purchase.
 * Checkout is the existing real Stripe pack checkout — credits are
 * granted only after the verified payment webhook, prices exclude
 * tax (Stripe calculates it), all sales final / no refunds, packs
 * refill credits only and never raise planet allowance. Duplicate
 * clicks are disabled client-side and reuse one idempotency key so
 * Stripe returns the same Checkout Session on retry. Checkout
 * returns the user to this exact world (?credits=bought|canceled).
 * Collapsible + lazy status fetch on first open keeps planet pages
 * fast; 44px targets, keyboard/screen-reader friendly, no autoplay. */
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  buyCredits, getCredits, getPlanetAllowance,
  type CreditsStatus, type PlanetAllowanceStatus,
} from "@/lib/api";
import { CREDIT_PACKS } from "@/lib/tiers";
import { CREDIT_FREE_EXCEPTIONS, CREDIT_POLICY_NOTE } from "@/lib/creditPolicy";

interface Props {
  /** World/planet name shown in the store header. */
  worldName: string;
  /** Internal path Stripe checkout returns to (this world). */
  returnTo: string;
  /** Open expanded on first render (e.g. Buy Credits page). */
  defaultOpen?: boolean;
  /** Insufficient-credit context: what the user tried to do. */
  shortfall?: { actionLabel: string; cost: number } | null;
}

function idempotencyKeyFor(credits: number, returnTo: string): string {
  const slot = `moa-pack-checkout:${credits}:${returnTo}`;
  try {
    const existing = sessionStorage.getItem(slot);
    if (existing) return existing;
    const key = `pack-${credits}-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
    sessionStorage.setItem(slot, key);
    return key;
  } catch {
    return `pack-${credits}-${Date.now().toString(36)}`;
  }
}

export default function CreditPackStore({ worldName, returnTo, defaultOpen = false, shortfall = null }: Props) {
  const [open, setOpen] = useState(defaultOpen || !!shortfall);
  const [st, setSt] = useState<CreditsStatus | null>(null);
  const [allowance, setAllowance] = useState<PlanetAllowanceStatus | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [returnNote, setReturnNote] = useState<string | null>(null);
  const [liveShortfall, setLiveShortfall] = useState(shortfall);
  const fetching = useRef(false);

  const load = useCallback(async () => {
    if (fetching.current) return;
    fetching.current = true;
    const [credits, allow] = await Promise.all([getCredits(), getPlanetAllowance()]);
    setSt(credits);
    setAllowance(allow);
    setLoaded(true);
    fetching.current = false;
  }, []);

  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search).get("credits");
      if (q === "bought") {
        setOpen(true);
        setReturnNote(
          "Welcome back to " + worldName + " — if your payment completed, " +
          "your credits land as soon as Stripe's verified webhook confirms " +
          "it (usually seconds). Refresh your balance below; nothing is " +
          "granted from this page itself.");
      } else if (q === "canceled") {
        setOpen(true);
        setReturnNote("Checkout canceled — nothing was charged and no credits were granted. You're back on " + worldName + ".");
      }
    } catch { /* no return context */ }
  }, [worldName]);

  useEffect(() => { if (open && !loaded) void load(); }, [open, loaded, load]);

  // Any action on this world that hits insufficient credits (402)
  // opens this world's store with cost/balance/shortfall.
  useEffect(() => {
    const onShortfall = (e: Event) => {
      const d = (e as CustomEvent<{ actionLabel?: string; cost?: number }>).detail;
      if (d && typeof d.cost === "number") {
        setLiveShortfall({ actionLabel: d.actionLabel ?? "that action", cost: d.cost });
        setOpen(true);
        void load();
      }
    };
    window.addEventListener("moa:insufficient-credits", onShortfall);
    return () => window.removeEventListener("moa:insufficient-credits", onShortfall);
  }, [load]);

  const buy = async (credits: number) => {
    if (busy !== null) return; // duplicate-click guard
    setBusy(credits);
    setError(null);
    const res = await buyCredits(credits, {
      returnTo,
      idempotencyKey: idempotencyKeyFor(credits, returnTo),
    });
    if (res?.checkout_url) {
      window.location.href = res.checkout_url;
      return;
    }
    setBusy(null);
    setError("Checkout could not start — nothing was charged and no credits were granted. If your account is locked, renew your subscription first.");
    void load();
  };

  const locked = st?.tier === "locked";
  const owner = !!st?.unlimited;
  const balance = st?.balance ?? null;
  const shortBy = liveShortfall && balance !== null ? Math.max(0, liveShortfall.cost - balance) : null;
  const packs = st?.packs?.length
    ? st.packs
    : CREDIT_PACKS.map((p) => ({
        credits: p.credits, price_cents: p.price * 100,
        credits_per_dollar: Math.round(p.credits / p.price),
        checkout_available: undefined as boolean | undefined,
      }));

  return (
    <section aria-label={`Credit Pack Store on ${worldName}`}
      className="glass epic-card p-5 sm:p-6" data-credit-pack-store={returnTo}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">🪙 Credit Pack Store — {worldName}</h2>
          <p className="mt-0.5 text-sm text-slate-400">
            Everything here costs credits (shown first, success-only).
            Buy more without leaving this world.
            {loaded && owner && <> 👑 Owner: <strong className="text-amber-200">unlimited, free forever</strong> — no purchase needed.</>}
            {loaded && !owner && balance !== null && (
              <> Balance: <strong className="text-white">{balance.toLocaleString()} credits</strong>
              {st?.tier ? <> · {st.tier} tier</> : null}
              {allowance && (allowance.unlimited
                ? <> · planet allowance: <strong className="text-white">all planets</strong></>
                : <> · new planets left this month: <strong className="text-white">{(allowance.remaining ?? 0).toLocaleString()}</strong> of {(allowance.allowance ?? 0).toLocaleString()} (resets {allowance.reset_date})</>)}
              </>
            )}
          </p>
        </div>
        <button type="button" aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="btn-primary min-h-[44px] px-5">
          {open ? "Hide store" : "Buy credits here"}
        </button>
      </div>

      {returnNote && (
        <p role="status" className="mt-3 rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-4 py-3 text-sm text-cyan-100">
          {returnNote}
        </p>
      )}

      {open && (
        <div className="mt-4 space-y-4">
          {liveShortfall && (
            <p role="alert" className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
              Not enough credits for {liveShortfall.actionLabel}: it costs{" "}
              <strong>{liveShortfall.cost.toLocaleString()} credits</strong>
              {balance !== null && <> and your balance is <strong>{balance.toLocaleString()}</strong></>}
              {shortBy !== null && shortBy > 0 && <> — short by <strong>{shortBy.toLocaleString()}</strong></>}.
              Nothing was charged. Buy a pack below,{" "}
              <Link href="/subscription" className="font-semibold underline">upgrade your tier</Link>{" "}
              (more monthly credits + lower per-action costs), or cancel and keep exploring previews.
            </p>
          )}

          {!loaded ? (
            <p role="status" className="text-sm text-slate-300">Loading your balance and packs…</p>
          ) : st === null ? (
            <p className="text-sm text-slate-200">
              <Link href="/login" className="font-semibold underline">Sign in</Link> to see your
              balance and buy credits on {worldName}. Ten packs from 500 credits/$3 to
              200,000 credits/$300. Prices exclude tax; all sales final — no refunds.
            </p>
          ) : owner ? (
            <p className="text-sm text-slate-200">
              👑 Owner account — unlimited credits, everything free forever on every
              world. This store is shown so you can see exactly what users see;
              checkout is disabled for you because you never need to buy.
            </p>
          ) : locked ? (
            <p role="alert" className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
              🔒 Your account is locked (trial/subscription ended). Credit packs
              can&apos;t be bought or spent while locked —{" "}
              <Link href="/subscription" className="font-semibold underline">renew your subscription ($5–$100/mo)</Link>{" "}
              first to unlock, then buy packs on any world. Your balance
              {balance !== null && <> of <strong>{balance.toLocaleString()} credits</strong></>} is kept.
            </p>
          ) : null}

          {error && <p role="alert" className="text-sm text-red-300">{error}</p>}

          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" aria-label="Credit packs">
            {packs.map((pack) => {
              const unavailable = pack.checkout_available === false;
              const disabled = busy !== null || locked || owner || st === null || unavailable;
              return (
                <li key={pack.credits} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <p className="text-xl font-bold text-white">{pack.credits.toLocaleString()} credits</p>
                  <p className="mt-1 text-lg text-slate-100">${(pack.price_cents / 100).toFixed(0)}
                    <span className="text-xs text-slate-400"> + tax</span></p>
                  <p className="mt-1 text-xs text-slate-400">
                    {pack.credits_per_dollar.toLocaleString()} credits per $1 — bigger packs, better value
                  </p>
                  <button type="button" disabled={disabled}
                    aria-label={`Buy ${pack.credits.toLocaleString()} credits for $${(pack.price_cents / 100).toFixed(0)} plus tax on ${worldName}`}
                    onClick={() => void buy(pack.credits)}
                    className="btn-primary mt-3 min-h-[44px] w-full disabled:cursor-not-allowed disabled:opacity-50">
                    {unavailable ? "Activating soon"
                      : owner ? "Owner — free"
                      : locked ? "Renew subscription first"
                      : st === null ? "Sign in to buy"
                      : busy === pack.credits ? "Opening checkout…"
                      : busy !== null ? "Please wait…"
                      : "Buy on this world"}
                  </button>
                  {unavailable && (
                    <p className="mt-1 text-xs text-slate-400">This pack is being activated in Stripe — no fake checkout, nothing charged.</p>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="space-y-2 text-xs leading-relaxed text-slate-400">
            <p>{CREDIT_POLICY_NOTE}</p>
            <p>
              Packs refill spendable credits only — they do <strong className="text-slate-200">not</strong> raise
              your monthly planet allowance; upgrade your tier for more new planets
              (Multiverse = all planets). Credits are added only after verified
              Stripe payment, and checkout returns you to {worldName}. Pay with any
              card, Cash App Pay and every method Stripe offers you at checkout.{" "}
              <Link href="/legal/refunds" className="underline">No-Refunds Policy</Link> ·{" "}
              <Link href="/pricing" className="underline">Plans &amp; packs</Link> ·{" "}
              <Link href="/credits" className="underline">Full Buy Credits page</Link>
            </p>
            <details>
              <summary className="min-h-[44px] cursor-pointer py-2 font-semibold text-slate-200">
                What stays free?
              </summary>
              <ul className="list-disc space-y-1 pl-5">
                {CREDIT_FREE_EXCEPTIONS.map((x) => <li key={x}>{x}</li>)}
              </ul>
            </details>
          </div>
        </div>
      )}
    </section>
  );
}
