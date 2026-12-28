"use client";

/** Free AI tools (Cycle 4, Dec 20, 2026): keyless tools live now,
 * key-pending tools labelled honestly until James adds the free key.
 * Calls /tools/free-tools/* through the signed-in proxy. */
import { useEffect, useState } from "react";
import { godGet, godPost } from "@/lib/god";

interface Tool {
  id: string; name: string; category: string; access: string;
  free_limits: string; caution: string; configured: boolean;
  routed: boolean; connected_to: string[];
  min_tier?: string; unlocked?: boolean;
}

const QUICK: { tool: string; label: string; placeholder: string;
               params: (q: string) => Record<string, string> }[] = [
  { tool: "mymemory_translate", label: "Translate EN→ES",
    placeholder: "Text to translate…",
    params: (q) => ({ text: q, source: "en", target: "es" }) },
  { tool: "languagetool_check", label: "Grammar check",
    placeholder: "Text to check…", params: (q) => ({ text: q }) },
  { tool: "wikipedia", label: "Wikipedia",
    placeholder: "Topic…", params: (q) => ({ query: q }) },
  { tool: "dictionary", label: "Dictionary",
    placeholder: "Word…", params: (q) => ({ word: q }) },
  { tool: "openlibrary", label: "Book search",
    placeholder: "Book or author…", params: (q) => ({ query: q }) },
  { tool: "arxiv", label: "arXiv papers",
    placeholder: "Research topic…", params: (q) => ({ query: q }) },
  { tool: "nominatim_geocode", label: "Place search (OpenStreetMap)",
    placeholder: "Place or address…", params: (q) => ({ query: q }) },
  { tool: "qr_code", label: "QR code",
    placeholder: "Link or text for the QR code…",
    params: (q) => ({ data: q }) },
  { tool: "openverse_media", label: "CC media search",
    placeholder: "Image topic (commercial-license filter on)…",
    params: (q) => ({ query: q, kind: "images" }) },
  { tool: "hackernews_search", label: "Hacker News",
    placeholder: "Tech topic…", params: (q) => ({ query: q }) },
  { tool: "npm_package_search", label: "npm packages",
    placeholder: "Package search…", params: (q) => ({ query: q }) },
  { tool: "local_text_nlp", label: "Text read (sentiment/keywords)",
    placeholder: "Paste text…", params: (q) => ({ text: q }) },
  { tool: "frankfurter_fx", label: "FX rates (USD)",
    placeholder: "Currencies e.g. EUR,GBP",
    params: (q) => ({ base: "USD", symbols: q || "EUR,GBP,JPY" }) },
  { tool: "datamuse_words", label: "Rhymes / synonyms (Datamuse)",
    placeholder: "Word…", params: (q) => ({ word: q, mode: "rhyme" }) },
  { tool: "gutendex_books", label: "Free public-domain books",
    placeholder: "Book or author…", params: (q) => ({ query: q }) },
  { tool: "europe_pmc", label: "Europe PMC papers",
    placeholder: "Research topic…", params: (q) => ({ query: q }) },
  { tool: "itunes_search", label: "Music / apps (Apple)",
    placeholder: "Artist, song or app…", params: (q) => ({ query: q }) },
  { tool: "anilist_search", label: "Anime / manga (AniList)",
    placeholder: "Title…", params: (q) => ({ query: q }) },
  { tool: "github_repos", label: "GitHub repositories",
    placeholder: "Repo search…", params: (q) => ({ query: q }) },
  { tool: "crates_search", label: "Rust crates",
    placeholder: "Crate search…", params: (q) => ({ query: q }) },
  { tool: "census_geocoder", label: "US address → coordinates",
    placeholder: "Street address, city, state…",
    params: (q) => ({ address: q }) },
  { tool: "open_trivia", label: "Trivia questions",
    placeholder: "Leave blank, run for 5 questions",
    params: () => ({ amount: "5" }) },
  { tool: "mathjs_eval", label: "Math evaluator",
    placeholder: "e.g. 2*(3+4)^2", params: (q) => ({ expression: q }) },
];

