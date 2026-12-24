"use client";
/* Magic Theater Planet (Dec 24, 2026 — James direction).
 * Legally-free movies/TV (public domain + CC open movies from the
 * Internet Archive, rights/resolution labelled per title, 4K only
 * where the source truly has 2160p), Magic Originals + Agent Studio
 * premieres (CPU animated, honest resolution), user premieres that
 * auto-list here + Starwire on publish, and a private own-media
 * screening room (files stay on your phone in IndexedDB — cloud
 * upload is not claimed). Browsing/previews free; watch session
 * 1 credit or creator ticket shown first, success-only, owner free.
 * No piracy sources, no unauthorized downloads, ever. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";

/* v41 AI labels for user premieres: lazy chunk, steps + caption only
 * for video/audio (no labelled-file download here, so nothing can
 * bypass existing publish/download charges). */
const AiLabelSharePanel = dynamic(
  () => import("@/components/AiLabelSharePanel"),
  { ssr: false, loading: () => (
    <p role="status" className="mt-3 text-sm opacity-80">
      🏷️ Summoning AI-label share steps…
    </p>) });
/* v42 Starstream: lazy realtime nudge lane for the watch-party
 * balcony (only once a party code exists); party state/playback
 * polling stays the record — never frame-synced claims. */
const StarstreamPresence = dynamic(
  () => import("@/components/StarstreamPresence"),
  { ssr: false });
import { godGet, godPost } from "@/lib/god";
import { chargeLocalTool } from "@/lib/localToolCharge";
import CreditPackStore from "@/components/CreditPackStore";
import LivingFace from "@/components/LivingFace";
/* v41: below-fold planet-life scene is a lazy chunk so Theater
 * first load does not carry the movement stage. */
const AvatarMovementStage = dynamic(
  () => import("@/components/AvatarMovementStage"),
  { ssr: false, loading: () => (
    <p role="status" className="text-sm opacity-80">
      🚶 Summoning the Theater planet-life scene…
    </p>) });
import { planetScene } from "@/lib/planetScene";

type Item = Record<string, any>;
const SECTIONS: [string, string][] = [
  ["all", "🌌 All Screens"], ["magic_originals", "✨ Magic Originals"],
  ["agent_premieres", "🤖 Agent Premieres (auto)"],
  ["user_premieres", "🎟️ User Premieres"], ["free_classics", "📽️ Free Classics / Internet Free"],
  ["tv_seasons", "📺 TV Seasons"], ["shorts", "🎞️ Shorts"],
];

function posterHue(title: string) {
  let h = 0; for (const c of title) h = (h * 31 + c.charCodeAt(0)) % 360; return h;
}

/* ---- own-media IndexedDB (private, on this phone) ---- */
function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open("moa-theater-own-media", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("media", { keyPath: "name" });
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function ownList(): Promise<any[]> {
  const db = await idb();
  return new Promise((res) => {
    const out: any[] = [];
    const cur = db.transaction("media").objectStore("media").openCursor();
    cur.onsuccess = () => { const c = cur.result; if (c) { out.push(c.value); c.continue(); } else res(out); };
    cur.onerror = () => res(out);
  });
}
async function ownPut(rec: any) {
  const db = await idb();
  return new Promise<void>((res, rej) => {
    const tx = db.transaction("media", "readwrite");
    tx.objectStore("media").put(rec); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error);
  });
}
async function ownDelete(name: string) {
  const db = await idb();
  return new Promise<void>((res) => {
    const tx = db.transaction("media", "readwrite");
    tx.objectStore("media").delete(name); tx.oncomplete = () => res(); tx.onerror = () => res();
  });
}

