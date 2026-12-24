"use client";
/* Starwire Prime — biggest planet in the Multiverse (James, Dec 23,
 * 2026 6:08-6:11 PM EST): news/report capital with screens
 * everywhere showing what's going on + top users; ANYTHING published
 * in the Multiverse is findable here (universal published index);
 * published items buyable with credits, ONE-OF-ONE unique transfer,
 * credits straight to publisher, app/website sales 90/10 to James.
 * Counts within the 1,000,153 (featured flagship of app/tool class).
 * Privacy/truth: public/opt-in activity + aggregates only; NO
 * revenue/finances/private data, no private home-galaxy activity,
 * no fake activity or top users (AI citizens labelled), owner
 * announcements only with James approval. */
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import Card from "@/components/Card";
import PlanetCast from "@/components/PlanetCast";
import PlanetPackagePanel from "@/components/PlanetPackagePanel";
import PlanetQuestLayer from "@/components/PlanetQuestLayer";
import FlagshipDepthPanel from "@/components/FlagshipDepthPanel";
import AvatarMovementStage from "@/components/AvatarMovementStage";
import { flagshipScene } from "@/lib/fineDetailV31";

type UniqueItem = {
  id: string; name: string; kind: string; category: string;
  description?: string; credit_price: number; status: string;
  commission_rule: string; provenance: unknown[];
  href?: string; origin?: string;
};
type RegistryCounts = {
  total: number; base_total?: number;
  by_class?: Record<string, number>;
  james_published_additions?: { planets: number; features: number; skills: number };
};
function matchesCategory(item: UniqueItem, category: string): boolean {
  if (category === "All published") return true;
  const kind = (item.kind || "").toLowerCase();
  const cat = (item.category || "").toLowerCase();
  const text = `${kind} ${cat} ${item.name}`.toLowerCase();
  switch (category) {
    case "Planets": return kind === "planet" || cat.includes("planet") || cat.includes("world");
    case "Apps/Websites": return kind === "app" || kind === "website" || kind === "feature" || kind === "skill";
    case "Music": return /music|song|audio/.test(text);
    case "Video/Episodes": return /video|episode|movie|tv/.test(text);
    case "Books/Audiobooks": return /book|audiobook|story|novel/.test(text);
    case "Images": return /image|art|design|wallpaper/.test(text);
    case "Games": return /game|royale|mini/.test(text);
    case "Quests": return kind === "quest" || /quest/.test(text);
    case "Characters": return kind === "character" || /character|companion|avatar/.test(text);
    case "Ships": return kind === "ship" || /ship/.test(text);
    case "Outfits": return kind === "outfit" || /outfit/.test(text);
    case "Agent/Hologram designs": return kind === "agent_design" || kind === "hologram_design";
    case "World designs": return kind === "world_design" || kind === "planet";
    case "Reports": return kind === "report" || cat === "reports";
    case "Marketplace": return item.status === "active" || item.status === "sold";
    case "Events": return /event|tournament|festival/.test(text);
    case "Guilds": return /guild/.test(text);
    case "Creators": return item.origin === "james_published_addition" || item.status === "published";
    default: return text.includes(category.toLowerCase());
  }
}
const DISTRICTS = [
  { name: "Mega-Screen Plaza", icon: "🖥️", shows: "Universe counts, featured planets, live events, James's announcements (owner-approved only)" },
  { name: "Ticker Ring Towers", icon: "📈", shows: "New planets added, marketplace listings/sales, tournament & Magic Royale results" },
  { name: "Creator Showcase Hall", icon: "🎨", shows: "Published apps, music, movies, books, games, ships, outfits, agent/hologram designs" },
  { name: "Leaderboard Monuments", icon: "🏆", shows: "Top explorers/creators/guilds — public opt-in only, integrity-checked, no fake users" },
  { name: "Press Studios", icon: "🎙️", shows: "News Studio reports, broadcasts, planet reviews, character interviews" },
  { name: "Watch-Party Arena", icon: "🍿", shows: "Premieres, season finales, Three Hidden Moons milestone celebrations (never hidden-moon locations)" },
  { name: "Archive Vault", icon: "🗄️", shows: "Everything ever published — search it all, sold items keep provenance" },
  { name: "Ship Docks & Portal Ring", icon: "🛸", shows: "Arrivals from every galaxy class — app, movie, game, TV, tool planets mixed" },
];
const INDEX_CATEGORIES = ["All published", "Planets", "Apps/Websites", "Music", "Video/Episodes", "Books/Audiobooks", "Images", "Games", "Quests", "Characters", "Ships", "Outfits", "Agent/Hologram designs", "World designs", "Reports", "Marketplace", "Events", "Guilds", "Creators"];
const FEATURED = [
  { name: "Magic Pot World", cls: "🎬 Movie planet", href: "/magic-pot-world", note: "Wizard academy flagship — Potion Lab core, 13 scene quests" },
  { name: "Team Magic Avenge", cls: "🎬 Movie planet", href: "/team-magic-avenge", note: "Hero-team cosmic planet — Hero Forge core, 9-quest arc" },
  { name: "Magic Royale AI", cls: "🎮 Game planet", href: "/magic-royale", note: "Battle royale vs labelled AI bots, 1 credit per match shown first, owner free" },
  { name: "Fameforge Heroes", cls: "📺 TV world", href: "/tv-worlds", note: "Family-safe corporate-hero satire flagship" },
  { name: "Starquest Nexus", cls: "🌌 Center galaxy", href: "/starquest", note: "Avatar hub, ships, Three Hidden Moons rumors, mixed-universe portals" },
  { name: "500K Scene Worlds", cls: "🎬🎮 Movie + Game", href: "/scene-worlds", note: "250,000 movie worlds + 250,000 game planets catalog" },
  { name: "App/Tool Planets", cls: "🤖 App planets", href: "/tools", note: "250,153 app/tool planets — 200,614 run/open inside, 49,539 launch-only — core first on every planet" },
  { name: "Ship AI Crew + Hologram", cls: "🛸 Creator core", href: "/ship-ai", note: "Robot agents with faces + your hologram assistant" },
];

