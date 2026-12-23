export const metadata = { title: "👛 Wallet — Magic of AI Multiverse" };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">👛 Wallet</h1>
        <p className="page-sub">Credits, subscription and billing — real Stripe checkout in-app</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <a href="/credits" className="galaxy-panel block p-4"><span className="font-bold text-white">🪙 Credits</span><span className="block text-sm text-slate-300">Balance + buy credit packs</span></a>
        <a href="/subscription" className="galaxy-panel block p-4"><span className="font-bold text-white">⭐ Subscription</span><span className="block text-sm text-slate-300">Starter $5 · Creator $10 · Pro $20 · Studio $50 · Universe $70 (all features) · Multiverse $100 (most credits/lowest costs/highest caps), 7-day trial</span></a>
        <a href="/billing" className="galaxy-panel block p-4"><span className="font-bold text-white">🧾 Billing</span><span className="block text-sm text-slate-300">Invoices + payment methods</span></a>
      </div>
    </div>
  );
}
