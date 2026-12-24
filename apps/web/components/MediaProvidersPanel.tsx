"use client";

/* Free image + video providers & tools (Dec 23, 2026 7:10 PM EST,
 * James). Real lanes only: Cloudflare FLUX (free Neurons) ->
 * Pollinations keyless -> AI Horde anonymous fallback for image
 * generation; Openverse/Wikimedia/NASA/Internet Archive keyless
 * stock search with licence + attribution per item; Unsplash when
 * keyed. Paid/trial providers (HF Inference credits, Stability,
 * Leonardo, Ideogram, Freepik) honestly rejected — never faked.
 * Video: stock search + Starframe animated WebM renderer labelled
 * animated; photoreal text-to-video is launch/embed planets only.
 * Credits shown first, success-only, owner free. */
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import Card from "@/components/Card";
import { godGet, godPost } from "@/lib/god";

/* v40 AI labels: lazy chunk, shown at the generated-image
 * download/share point (generation charge unchanged). */
const AiLabelSharePanel = dynamic(
  () => import("@/components/AiLabelSharePanel"),
  { ssr: false, loading: () => (
    <p role="status" className="mt-3 text-sm text-slate-300">
      🏷️ Summoning AI-label share steps…
    </p>) });


interface Provider { provider: string; kind: string; free_limits: string;
  commercial: string; key_needed: boolean; env_names: string[];
  status: string; note: string }
interface StockItem { title: string; url: string; media_url?: string;
  thumbnail?: string; provider: string; kind: string; license: string;
  attribution: string }