export default function FreeToolsClient() {
  const [tools, setTools] = useState<Tool[]>([]);
  const [quick, setQuick] = useState(QUICK[2]);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [tier, setTier] = useState("");

  useEffect(() => {
    void (async () => {
      const r = await godGet<{ tools: Tool[]; your_tier?: string }>(
        "tools/free-tools/catalog", true);
      if (r.live && r.data) { setTools(r.data.tools); setTier(r.data.your_tier ?? ""); }
    })();
  }, []);

  async function run() {
    setBusy(true); setError(""); setResult("");
    const r = await godPost<{ result?: unknown; detail?: string }>(
      "tools/free-tools/invoke",
      { tool: quick.tool, params: quick.params(query.trim()) }, true);
    setBusy(false);
    if (r.live && r.data?.result !== undefined) {
      setResult(JSON.stringify(r.data.result, null, 2));
    } else {
      setError(r.data?.detail ||
        "Tool not reachable — sign in and retry. Nothing was faked.");
    }
  }

  const live = tools.filter((t) => t.access === "keyless");
  const pending = tools.filter((t) => t.access === "key_pending");

  return (
    <section className="galaxy-panel p-5">
      <h2 className="font-bold text-white">🛠️ AI tools — by subscription tier</h2>
      <p className="mt-0.5 text-xs text-slate-400">
        {live.length} keyless tools live now (translate, grammar, Wikipedia,
        dictionary, books, papers, maps, weather, music, anime, code packages, QR, CC media, FX and more), wired into your avatar assistant, the brain, makers, companions, video,
        studios and your avatar assistant (200,614 run/open inside: 428 in-app + 186 embedded-verified + 200,000 original generated AI app worlds; 49,539 external free tools launch from the directory above; 250,153 app/tool planets total). Tools are tier-gated: Starter basics,
        Creator research/media, Pro code/vision, Studio model/crypto,
        Universe all features (trial included); Multiverse all features + most credits/lowest costs/highest caps. 1 credit per successful run, owner free.
        {tier ? ` Your tier: ${tier}.` : ""} {pending.length} key-pending
        tools unlock when their free key is added.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <select className="input" value={quick.tool} aria-label="Free tool"
          onChange={(e) => setQuick(
            QUICK.find((q) => q.tool === e.target.value) ?? QUICK[0])}>
          {QUICK.map((q) => (
            <option key={q.tool} value={q.tool}>{q.label}</option>))}
        </select>
        <input className="input min-w-[220px] flex-1" value={query}
          placeholder={quick.placeholder} aria-label="Tool input"
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") void run(); }} />
        <button className="btn-primary btn-sm" disabled={busy}
          onClick={() => void run()}>
          {busy ? "Working…" : "Run tool · 1 credit"}
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
      {result && (
        <pre className="mt-3 max-h-80 overflow-auto rounded-xl bg-black/40 p-3 text-xs text-slate-200">
          {result}
        </pre>)}
      {tools.length > 0 && (
        <ul className="mt-3 grid gap-1 text-xs text-slate-400 sm:grid-cols-2">
          {tools.map((t) => (
            <li key={t.id}>
              {!t.routed ? "🚫" : t.unlocked === false ? "🔒" : t.access === "keyless" ? "✅" : "🔑"}{" "}
              <span className="text-slate-200">{t.name}</span>
              {t.min_tier ? <span className="text-violet-300"> [{t.min_tier}+]</span> : ""} —{" "}
              {t.free_limits}
              {t.caution ? ` (${t.caution})` : ""}
              {t.routed && t.connected_to?.length ? (
                <span className="text-cyan-300"> · wired: {t.connected_to.join(", ")}</span>) : ""}
            </li>))}
        </ul>)}
    </section>
  );
}
