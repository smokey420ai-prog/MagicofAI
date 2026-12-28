"use client";

/* Stable detail page for every one of the 1,000,153 planets
 * (/planets/[id], Dec 23, 2026). Public preview free + shareable;
 * core app/tool first (never gated behind quests); full package
 * below: deep guide, cast, citizens with own mini-quests + brains,
 * quest chain, playable mini-game, features, skill moons, mixed
 * neighbors + Multiverse Network card. Entering/actions follow
 * allowance + credits (shown first, success-only, owner free);
 * directory planets open through the signed-in 1-credit launcher —
 * no launch URL is exposed here. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import Card from "@/components/Card";
import CreditPackStore from "@/components/CreditPackStore";
import PlanetDetailPlusPanel from "@/components/PlanetDetailPlusPanel";

/* v39 Reliability Core — lazy-split (payload): the header, core-first
 * action, Credit Pack Store and detail hero stay in the first load;
 * every heavy below-fold panel (walkable scene, cast, planet package,
 * inside stories, playable games, HD, co-op, presence) is a separate
 * chunk fetched after first paint, with a labelled placeholder so the
 * page never jumps blank. ssr:false — these are interactive client
 * panels; the public preview header above still renders immediately. */
function panelPlaceholder(label: string, minHeight = 220) {
  return function PanelPlaceholder() {
    return (
      <div role="status" aria-label={`Loading ${label}`}
        className="glass grid place-items-center rounded-3xl p-6 text-sm text-slate-300"
        style={{ minHeight }}>
        ✨ Summoning {label}…
      </div>
    );
  };
}
const AvatarMovementStage = dynamic(
  () => import("@/components/PlanetSceneStage"),
  { ssr: false, loading: panelPlaceholder("the walkable planet scene", 420) });
const PlanetCast = dynamic(() => import("@/components/PlanetCast"),
  { ssr: false, loading: panelPlaceholder("the planet cast") });
const PlanetPackagePanel = dynamic(
  () => import("@/components/PlanetPackagePanel"),
  { ssr: false, loading: panelPlaceholder("the full planet package", 320) });
const InsideStoriesPanel = dynamic(
  () => import("@/components/InsideStoriesPanel"),
  { ssr: false, loading: panelPlaceholder("inside stories") });
const PlayableMiniGamesPanel = dynamic(
  () => import("@/components/PlayableMiniGamesPanel"),
  { ssr: false, loading: panelPlaceholder("playable mini-games") });
const HdPlanetPanel = dynamic(() => import("@/components/HdPlanetPanel"),
  { ssr: false, loading: panelPlaceholder("HD planet detail") });
const PlanetCoopPanel = dynamic(() => import("@/components/PlanetCoopPanel"),
  { ssr: false, loading: panelPlaceholder("same-planet co-op") });
const PlanetPresencePanel = dynamic(
  () => import("@/components/PlanetPresencePanel"),
  { ssr: false, loading: panelPlaceholder("planet presence") });
/* v45 Part B: walk-through street + sector cube map. Same lazy
 * pattern — dynamic ssr:false chunks behind the IntersectionObserver
 * gate below, so planet first load stays header/core/store only. */
const PlanetWalkThrough = dynamic(
  () => import("@/components/PlanetWalkThrough"),
  { ssr: false, loading: panelPlaceholder("the planet walk-through", 520) });
const SectorCubeMap = dynamic(
  () => import("@/components/SectorCubeMap"),
  { ssr: false, loading: panelPlaceholder("the sector cube map", 420) });
/* v45: walk-in studios district, mounted after the walk-through.
 * Same lazy pattern — core tool + Credit Pack Store above stay
 * front-center and untouched in the first load. */
const PlanetStudiosDistrict = dynamic(
  () => import("@/components/PlanetStudiosDistrict"),
  { ssr: false, loading: panelPlaceholder("the studios district", 420) });
/* v45: mini movie theater building, mounted after the studios
 * district. Same lazy pattern — walk-in door to Magic Theater
 * Planet; core tool + Credit Pack Store above stay untouched. */
const PlanetMiniTheater = dynamic(
  () => import("@/components/PlanetMiniTheater"),
  { ssr: false, loading: panelPlaceholder("the mini theater", 520) });
/* v47: seeded living-detail depth, lazy + IO-gated like siblings. */
const V47DepthPanel = dynamic(
  () => import("@/components/V47DepthPanel"),
  { ssr: false, loading: panelPlaceholder("living detail", 320) });
