"use client";
/* AI label share panel (v40, James approved): destination picker
 * (Instagram/Facebook/TikTok/YouTube/Save file) with the exact
 * in-app AI-label step for that destination, a free copyable
 * caption disclosure line, a realistic-vs-cartoon toggle, and a
 * labelled-PNG download (AI disclosure embedded as PNG text
 * metadata) when the host passes a canvas/image source.
 *
 * Free: label steps + caption copy + labelled copy of an export
 * you already made. Existing export charges are unchanged — this
 * panel never charges. Hosts gate getCanvas/imageUrl behind their
 * existing paid export so the labelled download cannot bypass it.
 * Honest: no claim any platform preserves file metadata; canvas
 * re-encode may strip provenance, so the original download stays
 * offered wherever the host has one. */
import { useId, useState } from "react";
import {
  AI_DESTINATION_GUIDES, AI_PROVENANCE_NOTE, aiCaptionDisclosure,
  aiDestinationGuide, canvasToLabelledPngBlob, downloadBlob,
  imageUrlToLabelledPngBlob, type AiDestination,
} from "@/lib/aiLabelExport";

export interface AiLabelSharePanelProps {
  /** Creation title used in the caption + file metadata. */
  title?: string;
  /** Start with the realistic toggle on (e.g. generated imagery
   * that could pass for a photo). Cartoon/fantasy hosts leave it
   * off so there is no toggle nag. */
  defaultRealistic?: boolean;
  /** Canvas of an export the user already made (host-gated). */
  getCanvas?: () => HTMLCanvasElement | null;
  /** Generated image URL/data-URL the user already made. */
  imageUrl?: string | null;
  /** Original file download (preserves original bytes/provenance). */
  originalUrl?: string | null;
  originalFilename?: string;
  filename?: string;
  /** Shown when no labelled-download source is ready yet, e.g.
   * "Export above first (1 credit) — then download the labelled
   * copy here free." */
  exportHint?: string;
}

