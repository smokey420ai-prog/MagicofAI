export const metadata = { title: "📣 Social Media Maker — Magic of AI" };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">📣 Social Media Maker</h1>
        <p className="page-sub">Promo team drafts + approval-gated publishing</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <a href="/agents/promoting" className="galaxy-panel block p-4"><span className="font-bold text-white">📣 Promo Team</span><span className="block text-sm text-slate-300">Promo, Spark, Orbit, Echo, Lens draft for your approval</span></a>
        <a href="/makers" className="galaxy-panel block p-4"><span className="font-bold text-white">✨ AI Makers</span><span className="block text-sm text-slate-300">Thumbnails, captions, hashtags, ads</span></a>
        <a href="/discover" className="galaxy-panel block p-4"><span className="font-bold text-white">🧭 Discover</span><span className="block text-sm text-slate-300">Post to the Magic of AI feed</span></a>
      </div>
    </div>
  );
}
