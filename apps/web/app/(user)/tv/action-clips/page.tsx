import Link from "next/link";
import { ACTION_CLIPS } from "@/lib/god";

export const metadata = { title: "20 Action Clips — Magic of AI Multiverse" };

/**
 * 20 short action clips (V4 §§13.2, 42.7). One brief + clip ID per
 * movement; safe choreography, camera angle, character continuity,
 * duration. Staged / fictional — NOT real fighting instruction.
 * Item 15 follows §42.7 ("headbutt"); §13.2 says "head movement" —
 * the difference is flagged on the clip and pending owner confirm.
 */
export default function ActionClipsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">🥋 20 Action Clips</h1>
        <p className="page-sub">One brief per movement — staged, fictional choreography</p>
      </div>
      <div className="rounded-xl border border-amber-400/30 bg-amber-400/[0.07] p-4">
        <p className="text-sm font-semibold text-amber-200">⚠️ Staged choreography only</p>
        <p className="mt-1 text-sm text-slate-300">
          These are fictional performance briefs for animated / filmed action — not real fighting
          instruction. Every clip uses a stunt pad where a fall is involved, no contact where the
          brief says so, and the same protagonist design throughout for character continuity.
          No clip is rendered yet; each card is the brief, not a finished clip.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ACTION_CLIPS.map((c) => (
          <article key={c.id} className="galaxy-panel p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-white">Clip {c.id} — {c.name}</p>
              <span className="badge badge-violet">{c.duration_s}s</span>
            </div>
            <p className="mt-2 text-sm text-slate-300">{c.brief}</p>
            <p className="mt-2 text-xs text-slate-500">Camera: {c.camera} · State: brief only — not rendered</p>
            {c.id === 15 && (
              <p className="mt-2 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
                Flagged: V4 §13.2 lists this clip as &quot;head movement&quot;; §42.7 lists it as
                &quot;headbutt&quot;. This page uses §42.7 pending owner confirmation.
              </p>
            )}
          </article>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <Link href="/tv" className="btn-ghost min-h-[48px]">← TV &amp; Movie Studio</Link>
        <Link href="/tv/dangerous-road" className="btn-ghost min-h-[48px]">Dangerous Road →</Link>
      </div>
    </div>
  );
}
