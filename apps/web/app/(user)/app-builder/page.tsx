export const metadata = { title: "🛠️ AI App Builder — Magic of AI Multiverse" };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">🛠️ AI App Builder</h1>
        <p className="page-sub">Code Factory builds real code through approval bounds. Creator split: apps/websites you publish/monetize through Magic of AI Multiverse keep 90% for you — Magic of AI Multiverse receives 10% commission (fees/tax separate; owner exempt).</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <a href="/makers" className="galaxy-panel block p-4"><span className="font-bold text-white">✨ AI Makers</span><span className="block text-sm text-slate-300">App/website maker tools</span></a>
        <a href="/assistant" className="galaxy-panel block p-4"><span className="font-bold text-white">✨ Ask your avatar</span><span className="block text-sm text-slate-300">Describe the app — your avatar assistant routes it to the brain</span></a>
        <a href="/tools" className="galaxy-panel block p-4"><span className="font-bold text-white">🧰 Creator Tools</span><span className="block text-sm text-slate-300">Fine-tune recipes, calculators, converters</span></a>
        <a href="/creator-commission" className="galaxy-panel block p-4"><span className="font-bold text-white">💸 Creator Commission — 90% you / 10% Magic of AI Multiverse</span><span className="block text-sm text-slate-300">Register, publish/monetize, ledger, report external revenue, payout status</span></a>
      </div>
    </div>
  );
}