/* ---- playable Magic Original: CPU canvas animated short ---- */
function OriginalPlayer({ item }: { item: Item }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [captions, setCaptions] = useState(true);
  const [proof, setProof] = useState("");
  function render2160Proof() {
    // Real 3840x2160 CPU canvas frame render + measured-dimension
    // proof. A frame proof is NOT a full-film 4K badge: the title
    // badge upgrades only after a verified 2160p full stream.
    const cv = document.createElement("canvas");
    cv.width = 3840; cv.height = 2160;
    const ctx = cv.getContext("2d"); if (!ctx) { setProof("Canvas unavailable on this device — no proof faked."); return; }
    const W = cv.width, H = cv.height, hue = posterHue(item.title);
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, `hsl(${hue} 70% 12%)`); grad.addColorStop(1, `hsl(${(hue + 70) % 360} 75% 30%)`);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) {
      const x = ((i * 137 + (item.seed ?? 1) * 31) % W), y = ((i * 89) % (H - 300));
      ctx.fillStyle = `hsla(50 100% ${70 + (i % 25)}% / ${0.3 + 0.6 * Math.abs(Math.sin(i))})`;
      ctx.beginPath(); ctx.arc(x, y, 2 + (i % 4), 0, 7); ctx.fill();
    }
    ctx.fillStyle = `hsl(${hue} 60% 20%)`;
    ctx.beginPath(); ctx.ellipse(W * 0.25, H + 120, W * 0.55, 380, 0, 0, 7); ctx.fill();
    ctx.fillStyle = `hsl(${(hue + 40) % 360} 55% 16%)`;
    ctx.beginPath(); ctx.ellipse(W * 0.8, H + 180, W * 0.55, 440, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#ffe9a8"; ctx.beginPath(); ctx.arc(W * 0.72, 320, 110, 0, 7); ctx.fill();
    ctx.fillStyle = `hsl(${hue} 70% 12%)`; ctx.beginPath(); ctx.arc(W * 0.72 + 52, 290, 96, 0, 7); ctx.fill();
    ctx.textAlign = "center"; ctx.fillStyle = "#fff";
    ctx.font = "bold 120px system-ui"; ctx.fillText(item.title, W / 2, H - 300, W - 160);
    ctx.font = "52px system-ui"; ctx.fillStyle = "#e8e4ff";
    ctx.fillText(`${item.genre} · Magic Original · 3840×2160 frame proof (full-film 4K badge pending verified stream)`, W / 2, H - 200, W - 160);
    ctx.font = "44px system-ui";
    ctx.fillText((item.cast ?? []).join(" · "), W / 2, H - 120, W - 160);
    const measured = `${cv.width}×${cv.height}`;
    cv.toBlob((blob) => {
      if (!blob) { setProof("Frame rendered but export failed on this device — nothing claimed."); return; }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${item.id}-2160p-frame-proof.png`;
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      setProof(`✅ Measured ${measured} frame rendered on your CPU and downloaded. Frame proof only — this title's 4K badge still waits for a verified 2160p full stream.`);
    }, "image/png");
  }
  const DURATION = 90;
  const lines: string[] = useMemo(() => [
    `${item.cast?.[0] ?? "Our hero"}: Tonight, the whole planet is watching.`,
    `${item.cast?.[1] ?? "A friend"}: Then we give them a premiere to remember!`,
    item.logline ?? "",
    `${item.cast?.[0] ?? "Our hero"}: Look — three dark moons reflected in the screen… a clue, not a location.`,
    `${item.cast?.[2] ?? "An elder"}: Every story here belongs to everyone who watches with kindness.`,
    "✨ The End — a Magic Original, made by the Agent Studio on CPU. Captions on, always.",
  ], [item]);
  const line = lines[Math.min(lines.length - 1, Math.floor(t / (DURATION / lines.length)))];
  useEffect(() => {
    if (!playing) return;
    const iv = setInterval(() => setT((v) => (v >= DURATION ? DURATION : v + 0.25)), 250);
    return () => clearInterval(iv);
  }, [playing]);
  useEffect(() => {
    const cv = canvasRef.current; if (!cv) return;
    const ctx = cv.getContext("2d"); if (!ctx) return;
    const W = cv.width, H = cv.height, hue = posterHue(item.title);
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, `hsl(${hue} 70% 14%)`); grad.addColorStop(1, `hsl(${(hue + 70) % 360} 75% 30%)`);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) {
      const x = ((i * 137 + (item.seed ?? 1) * 31) % W), y = ((i * 89) % (H - 90));
      ctx.fillStyle = `hsla(50 100% ${70 + (i % 25)}% / ${0.35 + 0.6 * Math.abs(Math.sin(t * 1.4 + i))})`;
      ctx.beginPath(); ctx.arc(x, y, 1.4 + (i % 3), 0, 7); ctx.fill();
    }
    // layered hills / theater marquee / moon
    ctx.fillStyle = `hsl(${hue} 60% 22%)`;
    ctx.beginPath(); ctx.ellipse(W * 0.25, H + 40, W * 0.55, 130, 0, 0, 7); ctx.fill();
    ctx.fillStyle = `hsl(${(hue + 40) % 360} 55% 18%)`;
    ctx.beginPath(); ctx.ellipse(W * 0.8, H + 60, W * 0.55, 150, 0, 0, 7); ctx.fill();
    const mx = W * (0.15 + 0.7 * (t / DURATION)), my = 70 + Math.sin(t / 6) * 14;
    ctx.fillStyle = "#ffe9a8"; ctx.beginPath(); ctx.arc(mx, my, 30, 0, 7); ctx.fill();
    ctx.fillStyle = `hsl(${hue} 70% 14%)`; ctx.beginPath(); ctx.arc(mx + 14, my - 8, 26, 0, 7); ctx.fill();
    ctx.font = "bold 30px system-ui"; ctx.fillStyle = "#fff"; ctx.textAlign = "center";
    ctx.fillText(item.title, W / 2, H - 84, W - 40);
    ctx.font = "16px system-ui"; ctx.fillStyle = "#e8e4ff";
    ctx.fillText(`${item.genre} · Magic Original · CPU animated 720p canvas`, W / 2, H - 56);
  }, [t, item]);
  return (
    <div>
      <div className="relative">
        <canvas ref={canvasRef} width={1280} height={720} className="w-full rounded-xl bg-black"
          aria-label={`Animated original short: ${item.title}`} />
        <div className="absolute bottom-3 left-3 flex items-end gap-2">
          {(item.cast ?? []).slice(0, 3).map((c: string, i: number) => (
            <LivingFace key={c} seed={`${item.id}-${c}`} name={c} size={64}
              expression={playing ? (i === 0 ? "excited" : "happy") : "curious"}
              talkingText={playing && i === 0 ? line : ""} />
          ))}
        </div>
      </div>
      {captions && <p className="mt-2 rounded bg-black/70 px-3 py-2 text-center text-white" aria-live="polite">{line}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button className="min-h-[44px] rounded-full bg-fuchsia-600 px-5 font-semibold text-white"
          onClick={() => { if (t >= DURATION) setT(0); setPlaying(!playing); }}>
          {playing ? "⏸ Pause" : t >= DURATION ? "↻ Watch again" : "▶ Play original"}
        </button>
        <input type="range" min={0} max={DURATION} step={0.25} value={t} aria-label="Seek"
          onChange={(e) => setT(Number(e.target.value))} className="min-w-[140px] flex-1" />
        <span className="text-sm opacity-80">{Math.floor(t)}s / {DURATION}s preview episode</span>
        <button className="min-h-[44px] rounded-full bg-slate-700 px-4 text-white"
          onClick={() => setCaptions(!captions)}>Captions {captions ? "on" : "off"}</button>
        <button className="min-h-[44px] rounded-full bg-indigo-700 px-4 text-white"
          onClick={render2160Proof}>🖼️ Render 2160p frame proof</button>
      </div>
      {proof && <p role="status" className="mt-2 rounded bg-indigo-500/15 px-3 py-2 text-sm text-indigo-100">{proof}</p>}
      <details className="mt-2 text-sm opacity-90"><summary>Transcript</summary>
        {lines.map((l, i) => <p key={i}>{l}</p>)}</details>
    </div>
  );
}

