export const metadata = { title: "🎨 Creator Studios — Magic of AI" };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">🎨 Creator Studios</h1>
        <p className="page-sub">Every studio is real — generate, save to Universe, download</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <a href="/images" className="galaxy-panel block p-4"><span className="font-bold text-white">🖼️ Image Studio</span><span className="block text-sm text-slate-300">Real AI images in any style</span></a>
        <a href="/music" className="galaxy-panel block p-4"><span className="font-bold text-white">🎵 Music Studio</span><span className="block text-sm text-slate-300">Real generated tracks + Jamendo stock</span></a>
        <a href="/stories" className="galaxy-panel block p-4"><span className="font-bold text-white">📝 Story Studio</span><span className="block text-sm text-slate-300">Real stories, episodes, scenes</span></a>
        <a href="/voice" className="galaxy-panel block p-4"><span className="font-bold text-white">🎙️ Voice Studio</span><span className="block text-sm text-slate-300">Real text-to-speech + talk-to-talk</span></a>
        <a href="/audiobooks" className="galaxy-panel block p-4"><span className="font-bold text-white">📚 Audiobook Studio</span><span className="block text-sm text-slate-300">Narrate chapters to audio</span></a>
        <a href="/cartoons" className="galaxy-panel block p-4"><span className="font-bold text-white">🎭 Cartoon & Anime</span><span className="block text-sm text-slate-300">Real 2D cartoon/anime frames</span></a>
        <a href="/videos" className="galaxy-panel block p-4"><span className="font-bold text-white">🎬 Video Studio</span><span className="block text-sm text-slate-300">Real storyboard frames + scripts</span></a>
        <a href="/cgi" className="galaxy-panel block p-4"><span className="font-bold text-white">🧊 CGI & 3D</span><span className="block text-sm text-slate-300">CGI frames + 3D companions</span></a>
        <a href="/companions-2d" className="galaxy-panel block p-4"><span className="font-bold text-white">🎨 2D Characters & Companions</span><span className="block text-sm text-slate-300">Any realism, chat + talk</span></a>
        <a href="/makers" className="galaxy-panel block p-4"><span className="font-bold text-white">✨ AI Makers</span><span className="block text-sm text-slate-300">153 makers, real generation</span></a>
      </div>
    </div>
  );
}
