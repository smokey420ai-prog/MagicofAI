"use client";

/* Oracle Lantern — the Search Engine Planet (Dec 23, 2026 7:07 PM
 * EST, James: "make a search engine planet to be able to search
 * anything on the internet through that planet"). Original coined
 * name; counts INSIDE the 1,000,153 (app-tool-50140, in-app flagship
 * slot). Starwire Prime stays biggest planet / news capital; Oracle
 * Lantern is the internet gateway.
 *
 * Core first: real search engine — web + news always, images/video
 * tabs ONLY when a configured free provider actually serves them
 * (modes come from the backend, never faked). AI answer synthesis
 * with citations, follow-up context, source cards with domain/
 * snippet, unified Multiverse internal results (1,000,153 planets)
 * clearly labelled, bookmarks/collections + user-controlled history
 * (delete/export, private, never sold), voice search + spoken
 * answers, related searches. Provider fabric: Tavily/Jina/Serper
 * keyed lanes + TinyFish/Exa/Linkup/Brave/You.com/Diffbot when James
 * pastes verified free keys into Vercel + keyless Wikipedia/
 * DuckDuckGo/Hacker News fallback, degraded mode labelled.
 * Safety: family safe-search defaults, no paywall/login bypass, no
 * pirated-content facilitation, short snippets + citations/links.
 * Credits: search 1 credit shown first, charged only when real
 * sources return; owner free. Internal previews free; entering a
 * planet counts allowance once. */
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import PlanetCast from "@/components/PlanetCast";
import PlanetPackagePanel from "@/components/PlanetPackagePanel";
import MediaProvidersPanel from "@/components/MediaProvidersPanel";
import CpuStudioPanel from "@/components/CpuStudioPanel";
import { aiSearchModes, aiWebSearch, type WebSearchResult } from "@/lib/nonai";
import { registryGet, type PlanetSummary } from "@/lib/planetRegistry";
import FlagshipDepthPanel from "@/components/FlagshipDepthPanel";
import AvatarMovementStage from "@/components/AvatarMovementStage";
import { flagshipScene } from "@/lib/fineDetailV31";

const DISTRICTS = [
  ["📚 Library of Web", "General web results, librarian guides, citation desks"],
  ["📰 News Observatory", "Live news mode + Starwire ticker screens"],
  ["🌌 Image Nebula", "Image results when a configured free provider serves them"],
  ["🎞️ Video Vista", "Video results when a configured free provider serves them"],
  ["🎓 Scholar Towers", "Research hunts, source trails, fact-check quests"],
  ["🏪 Local Markets", "Local/business lookups and marketplace portals"],
  ["🔬 Science Labs", "Science/data questions with cited findings"],
  ["🛸 Lantern Dock", "Spaceship dock — arrive from any planet, journey onward"],
] as const;

const HIST_KEY = "moa-oracle-history";
const SAVE_KEY = "moa-oracle-saved";

interface Saved { title: string; url: string; collection: string }

function domainOf(url?: string): string {
  try { return url ? new URL(url).hostname.replace(/^www\./, "") : ""; }
  catch { return ""; }
}

