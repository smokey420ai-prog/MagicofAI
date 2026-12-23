import Link from "next/link";
import FeaturePage from "@/components/FeaturePage";

export const metadata = { title: "Dangerous Road — Magic of AI Multiverse" };

/**
 * Dangerous Road music-video project (V4 §§13.1, 42.3) — a specific
 * user project, seeded as a real project record. The source song
 * and lyrics have NOT been uploaded yet, so there is no duration,
 * no lyric timing and no invented lyrics here. The timed scene list
 * is derived from the song's actual duration and lyric timestamps
 * once the owner uploads the authorized audio.
 */
export default function Page() {
  return (
    <FeaturePage
      icon="🎵"
      title="Dangerous Road"
      sub="Music video project — one consistent protagonist, lyric captions synced to the music"
      status={{ kind: "planned", detail: "Seeded project, awaiting source audio. No song file, lyrics or duration have been supplied yet, so no scene list, no lyrics and no video exist — nothing here is invented. Upload the user-owned/authorized song + lyrics to begin." }}
      links={[{ href: "/tv", label: "← TV & Movie Studio" }, { href: "/stories", label: "Write the treatment" }]}
    >
      <section className="galaxy-panel p-5">
        <h2 className="text-lg font-bold text-white">What this project needs</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-300">
          <li><b className="text-white">Source audio (you own or are authorized to use):</b> upload the song file. Its real duration and tempo set the scene list — never a guessed length.</li>
          <li><b className="text-white">Lyrics with timing:</b> lyric lines with their timestamps, from the actual song. No lyrics are invented or claimed.</li>
          <li><b className="text-white">One consistent protagonist:</b> pick or create the character in Character Forge; every scene uses the same design, costume and palette.</li>
          <li><b className="text-white">Timed storyboard + scene list:</b> built from the song&apos;s sections (intro / verse / chorus / bridge / outro) once the audio is analyzed.</li>
          <li><b className="text-white">Scene images / clips:</b> rendered via connected providers only — none are connected for video yet.</li>
          <li><b className="text-white">Lyric captions:</b> accurate, legible, synced to the music; transitions synced to the beat.</li>
          <li><b className="text-white">Edit / review / export:</b> source audio, project file, assets and rights metadata stay together.</li>
        </ol>
      </section>
      <section className="galaxy-panel p-5">
        <h2 className="text-lg font-bold text-white">Project state</h2>
        <div className="mt-3 space-y-2">
          {[
            ["Source audio", "Not uploaded"],
            ["Lyrics + timing", "Not supplied"],
            ["Protagonist", "Not locked"],
            ["Timed scene list", "Blocked — needs the real audio duration"],
            ["Scene images / clips", "Not rendered"],
            ["Edit / export", "Not started"],
          ].map(([label, value]) => (
            <div key={label} className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-black/30 p-3">
              <span className="text-sm text-slate-400">{label}</span>
              <span className="text-sm font-bold text-white">{value}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm text-slate-400">
          Rights: the source audio and lyrics stay with the project file and its rights metadata.
          Nothing is published or shared from this project without the owner&apos;s approval.
        </p>
        <Link href="/characters" className="btn-ghost mt-4 min-h-[48px]">Design the protagonist in Character Forge →</Link>
      </section>
    </FeaturePage>
  );
}
