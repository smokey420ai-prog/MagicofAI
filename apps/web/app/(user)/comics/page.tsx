import Link from "next/link";
import AudioComicClient from "@/components/AudioComicClient";

export const metadata = { title: "Comic Studio — Magic of AI Multiverse" };

/** Comic Studio: real comic makers first, demo audio-comic preview below. */
export default function ComicsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">💥 Comic Studio</h1>
        <p className="page-sub">
          Make a real comic page with AI, included on Starter — then preview how
          audio-comic playback will feel in the demo below.
        </p>
      </div>

      {/* Real makers — these generate and save to your gallery */}
      <section className="galaxy-panel p-5" aria-label="Make a real comic">
        <h2 className="text-lg font-bold text-white">✨ Make your comic now</h2>
        <p className="mt-1 text-sm text-slate-300">
          Describe your scene panel by panel and the AI Comic Page Maker generates
          a real comic page for you. Want the words first? Start with a comic script.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/makers?maker=comic_page" className="btn-primary min-h-[48px]">
            💥 AI Comic Page Maker
          </Link>
          <Link href="/makers?maker=comic_script" className="btn-ghost min-h-[48px]">
            💬 AI Comic Script Maker
          </Link>
        </div>
      </section>

      {/* Demo preview — honest label: sample content, not a generated comic */}
      <section aria-label="Demo preview">
        <h2 className="text-lg font-bold text-white">🎧 Demo preview — audio comic reader</h2>
        <p className="mt-1 text-sm text-slate-400">
          Preview only: the sample comic below shows the reader, captions and
          volume controls. It is a built-in demo, not a comic you generated, and
          no narrator, music or effects audio has been rendered yet — playback is
          silent until real audio exists.
        </p>
        <div className="mt-4">
          <AudioComicClient />
        </div>
      </section>
    </div>
  );
}