/* v48: layered 2D cinematic redesign cast/world, lazy + IO-gated. */
const V48TwoDPanel = dynamic(
  () => import("@/components/V48TwoDPanel"),
  { ssr: false, loading: panelPlaceholder("2D cinematic redesign", 420) });
const V49RebuildPanel = dynamic(
  () => import("@/components/V49RebuildPanel"),
  { ssr: false, loading: panelPlaceholder("v49 rebuilt VR world", 520) });
const V50ThreeHundredPanel = dynamic(
  () => import("@/components/V50ThreeHundredPanel"),
  { ssr: false, loading: panelPlaceholder("300 planets x 20 worlds", 520) });

/* v40 payload: IntersectionObserver gate for below-fold panels.
 * The dynamic chunk is not even requested until the placeholder
 * nears the viewport (400px root margin), so planet first load
 * carries header/core/store/detail-plus only. Placeholder keeps
 * reserved height + an accessible loading label; once visible
 * the panel mounts permanently (no unmount on scroll-away, so
 * panel state — co-op party, presence — is never lost). Browsers
 * without IntersectionObserver mount immediately. */
function LazyOnVisible({ label, minHeight = 220, children }: {
  label: string; minHeight?: number; children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setVisible(true);
        io.disconnect();
      }
    }, { rootMargin: "400px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  if (visible) return <>{children}</>;
  return (
    <div ref={ref} role="status" aria-busy="true"
      aria-label={`Loading ${label}`}
      className="glass grid place-items-center rounded-3xl p-6 text-sm text-slate-300"
      style={{ minHeight }}>
      ✨ Summoning {label}…
    </div>
  );
}
import type { PlanetClass } from "@/lib/planetPackage";
import { godPost } from "@/lib/god";
import {
  PlanetDetail, registryGet, localFavorites, toggleLocalFavorite,
  pushLocalHistory,
} from "@/lib/planetRegistry";

interface Neighbors {
  mixed_neighbors: PlanetDetail["neighbors_mixed"];
  same_genre_kin: { id: string; name: string; detail_path: string }[];
  skill_kin: { id: string; name: string; detail_path: string; shared_skill: string }[];
  citizen_referrals: { to_planet: string; to_name: string; message: string }[];
  note: string;
}

