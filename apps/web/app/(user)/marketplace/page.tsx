"use client";

/* Marketplace — real backend catalog + orders (Dec 16, 2026).
   Products come from GET /products and orders from
   GET /marketplace/orders through the signed-in backend proxy.
   Checkout creates a real pending order; payment stays gated
   until Stripe is live, so no receipt is ever fabricated and a
   pending order is never presented as a completed purchase.
   Backend unreachable / empty catalog -> honest empty states. */

import { useEffect, useMemo, useState } from "react";
import Card from "@/components/Card";
import {
  checkoutProduct,
  listMarketplaceProducts,
  listMyOrders,
  type MarketplaceOrder,
  type MarketplaceProduct,
} from "@/lib/api";

const money = (cents: number, currency: string) =>
  `${currency === "USD" ? "$" : `${currency} `}${(cents / 100).toFixed(2)}`;

export default function MarketplacePage() {
  const [products, setProducts] = useState<MarketplaceProduct[] | null>(null);
  const [orders, setOrders] = useState<MarketplaceOrder[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [cat, setCat] = useState("All");
  const [buying, setBuying] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refreshOrders = async () => {
    const rows = await listMyOrders();
    if (rows) setOrders(rows);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [catalog] = await Promise.all([listMarketplaceProducts(), refreshOrders()]);
      if (!cancelled) {
        setProducts(catalog);
        setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const cats = useMemo(() => {
    const set = new Set<string>();
    for (const p of products ?? []) if (p.category) set.add(p.category);
    return ["All", ...Array.from(set)];
  }, [products]);

  const items = useMemo(
    () =>
      (products ?? []).filter((p) => cat === "All" || p.category === cat),
    [products, cat]
  );

  const orderFor = (productId: string) =>
    orders.find((o) => o.product_id === productId && o.status !== "cancelled");

  const buy = async (p: MarketplaceProduct) => {
    setBuying(p.id);
    setNotice(null);
    try {
      const res = await checkoutProduct(p.id);
      if (res?.checkout_url && !res.checkout_url.includes("/mock/")) {
        // In-app purchase: Stripe checkout launched from the app;
        // money settles to the owner earnings pile. No-refunds policy.
        window.location.href = res.checkout_url;
        return;
      }
      await refreshOrders();
      setNotice(
        `Order created for ${p.name} — status: pending payment. Nothing has been charged yet.`
      );
    } catch {
      setNotice("Checkout could not reach the backend — no order was created and nothing was charged.");
    } finally {
      setBuying(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="hud-chip">Galaxy Marketplace</p>
        <h1 className="page-title mt-2">Marketplace</h1>
        <p className="page-sub">
          Owner-published assets from the real catalog · user seller accounts arrive in a later phase
        </p>
      </div>

      {notice && (
        <div className="galaxy-panel p-4 text-sm text-slate-200" role="status">{notice}</div>
      )}

      {!loaded ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="galaxy-skeleton h-64" />
          ))}
        </div>
      ) : products === null ? (
        <Card>
          <p className="font-semibold text-white">Catalog not connected</p>
          <p className="mt-1 text-sm text-slate-400">
            The backend catalog could not be reached, so no products are shown rather than
            demo listings. Check back once the backend is running.
          </p>
        </Card>
      ) : products.length === 0 ? (
        <Card>
          <p className="font-semibold text-white">No products published yet</p>
          <p className="mt-1 text-sm text-slate-400">
            The marketplace catalog is empty right now. Owner-published assets will appear here.
          </p>
        </Card>
      ) : (
        <>
          <div className="glass flex gap-1 overflow-x-auto p-1.5">
            {cats.map((c) => (
              <button
                key={c}
                onClick={() => setCat(c)}
                className={`tab shrink-0 whitespace-nowrap ${cat === c ? "tab-active" : ""}`}
              >
                {c}
              </button>
            ))}
          </div>

          <p className="mb-4 text-xs text-slate-500">
            Pay with any card, Cash App Pay, Apple Pay, Google Pay, Link, Klarna, Affirm, Afterpay, Amazon Pay, bank payment (ACH) and more — every payment option Stripe offers for your location and purchase is shown at checkout. Prices shown exclude tax; sales tax/VAT is calculated at checkout based on your location and shown before you pay. No-refunds policy: all sales are final — marketplace purchases, subscriptions,
            credits/packs, themes, and anything else paid in the app are not refunded.
          </p>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((p) => {
              const order = orderFor(p.id);
              return (
                <Card key={p.id} className="epic-card flex flex-col">
                  <div className="epic-thumb mb-4 flex h-32 items-center justify-center rounded-xl">
                    <span className="text-sm font-semibold uppercase tracking-widest text-violet-200">
                      {p.category ?? "Asset"}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-white">{p.name}</h3>
                    {p.category && <span className="badge shrink-0">{p.category}</span>}
                  </div>
                  <p className="mt-1.5 flex-1 text-sm text-slate-400">
                    {p.description ?? "Owner-published asset."}
                  </p>
                  <div className="mt-4 flex items-center justify-between border-t divider pt-4">
                    <p className="text-xl font-bold text-white">{money(p.price_cents, p.currency)}</p>
                    {order ? (
                      <span className={`badge ${order.status === "completed" ? "badge-green" : "badge-amber"}`}>
                        {order.status === "completed" ? "✓ In your library" : `Order ${order.status}`}
                      </span>
                    ) : (
                      <button
                        onClick={() => buy(p)}
                        disabled={buying === p.id}
                        className="btn-primary btn-sm disabled:opacity-50"
                      >
                        {buying === p.id ? "Creating order…" : "Buy now"}
                      </button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}

      {orders.length > 0 && (
        <Card title="Your orders" sub="Real order records from the backend">
          <ul className="divide-y divide-white/5 text-sm">
            {orders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="text-slate-300">
                  {(products ?? []).find((p) => p.id === o.product_id)?.name ?? "Marketplace item"}
                  <span className="ml-2 text-xs text-slate-500">
                    {new Date(o.created_at).toLocaleDateString()}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="font-semibold text-white">{money(o.amount_cents, o.currency)}</span>
                  <span className={`badge ${o.status === "completed" ? "badge-green" : "badge-amber"}`}>
                    {o.status}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
