"use client";

/** Creator Launch Kit (Cycle 5): QR + palette + promo holidays +
 * keywords/sentiment + CC media in one pack, saved to Universe.
 * 5 credits on success, owner free. Starter+ (Universe = all features; Multiverse = all features + most credits/lowest costs/highest caps). */
import { useState } from "react";
import dynamic from "next/dynamic";
import { godPost } from "@/lib/god";

/* v41 AI labels on the promo/share surface: lazy chunk, destination
 * label steps + caption only (no extra export; the kit's existing
 * 5-credit charge is unchanged, label steps/caption free). */
const AiLabelSharePanel = dynamic(
  () => import("@/components/AiLabelSharePanel"),
  { ssr: false, loading: () => (
    <p role="status" className="mt-3 text-sm text-slate-300">
      🏷️ Summoning AI-label share steps…
    </p>) });

interface Kit {
  title: string;
  creation_id?: string;
  saved_to_universe?: boolean;
  qr?: { image_url?: string; error?: string };
  palette?: { colors?: { hex: string; name: string }[]; error?: string };
  promo_holidays?: { holidays?: { date: string; name: string }[] };
  text_read?: { keywords?: string[]; sentiment_label?: string };
  media_suggestions?: {
    results?: { title: string; url: string; license: string;
                attribution: string }[];
    error?: string;
  };
  note?: string;
}

export default function LaunchKitClient() {
  const [title, setTitle] = useState("");
  const [shareUrl, setShareUrl] = useState("");
  const [kit, setKit] = useState<Kit | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run() {
    if (!title.trim()) return;
    setBusy(true); setError(""); setKit(null);
    const r = await godPost<Kit & { detail?: string }>(
      "tools/launch-kit",
      { title: title.trim(), description: title.trim(),
        share_url: shareUrl.trim(), save: true }, true);
    setBusy(false);
    if (r.live && r.data && !r.data.detail) setKit(r.data);
    else setError(r.data?.detail ||
      "Launch Kit not reachable — it is on Starter and up (Universe gets all features and Multiverse gets all features plus the most credits, lowest costs and highest caps). Nothing was faked.");
  }

  return (
    <section className="galaxy-panel p-5">
      <h2 className="font-bold text-white">🚀 Creator Launch Kit</h2>
      <p className="mt-0.5 text-xs text-slate-400">
        One pack for a launch: share QR code, color palette, upcoming
        holidays for promo timing, keywords + sentiment, and
        commercial-license media ideas — saved to your Universe.
        Costs 5 credits when the kit is built (owner free; no charge on failure).
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <input className="input min-w-[200px] flex-1" value={title}
          placeholder="Creation title / idea…"
          aria-label="Launch title" onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") void run(); }} />
        <input className="input min-w-[200px] flex-1" value={shareUrl}
          placeholder="Share link (optional, for the QR code)"
          aria-label="Share link" onChange={(e) => setShareUrl(e.target.value)} />
        <button className="btn-primary btn-sm" disabled={busy}
          onClick={() => void run()}>
          {busy ? "Building…" : "Build launch kit · 5 credits"}
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
      {kit && (
        <div className="mt-3 space-y-2 text-sm text-slate-200">
          {kit.saved_to_universe && (
            <p className="text-xs text-emerald-300">
              Saved to your Universe{kit.creation_id ? ` (${kit.creation_id})` : ""}.
            </p>)}
          {kit.qr?.image_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={kit.qr.image_url} alt="Share QR code"
              className="h-28 w-28 rounded bg-white p-1" />)}
          {kit.palette?.colors && (
            <div className="flex items-center gap-1">
              <span className="text-xs text-slate-400">Palette:</span>
              {kit.palette.colors.map((c) => (
                <span key={c.hex} title={`${c.hex} ${c.name}`}
                  className="h-6 w-6 rounded border border-white/20"
                  style={{ background: c.hex }} />))}
            </div>)}
          {kit.text_read?.keywords && (
            <p className="text-xs text-slate-400">
              Keywords: {kit.text_read.keywords.join(", ")} ·
              sentiment: {kit.text_read.sentiment_label}
            </p>)}
          {kit.promo_holidays?.holidays && (
            <p className="text-xs text-slate-400">
              Promo timing: {kit.promo_holidays.holidays
                .map((h) => `${h.date} ${h.name}`).join(" · ")}
            </p>)}
          {kit.media_suggestions?.results && (
            <ul className="text-xs text-slate-400">
              {kit.media_suggestions.results.slice(0, 4).map((m) => (
                <li key={m.url}>
                  <a className="underline" href={m.url} target="_blank"
                    rel="noreferrer">{m.title || "CC media"}</a>
                  {" "}({m.license}) — {m.attribution}
                </li>))}
            </ul>)}
          {kit.note && <p className="text-xs text-slate-500">{kit.note}</p>}
          <p className="pt-1 text-xs text-slate-300">
            📣 Posting this launch promo (image, video or audio) on
            socials? AI-made or AI-edited promo media — especially
            realistic AI voices, faces or scenes — should carry the
            destination app&apos;s own AI label plus a caption
            disclosure. Exact steps + free caption copy below; this
            exports nothing extra and the kit charge above is unchanged.
          </p>
          <AiLabelSharePanel
            title={kit.title || title || "My launch"}
            exportHint="Promo share: steps + caption only here — your kit (QR/palette/media) above is the export you already paid for (5 credits on success, owner free). Use the destination AI-label step + caption line when you post; label steps and caption copy are free."
          />
        </div>)}
    </section>
  );
}
