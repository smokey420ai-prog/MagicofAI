import ShareButton from "@/components/ShareButton";

export const metadata = { title: "📣 Social Media Maker — Magic of AI Multiverse" };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">📣 Social Media Maker</h1>
        <p className="page-sub">Make thumbnails, captions and ads — then share them</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="galaxy-panel block p-4">
          <span className="font-bold text-white">🔗 Share Magic of AI Multiverse</span>
          <span className="mb-3 block text-sm text-slate-300">
            Share to your phone apps, socials, email, or copy the link
          </span>
          <ShareButton label="Share" menuAlign="left" />
        </div>
        <a href="/social" className="galaxy-panel block p-4"><span className="font-bold text-white">🌐 Share to Social</span><span className="block text-sm text-slate-300">Post your creation to the Magic of AI Multiverse social feed</span></a>
        <a href="/makers" className="galaxy-panel block p-4"><span className="font-bold text-white">✨ AI Makers</span><span className="block text-sm text-slate-300">Thumbnails, captions, hashtags, ads</span></a>
        <a href="/discover" className="galaxy-panel block p-4"><span className="font-bold text-white">🧭 Discover</span><span className="block text-sm text-slate-300">See what the galaxy of creators is posting</span></a>
      </div>
    </div>
  );
}
