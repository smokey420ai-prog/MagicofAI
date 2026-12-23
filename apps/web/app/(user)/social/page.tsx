export const metadata = { title: "🌐 Social Network — Magic of AI Multiverse" };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">🌐 Social Network</h1>
        <p className="page-sub">Real feed, posts, follows, messages</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <a href="/discover" className="galaxy-panel block p-4"><span className="font-bold text-white">🧭 Discover</span><span className="block text-sm text-slate-300">Real posts from creators</span></a>
        <a href="/messages" className="galaxy-panel block p-4"><span className="font-bold text-white">💬 Messages</span><span className="block text-sm text-slate-300">Your conversations</span></a>
        <a href="/profile" className="galaxy-panel block p-4"><span className="font-bold text-white">👤 Profile</span><span className="block text-sm text-slate-300">Your profile + followers</span></a>
        <a href="/notifications" className="galaxy-panel block p-4"><span className="font-bold text-white">🔔 Notifications</span><span className="block text-sm text-slate-300">Real notifications</span></a>
      </div>
    </div>
  );
}
