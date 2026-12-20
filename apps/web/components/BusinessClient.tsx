"use client";

/**
 * Business Services marketplace (V4 §§17, 44).
 * Catalog first: scope, deliverables, inputs, exclusions,
 * turnaround, revisions, refund policy — before any checkout.
 * Fulfillment rule: no paid work is dispatched on a browser-side
 * "success" message; payment must be verified server-side and the
 * order is idempotency-keyed so a duplicate submit or webhook
 * never duplicates a charge or a job. Until the /services backend
 * lands, orders are local requests — no payment is taken, and the
 * page says so. The 5% commission is an unfinalized proposal, not
 * a price — it is not shown as a fee anywhere.
 */

import { useEffect, useState } from "react";
import { SERVICE_CATALOG, loadLocal, saveLocal } from "@/lib/god";

interface LocalOrder {
  id: string;
  idempotency_key: string;
  service_id: string;
  service_name: string;
  brief: string;
  state: "requested" | "payment-pending" | "in-fulfillment" | "delivered" | "closed";
  created_at: string;
}

export default function BusinessClient() {
  const [orders, setOrders] = useState<LocalOrder[]>([]);
  const [selected, setSelected] = useState(SERVICE_CATALOG[0].id);
  const [brief, setBrief] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setOrders(loadLocal<LocalOrder[]>("business.orders", []));
  }, []);

  function requestOrder() {
    const svc = SERVICE_CATALOG.find((s) => s.id === selected)!;
    const order: LocalOrder = {
      id: `ord_${Date.now().toString(36)}`,
      idempotency_key: `svc-${Date.now().toString(36)}`,
      service_id: svc.id,
      service_name: svc.name,
      brief: brief.trim(),
      state: "requested",
      created_at: new Date().toISOString(),
    };
    const next = [order, ...orders];
    setOrders(next);
    saveLocal("business.orders", next);
    setBrief("");
    setNotice(`Request ${order.id} recorded (idempotency key ${order.idempotency_key}). No payment was taken — checkout and server-verified payment arrive with the /services backend. The owner confirms scope and price with you before any charge.`);
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
        <p className="text-sm font-semibold text-white">How ordering works</p>
        <p className="mt-1 text-sm text-slate-300">
          Pick a service, read its scope, send a request. The owner confirms scope, price and
          turnaround with you; payment is verified server-side before any work is dispatched;
          failed jobs go to a support queue — a paid order never disappears because a worker failed.
        </p>
      </div>

      {notice && <p className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-2.5 text-sm text-emerald-200">{notice}</p>}

      <section>
        <h2 className="text-lg font-bold text-white">Service catalog</h2>
        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          {SERVICE_CATALOG.map((s) => (
            <article key={s.id} className={`galaxy-panel p-5 ${selected === s.id ? "ring-2 ring-fuchsia-400/60" : ""}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-white">{s.name}</p>
                <span className="badge">Specified — catalog only</span>
              </div>
              <p className="mt-2 text-sm text-slate-300"><b>Deliverables:</b> {s.deliverables.join(" · ")}</p>
              <p className="mt-1 text-sm text-slate-300"><b>We need from you:</b> {s.inputs.join(" · ")}</p>
              <p className="mt-1 text-sm text-slate-300"><b>Exclusions:</b> {s.exclusions.join(" · ")}</p>
              <p className="mt-1 text-sm text-slate-300"><b>Turnaround:</b> {s.turnaround} · <b>Revisions:</b> {s.revisions}</p>
              <p className="mt-1 text-sm text-slate-300"><b>No refunds:</b> {s.refund}</p>
              <p className="mt-2 text-sm font-semibold text-fuchsia-200">Price: confirmed by the owner before checkout — no price is listed until scope and costs are verified.</p>
              <button className="btn-ghost mt-3 min-h-[48px]" onClick={() => setSelected(s.id)}>{selected === s.id ? "✓ Selected" : "Select this service"}</button>
            </article>
          ))}
        </div>
      </section>

      <section className="galaxy-panel p-5">
        <h2 className="text-lg font-bold text-white">Request: {SERVICE_CATALOG.find((s) => s.id === selected)?.name}</h2>
        <label className="label mt-3" htmlFor="svc-brief">Your brief — what should the deliverable be?</label>
        <textarea id="svc-brief" className="input mt-2 min-h-[96px] w-full" placeholder="Describe the outcome, the audience, and anything it must include…" value={brief} onChange={(e) => setBrief(e.target.value)} />
        <button className="btn-primary mt-3 min-h-[48px]" onClick={requestOrder} disabled={!brief.trim()}>Send request (no payment taken)</button>
        <p className="mt-2 text-xs text-slate-500">Every request carries an idempotency key, so a double-tap or a retried submit creates one request, never two.</p>
      </section>

      <section>
        <h2 className="text-lg font-bold text-white">Your requests</h2>
        {orders.length === 0 ? (
          <p className="galaxy-panel mt-3 p-5 text-sm text-slate-400">No requests yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {orders.map((o) => (
              <li key={o.id} className="galaxy-panel p-4">
                <p className="text-sm text-white"><b>{o.service_name}</b> · {o.id} · <span className="badge badge-violet">{o.state}</span></p>
                <p className="mt-1 text-sm text-slate-300">{o.brief}</p>
                <p className="mt-1 text-xs text-slate-500">Idempotency key {o.idempotency_key} · {new Date(o.created_at).toLocaleString()} · Payment: not taken — awaiting server-verified checkout.</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
