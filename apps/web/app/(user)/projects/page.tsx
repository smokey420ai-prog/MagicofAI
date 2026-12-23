export const metadata = { title: "📁 Project Library — Magic of AI Multiverse" };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">📁 Project Library</h1>
        <p className="page-sub">Everything you make, in one Universe Library</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <a href="/universe" className="galaxy-panel block p-4"><span className="font-bold text-white">🌌 Universe Library</span><span className="block text-sm text-slate-300">Search all your characters, stories, creations, tracks</span></a>
        <a href="/characters" className="galaxy-panel block p-4"><span className="font-bold text-white">🧑‍🎤 Character Forge</span><span className="block text-sm text-slate-300">Your characters + sheets</span></a>
        <a href="/stories" className="galaxy-panel block p-4"><span className="font-bold text-white">📝 Stories</span><span className="block text-sm text-slate-300">Your stories, episodes, scenes</span></a>
        <a href="/makers" className="galaxy-panel block p-4"><span className="font-bold text-white">✨ AI Makers</span><span className="block text-sm text-slate-300">Your creations</span></a>
      </div>
    </div>
  );
}
