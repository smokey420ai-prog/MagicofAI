import TvMovieClient from "@/components/TvMovieClient";
export const metadata = { title: "TV Show Maker — Magic of AI Multiverse" };
export default function Page() {
  return (<div className="space-y-6">
    <div><h1 className="page-title">📺 TV Show Maker</h1>
    <p className="page-sub">Make a TV show with AI — seasons, episodes, script, storyboard, voiceover & trailer</p></div>
    <TvMovieClient defaultKind="tv" /></div>);
}
