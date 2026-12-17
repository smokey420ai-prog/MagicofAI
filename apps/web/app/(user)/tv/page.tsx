import Link from "next/link";
import FeaturePage from "@/components/FeaturePage";

export const metadata = { title: "TV & Movie Studio" };

/**
 * TV & Movie Studio (V4 §11.1/§41.4). Scene-based production:
 * an episode reports script vs storyboard vs clip set vs rough cut
 * vs fully rendered as DISTINCT states — a 15-minute target is a
 * pacing template, not a promise that any provider renders one
 * continuous 15-minute clip.
 */
const PACING = [
  ["Hook", "1 min", "Open on the question the episode must answer."],
  ["Setup", "3 min", "World, characters, stakes — fast."],
  ["Conflict", "4 min", "The plan fails; the cost rises."],
  ["Climax", "4 min", "The turn — the choice that cannot be undone."],
  ["Resolution + next hook", "3 min", "Close the episode; open the next one."],
];

const STATES = [
  ["Script", "Written and reviewed."],
  ["Storyboard", "Panels for the key moments."],
  ["Clip set", "Scene clips rendered (provider-dependent)."],
  ["Rough cut", "Clips assembled with captions and temp audio."],
  ["Fully rendered episode", "Final render, saved and reviewable."],
];

export default function Page() {
  return (
    <FeaturePage
      icon="📺"
      title="TV & Movie Studio"
      sub="Episodes & films — Creator plan"
      status={{ kind: "planned", detail: "TV & Movie Studio is specified (§54) but not built yet — no video generation provider is connected (free-build rule: paid media providers stay stubs). The pacing template and project pages below are the production spec." }}
      tierFeature="tv-movie-studio" tierFeatureName="TV & Movie Studio"
      links={[{ href: "/stories", label: "Write the script first", primary: true }, { href: "/images", label: "Storyboard in Image Studio" }]}
    >
      <section className="galaxy-panel p-5">
        <h2 className="text-lg font-bold text-white">15-minute episode pacing template</h2>
        <ul className="mt-3 space-y-2">
          {PACING.map(([part, time, detail]) => (
            <li key={part} className="flex flex-wrap items-baseline gap-3 rounded-xl bg-black/30 p-3">
              <p className="font-semibold text-white">{part}</p>
              <span className="badge badge-violet">{time}</span>
              <p className="text-sm text-slate-300">{detail}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-slate-400">
          Episode settings are explicit per project: duration, aspect ratio, frame rate,
          resolution, language, format. Render jobs are resumable with partial previews.
        </p>
      </section>

      <section className="galaxy-panel p-5">
        <h2 className="text-lg font-bold text-white">Episode states — never blur them</h2>
        <ul className="mt-3 space-y-2">
          {STATES.map(([state, detail]) => (
            <li key={state} className="rounded-xl bg-black/30 p-3 text-sm text-slate-300"><b className="text-white">{state}:</b> {detail}</li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-slate-400">No clip claims to be a finished episode until it is rendered, saved and reviewed.</p>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <Link href="/tv/dangerous-road" className="galaxy-panel block p-5">
          <p className="font-semibold text-white">🎵 Dangerous Road — music video project</p>
          <p className="mt-1 text-sm text-slate-400">Your seeded project: timed storyboard from the real song, one consistent protagonist, lyric captions. Source audio not yet uploaded.</p>
        </Link>
        <Link href="/tv/action-clips" className="galaxy-panel block p-5">
          <p className="font-semibold text-white">🥋 20 action clips</p>
          <p className="mt-1 text-sm text-slate-400">One brief + clip ID per movement. Staged, fictional choreography — not real fighting instruction.</p>
        </Link>
      </section>
    </FeaturePage>
  );
}