export default function MediaProvidersPanel() {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [tools, setTools] = useState<{ name: string; href: string; what: string }[]>([]);
  const [q, setQ] = useState("galaxy nebula");
  const [kind, setKind] = useState<"image" | "video">("image");
  const [stock, setStock] = useState<StockItem[]>([]);
  const [prompt, setPrompt] = useState("A dreamy galaxy wizard planet with lanterns, cinematic");
  const [image, setImage] = useState<{ url: string; provider: string; license: string; prompt: string } | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    godGet<{ providers: Provider[]; tools: typeof tools }>(
      "v1/media/providers", true).then((r) => {
      if (r.live && r.data) {
        setProviders(r.data.providers);
        setTools(r.data.tools);
      }
    });
  }, []);

  const searchStock = async () => {
    if (!q.trim() || busy) return;
    setBusy(true); setNote("");
    const r = await godPost<{ results: StockItem[]; credits_charged: number;
      errors: Record<string, string> }>(
      "v1/media/stock-search", { q, kind, limit: 12 }, true)
      .catch(() => null);
    setBusy(false);
    if (r?.live && r.data) {
      setStock(r.data.results);
      const errs = Object.keys(r.data.errors || {});
      setNote(`${r.data.results.length} free ${kind} results`
        + (r.data.credits_charged ? ` · ${r.data.credits_charged} credit charged` : " · no charge (owner free / empty)")
        + (errs.length ? ` · lanes down right now: ${errs.join(", ")} (labelled, others served)` : "")
        + ". Keep each item's licence + attribution when you publish.");
    } else {
      setNote(r?.error || "Stock search unreachable — nothing charged. Sign in and try again.");
    }
  };

  const generate = async () => {
    if (!prompt.trim() || busy) return;
    setBusy(true); setNote("");
    const r = await godPost<{ image_data_url: string; provider: string;
      license: string; credits_charged: number }>(
      "v1/media/image-generate", { prompt, width: 512, height: 512 }, true)
      .catch(() => null);
    setBusy(false);
    if (r?.live && r.data) {
      setImage({ url: r.data.image_data_url, provider: r.data.provider,
                 license: r.data.license, prompt });
      setNote(`Image generated via ${r.data.provider}`
        + (r.data.credits_charged ? ` · ${r.data.credits_charged} credits charged` : " · owner free")
        + `. ${r.data.license}`);
    } else {
      setNote(r?.error || "All free image lanes failed right now — nothing generated, nothing charged, nothing faked. Try again in a minute (Pollinations keyless lane is 1 image/45s).");
    }
  };

  return (
    <Card title="🎨 Free image & video providers + tools"
      sub="Got for your app: real free lanes only — no paid/trial/card-gated provider enabled. Credits shown first, charged on success only, owner free.">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <h3 className="font-semibold text-white">🖼️ Generate an image (5 credits on success)</h3>
          <p className="text-xs text-slate-400">
            Router: Cloudflare FLUX.1 schnell (10,000 free Neurons/day) → Pollinations
            keyless (1/45s, small logo) → AI Horde anonymous queue (slow, labelled).
            NSFW/face-swap/impersonation prompts blocked, never charged.
          </p>
          <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={2}
            className="w-full rounded-lg bg-slate-800 px-3 py-2 text-white"
            aria-label="Image prompt" />
          <button onClick={generate} disabled={busy}
            className="rounded-full bg-fuchsia-600 px-4 py-2 font-semibold text-white disabled:opacity-50">
            {busy ? "Working…" : "Generate image (5 credits on success)"}
          </button>
          {image && (
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.url} alt={prompt} className="max-w-full rounded-2xl" />
              <figcaption className="text-xs text-slate-400 mt-1">
                Via {image.provider} · {image.license}
              </figcaption>
              <a href={image.url} download="magic-of-ai-image.png"
                className="text-cyan-200 text-sm hover:underline">Download image (original, unchanged)</a>
              <AiLabelSharePanel
                title={image.prompt.slice(0, 80)}
                defaultRealistic
                imageUrl={image.url}
                originalUrl={image.url}
                originalFilename="magic-of-ai-image.png"
                filename="magic-of-ai-image-ai-labelled.png"
              />
            </figure>
          )}
          <div className="flex flex-wrap gap-2">
            {tools.map((t) => (
              <Link key={t.href + t.name} href={t.href}
                className="rounded-full bg-slate-700 px-3 py-1.5 text-xs font-semibold text-white"
                title={t.what}>{t.name} →</Link>
            ))}
          </div>
          <p className="text-xs text-slate-400">
            Video tools: Starframe Cinema animated storyboard/Ken Burns/slideshow/
            captions/music/voice WebM renderer (labelled animated — photoreal
            text-to-video GPU models are directory launch/embed planets, never faked),
            Starcut Editor trim/crop/speed/filters/subtitles/thumbnail/GIF/frames.
          </p>
        </div>

        <div className="space-y-3">
          <h3 className="font-semibold text-white">🎞️ Free stock image/video search (1 credit on results)</h3>
          <p className="text-xs text-slate-400">
            Openverse (commercial-licence filter) · Wikimedia Commons · NASA Library ·
            Internet Archive — keyless, licence + attribution on every item. Unsplash
            joins when its key is in Vercel.
          </p>
          <div className="flex flex-wrap gap-2">
            <input value={q} onChange={(e) => setQ(e.target.value)}
              className="min-w-[180px] flex-1 rounded-full bg-slate-800 px-4 py-2 text-white"
              aria-label="Stock search query" />
            <select value={kind} onChange={(e) => setKind(e.target.value as "image" | "video")}
              className="rounded-full bg-slate-800 px-3 py-2 text-white" aria-label="Stock kind">
              <option value="image">🖼️ Images</option>
              <option value="video">🎬 Videos</option>
            </select>
            <button onClick={searchStock} disabled={busy}
              className="rounded-full bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-50">
              Search stock (1 credit on results)
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {stock.map((s, i) => (
              <article key={`${s.url}-${i}`} className="rounded-2xl border border-white/10 bg-white/5 p-2 space-y-1">
                {s.thumbnail && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={s.thumbnail} alt="" loading="lazy"
                    className="h-28 w-full rounded-xl object-cover" />
                )}
                <h4 className="text-sm font-semibold text-white line-clamp-2">
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                    {s.title}</a>
                </h4>
                <p className="text-[11px] text-slate-400">
                  {s.provider} · {s.license}<br />{s.attribution}
                </p>
                {s.kind === "video" && s.media_url && s.media_url !== s.url && (
                  <a href={s.media_url} target="_blank" rel="noopener noreferrer"
                    className="text-xs text-cyan-200 hover:underline">Open video file ↗</a>
                )}
              </article>
            ))}
          </div>
        </div>
      </div>
      {note && <p className="mt-3 text-sm text-amber-200" role="status">{note}</p>}

      {providers.length > 0 && (
        <details className="mt-4 text-sm text-slate-300">
          <summary className="cursor-pointer text-cyan-200">
            Provider matrix — free limits, commercial licence, key status (names only)
          </summary>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {providers.map((p) => (
              <div key={p.provider} className="rounded-2xl border border-white/10 bg-white/5 p-3">
                <p className="font-semibold text-white">{p.provider}
                  <span className="text-slate-400 font-normal"> · {p.kind} · {p.status}</span></p>
                <p className="text-xs mt-1"><b className="text-slate-200">Free:</b> {p.free_limits}</p>
                <p className="text-xs"><b className="text-slate-200">Commercial:</b> {p.commercial}</p>
                <p className="text-xs"><b className="text-slate-200">Key:</b>{" "}
                  {p.key_needed ? p.env_names.join(" + ") || "required" : "none (keyless)"}</p>
                <p className="text-xs text-slate-400">{p.note}</p>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-400">
            James key steps (secure entry / your Vercel paste, never chat): Unsplash
            Access Key → UNSPLASH_ACCESS_KEY activates stock photos; Cloudflare token +
            account ID already power Workers AI when present; optional free Openverse
            OAuth and AI Horde registered key raise limits/priority. Pixabay needs a
            fresh key only if you choose it. No paid top-ups without your approval.
          </p>
        </details>
      )}
    </Card>
  );
}