export default function MagicTheaterClient() {
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState("");
  const [section, setSection] = useState("all");
  const [q, setQ] = useState("");
  const [fourK, setFourK] = useState(false);
  const [genre, setGenre] = useState("all");
  const [selected, setSelected] = useState<Item | null>(null);
  const [unlocked, setUnlocked] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState("");
  const [watchlist, setWatchlist] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem("moa-theater-watchlist") || "[]"); } catch { return []; }
  });
  const [ratings, setRatings] = useState<Record<string, number>>(() => {
    try { return JSON.parse(localStorage.getItem("moa-theater-ratings") || "{}"); } catch { return {}; }
  });
  const [own, setOwn] = useState<any[]>([]);
  const [ownUrl, setOwnUrl] = useState("");
  const [ownName, setOwnName] = useState("");
  const [captionUrl, setCaptionUrl] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkOk, setLinkOk] = useState(false);
  const [party, setParty] = useState("");
  const [netQ, setNetQ] = useState("");
  const [savedNets, setSavedNets] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem("moa-theater-networks") || "[]"); } catch { return []; }
  });
  function toggleNet(name: string) {
    setSavedNets((prev) => {
      const next = prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name];
      try { localStorage.setItem("moa-theater-networks", JSON.stringify(next)); } catch {}
      return next;
    });
  }
  const ownVideoRef = useRef<HTMLVideoElement>(null);
  const [form, setForm] = useState<any>({
    title: "", kind: "movie", genre: "Family Fantasy", description: "",
    rating: "Family", runtime_min: 0, video_url: "", ticket_credits: 0,
    download_enabled: false, attestation: false, license_consent: false,
  });

  const load = useCallback(async () => {
    const r = await godGet<any>("v1/theater/catalog", true);
    if (r.live && r.data) setData(r.data);
    else setErr(r.error || "Theater catalog could not load — sign in and retry.");
  }, []);
  useEffect(() => { load(); ownList().then(setOwn).catch(() => {}); }, [load]);
  useEffect(() => { localStorage.setItem("moa-theater-watchlist", JSON.stringify(watchlist)); }, [watchlist]);
  useEffect(() => { localStorage.setItem("moa-theater-ratings", JSON.stringify(ratings)); }, [ratings]);

  const items: Item[] = useMemo(() => {
    let list: Item[] = data?.items ?? [];
    if (section === "tv_seasons") list = list.filter((i) => ["tv", "episode", "season"].includes(i.kind));
    else if (section === "shorts") list = list.filter((i) => i.kind === "short" || (i.runtime_min ?? 99) <= 15);
    else if (section !== "all") list = list.filter((i) => i.section === section);
    if (fourK) list = list.filter((i) => i.is_4k);
    if (genre !== "all") list = list.filter((i) => i.genre === genre);
    if (q.trim()) list = list.filter((i) => `${i.title} ${i.genre}`.toLowerCase().includes(q.toLowerCase()));
    return list;
  }, [data, section, fourK, genre, q]);
  const genres = useMemo(() => Array.from(new Set<string>((data?.items ?? []).map((i: Item) => i.genre).filter(Boolean))), [data]);

  async function watch(item: Item) {
    setBusy(item.id); setNote("");
    try {
      if (item.section === "user_premieres") {
        const r = await godPost<any>("v1/theater/watch", {
          item_id: item.id,
          idempotency_key: `watch-${item.id}-${new Date().toISOString().slice(0, 10)}`,
        }, true);
        if (r.live && r.data?.ok) {
          setUnlocked((u) => ({ ...u, [item.id]: r.data.video_url || item.video_url || "" }));
          setSelected(item); setNote(r.data.note || "");
        } else setNote(r.error || "Watch ticket failed — nothing charged.");
      } else if (item.playable === null && item.section === "magic_originals") {
        setSelected(item);
        setNote(`“${item.title}” is in the Agent Studio pipeline (${item.stage}) — not rendered yet, so no watch charge. It premieres automatically after QA/rights gates pass.`);
      } else {
        const c = await chargeLocalTool("theater-watch");
        if (!c.ok) { setNote(c.error); return; }
        setSelected(item);
        setNote(c.creditsCharged > 0
          ? "Watch session started — 1 credit charged on success. Enjoy the show! 🍿"
          : "Watch session started — owner free, 0 credits. Enjoy! 🍿");
      }
    } finally { setBusy(""); }
  }

  async function download(item: Item) {
    if (item.section === "user_premieres" && !item.download_enabled) {
      setNote("The creator has not enabled downloads for this title — streaming only."); return;
    }
    if (item.section === "free_classics" && !item.download_allowed) {
      setNote("This public-domain copy streams here; download options live on its Internet Archive source page (linked on the card) so edition rights stay clear.");
      window.open(item.source_url, "_blank", "noopener"); return;
    }
    const c = await chargeLocalTool("theater-download");
    if (!c.ok) { setNote(c.error); return; }
    const url = item.source_url || unlocked[item.id] || item.video_url;
    if (url) window.open(url, "_blank", "noopener");
    setNote(c.creditsCharged > 0 ? "Download opened — 1 credit. License/attribution stays with the file." : "Download opened — owner free.");
  }

  async function publish() {
    setBusy("publish"); setNote("");
    const r = await godPost<any>("v1/theater/publish", {
      ...form, runtime_min: Number(form.runtime_min) || 0,
      ticket_credits: Number(form.ticket_credits) || 0,
      idempotency_key: `pub-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    }, true);
    setBusy("");
    if (r.live && r.data) { setNote(r.data.note || "Published."); load(); }
    else setNote(r.error || "Publish failed — nothing charged.");
  }

  async function report(item: Item) {
    const reason = window.prompt("Report this title (free, safety) — what is wrong?");
    if (!reason) return;
    const r = await godPost<any>(`v1/theater/items/${item.id}/report`, { reason }, true);
    setNote(r.live ? r.data.note : (r.error || "Report failed."));
    if (r.live) load();
  }

  async function hostParty() {
    // v38 price reconciliation: ONE party-host price everywhere —
    // party_host base 2 credits, tier discounts apply (trial pays 1),
    // shown first, charged only on success, owner James 0. The old
    // flat 1-credit "theater-party" receipt is retired; hosting now
    // creates a real Starphone party (join by code / invite friends).
    const r = await godPost<any>("v1/starphone/party", {
      planet_id: "magic-theater-planet", activity_kind: "theater",
      activity_ref: "magic-theater-planet",
      title: "Magic Theater Planet watch party",
    }, true);
    if (!r.live || !r.data?.party?.code) {
      setNote(r.error || "Could not open the watch party — nothing was charged. Sign in, check balance/subscription, then retry.");
      return;
    }
    const code = r.data.party.code as string;
    setParty(code);
    const charged = Number(r.data.credits_charged ?? 0);
    setNote(`Watch-party balcony opened (${charged ? `${charged} credit${charged === 1 ? "" : "s"} charged — party host base 2, tier discounts applied` : "owner free"}). Party code ${code}: invite friends from your Starphone or the co-op panel below, pick the same title, and press play together. Party state is polled, not frame-synced playback; block/report always apply.`);
  }

  async function addOwnFiles(files: FileList | null) {
    if (!files) return;
    for (const f of Array.from(files)) {
      if (!/video|audio/.test(f.type) && !/\.(mp4|webm|mov|m4v)$/i.test(f.name)) {
        setNote(`Skipped ${f.name}: not a video file your phone browser can play.`); continue;
      }
      if (f.size > 2_000_000_000) { setNote(`Skipped ${f.name}: over the 2 GB on-phone safety limit.`); continue; }
      await ownPut({ name: f.name, type: f.type, size: f.size, blob: f, added: Date.now() });
    }
    setOwn(await ownList());
    setNote("Saved privately on this phone (IndexedDB). Watch anytime here, download it back, or delete it. It is never published unless you publish it yourself.");
  }
  function playOwn(rec: any) {
    if (ownUrl.startsWith("blob:")) URL.revokeObjectURL(ownUrl);
    setOwnUrl(URL.createObjectURL(rec.blob)); setOwnName(rec.name);
  }

  const planet = data?.planet; const counts = data?.counts;
  return (
    <div className="space-y-6">
      <header className="rounded-3xl bg-gradient-to-br from-indigo-950 via-fuchsia-950 to-amber-900 p-6 text-white shadow-xl">
        <h1 className="text-3xl font-black">🎬 Magic Theater Planet</h1>
        <p className="mt-2 max-w-3xl text-fuchsia-100">
          Watch legally-free movies &amp; TV from across the internet, Magic Originals made by our
          agents, and premieres published by creators — plus your own movies in a private screening
          room. In true 4K where the source truly offers 4K, honestly labelled HD/SD everywhere else.
        </p>
        {counts && <p className="mt-3 text-sm text-amber-200">
          📽️ {counts.legal_free} rights-audited free titles ({counts.legal_4k} true 4K at source,{" "}
          {counts.legal_downloadable} license-downloadable) · ✨ {counts.magic_originals} Magic Originals
          ({counts.originals_playable_now} playable now) · 🤖 {counts.agent_premieres ?? 0} agent auto-premieres · 🎟️ {counts.user_premieres} user premieres live ·
          base total stays exactly 1,000,153 planets (this flagship transforms a movie-class slot).
        </p>}
        {err && <p className="mt-2 rounded bg-red-900/60 p-2">{err}</p>}
        {note && <p className="mt-3 rounded bg-black/50 p-3" aria-live="polite">{note}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/movies" className="min-h-[44px] rounded-full bg-fuchsia-600 px-4 py-2 font-semibold">🎥 Make a movie</Link>
          <Link href="/starwire" className="min-h-[44px] rounded-full bg-slate-700 px-4 py-2 font-semibold">📡 Starwire premieres</Link>
          <button onClick={hostParty} className="min-h-[44px] rounded-full bg-amber-500 px-4 font-semibold text-black">
            🍿 Host watch party · 2 credits base (tier discounts, owner free)</button>
          {party && <button className="min-h-[44px] rounded-full bg-emerald-600 px-4 font-semibold"
            onClick={() => navigator.clipboard?.writeText(`${location.origin}/magic-theater-planet?party=${party}`)}>
            Copy invite · balcony {party}</button>}
        </div>
      </header>

      {party && (
        <StarstreamPresence
          kind="theater"
          roomKey={party}
          planetId="magic-theater-planet"
          label={`Watch-party balcony ${party} realtime — party state is polled, playback is not frame-synced`}
          onNudge={() => { void load(); }}
        />
      )}

      {/* Player */}
      {selected && (
        <section className="rounded-3xl bg-slate-950 p-4 text-white" id={`title-${selected.id}`}>
          <h2 className="text-xl font-bold">▶ {selected.title}
            <span className="ml-2 text-sm font-normal opacity-80">
              {selected.year ?? ""} {selected.genre} · {selected.rating} · {(selected.resolutions ?? []).join(" / ")}
              {selected.is_4k ? " · TRUE 4K at source" : ""}</span></h2>
          <div className="mt-3">
            {selected.embed_url && /\.(ogv|mp4|webm)(\?|$)/i.test(selected.embed_url) ? (
              <video controls playsInline className="aspect-video w-full rounded-xl bg-black"
                src={selected.embed_url} aria-label={selected.title} />
            ) : selected.embed_url ? (
              <iframe title={selected.title} src={selected.embed_url} allowFullScreen
                className="aspect-video w-full rounded-xl bg-black"
                sandbox="allow-scripts allow-same-origin allow-presentation" />
            ) : selected.playable === "canvas_animation" ? (
              <OriginalPlayer item={selected} />
            ) : (unlocked[selected.id] || selected.video_url) ? (
              <video controls playsInline className="aspect-video w-full rounded-xl bg-black"
                src={unlocked[selected.id] || selected.video_url} />
            ) : (
              <p className="rounded bg-slate-800 p-4">In production / pending playable media — no fake playback, no charge.</p>
            )}
          </div>
          <p className="mt-2 text-sm opacity-90">
            {selected.license && <>License: <b>{selected.license}</b>. {selected.rights_basis}. {selected.attribution}. </>}
            {selected.captions && <>Captions: {selected.captions}. </>}
            {selected.commission_rule}
            {selected.source_url && <> Source: <a className="underline" href={selected.source_url} target="_blank" rel="noopener noreferrer">{selected.source || "Source"} item</a> (takedown/report via source + report button).</>}
          </p>
          {selected.agent_original && (
            <div className="mt-2 rounded bg-slate-800 p-3 text-sm">
              <p>🤖 <b>Agent auto-premiere</b> — created + published automatically by the Theater
                teammate agents under James&apos;s standing authorization (no per-title approval),
                after all gates passed: {Object.keys(selected.gates?.checks ?? {}).join(" · ")}.</p>
              <p>🎥 AI+CGI detail: {selected.detail_spec?.sets}; {selected.detail_spec?.characters}; {selected.detail_spec?.world}.</p>
              <p>📺 Resolution truth: <b>{selected.resolution_detail?.badge}</b> — {selected.resolution_detail?.playable_now};
                master target {selected.resolution_detail?.master_target}. {selected.resolution_detail?.rule}</p>
              <details><summary>Scenes, captions &amp; transcript</summary>
                {(selected.scenes ?? []).map((sc: any) => (
                  <p key={sc.scene}>Scene {sc.scene} ({sc.camera}, {sc.lighting}): {sc.setting}<br />{sc.caption}</p>))}
              </details>
            </div>
          )}
          <div className="mt-2 flex flex-wrap gap-2">
            <button className="min-h-[44px] rounded-full bg-slate-700 px-4" onClick={() => download(selected)}>
              ⬇ Download where license/creator permits · 1 credit</button>
            {selected.section === "user_premieres" &&
              <button className="min-h-[44px] rounded-full bg-red-800 px-4" onClick={() => report(selected)}>🚩 Report (free)</button>}
          </div>
        </section>
      )}

      {/* Catalog */}
      <section>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Theater sections">
          {SECTIONS.map(([id, label]) => (
            <button key={id} onClick={() => setSection(id)}
              className={`min-h-[44px] rounded-full px-4 font-semibold ${section === id ? "bg-fuchsia-600 text-white" : "bg-slate-200 dark:bg-slate-700"}`}>
              {label}</button>
          ))}
          <button onClick={() => setFourK(!fourK)}
            className={`min-h-[44px] rounded-full px-4 font-semibold ${fourK ? "bg-amber-500 text-black" : "bg-slate-200 dark:bg-slate-700"}`}>
            4K only (true 2160p)</button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search titles/genres…"
            className="min-h-[44px] flex-1 rounded-full border px-4 text-black" aria-label="Search theater" />
          <select value={genre} onChange={(e) => setGenre(e.target.value)} aria-label="Genre"
            className="min-h-[44px] rounded-full border px-3 text-black">
            <option value="all">All genres</option>
            {genres.map((g: string) => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>
        <p className="mt-2 text-sm opacity-80">Browsing &amp; previews free. Watch session: 1 credit (free classics/originals)
          or the creator ticket shown on the card — success-only, owner James free, insufficient credits opens the store below.
          Legal TV seasons join only after per-episode rights audit; creator/agent TV is in TV Seasons now.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <article key={item.id} className="overflow-hidden rounded-2xl border bg-white/80 shadow dark:bg-slate-900">
              <div className="flex h-32 items-end p-3 text-white"
                style={{ background: `linear-gradient(135deg,hsl(${posterHue(item.title)} 75% 32%),hsl(${(posterHue(item.title) + 80) % 360} 80% 18%))` }}>
                <div><div className="text-2xl">{item.section === "magic_originals" ? "✨" : item.section === "agent_premieres" ? "🤖" : item.section === "user_premieres" ? "🎟️" : "📽️"}</div>
                <h3 className="font-bold leading-tight">{item.title}</h3></div>
              </div>
              <div className="space-y-1 p-3 text-sm">
                <p>{item.year ?? ""} {item.genre} · {item.kind}{item.season ? ` S${item.season}E${item.episode ?? 1}` : ""}
                  {item.runtime_min ? ` · ${item.runtime_min} min` : ""} · {item.rating}</p>
                <p className="opacity-80">{(item.resolutions ?? []).join(" / ")}{item.is_4k ? " · ✅ TRUE 4K" : ""}</p>
                {item.license && <p className="opacity-80">⚖️ {item.license} — {item.attribution}</p>}
                {item.logline && <p className="opacity-90">{item.logline}</p>}
                {item.description && <p className="opacity-90">{item.description}</p>}
                {item.status === "in_production" && <p>🛠️ Agent Studio: {item.stage} — premieres after gates pass.</p>}
                {item.agent_original && <p>🤖 Auto-premiered by Theater agents · gates passed · {item.resolution_detail?.badge}</p>}
                <p className="font-semibold">{item.section === "user_premieres"
                  ? (item.ticket_credits ? `🎟️ Ticket ${item.ticket_credits} credits (90% creator / 10% James)` : "🎟️ Free watch")
                  : item.playable === null ? "Coming premiere — no charge yet" : "▶ Watch session 1 credit · owner free"}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button disabled={busy === item.id} onClick={() => watch(item)}
                    className="min-h-[44px] rounded-full bg-fuchsia-600 px-4 font-semibold text-white disabled:opacity-50">
                    {busy === item.id ? "…" : "▶ Watch"}</button>
                  <button className="min-h-[44px] rounded-full bg-slate-200 px-3 dark:bg-slate-700"
                    onClick={() => setWatchlist((w) => w.includes(item.id) ? w.filter((x) => x !== item.id) : [...w, item.id])}>
                    {watchlist.includes(item.id) ? "★ Watchlist" : "☆ Watchlist"}</button>
                  <span aria-label="Your rating">{[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} aria-label={`Rate ${n} star${n === 1 ? "" : "s"}`} aria-pressed={(ratings[item.id] ?? 0) === n} className="min-h-[44px] px-1 text-lg"
                      onClick={() => setRatings((r) => ({ ...r, [item.id]: n }))}>
                      {(ratings[item.id] ?? 0) >= n ? "⭐" : "☆"}</button>))}</span>
                </div>
                <p className="text-xs opacity-60">Watchlist/ratings/resume save on this device; reviews/report/block apply to premieres.</p>
              </div>
            </article>
          ))}
          {items.length === 0 && <p>No titles match — try All Screens, or publish the first premiere below. 🎬</p>}
        </div>
      </section>

      {/* Own media */}
      <section className="rounded-3xl border p-5">
        <h2 className="text-xl font-bold">🏠 Your Private Screening Room — your own movies &amp; TV</h2>
        <p className="text-sm opacity-90">Save your own films/shows on this phone and watch anytime on this planet:
          resume, speed, captions (.vtt), picture-in-picture, fullscreen, download back, delete. Private by default,
          stored in this browser (IndexedDB) — cloud upload is not claimed until storage keys are connected.
          Only add media you own or have rights to watch.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <label className="min-h-[44px] cursor-pointer rounded-full bg-indigo-600 px-4 py-2 font-semibold text-white">
            ⬆ Add my movie/TV file
            <input type="file" accept="video/*,.mp4,.webm,.mov,.m4v" multiple className="hidden"
              onChange={(e) => addOwnFiles(e.target.files)} /></label>
          <label className="min-h-[44px] cursor-pointer rounded-full bg-slate-600 px-4 py-2 font-semibold text-white">
            Captions .vtt
            <input type="file" accept=".vtt" className="hidden" onChange={(e) => {
              const f = e.target.files?.[0]; if (f) setCaptionUrl(URL.createObjectURL(f));
            }} /></label>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="…or lawful direct video link (https://…/my-film.mp4)"
            className="min-h-[44px] min-w-[240px] flex-1 rounded-full border px-4 text-black" />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={linkOk} onChange={(e) => setLinkOk(e.target.checked)} />
            I own / may lawfully watch this</label>
          <button className="min-h-[44px] rounded-full bg-indigo-600 px-4 font-semibold text-white"
            onClick={() => {
              if (!linkOk || !/^https:\/\//.test(linkUrl)) { setNote("Add an https direct-video link and tick the rights box first."); return; }
              setOwnUrl(linkUrl); setOwnName("Linked film");
            }}>Play link</button>
        </div>
        {ownUrl && (
          <div className="mt-3">
            <video ref={ownVideoRef} controls playsInline src={ownUrl}
              className="aspect-video w-full rounded-xl bg-black"
              onLoadedMetadata={(e) => {
                const saved = Number(localStorage.getItem(`moa-theater-resume:${ownName}`) || 0);
                if (saved > 5 && saved < e.currentTarget.duration - 5) e.currentTarget.currentTime = saved;
              }}
              onTimeUpdate={(e) => localStorage.setItem(`moa-theater-resume:${ownName}`, String(e.currentTarget.currentTime))}>
              {captionUrl && <track kind="captions" src={captionUrl} default label="My captions" />}
            </video>
            <div className="mt-2 flex flex-wrap gap-2">
              {[0.5, 1, 1.5, 2].map((s) => (
                <button key={s} className="min-h-[44px] rounded-full bg-slate-200 px-3 dark:bg-slate-700"
                  onClick={() => { if (ownVideoRef.current) ownVideoRef.current.playbackRate = s; }}>{s}×</button>))}
              <button className="min-h-[44px] rounded-full bg-slate-200 px-3 dark:bg-slate-700"
                onClick={() => (ownVideoRef.current as any)?.requestPictureInPicture?.()}>Picture-in-picture</button>
              <button className="min-h-[44px] rounded-full bg-slate-200 px-3 dark:bg-slate-700"
                onClick={() => ownVideoRef.current?.requestFullscreen?.()}>Fullscreen theater</button>
            </div>
          </div>
        )}
        <ul className="mt-3 space-y-2">
          {own.map((rec) => (
            <li key={rec.name} className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-100 p-3 dark:bg-slate-800">
              <span className="font-semibold">🎞️ {rec.name}</span>
              <span className="text-sm opacity-70">{(rec.size / 1048576).toFixed(1)} MB · saved on this phone</span>
              <button className="min-h-[44px] rounded-full bg-fuchsia-600 px-4 font-semibold text-white" onClick={() => playOwn(rec)}>▶ Watch</button>
              <a className="min-h-[44px] rounded-full bg-slate-600 px-4 py-2 font-semibold text-white"
                href={URL.createObjectURL(rec.blob)} download={rec.name}>⬇ Download to phone</a>
              <button className="min-h-[44px] rounded-full bg-red-700 px-4 font-semibold text-white"
                onClick={async () => { await ownDelete(rec.name); setOwn(await ownList()); }}>Delete</button>
            </li>
          ))}
          {own.length === 0 && <li className="text-sm opacity-80">No saved films yet — add one above and it stays here for anytime watching.</li>}
        </ul>
      </section>

      {/* Publish */}
      <section className="rounded-3xl border p-5">
        <h2 className="text-xl font-bold">🌟 Publish your movie / TV show — it auto-premieres here</h2>
        <p className="text-sm opacity-90">When you publish a film, episode or season you made in Magic of AI Multiverse,
          it automatically appears on Magic Theater Planet <b>and</b> Starwire for everyone to watch.
          Private drafts never list. Publishing grants a non-exclusive streaming/display license while published;
          you keep ownership unless you sell the one-of-one original (buyer then controls the listing, you lose control,
          attribution stays). Free watch or credit ticket — monetized watch pays <b>90% you / 10% James</b>.
          Downloads only if you enable them. Moderation/rights gate first; no playable video = held pending, never charged.
          Publish fee 1 credit on success, owner free. No refunds on completed watches/sales (fraud/law excepted).</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <input placeholder="Title (your own original title)" value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="min-h-[44px] rounded-xl border px-3 text-black" />
          <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}
            className="min-h-[44px] rounded-xl border px-3 text-black" aria-label="Kind">
            <option value="movie">Movie</option><option value="tv">TV show</option>
            <option value="episode">Episode</option><option value="season">Season</option>
            <option value="short">Short</option></select>
          <input placeholder="Genre" value={form.genre}
            onChange={(e) => setForm({ ...form, genre: e.target.value })}
            className="min-h-[44px] rounded-xl border px-3 text-black" />
          <select value={form.rating} onChange={(e) => setForm({ ...form, rating: e.target.value })}
            className="min-h-[44px] rounded-xl border px-3 text-black" aria-label="Rating">
            {["Family", "PG", "PG-13", "Mild Spooky", "Scary", "Horrifying", "Adult 18+"].map((r) =>
              <option key={r} value={r}>{r}</option>)}</select>
          <input placeholder="Playable https video link (your rendered film/episode)" value={form.video_url}
            onChange={(e) => setForm({ ...form, video_url: e.target.value })}
            className="min-h-[44px] rounded-xl border px-3 text-black sm:col-span-2" />
          <textarea placeholder="Synopsis" value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="rounded-xl border px-3 py-2 text-black sm:col-span-2" />
          <label className="text-sm">Ticket credits (0 = free watch)
            <input type="number" min={0} value={form.ticket_credits}
              onChange={(e) => setForm({ ...form, ticket_credits: e.target.value })}
              className="ml-2 min-h-[44px] w-24 rounded-xl border px-3 text-black" /></label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.download_enabled}
              onChange={(e) => setForm({ ...form, download_enabled: e.target.checked })} />
            Allow downloads (1 credit, license stays attached)</label>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" checked={form.attestation}
              onChange={(e) => setForm({ ...form, attestation: e.target.checked })} />
            I made this / own the rights — no copyrighted films, franchises, or other people&apos;s uploads.</label>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" checked={form.license_consent}
              onChange={(e) => setForm({ ...form, license_consent: e.target.checked })} />
            I grant Magic of AI Multiverse a non-exclusive license to stream/display it on Magic Theater Planet + Starwire while published.</label>
        </div>
        <button disabled={busy === "publish"} onClick={publish}
          className="mt-3 min-h-[44px] rounded-full bg-fuchsia-600 px-6 font-bold text-white disabled:opacity-50">
          {busy === "publish" ? "Publishing…" : "🌟 Publish to Magic Theater Planet · 1 credit on success"}</button>
        {/* v41: posting your premiere/promo clip elsewhere — exact
            destination AI-label steps + caption disclosure (free).
            Video/audio note: realistic AI voice or video must carry
            the platform's own AI label; this panel exports nothing,
            so publish/download charges above are unchanged. */}
        <div className="mt-3 rounded-2xl border border-cyan-300/25 bg-cyan-500/5 p-3">
          <p className="text-sm">
            🎬🔊 <b>Sharing this premiere or a promo clip/audio elsewhere?</b>{" "}
            AI-made or AI-edited video and audio — especially realistic
            AI voices, faces or scenes that could be mistaken for real
            people or footage — should carry the destination app&apos;s
            own AI label plus a caption disclosure. Pick the destination
            for the exact label step (Instagram / Facebook / TikTok /
            YouTube) and copy the caption line free. This adds steps +
            caption only: it does not export or download your film, and
            existing publish (1 credit on success, owner free) and
            download charges are unchanged.
          </p>
          <AiLabelSharePanel
            title={form.title || selected?.title || "My Magic Theater premiere"}
            defaultRealistic
            exportHint="Video/audio premiere: no labelled-file download here — use the destination AI-label step + caption line above when you post the clip or audio. Exporting/rendering and downloading keep their existing charges shown on those buttons; label steps and caption copy are free."
          />
        </div>
        <p className="mt-2 text-sm opacity-80">Made it in <Link className="underline" href="/movies">Movie Maker</Link> /{" "}
          <Link className="underline" href="/videos">Starframe Cinema</Link>? Export/render your film, host the file
          (your storage / a lawful host), then publish its https link here. Storyboard-only packages stay pending
          until playable video exists — never faked as a film.</p>
      </section>

      {/* Agent studio + planet life */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-3xl border p-5">
          <h2 className="text-xl font-bold">🤖 Agent Studio — our agents make Originals automatically</h2>
          <p className="mt-1 text-sm opacity-90">Writer → director → storyboard → character → CPU CGI/animation →
            voice → music → edit → captions → QA/rights/moderation gates → premiere. Free quotas + CPU only,
            no spending. A title premieres automatically only after every gate passes; failures stay draft with
            the reason. James (Sovereign) can pause, roll back or take down any premiere. Agent Originals are
            James-owned; user media stays 90% creator / 10% James when monetized.</p>
          <p className="mt-2 text-sm"><b>Auto-publish:</b> Theater agents automatically make and publish
            original movies/TV here without per-title approval (James&apos;s standing rule) — automated
            originality/rights/moderation/story/visual/living-face/captions/audio/resolution gates decide;
            failures hold as drafts. <b>Honest CGI/4K:</b> AI+CGI everything, very detailed, 2160p master
            target with adaptive renditions — 4K badge only after a verified 2160p render; until then true
            HD plays now and the 4K render queues. Never faked, never photoreal-GPU claimed.</p>
          <ul className="mt-2 list-disc pl-5 text-sm">
            {(data?.agent_studio?.rules ?? []).map((r: string) => <li key={r}>{r}</li>)}
          </ul>
        </div>
        <div className="rounded-3xl border p-5">
          <h2 className="text-xl font-bold">🪐 Planet life, cast &amp; quests</h2>
          <div className="mt-2 flex flex-wrap gap-3">
            {(planet?.cast ?? []).map((c: any, i: number) => (
              <div key={c.name} className="w-28 text-center">
                <LivingFace seed={`theater-${c.name}`} name={c.name} size={84}
                  expression={["happy", "curious", "determined", "excited"][i % 4] as any} />
                <p className="text-xs font-semibold">{c.name}</p>
                <p className="text-xs opacity-75">{c.role} — {c.personality}. Blinks, breathes, lip-syncs when talking.</p>
              </div>
            ))}
          </div>
          <ul className="mt-3 list-disc pl-5 text-sm">
            {(planet?.districts ?? []).map((d: string) => <li key={d}>{d}</li>)}
          </ul>
          <p className="mt-2 text-sm"><b>Main quest:</b> {planet?.quests?.main}</p>
          <p className="text-sm"><b>Side quest:</b> {planet?.quests?.side}</p>
          <p className="text-sm"><b>Citizen mini-quests:</b> {planet?.quests?.citizen_mini}</p>
          <p className="text-sm"><b>Mini-game:</b> {planet?.quests?.mini_game}</p>
          <p className="text-sm">🌑 {planet?.three_hidden_moons_clue}</p>
        </div>
      </section>

      <section className="rounded-3xl border p-5" aria-label="Free Networks hub">
        <h2 className="text-xl font-bold">📡 Free Networks — Tubi, Roku Channel, Pluto TV &amp; more</h2>
        <p className="mt-1 text-sm opacity-85">
          {data?.free_networks_note ?? "Official launch handoffs to genuinely free networks. Their movies/TV stay on their licensed, ad-supported players — never copied or restreamed here. Launch is free; ads/account/region shown before you tap."}
          {" "}Inside-watchable here: {counts?.legal_free ?? 13} legal titles + {counts?.originals_playable_now ?? 8} playable Magic Originals + user premieres.
          Launch-only networks: {data?.free_network_counts?.launch_only ?? 12} of {data?.free_network_counts?.networks ?? 14}.
        </p>
        <input value={netQ} onChange={(e) => setNetQ(e.target.value)}
          aria-label="Search free networks by name or genre"
          placeholder="Search networks or genres — horror, live channels, library, kids…"
          className="mt-3 min-h-[44px] w-full rounded-lg bg-black/40 px-3 py-2 text-white outline-none ring-1 ring-white/15 focus:ring-violet-400" />
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(data?.free_networks ?? [])
            .filter((n: any) => !netQ.trim() ||
              `${n.name} ${n.best_for} ${(n.genres ?? []).join(" ")}`.toLowerCase().includes(netQ.trim().toLowerCase()))
            .map((n: any) => (
            <article key={n.name} className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <h3 className="font-bold">{n.name}</h3>
              <p className="text-xs font-semibold text-cyan-300">
                {n.mode === "launch_only" ? "🚀 Launch-only · official site · launch free" : "▶ Inside-watchable source · titles play in Theater"}
              </p>
              <p className="mt-1 text-sm opacity-90">{n.best_for}</p>
              <p className="mt-1 text-xs opacity-75">Genres: {(n.genres ?? []).join(" · ")}</p>
              <p className="mt-1 text-xs opacity-75">💸 {n.ads}<br />👤 {n.account}<br />🌍 {n.region}</p>
              <p className="mt-1 text-xs opacity-60">{n.resolution_note} {n.terms_note}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <a href={n.url} target="_blank" rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center rounded-full bg-fuchsia-600 px-4 font-semibold text-white">
                  {n.mode === "launch_only" ? `Open ${n.name} ↗` : `Browse ${n.name} ↗`}
                </a>
                <button onClick={() => toggleNet(n.name)} aria-pressed={savedNets.includes(n.name)}
                  className="min-h-[44px] rounded-full bg-white/10 px-4 text-white">
                  {savedNets.includes(n.name) ? "⭐ Saved" : "☆ Save network"}
                </button>
              </div>
            </article>
          ))}
        </div>
        <p className="mt-2 text-xs opacity-70">
          Account linking, if you want it, happens only on each network&apos;s own official
          sign-in — Magic of AI never asks for, scrapes, or stores your network passwords.
          Come back to this tab anytime; your Theater watchlist and own-media room stay here.
        </p>
      </section>

      <AvatarMovementStage scene={planetScene({
        id: "magic-theater-planet", name: "Magic Theater Planet", cls: "movie",
        genre: "Cinema", hue: 280,
        districts: ["the Premiere Dome concourse"],
      })} />

      <CreditPackStore worldName="Magic Theater Planet" returnTo="/magic-theater-planet" />
      <p className="text-sm opacity-75">
        Rights promise: only public-domain, open-license, creator-authorized, or your own media plays here.
        No piracy/stream-index sites, no unauthorized uploads, no DRM/paywall bypass, no ripping third-party
        streams. Every free title shows source, license, attribution and true resolution; report/takedown on
        every premiere. Age/content labels on every card; horror classics are opt-in scary.
      </p>
    </div>
  );
}