export default function PlanetDetailClient({ id }: { id: string }) {
  const [planet, setPlanet] = useState<PlanetDetail | null>(null);
  const [net, setNet] = useState<Neighbors | null>(null);
  const [missing, setMissing] = useState(false);
  const [fav, setFav] = useState(false);
  const [syncNote, setSyncNote] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let live = true;
    registryGet<PlanetDetail>(`planets/detail/${id}`).then((p) => {
      if (!live) return;
      if (!p) { setMissing(true); return; }
      setPlanet(p);
      setFav(localFavorites().includes(id));
      pushLocalHistory(id);
      // Server sync when signed in (favorites/history); signed-out
      // preview stays on-device and is labelled as such.
      godPost("v1/planets/my/state", { planet_id: id, seen: true }, true)
        .then((r) => setSyncNote(r.live
          ? "Visit synced to your account (revisits never consume allowance)."
          : "Preview saved on this device — sign in to sync favorites/history across devices."))
        .catch(() => setSyncNote("Preview saved on this device — sign in to sync."));
    });
    registryGet<Neighbors>(`network/neighbors/${id}`).then((n) => {
      if (live) setNet(n);
    });
    return () => { live = false; };
  }, [id]);

  if (missing) {
    return (
      <main id="main-content" className="mx-auto max-w-3xl px-4 py-16 text-center space-y-3">
        <p className="text-4xl" aria-hidden>🕳️</p>
        <h1 className="text-2xl font-bold text-white">Planet not found</h1>
        <p className="text-slate-300">
          Valid planet ids look like <code>app-tool-100</code>, <code>movie-1</code>,
          {" "}<code>game-42</code>, <code>tv-50000</code>, or a James-published
          {" "}<code>james-…</code> planet — 1,000,153 base planets plus
          James-published additions in total.
        </p>
        <Link href="/planets" className="inline-block rounded-full bg-fuchsia-600 px-4 py-2 text-white font-semibold">
          Browse all planets
        </Link>
      </main>
    );
  }
  if (!planet) {
    return (
      <main id="main-content" className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-slate-300" role="status">Charting planet {id}…</p>
      </main>
    );
  }

  const cls: PlanetClass =
    planet.cls === "app_tool" ? (planet.subtype === "in_app" ? "app" : "tool")
    : planet.cls === "featured" ? "featured"
    : (planet.cls as PlanetClass);
  const coreHref = planet.subtype === "directory" ? "/tools" : planet.core.href;
  const panelPlanet = {
    id: planet.id, name: planet.name, cls: planet.cls,
    genre: planet.genre, setting: planet.setting,
    subcollection: planet.subcollection ?? undefined,
    cartoon_family: planet.cartoon_family ?? undefined,
    horror_family: planet.horror_family ?? undefined,
    art_style: planet.art_style ?? undefined, hue: planet.hue,
    genre_tags: planet.genre_tags, districts: planet.districts,
  };

  const toggleFav = async () => {
    const next = toggleLocalFavorite(id).includes(id);
    setFav(next);
    const r = await godPost("v1/planets/my/state",
      { planet_id: id, favorite: next }, true).catch(() => null);
    setSyncNote(r?.live
      ? `Favorite ${next ? "saved" : "removed"} and synced to your account.`
      : "Favorite saved on this device — sign in to sync across devices.");
  };

  return (
    <main id="main-content" className="mx-auto max-w-5xl px-4 py-8 space-y-5">
      <nav className="flex flex-wrap gap-2 text-sm">
        <Link href="/planets" className="rounded-full bg-slate-700 px-3 py-1 text-white">← All planets (1,000,153 base + James additions)</Link>
        <Link href="/network" className="rounded-full bg-indigo-600 px-3 py-1 text-white">🕸️ Multiverse Network</Link>
        <Link href={`/network?from=${id}`} className="rounded-full bg-slate-700 px-3 py-1 text-white">🧭 Plan a journey from here</Link>
      </nav>

      <header className="glass epic-card p-6 space-y-3"
        style={{ borderTop: `4px solid hsl(${planet.hue} 80% 65%)` }}>
        <p className="text-sm text-slate-400">
          {planet.icon} {planet.class_label} · {planet.id} · {planet.population.tier} ·{" "}
          {planet.population.citizens_label} citizens · fingerprint {planet.fingerprint}
        </p>
        <h1 className="text-3xl font-bold text-white">{planet.name}</h1>
        <p className="text-slate-200">{planet.genre} · {planet.setting}</p>
        {planet.subcollection === "TV Cartoon Planets" && (
          <p className="rounded-2xl border border-fuchsia-300/30 bg-fuchsia-500/10 p-3 text-sm text-fuchsia-50">
            🎨📺 <b>{planet.subcollection}</b> — {planet.cartoon_family}. Art style: {planet.art_style}.{" "}
            {planet.content_rating}. {planet.originality_note}. Episode/season quests, side quests,
            citizen mini-quests, cast/citizens with brains and a mini-game on top of the creator core;
            Credit Pack Store on this planet below like every world.
          </p>
        )}
        {planet.subcollection === "Horror Planets" && (
          <p className="rounded-2xl border border-red-300/30 bg-red-500/10 p-3 text-sm text-red-50">
            🌑 <b>Horror Planet</b> — {planet.horror_family}: {planet.horror_atmosphere}. Intensity:{" "}
            {planet.content_rating}. Horror main quest + horrifying side quests tell connected story
            chapters below, with citizen mini-quests, cast/citizens with brains, a keeper/villain and a
            mini-game on top of the usable core. {planet.safety_controls}. Credit Pack Store on this
            planet below like every world.
          </p>
        )}
        <p className="text-slate-300">{planet.flavor}</p>
        <p className="text-xs text-slate-400">
          {planet.origin}. {planet.credit_note} {planet.allowance_note}
        </p>
        <div className="flex flex-wrap gap-2">
          <Link href={coreHref}
            className="rounded-full bg-fuchsia-600 px-4 py-2 font-semibold text-white">
            ▶ Core first: {planet.core.label}
            {planet.subtype === "directory"
              ? " (signed-in launcher, 1 credit; external tool free at its official site)"
              : planet.runs_inside ? " (runs/opens inside)" : ""}
          </Link>
          <button onClick={toggleFav}
            className="rounded-full bg-amber-500/80 px-4 py-2 font-semibold text-white"
            aria-pressed={fav}>
            {fav ? "⭐ Favorited" : "☆ Favorite (free)"}
          </button>
          <button onClick={async () => {
              try {
                await navigator.clipboard.writeText(
                  `${window.location.origin}${planet.share_path}`);
                setCopied(true);
              } catch { setCopied(false); }
            }}
            className="rounded-full bg-slate-700 px-4 py-2 font-semibold text-white">
            {copied ? "✓ Link copied" : "🔗 Share public preview"}
          </button>
        </div>
        {syncNote && <p className="text-xs text-slate-400" role="status">{syncNote}</p>}
        <div className="flex flex-wrap gap-1">
          {planet.skill_labels.map((s) => (
            <span key={s} className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-xs text-indigo-100">🌙 {s}</span>
          ))}
        </div>
      </header>

      <CreditPackStore worldName={planet.name} returnTo={`/planets/${planet.id}`} />

      {/* v45: walk-through near the top, right after core + store.
          Core tool above stays front-center and never gated; this
          chunk loads only when it nears the viewport. */}
      <LazyOnVisible label="the planet walk-through" minHeight={520}>
        <PlanetWalkThrough planet={panelPlanet} />
      </LazyOnVisible>

      {/* v45: studios district street, right after the walk-through. */}
      <LazyOnVisible label="the studios district" minHeight={420}>
        <PlanetStudiosDistrict planet={{ id: planet.id, name: planet.name }} />
      </LazyOnVisible>

      {/* v45: this planet's mini theater, right after the studios. */}
      <LazyOnVisible label="the mini theater" minHeight={520}>
        <PlanetMiniTheater planet={{ id: planet.id, name: planet.name }} />
      </LazyOnVisible>

      <LazyOnVisible label="living detail" minHeight={320}>
        <V47DepthPanel planet={{ id: planet.id, name: planet.name }} />
      </LazyOnVisible>

      <LazyOnVisible label="2D cinematic redesign" minHeight={420}>
        <V48TwoDPanel planet={{ id: planet.id, name: planet.name }} />
      </LazyOnVisible>

      <LazyOnVisible label="v49 rebuilt VR world" minHeight={520}>
        <V49RebuildPanel planet={{ id: planet.id, name: planet.name }} />
      </LazyOnVisible>

      <LazyOnVisible label="300 planets x 20 worlds" minHeight={520}>
        <V50ThreeHundredPanel planet={{ id: planet.id, name: planet.name }} />
      </LazyOnVisible>

      <PlanetDetailPlusPanel planet={panelPlanet} />

      <LazyOnVisible label="the walkable planet scene" minHeight={420}>
        <AvatarMovementStage planet={{
          id: planet.id, name: planet.name, cls: planet.cls,
          genre: planet.genre, subcollection: planet.subcollection,
          hue: planet.hue, districts: planet.districts,
        }} />
      </LazyOnVisible>

      <Card title="🎭 All-genres tags · quest difficulty · story characters"
        sub="Every planet carries primary + canonical genre tags; quests tell this planet's own mini storyline feeding the Three Hidden Moons main arc.">
        <div className="flex flex-wrap gap-1">
          {(planet.genre_tags ?? []).map((g) => (
            <Link key={g} href={`/planets?genre=${encodeURIComponent(g)}`}
              className="rounded-full bg-violet-500/20 px-2 py-0.5 text-xs text-violet-100 hover:bg-violet-500/40">
              {g}
            </Link>
          ))}
        </div>
        {planet.difficulty && (
          <p className="mt-3 text-sm text-slate-200">
            ⚔️ Quest difficulty: <b className="text-white">{planet.difficulty.tier}</b>
            {planet.difficulty.extreme_optional
              ? " — optional extreme challenge (" + planet.difficulty.challenge_kinds.join(", ") + "), checkpoints + progressive free hints + accessibility alternatives, anti-farming caps, no pay-to-win."
              : " — gentle-to-heroic story questing with checkpoints and free hints."}{" "}
            {planet.difficulty.credit_cost}. {planet.difficulty.anti_frustration}.
          </p>
        )}
        {planet.epic_game && (
          <p className="mt-2 text-sm text-slate-200">
            🏰 <b className="text-white">Epic game planet.</b> {planet.epic_game.scale}{" "}
            {planet.epic_game.modes} {planet.epic_game.performance}
          </p>
        )}
        {planet.story_characters && (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {planet.story_characters.map((c) => (
              <li key={c.role} className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-200">
                <b className="text-white">{c.role}</b> — {c.arc}{" "}
                <span className="text-slate-400">{c.relationship}</span>
              </li>
            ))}
          </ul>
        )}
        {planet.speech_to_speech && (
          <p className="mt-3 rounded-2xl border border-cyan-300/25 bg-cyan-500/10 p-3 text-sm text-cyan-50">
            🎙️ <b>Talk speech-to-speech</b> with this planet&apos;s story characters and citizens
            (cast/citizen panels below): {planet.speech_to_speech.talk}{" "}
            {planet.speech_to_speech.controls} {planet.speech_to_speech.cost}{" "}
            {planet.speech_to_speech.lanes} {planet.speech_to_speech.privacy_safety}
          </p>
        )}
      </Card>

      <LazyOnVisible label="the planet cast">
        <PlanetCast planet={planet.name} galaxy={planet.class_label}
          skills={planet.skill_labels} description={planet.flavor}
          runsInside={!!planet.runs_inside}
          equivalent={planet.equivalent || "/create"} />
      </LazyOnVisible>

      {/* Existing quest layer; the walk-through's mini-quest accept
          routes here via #planet-quests. */}
      <div id="planet-quests" className="scroll-mt-24">
        <LazyOnVisible label="the full planet package" minHeight={320}>
          <PlanetPackagePanel cls={cls} name={planet.name} genre={planet.genre}
            setting={planet.setting} coreLabel={planet.core.label}
            skillLabels={planet.skill_labels} />
        </LazyOnVisible>
      </div>

      <LazyOnVisible label="inside stories">
        <InsideStoriesPanel planet={panelPlanet} />
      </LazyOnVisible>

      <LazyOnVisible label="playable mini-games">
        <PlayableMiniGamesPanel planet={panelPlanet} />
      </LazyOnVisible>

      <LazyOnVisible label="HD planet detail">
        <HdPlanetPanel planet={panelPlanet} />
      </LazyOnVisible>

      <LazyOnVisible label="same-planet co-op">
        <PlanetCoopPanel planetId={planet.id} planetName={planet.name} />
      </LazyOnVisible>

      <LazyOnVisible label="planet presence">
        <PlanetPresencePanel planetId={planet.id} planetName={planet.name} />
      </LazyOnVisible>

      <LazyOnVisible label="the sector cube map" minHeight={420}>
        <SectorCubeMap planet={panelPlanet} />
      </LazyOnVisible>

      <Card title="🕸️ Multiverse Network card"
        sub="Mixed neighbors, same-genre kin, skill kin and citizen referrals — the next planet is a different kind.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <h3 className="font-semibold text-white mb-2">Neighboring planets (mixed)</h3>
            <ul className="space-y-1 text-sm">
              {planet.neighbors_mixed.map((n) => (
                <li key={n.id}>
                  <Link href={n.detail_path} className="text-cyan-200 hover:underline">
                    {n.icon} {n.name}</Link>
                  <span className="text-slate-400"> — {n.class_label} · {n.genre}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-3 text-sm">
            {net && (
              <>
                <div>
                  <h3 className="font-semibold text-white mb-1">Same-genre kin</h3>
                  {net.same_genre_kin.map((k) => (
                    <p key={k.id}><Link href={k.detail_path} className="text-cyan-200 hover:underline">{k.name}</Link></p>
                  ))}
                </div>
                <div>
                  <h3 className="font-semibold text-white mb-1">Skill kin</h3>
                  {net.skill_kin.map((k) => (
                    <p key={k.id}>
                      <Link href={k.detail_path} className="text-cyan-200 hover:underline">{k.name}</Link>
                      <span className="text-slate-400"> — shared skill: {k.shared_skill}</span>
                    </p>
                  ))}
                </div>
                <div>
                  <h3 className="font-semibold text-white mb-1">Citizen referrals</h3>
                  {net.citizen_referrals.map((r) => (
                    <p key={r.to_planet} className="text-slate-300">
                      💬 {r.message}{" "}
                      <Link href={`/planets/${r.to_planet}`} className="text-cyan-200 hover:underline">
                        Travel to {r.to_name} →</Link>
                    </p>
                  ))}
                  <p className="text-xs text-slate-500">{net.note}</p>
                </div>
              </>
            )}
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-400">
          Systems on this planet: {planet.systems.join(" · ")}. Published creations from
          here appear on <Link href="/starwire" className="underline">Starwire Prime</Link>;
          live presence above shows real explorers 👤 by heartbeat with
          labelled AI citizens 🤖 and an honest ghost fallback when nobody
          else is here — real users are never faked, and blocked users stay
          mutually invisible everywhere on the network.
        </p>
      </Card>
    </main>
  );
}
