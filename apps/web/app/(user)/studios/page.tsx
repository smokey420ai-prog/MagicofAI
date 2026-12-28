import Link from "next/link";
import CreditPackStore from "@/components/CreditPackStore";
import { flagshipScene } from "@/lib/fineDetailV31";
import WalkableSceneMount from "@/components/WalkableSceneMount";

/* v39: walkable Creator Studios scene (defined in lib/fineDetailV31
 * flagshipScene("studios") since v31, mounted here now) — lazy chunk
 * with placeholder so the studio directory stays first-load light.
 * Tap a citizen in the scene to talk / take their mini-quest. */
export const metadata = { title: "🎨 Creator Studios — Magic of AI Multiverse" };

/** Every studio/maker surface (Cycle 3 audit): all real, saved to
 *  Universe, talk-to-talk via Gody in the corner. Studio plan ($50)
 *  includes everything; owner free forever. */
const GROUPS: { title: string; items: [string, string, string][] }[] = [
  { title: "🎬 Screen & Story", items: [
    ["/tv", "📺 TV Show Maker", "Seasons, episodes, storyboards"],
    ["/movies", "🎥 Movie Maker", "Acts, scenes, trailers"],
    ["/videos", "🎬 Starframe Cinema", "Storyboard frames + scripts"],
    ["/stories", "📝 Story Studio", "Genre + length controls"],
    ["/comics", "💬 Comic Studio", "Panels and speech bubbles"],
    ["/cartoons", "🎭 Cartoon & Anime", "2D frames, any style"],
    ["/audiobooks", "📚 Lunachapter Tales", "Narrate chapters to audio"],
  ]},
  { title: "🖼️ Image & Design", items: [
    ["/images", "🖼️ Nebula Canvas", "Styles, aspect, negative prompt"],
    ["/cgi", "🧊 CGI & 3D", "CGI frames + 3D companions"],
    ["/wallpapers", "📱 Wallpaper Maker", "Phone sizes + download"],
    ["/phone", "📲 Phone Studio", "Themes and backgrounds"],
    ["/makers", "✨ Maker Constellation", "154 makers, real generation"],
  ]},
  { title: "🎵 Sound & Voice", items: [
    ["/music", "🎵 Nebula Songforge", "Generated tracks + Jamendo stock"],
    ["/voice", "🎙️ Starvoice Studio", "Text-to-speech + talk-to-talk"],
  ]},
  { title: "🧑‍🚀 Characters & Companions", items: [
    ["/characters", "🧙 Character Maker", "Realistic, cartoon, anime"],
    ["/avatar", "🪞 Avatar Studio", "Signature effects, customizer"],
    ["/companions", "💜 Companions", "Chat, memory, voice"],
    ["/companions-3d", "🌌 3D Companions", "Interactive 3D + talk"],
    ["/companions-2d", "🎨 2D Companions", "Any realism, chat + talk"],
    ["/worlds", "🌍 World Maker", "Build whole worlds"],
  ]},
  { title: "🕹️ Play & Money (paper)", items: [
    ["/games", "🎮 Game Maker", "Playable mini-games"],
    ["/crypto-agents", "🪙 Crypto Agents", "Paper trading only, no real money"],
    ["/learning", "🎓 Learning Studio", "Companions and study sets"],
    ["/app-builder", "🛠️ App Builder", "Build apps from a prompt"],
  ]},
];

export default function Page() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="page-title">🎨 Creator Studios</h1>
        <p className="page-sub">
          Every studio is real — generate, save to Universe, download, share.
          Talk to your avatar (corner) to control any studio by voice.
          Universe ($70/mo) includes all features and Multiverse ($100/mo) adds the most credits, lowest costs and highest caps; the 7-day trial is the same as Universe. Actions cost credits on success; owner free.
        </p>
      </div>
      <WalkableSceneMount scene={flagshipScene("studios")} label="the walkable Creator Studios scene" />
      {GROUPS.map((group) => (
        <section key={group.title} aria-label={group.title}>
          <h2 className="mb-3 text-lg font-bold text-white">{group.title}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {group.items.map(([href, title, sub]) => (
              <Link key={href} href={href} className="galaxy-panel block p-4">
                <span className="font-bold text-white">{title}</span>
                <span className="block text-sm text-slate-300">{sub}</span>
              </Link>
            ))}
          </div>
        </section>
      ))}
      <section aria-label="More creation surfaces">
        <h2 className="mb-3 text-lg font-bold text-white">🌠 More in your galaxy</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {([
            ["/social-maker", "📣 Social Media Maker", "Posts, captions, calendars"],
            ["/business", "💼 Business Services", "Quotes and client work"],
            ["/universe", "🌌 Universe Library", "Everything you have made"],
            ["/discover", "🧭 Discover", "Explore community creations"],
          ] as [string, string, string][]).map(([href, title, sub]) => (
            <Link key={href} href={href} className="galaxy-panel block p-4">
              <span className="font-bold text-white">{title}</span>
              <span className="block text-sm text-slate-300">{sub}</span>
            </Link>
          ))}
        </div>
      </section>
      <CreditPackStore worldName="Creator Studios" returnTo="/studios" />
    </div>
  );
}