export default function StarwirePrimeClient() {
  const [items, setItems] = useState<UniqueItem[]>([]);
  const [indexNote, setIndexNote] = useState("Loading the universal published index…");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All published");
  const [reportTitle, setReportTitle] = useState("");
  const [reportBody, setReportBody] = useState("");
  const [listName, setListName] = useState("");
  const [listKind, setListKind] = useState("creation");
  const [listPrice, setListPrice] = useState(100);
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [counts, setCounts] = useState<RegistryCounts | null>(null);
  const reportKeyRef = useRef<string>("");
  const say = (m: string) => setLog((l) => [m, ...l].slice(0, 6));

  const loadIndex = async () => {
    try {
      const [marketRes, additionsRes, countsRes] = await Promise.all([
        fetch("/api/backend/marketplace/unique?status=all&limit=100", { cache: "no-store" }),
        fetch("/api/registry/planets/starwire-additions", { cache: "no-store" }),
        fetch("/api/registry/planets/counts", { cache: "no-store" }),
      ]);
      const market = await marketRes.json().catch(() => null);
      const additions = await additionsRes.json().catch(() => null);
      const registryCounts = await countsRes.json().catch(() => null);
      if (countsRes.ok && registryCounts?.total) setCounts(registryCounts);
      const merged = new Map<string, UniqueItem>();
      for (const item of (Array.isArray(additions?.items) ? additions.items : [])) {
        merged.set(String(item.id), item as UniqueItem);
      }
      for (const item of (Array.isArray(market?.items) ? market.items : [])) {
        if (!merged.has(String(item.id))) merged.set(String(item.id), item as UniqueItem);
      }
      const items = Array.from(merged.values());
      setItems(items);
      const published = items.filter((i) => i.status === "published").length;
      const forSale = items.filter((i) => i.status === "active").length;
      const sold = items.filter((i) => i.status === "sold").length;
      setIndexNote(items.length
        ? `${items.length} published item(s) on the screens right now — ${published} published planet/feature/skill/report portal(s), ${forSale} one-of-one for sale, ${sold} sold archive. James-published additions merge here automatically; drafts/private items never appear.`
        : "No published items on the screens yet — be the first. Featured planets below are live catalog; James-published additions will appear here automatically.");
      if (!marketRes.ok && !additionsRes.ok) {
        setIndexNote("Published index unreachable right now — featured catalog below is real and open.");
      }
    } catch {
      setIndexNote("Published index unreachable right now — featured catalog below is real and open.");
    }
  };
  useEffect(() => { void loadIndex(); }, []);

  const shownItems = useMemo(() => items.filter((i) =>
    (!query || `${i.name} ${i.kind} ${i.category} ${i.description || ""}`.toLowerCase().includes(query.toLowerCase())) &&
    matchesCategory(i, category)),
    [items, query, category]);
  const shownFeatured = useMemo(() => FEATURED.filter((f) =>
    !query || `${f.name} ${f.cls} ${f.note}`.toLowerCase().includes(query.toLowerCase())), [query]);

  const publishReport = async () => {
    if (!reportTitle.trim()) return;
    if (!reportKeyRef.current) {
      reportKeyRef.current = `report-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/backend/marketplace/starwire/reports", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: reportTitle.trim(), body: reportBody.trim(),
          idempotency_key: reportKeyRef.current,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) { say(`📰 Report not published — ${data?.detail || `HTTP ${res.status}`}. Failed/blocked actions are never charged.`); return; }
      const charged = data?.charge?.credits_charged ?? 0;
      say(`📰 "${data?.name || reportTitle}" is persisted on Starwire screens + the universal published index (${charged === 0 ? "owner 0 credits / already published with this key" : `${charged} credit, charged on success`}). Find it in Reports below — anything published in the Multiverse lives on this planet. Moderation, report and block apply.`);
      setReportTitle(""); setReportBody(""); reportKeyRef.current = "";
      setCategory("Reports");
      void loadIndex();
    } catch { say("📰 Backend unreachable — report not published, nothing charged. Retrying keeps the same key, so it cannot double-post or double-charge."); }
    finally { setBusy(false); }
  };

  const listUnique = async () => {
    if (!listName.trim() || listPrice <= 0) return;
    setBusy(true);
    try {
      const res = await fetch("/api/backend/marketplace/unique/list", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: listName, kind: listKind, category: listKind, description: "Published on Starwire Prime — one of one.", credit_price: listPrice, idempotency_key: `list:${Date.now()}` }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) { say(`🏷️ Listing blocked — ${data?.detail || `HTTP ${res.status}`}`); return; }
      say(`🏷️ "${listName}" listed ONE-OF-ONE for ${listPrice} credits on the mega-screens. ${data.commission_rule}. No copies can ever be made; on sale the original transfers to the buyer.`);
      setListName("");
      void loadIndex();
    } catch { say("🏷️ Backend unreachable — nothing listed, nothing charged."); }
    finally { setBusy(false); }
  };

  const buyUnique = async (item: UniqueItem) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/backend/marketplace/unique/${item.id}/buy`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idempotency_key: `buy:${Date.now()}` }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) { say(`🛒 Purchase blocked — ${data?.detail || `HTTP ${res.status}`}. No charge made.`); return; }
      say(`🛒 You now own the ONE unique original "${item.name}" for ${data.credits_paid} credits — ${data.seller_credits} credits went straight to the publisher${data.commission_credits ? `, ${data.commission_credits} credits (10%) to Magic of AI Multiverse (app/website rule)` : " (100% to seller, non-app rule)"}. Seller access revoked, provenance kept, you may resell this same original later. All sales final.`);
      void loadIndex();
    } catch { say("🛒 Backend unreachable — no purchase, no charge."); }
    finally { setBusy(false); }
  };

  const inputCls = "min-h-[52px] w-full rounded-2xl border border-white/15 bg-black/60 px-3 text-sm text-white";

  return (
    <div className="space-y-4">
      <Card title="📡 Starwire Prime — biggest planet in the Multiverse">
        <div className="overflow-hidden rounded-3xl border border-cyan-300/30 bg-black/70" aria-label="Starwire ticker">
          <p className="whitespace-nowrap px-3 py-2 text-xs font-black tracking-wide text-cyan-200">
            📡 LIVE FROM STARWIRE PRIME · {(counts?.total ?? 1000153).toLocaleString()} PLANETS MIXED TOGETHER (1,000,153 BASE + {(counts?.james_published_additions?.planets ?? 0).toLocaleString()} JAMES-PUBLISHED) · {(counts?.by_class?.app_tool ?? 250153).toLocaleString()} APP/TOOL · {(counts?.by_class?.movie ?? 250000).toLocaleString()} MOVIE · {(counts?.by_class?.game ?? 250000).toLocaleString()} GAME · {(counts?.by_class?.tv ?? 250000).toLocaleString()} TV · 500+ CITIZENS PER PLANET · EVERYTHING PUBLISHED IS FINDABLE HERE · ONE-OF-ONE MARKETPLACE OPEN · THREE STARS STILL HIDDEN · OWNER ANNOUNCEMENTS ONLY WITH JAMES'S APPROVAL
          </p>
        </div>
        <p className="mt-3 text-sm text-slate-300">
          The giant news/report capital planet — screens on every tower, floating hologram billboards,
          plaza mega-screens and ticker rings showing <b className="text-white">what's going on across
          the Multiverse and what top users are doing</b> (public/opt-in only).{" "}
          <b className="text-white">Anything published in the Multiverse can be found on this planet</b> —
          planets, apps, creations, quests, ships, reports, listings, events, guilds and creators —
          and published items can be <b className="text-white">bought with credits, one-of-one</b>:
          credits go straight to whoever published it, no copies ever; app/website sales still pay
          James his 10% commission.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {DISTRICTS.map((d) => (
            <article key={d.name} className="rounded-3xl border border-cyan-300/20 bg-cyan-500/5 p-3">
              <p className="text-sm font-black text-white">{d.icon} {d.name}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-300">{d.shows}</p>
            </article>
          ))}
        </div>
        <div className="mt-3 grid gap-3 lg:grid-cols-3">
          <section className="rounded-3xl border border-amber-300/25 bg-amber-500/5 p-4" aria-label="Top users leaderboard">
            <p className="text-sm font-black text-white">🏆 Top users — honest screens</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              Leaderboards (XP, stars, quests, creations, creator sales counts) show{" "}
              <b className="text-white">real users who opt in public</b> — never fake names, never
              revenue or private data, AI-citizen activity labelled 🤖. No opt-in leaders yet on this
              screen: publish, quest and create, then opt in from your profile to appear here.
              Anti-manipulation checks + report/block keep it fair.
            </p>
          </section>
          <section className="rounded-3xl border border-fuchsia-300/25 bg-fuchsia-500/5 p-4" aria-label="Universe counts">
            <p className="text-sm font-black text-white">🌌 Universe counts — exact</p>
            <ul className="mt-1 space-y-0.5 text-xs text-slate-200">
              <li>🤖 Apps/tools: <b>{(counts?.by_class?.app_tool ?? 250153).toLocaleString()}</b> (250,153 base: 200,614 run/open inside · 49,539 launch-only)</li>
              <li>🎬 Movie worlds: <b>{(counts?.by_class?.movie ?? 250000).toLocaleString()}</b> (250,000 base)</li>
              <li>🎮 Game planets: <b>{(counts?.by_class?.game ?? 250000).toLocaleString()}</b> (250,000 base)</li>
              <li>📺 TV worlds: <b>{(counts?.by_class?.tv ?? 250000).toLocaleString()}</b> (250,000 base)</li>
              {counts?.by_class?.featured ? <li>👑 James featured: <b>{counts.by_class.featured.toLocaleString()}</b></li> : null}
              <li>🌌 Total: <b>{(counts?.total ?? 1000153).toLocaleString()}</b> planets = 1,000,153 base + {(counts?.james_published_additions?.planets ?? 0).toLocaleString()} James-published, all mixed together</li>
              <li>🧩 James-published features/skills on screens: <b>{((counts?.james_published_additions?.features ?? 0) + (counts?.james_published_additions?.skills ?? 0)).toLocaleString()}</b></li>
              <li>👥 500+ citizens/planet · 🤖 5,000-agent owner workforce (owner-only)</li>
            </ul>
          </section>
          <section className="rounded-3xl border border-emerald-300/25 bg-emerald-500/5 p-4" aria-label="Privacy boundaries">
            <p className="text-sm font-black text-white">🛡️ What screens never show</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              No revenue/finances, no all-users private data, no private or invite-only home-galaxy
              activity, no unpublished drafts, no exact location/online status unless you enable it,
              no hidden-moon locations. Takedown/moderation removes items from screens + search.
            </p>
          </section>
        </div>
      </Card>

      <Card title="🗄️ Universal Published Index — find anything published in the Multiverse">
        <p className="text-sm text-slate-300" role="status">{indexNote}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <input value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Search everything published: planets, apps, creations, quests, ships, reports…"
            aria-label="Search universal published index"
            className="min-h-[52px] flex-1 rounded-2xl border border-white/15 bg-black/60 px-3 text-sm text-white" />
          <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Index category"
            className="min-h-[52px] rounded-2xl border border-white/15 bg-black/60 px-3 text-sm text-white">
            {INDEX_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <button type="button" onClick={() => void loadIndex()} className="btn-ghost min-h-[52px] px-4 text-sm">↻ Refresh screens</button>
        </div>
        {shownItems.length > 0 && (
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {shownItems.map((i) => (
              <article key={i.id} className="rounded-3xl border border-white/10 bg-white/5 p-3">
                <p className="text-sm font-black text-white">{i.status === "sold" ? "✅ SOLD · " : i.status === "published" ? "📡 PUBLISHED · " : "🏷️ "}{i.name}</p>
                <p className="mt-0.5 text-[11px] text-slate-300">
                  {i.kind} · {i.category} · {i.status === "published" ? "published portal/report — not a buyable copy" : `one-of-one · ${i.credit_price} credits`} · {i.commission_rule}
                </p>
                {i.description && <p className="mt-1 text-[11px] text-slate-400">{i.description}</p>}
                {i.status === "published" ? (
                  i.href ? (
                    <Link href={i.href} className="btn-primary mt-2 flex min-h-[48px] w-full items-center justify-center px-3 text-sm font-bold">
                      🌀 Open published {i.kind || "item"} →
                    </Link>
                  ) : (
                    <p className="mt-2 text-[11px] font-bold text-cyan-200">Published on the screens + universal index. Reports stay readable here; planet/feature/skill portals open their live pages.</p>
                  )
                ) : i.status === "active" ? (
                  <button type="button" disabled={busy} onClick={() => void buyUnique(i)}
                    className="btn-primary mt-2 min-h-[48px] w-full px-3 text-sm font-bold disabled:opacity-40">
                    🛒 Buy unique original · {i.credit_price} credits
                  </button>
                ) : (
                  <p className="mt-2 text-[11px] font-bold text-emerald-300">Transferred to its buyer — archive/provenance only, no copies exist. Owner may relist the same original.</p>
                )}
              </article>
            ))}
          </div>
        )}
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {shownFeatured.map((f) => (
            <Link key={f.name} href={f.href} className="rounded-3xl border border-white/10 bg-white/5 p-3 transition hover:border-cyan-300/50">
              <p className="text-sm font-black text-white">{f.name}</p>
              <p className="text-[11px] font-bold text-cyan-300">{f.cls} · featured on screens</p>
              <p className="mt-1 text-[11px] text-slate-300">{f.note}</p>
              <p className="mt-1 text-[11px] font-bold text-emerald-300">🌀 Portal there →</p>
            </Link>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-slate-400">
          Portal entry follows planet allowance + credit rules (owner/Multiverse all planets, owner 0).
          Save/watchlist/follow-creator alerts ride your ship hologram assistant.
        </p>
      </Card>

      <div className="grid gap-3 lg:grid-cols-2">
        <Card title="🎙️ News Studio — publish a report to the screens">
          <p className="text-sm text-slate-300">
            Core tool first: create reports, broadcasts, planet reviews, event coverage and character
            interviews with your hologram + robot reporter crew. Publishing feeds the universal index
            automatically (moderation, anti-spam; monetized/sponsored follows creator rules).
          </p>
          <input value={reportTitle} onChange={(e) => setReportTitle(e.target.value)}
            placeholder="Headline: e.g. Magic Royale finals — bot upsets champion" aria-label="Report headline"
            className={`${inputCls} mt-3`} />
          <textarea value={reportBody} onChange={(e) => setReportBody(e.target.value)}
            placeholder="Your report… (public/opt-in facts only — no private data, no fake activity)"
            aria-label="Report body" rows={3}
            className="mt-2 w-full rounded-2xl border border-white/15 bg-black/60 px-3 py-2 text-sm text-white" />
          <button type="button" onClick={() => void publishReport()} disabled={busy || !reportTitle.trim()}
            className="btn-primary mt-2 min-h-[52px] px-4 text-sm font-bold disabled:opacity-40">
            📰 Publish report to Starwire screens · 1 credit
          </button>
        </Card>
        <Card title="🏷️ Sell a published item — one-of-one, credits straight to you">
          <p className="text-sm text-slate-300">
            List a published creation for credits. <b className="text-white">No multiple copies</b> —
            when it sells, the unique original goes straight to the buyer and you lose ownership/use
            (attribution stays). Non-app items: <b className="text-white">100% of credits to you</b>.
            Apps/websites: <b className="text-white">90% to you, 10% commission to James</b> (cash sales
            90/10 too, Stripe fees/tax separate). Credits are in-app only, no cash value; all sales
            final, no refunds.
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            <input value={listName} onChange={(e) => setListName(e.target.value)}
              placeholder="Item name" aria-label="Unique item name" className={inputCls} />
            <select value={listKind} onChange={(e) => setListKind(e.target.value)} aria-label="Item kind"
              className="min-h-[52px] rounded-2xl border border-white/15 bg-black/60 px-3 text-sm text-white">
              {["creation", "app", "website", "design", "ship", "outfit", "character", "quest", "world_design", "report", "media", "agent_design", "hologram_design"].map((k) => <option key={k}>{k}</option>)}
            </select>
            <input type="number" min={1} value={listPrice} onChange={(e) => setListPrice(Number(e.target.value))}
              aria-label="Credit price" className={inputCls} />
          </div>
          <button type="button" onClick={() => void listUnique()} disabled={busy || !listName.trim()}
            className="btn-primary mt-2 min-h-[52px] px-4 text-sm font-bold disabled:opacity-40">
            🏷️ List one-of-one on mega-screens · 1 credit listing fee
          </button>
          <p className="mt-2 text-[11px] text-slate-400">
            App/website transfer includes ownership/control/hosting handover checklist, seller access
            revoked after verified transfer, buyer accepts creator-commission terms for future
            monetization. Self-buy/wash trading blocked; locked/insufficient accounts blocked uncharged.
          </p>
        </Card>
      </div>
      {log.length > 0 && (
        <div className="space-y-1" aria-live="polite">
          {log.map((l, i) => <p key={i} className="rounded-2xl border border-white/10 bg-white/5 p-2 text-xs text-slate-200">{l}</p>)}
        </div>
      )}
      <PlanetCast planet="Starwire Prime" galaxy="News Capital" featured />
      <PlanetPackagePanel cls="featured" featured name="Starwire Prime" genre="Newsroom Live" setting="screen districts of the news capital" coreLabel="News Studio report maker" />
      <PlanetQuestLayer planet="Starwire Prime" galaxy="News Capital" coreLabel="News Studio report maker" />
      <p className="text-[11px] text-slate-400">
        Reporter quests vs the Rumor Trickster (family-safe media-literacy boss: verify before you
        amplify), camera-chase and trivia mini-games on top of the News Studio core — core never gated.
        Starwire Prime counts as a featured flagship within the 1,000,153 base planets (James-published additions merge into its screens/counts automatically); population largest tier
        (5,000+ citizens, anchors/reporters/camera bots). Owner curation/announcements via Sovereign only.
      </p>
      <AvatarMovementStage scene={flagshipScene("starwire")} />
      <FlagshipDepthPanel id="starwire-prime" />
    </div>
  );
}
