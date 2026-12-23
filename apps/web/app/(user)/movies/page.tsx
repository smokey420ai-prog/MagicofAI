import TvMovieClient from "@/components/TvMovieClient";
export const metadata = { title: "Movie Maker — Magic of AI Multiverse" };
export default function Page() {
  return (<div className="space-y-6">
    <div><h1 className="page-title">🎬 Movie Maker</h1>
    <p className="page-sub">Make a movie with AI — acts, scenes, script, storyboard, voiceover & trailer</p></div>
    <TvMovieClient defaultKind="movie" /></div>);
}