export default function SearchPlanetClient() {
  const [q, setQ] = useState("");
  const [mode, setMode] = useState("web");
  const [modes, setModes] = useState<string[]>(["web", "news"]);
  const [degraded, setDegraded] = useState(false);
  const [providers, setProviders] = useState<{ provider: string; state: string }[]>([]);
  const [result, setResult] = useState<WebSearchResult | null>(null);
  const [internal, setInternal] = useState<PlanetSummary[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [followUps, setFollowUps] = useState<{ q: string }[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [saved, setSaved] = useState<Saved[]>([]);
  const [domainFilter, setDomainFilter] = useState("");
  const [speak, setSpeak] = useState(false);
  const [listening, setListening] = useState(false);
  const [detective, setDetective] = useState("");
  const recRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    try {
      setHistory(JSON.parse(localStorage.getItem(HIST_KEY) || "[]"));
      setSaved(JSON.parse(localStorage.getItem(SAVE_KEY) || "[]"));
    } catch { /* fresh */ }
    aiSearchModes().then((r) => {
      if (r.live && r.data) {
        setModes(r.data.modes);
        setDegraded(r.data.degraded);
        setProviders(r.data.providers || []);
      }
    });
    return () => { try { window.speechSynthesis?.cancel(); } catch { /* noop */ } };
  }, []);

  const persistHistory = (next: string[]) => {
    setHistory(next);
    try { localStorage.setItem(HIST_KEY, JSON.stringify(next)); } catch { /* noop */ }
  };
  const persistSaved = (next: Saved[]) => {
    setSaved(next);
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(next)); } catch { /* noop */ }
  };

  const run = async (query: string, modeOverride?: string) => {
    const queryText = query.trim();
    if (!queryText || busy) return;
    const m = modeOverride ?? mode;
    setBusy(true); setNote("");
    const [web, planets] = await Promise.all([
      aiWebSearch(queryText, m, followUps),
      registryGet<{ planets: PlanetSummary[]; total: number }>(
        `planets/browse?q=${encodeURIComponent(queryText)}&page_size=6`),
    ]);
    setBusy(false);
    setInternal(planets?.planets ?? []);
    if (!web.live || !web.data) {
      setResult(null);
      setNote("Search lanes unreachable right now — you were not charged. Internal Multiverse results below still work; try again in a moment.");
      return;
    }
    setResult(web.data);
    if (web.data.available_modes?.length) setModes(web.data.available_modes);
    setDegraded(Boolean(web.data.degraded));
    setFollowUps((h) => [...h.slice(-4), { q: queryText }]);
    persistHistory([queryText, ...history.filter((x) => x !== queryText)].slice(0, 50));
    setNote(web.data.sources?.length
      ? `${web.data.note} ${web.data.credits_charged ? `${web.data.credits_charged} credit charged (real sources returned).` : "Owner free / no charge."}`
      : `${web.data.note} Not charged.`);
    if (speak && web.data.answer && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(web.data.answer.slice(0, 600)));
      } catch { /* text remains */ }
    }
  };

  const voiceSearch = () => {
    const w = window as unknown as {
      webkitSpeechRecognition?: new () => {
        lang: string; interimResults: boolean;
        onresult: ((e: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void) | null;
        onend: (() => void) | null; start: () => void; stop: () => void;
      };
      SpeechRecognition?: new () => never;
    };
    const Rec = w.webkitSpeechRecognition;
    if (!Rec) { setNote("Voice search needs a browser with speech recognition — typing works everywhere."); return; }
    const rec = new Rec();
    rec.lang = "en-US"; rec.interimResults = false;
    rec.onresult = (e) => {
      const text = e.results[0][0].transcript;
      setQ(text); void run(text);
    };
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  };

  const sources = useMemo(() => {
    const rows = result?.sources ?? [];
    return domainFilter
      ? rows.filter((s) => domainOf(s.url).includes(domainFilter.toLowerCase()))
      : rows;
  }, [result, domainFilter]);

  const related = useMemo(() => {
    if (!q.trim()) return [];
    const base = q.trim();
    return [`${base} explained simply`, `${base} latest news`,
            `${base} how to start`, `${base} best free tools`,
            `${base} facts and sources`];
  }, [q]);

  const liveLanes = providers.filter((p) => p.state === "configured").map((p) => p.provider);
  const pendingLanes = providers.filter((p) => p.state === "key_pending_free").map((p) => p.provider);
  const keylessLanes = providers.filter((p) => p.state === "keyless_free").map((p) => p.provider);

  return (
    <main id="main-content" className="mx-auto max-w-6xl px-4 py-8 space-y-5">
      <header className="text-center space-y-2">
        <p className="text-5xl" aria-hidden>🏮</p>
        <h1 className="text-3xl font-bold text-white">Oracle Lantern — Search Engine Planet</h1>
        <p className="text-slate-300 max-w-3xl mx-auto">
          Search anything on the internet through this planet — web + news with cited AI
          answers, plus unified search across all 1,000,153 base Multiverse planets plus James-published additions, tools,
          skills and published creations. Starwire Prime is the news capital; Oracle
          Lantern is your internet gateway. Planet <code>app-tool-50140</code> inside the
          1,000,153 — 5,000+ librarian/oracle/researcher citizens when featured, every
          citizen with their own mini-quest + brain below.
        </p>
        <p className="text-xs text-slate-400">
          Search = 1 credit shown first, charged only when real sources return · owner
          free · internal planet previews free (entering counts allowance once) · safe
          search family defaults · no paywall/login bypass · snippets short with
          citations · history private on your device, never sold, delete/export anytime.
        </p>
        {providers.length > 0 && (
          <p className="text-xs text-slate-400" role="status">
            Provider lanes — live: {liveLanes.join(", ") || "none keyed yet"} ·
            keyless free: {keylessLanes.join(", ")} ·
            key-pending (activates when James pastes verified free keys into Vercel):{" "}
            {pendingLanes.join(", ") || "none"}
            {degraded ? " · ⚠️ degraded keyless mode labelled honestly" : ""}
          </p>
        )}
      </header>

      <Card title="🔎 Search the internet + the Multiverse"
        sub="Core first — the search engine is never gated behind quests or mini-games.">
        <form onSubmit={(e) => { e.preventDefault(); void run(q); }}
          className="flex flex-wrap gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Ask anything — a question, topic, how-to, latest news…"
            aria-label="Search query"
            className="min-w-[240px] flex-1 rounded-full bg-slate-800 px-4 py-3 text-white" />
          <button type="submit" disabled={busy}
            className="rounded-full bg-fuchsia-600 px-5 py-3 font-semibold text-white disabled:opacity-50">
            {busy ? "Searching…" : "Search (1 credit on success)"}
          </button>
          <button type="button" onClick={voiceSearch}
            className="rounded-full bg-slate-700 px-4 py-3 font-semibold text-white"
            aria-pressed={listening}>
            {listening ? "🎙️ Listening…" : "🎙️ Voice search"}
          </button>
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input type="checkbox" checked={speak} onChange={(e) => setSpeak(e.target.checked)} />
            Speak answers
          </label>
        </form>
        <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label="Search modes">
          {modes.map((m) => (
            <button key={m} role="tab" aria-selected={mode === m}
              onClick={() => { setMode(m); if (q.trim()) void run(q, m); }}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ${mode === m ? "bg-fuchsia-600 text-white" : "bg-slate-700 text-slate-100"}`}>
              {m === "web" ? "🌐 Web" : m === "news" ? "📰 News" : m === "images" ? "🖼️ Images" : "🎬 Videos"}
            </button>
          ))}
          <span className="text-xs text-slate-500 self-center">
            Image/video tabs run on real free stock lanes (Openverse/Wikimedia/NASA/
            Internet Archive, licence + attribution per item) or Serper/Brave when keyed.
          </span>
        </div>
        {followUps.length > 0 && (
          <p className="mt-2 text-xs text-slate-400">
            Follow-up context on: {followUps.map((f) => f.q).join(" → ")} — ask “what about…?” and it keeps the topic.
            <button className="ml-2 underline" onClick={() => setFollowUps([])}>Clear context</button>
          </p>
        )}
        {note && <p className="mt-2 text-sm text-amber-200" role="status">{note}</p>}
        {related.length > 0 && result && (
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="text-xs text-slate-400 self-center">Related:</span>
            {related.map((r) => (
              <button key={r} onClick={() => { setQ(r); void run(r); }}
                className="rounded-full bg-slate-700 px-2 py-1 text-xs text-slate-100">{r}</button>
            ))}
          </div>
        )}
      </Card>

      {result?.answer && (
        <Card title="✨ AI answer with citations"
          sub={`Confidence ${result.confidence ?? "—"} · every claim traces to the sources below · verify before acting on important decisions.`}>
          <p className="text-slate-200 whitespace-pre-wrap">{result.answer}</p>
          {(result.findings ?? []).length > 0 && (
            <ul className="mt-3 list-disc pl-5 text-sm text-slate-300 space-y-1">
              {result.findings.map((f, i) => (
                <li key={i}>{f.text} <span className="text-cyan-200">{f.citation}</span></li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {result && (
        <Card title={`🌐 Internet sources (${sources.length})`}
          sub="Real results only — favicon/domain/snippet/date where the provider returns them. Open the source portal to read at the original site.">
          <label className="text-sm text-slate-300">Filter by domain
            <input value={domainFilter} onChange={(e) => setDomainFilter(e.target.value)}
              placeholder="e.g. wikipedia.org"
              className="ml-2 rounded-lg bg-slate-800 px-3 py-1.5 text-white" />
          </label>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {sources.map((s, i) => (
              <article key={`${s.url}-${i}`} className="rounded-2xl border border-white/10 bg-white/5 p-3 space-y-1">
                <p className="text-xs text-slate-400">
                  {domainOf(s.url) && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`https://www.google.com/s2/favicons?domain=${domainOf(s.url)}&sz=16`}
                      alt="" width={16} height={16} className="mr-1 inline rounded" />
                  )}
                  {domainOf(s.url) || s.provider || "source"}
                  {s.provider ? ` · via ${s.provider}` : ""}
                </p>
                <h3 className="font-semibold text-white">
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                    {s.title || s.url}</a>
                </h3>
                <p className="text-sm text-slate-300 line-clamp-4">{s.snippet || s.excerpt || s.content || ""}</p>
                {s.thumbnail && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={s.thumbnail} alt="" className="max-h-40 rounded-xl" loading="lazy" />
                )}
                <div className="flex gap-2 pt-1">
                  <a href={s.url} target="_blank" rel="noopener noreferrer"
                    className="rounded-full bg-indigo-600 px-3 py-1 text-xs font-semibold text-white">
                    Open source portal ↗</a>
                  <button onClick={() => s.url && persistSaved(
                      [{ title: s.title || s.url, url: s.url, collection: "Saved" },
                       ...saved.filter((x) => x.url !== s.url)].slice(0, 100))}
                    className="rounded-full bg-slate-700 px-3 py-1 text-xs font-semibold text-white">
                    🔖 Save to collection</button>
                </div>
              </article>
            ))}
          </div>
          {sources.length === 0 && (
            <p className="text-sm text-slate-400">No sources matched — not charged for empty results. Reword or clear the domain filter.</p>
          )}
        </Card>
      )}

      {internal.length > 0 && (
        <Card title="🪐 Inside the Multiverse (unified results)"
          sub="Clearly labelled internal results — planets/tools matching your search. Preview free; entering counts allowance once, actions cost credits.">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {internal.map((p) => (
              <article key={p.id} className="rounded-2xl border border-white/10 bg-white/5 p-3">
                <p className="text-xs text-slate-400">{p.icon} {p.class_label} · {p.id}</p>
                <h3 className="font-semibold text-white">
                  <Link href={p.detail_path} className="hover:underline">{p.name}</Link></h3>
                <p className="text-sm text-slate-300">{p.genre} · {p.setting}</p>
                <p className="text-xs text-slate-400 line-clamp-2">{p.flavor}</p>
              </article>
            ))}
          </div>
          <p className="mt-2 text-sm">
            <Link href={`/planets?q=${encodeURIComponent(q)}`} className="text-cyan-200 hover:underline">
              Search all planets in the registry (1,000,153 base + James additions) →</Link>
            {" · "}
            <Link href="/starwire" className="text-cyan-200 hover:underline">
              Published creations on Starwire Prime →</Link>
          </p>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Card title="🕘 Your search history (private, yours)"
          sub="Stored only on this device. Never sold. Delete or export anytime.">
          {history.length === 0
            ? <p className="text-sm text-slate-400">No searches yet on this device.</p>
            : (
              <>
                <div className="flex flex-wrap gap-2">
                  {history.slice(0, 20).map((h) => (
                    <button key={h} onClick={() => { setQ(h); void run(h); }}
                      className="rounded-full bg-slate-700 px-2 py-1 text-xs text-slate-100">{h}</button>
                  ))}
                </div>
                <div className="mt-3 flex gap-2">
                  <button onClick={() => persistHistory([])}
                    className="rounded-full bg-red-700 px-3 py-1.5 text-sm font-semibold text-white">
                    Delete history</button>
                  <button onClick={() => {
                      const blob = new Blob([JSON.stringify({ history, saved }, null, 2)],
                        { type: "application/json" });
                      const a = document.createElement("a");
                      a.href = URL.createObjectURL(blob);
                      a.download = "oracle-lantern-search-export.json";
                      a.click();
                      URL.revokeObjectURL(a.href);
                    }}
                    className="rounded-full bg-slate-700 px-3 py-1.5 text-sm font-semibold text-white">
                    Export history + saved</button>
                </div>
              </>
            )}
        </Card>
        <Card title="🔖 Saved collections" sub="Bookmarks you keep on this device.">
          {saved.length === 0
            ? <p className="text-sm text-slate-400">Save any source above to start a collection.</p>
            : (
              <ul className="space-y-1 text-sm">
                {saved.slice(0, 20).map((s) => (
                  <li key={s.url} className="flex items-center gap-2">
                    <a href={s.url} target="_blank" rel="noopener noreferrer"
                      className="text-cyan-200 hover:underline line-clamp-1">{s.title}</a>
                    <span className="text-xs text-slate-500">{domainOf(s.url)}</span>
                    <button aria-label={`Remove ${s.title}`}
                      onClick={() => persistSaved(saved.filter((x) => x.url !== s.url))}
                      className="text-slate-400 hover:text-white">✕</button>
                  </li>
                ))}
              </ul>
            )}
        </Card>
      </div>

      <Card title="🏮 Planet districts" sub="The search world on top of the engine — explore after you search; the core is never gated.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {DISTRICTS.map(([name, blurb]) => (
            <div key={name} className="rounded-2xl border border-white/10 bg-white/5 p-3">
              <h3 className="font-semibold text-white text-sm">{name}</h3>
              <p className="text-xs text-slate-300 mt-1">{blurb}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm text-slate-300">
          Quests: research hunts, citation quests, and the fact-check arc against the{" "}
          <b className="text-white">Misinformation Trickster</b> — beat rumors with sources,
          never with shouting; nonviolent, family-safe, redemption path included.
          Research parties: invite friends to search together; stranger voice off by
          default, block = mutual invisibility everywhere, report/moderation one tap.
          Screens show only real aggregate/opt-in trending — no fake activity.{" "}
          <Link href="/ship-ai" className="text-cyan-200 hover:underline">Dock your ship + crew →</Link>
        </p>
        <div className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-3 text-sm">
          <h3 className="font-semibold text-white">🕵️ Mini-game: Source Detective</h3>
          <p className="text-slate-300 mt-1">
            A citizen claims: “The Moon is made of green cheese — a random comment said so.”
            Best detective move?
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {[
              ["Share it fast before checking", "❌ The Trickster wins that round — check first, share second."],
              ["Search it here and compare cited sources", "✅ Exactly — Oracle Lantern way: cited sources beat rumors. +5 stars in your journal."],
              ["Argue louder in chat", "❌ Volume is not evidence. Bring a source instead."],
            ].map(([label, verdict]) => (
              <button key={label} onClick={() => setDetective(verdict)}
                className="rounded-full bg-slate-700 px-3 py-1.5 text-xs font-semibold text-white">
                {label}</button>
            ))}
          </div>
          {detective && <p className="mt-2 text-amber-200" role="status">{detective}</p>}
          <p className="mt-1 text-xs text-slate-500">
            More mini-games (trivia, keyword race) live in the planet package below.
          </p>
        </div>
      </Card>

      <MediaProvidersPanel />

      <CpuStudioPanel />

      <PlanetCast planet="Oracle Lantern" galaxy="Search Engine Planet"
        skills={["Research & search", "Citations & source trail"]}
        description="Librarians, oracles and researcher citizens who help you search anything and check every source."
        runsInside featured />
      <PlanetPackagePanel cls="featured" name="Oracle Lantern"
        genre="Research & Search" setting="the Library of Web"
        coreLabel="Oracle Lantern search engine"
        skillLabels={["Research & search", "Citations & source trail"]}
        featured />
      <AvatarMovementStage scene={flagshipScene("oracle")} />
      <FlagshipDepthPanel id="oracle-lantern" />
    </main>
  );
}
