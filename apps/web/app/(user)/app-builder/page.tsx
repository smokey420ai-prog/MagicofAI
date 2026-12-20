export const metadata = { title: "🛠️ AI App Builder — Magic of AI" };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">🛠️ AI App Builder</h1>
        <p className="page-sub">Code Factory + workforce build real code through approval bounds</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <a href="/makers" className="galaxy-panel block p-4"><span className="font-bold text-white">✨ AI Makers</span><span className="block text-sm text-slate-300">App/website maker tools</span></a>
        <a href="/assistant" className="galaxy-panel block p-4"><span className="font-bold text-white">✨ Ask Gody</span><span className="block text-sm text-slate-300">Describe the app — Gody routes it to the brain</span></a>
        <a href="/tools" className="galaxy-panel block p-4"><span className="font-bold text-white">🧰 Creator Tools</span><span className="block text-sm text-slate-300">Fine-tune recipes, calculators, converters</span></a>
      </div>
    </div>
  );
}