export default function AiLabelSharePanel({
  title, defaultRealistic = false, getCanvas, imageUrl,
  originalUrl, originalFilename, filename, exportHint,
}: AiLabelSharePanelProps) {
  const [destination, setDestination] = useState<AiDestination>("instagram");
  const [realistic, setRealistic] = useState(defaultRealistic);
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const captionId = useId();
  const guide = aiDestinationGuide(destination);
  const caption = aiCaptionDisclosure({ realistic, title });
  const hasSource = Boolean(getCanvas || imageUrl);

  async function copyCaption() {
    try {
      await navigator.clipboard.writeText(caption);
      setCopied(true);
      setNote("Caption disclosure copied (free) — paste it into your post.");
    } catch {
      const el = document.getElementById(captionId) as HTMLTextAreaElement | null;
      el?.select();
      setNote("Copy was blocked by the browser — the caption line is selected, copy it manually (free).");
    }
  }

  async function downloadLabelled() {
    if (busy) return;
    setBusy(true);
    setNote("");
    try {
      const meta = { title, realistic };
      const name = filename
        || `${(title || "magic-of-ai-creation").toLowerCase()
          .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-ai-labelled.png`;
      const canvas = getCanvas?.() ?? null;
      if (canvas) {
        downloadBlob(await canvasToLabelledPngBlob(canvas, meta), name);
        setNote("✅ Labelled PNG downloaded — AI disclosure embedded in the file's text metadata (free copy of your export). Still turn on the platform's own AI label with the step above; platforms may strip file metadata.");
      } else if (imageUrl) {
        const { blob, reEncoded } = await imageUrlToLabelledPngBlob(imageUrl, meta);
        downloadBlob(blob, name);
        setNote(reEncoded
          ? "✅ Labelled PNG downloaded. It was re-encoded to PNG, which can strip prior provenance — keep the original download too, and use the platform AI-label step above."
          : "✅ Labelled PNG downloaded — disclosure inserted into the PNG without re-encoding the image. Still use the platform AI-label step above; platforms may strip file metadata.");
      } else {
        setNote(exportHint
          || "Make/export the creation above first — then the labelled PNG download appears here free.");
      }
    } catch (e) {
      setNote(`Labelled download failed (${e instanceof Error ? e.message : "unknown error"}) — nothing charged. Use the original download + caption line + platform label step instead.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Share with an AI label"
      className="mt-3 rounded-2xl border border-cyan-300/25 bg-cyan-500/10 p-3 text-sm text-slate-100">
      <h3 className="font-bold text-white">
        🏷️ Posting this somewhere? Add the AI label (free)
      </h3>
      <p className="mt-1 text-xs text-slate-300">
        Pick where it&apos;s going — here is the exact step to turn on
        that app&apos;s own AI label, plus a caption line to copy.
        Label steps and caption copy are free; export charges shown
        on the export buttons above are unchanged.
      </p>

      <div className="mt-2 flex flex-wrap gap-2" role="group"
        aria-label="Where are you posting this?">
        {AI_DESTINATION_GUIDES.map((g) => (
          <button key={g.id} type="button" aria-pressed={destination === g.id}
            onClick={() => setDestination(g.id)}
            className={`min-h-[44px] rounded-full px-3 py-2 text-sm font-bold ${destination === g.id
              ? "bg-cyan-300 text-black"
              : "bg-white/10 text-white hover:bg-white/20"}`}>
            {g.icon} {g.label}
          </button>
        ))}
      </div>

      <ol className="mt-2 space-y-1" aria-live="polite"
        aria-label={`${guide.label} AI label steps`}>
        {guide.steps.map((s) => (
          <li key={s.surface} className="rounded-xl bg-black/30 px-3 py-2">
            <b className="text-white">{guide.label} · {s.surface}:</b> {s.step}
          </li>
        ))}
      </ol>
      <p className="mt-1 text-xs text-slate-300">{guide.note}</p>

      <button type="button" role="switch" aria-checked={realistic}
        aria-label="This looks realistic — could be mistaken for a real photo, video or person"
        onClick={() => setRealistic(!realistic)}
        className="mt-2 flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl bg-black/30 px-3 py-2 text-left">
        <span>
          <b className="text-white">Looks realistic?</b>{" "}
          <span className="text-xs text-slate-300">
            Could be mistaken for a real photo/video/person
          </span>
        </span>
        <span aria-hidden="true"
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-black ${realistic
            ? "bg-amber-400 text-black" : "bg-white/15 text-white"}`}>
          {realistic ? "REALISTIC" : "CARTOON / FANTASY"}
        </span>
      </button>
      <p className="mt-1 text-xs text-slate-300" aria-live="polite">
        {realistic
          ? "Realistic: please turn on the platform AI label using the step above — that's the label viewers will see."
          : "Cartoon/fantastical: no toggle nag — the disclosure is embedded in the labelled file and the caption line below. You can still turn the platform label on if it's offered."}
      </p>

      <label htmlFor={captionId}
        className="mt-2 block text-xs font-semibold text-slate-200">
        Caption disclosure line (copy free, paste into your post)
      </label>
      <div className="mt-1 flex flex-wrap gap-2">
        <textarea id={captionId} readOnly value={caption} rows={2}
          className="min-w-[220px] flex-1 rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-sm text-white" />
        <button type="button" onClick={() => void copyCaption()}
          className="min-h-[44px] rounded-full bg-cyan-600 px-4 py-2 font-semibold text-white">
          {copied ? "✓ Copied" : "📋 Copy caption (free)"}
        </button>
      </div>

      <div className="mt-2 flex flex-wrap gap-2">
        {hasSource && (
          <button type="button" disabled={busy}
            onClick={() => void downloadLabelled()}
            className="min-h-[44px] rounded-full bg-white/10 px-4 py-2 font-semibold text-white ring-1 ring-white/25 disabled:opacity-60">
            {busy ? "Embedding disclosure…"
              : "⬇️ Download PNG with AI disclosure in file (free)"}
          </button>
        )}
        {originalUrl && (
          <a href={originalUrl} download={originalFilename || undefined}
            className="inline-flex min-h-[44px] items-center rounded-full bg-white/10 px-4 py-2 font-semibold text-white ring-1 ring-white/25">
            ⬇️ Download original file (unchanged)
          </a>
        )}
      </div>
      {!hasSource && exportHint && (
        <p className="mt-1 text-xs text-slate-300">{exportHint}</p>
      )}
      {note && <p className="mt-2 text-sm text-cyan-100" role="status">{note}</p>}
      <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
        {AI_PROVENANCE_NOTE}
      </p>
    </section>
  );
}
