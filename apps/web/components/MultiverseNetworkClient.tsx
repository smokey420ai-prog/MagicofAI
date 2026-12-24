"use client";

/* Multiverse Network hub (Dec 23, 2026 7:01 PM EST, James): the
 * unifying network layer for the whole app + website — planet graph,
 * citizen referrals, social/presence (ghost-labelled), creator/
 * Starwire, agent handoffs, tool/skill graph, events/news, ship
 * travel. Plus creation rights (users: home galaxy 15/3/2; James
 * only: main planets/features/skills via Sovereign; everyone else:
 * proposals) and the multi-database map. Credits shown first,
 * success-only; owner free; block invisibility + tenant isolation
 * enforced server-side. */
import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Card from "@/components/Card";
import { godPost } from "@/lib/god";
import { registryGet } from "@/lib/planetRegistry";

interface Layer { id: string; name: string; blurb: string; href: string }
interface Status {
  layers: Layer[];
  graph: { planets: number; citizens_min: number; skills: number;
           layers: number; addressable_edges: number };
  presence: { mode: string; note: string };
  privacy: string; agent_separation: string; economy: string;
}
interface Events { ticker: string[]; events: { planet_id: string; planet: string;
  event: string; detail_path: string }[]; note: string }
interface Journey {
  route: { id: string; name: string; class_label: string; detail_path: string }[];
  legs: { from: string; to: string; lane: string; travel_minutes: number;
          credit_cost: number }[];
  total_credits: number; total_travel_minutes: number; note: string;
}
interface DbMap { architecture: string;
  stores: { id: string; name: string; physical: string; holds: string;
            consistency: string; status: string }[];
  engineering: Record<string, string>;
}

export default function MultiverseNetworkClient() {
  const params = useSearchParams();
  const [status, setStatus] = useState<Status | null>(null);
  const [events, setEvents] = useState<Events | null>(null);
  const [dbs, setDbs] = useState<DbMap | null>(null);
  const [from, setFrom] = useState(params.get("from") || "movie-1");
  const [to, setTo] = useState("tv-42");
  const [journey, setJourney] = useState<Journey | null>(null);
  const [journeyErr, setJourneyErr] = useState("");
  const [kind, setKind] = useState("planet");
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [proposalNote, setProposalNote] = useState("");

  useEffect(() => {
    registryGet<Status>("network/status").then(setStatus);
    registryGet<Events>("network/events").then(setEvents);
    registryGet<DbMap>("planets/databases").then(setDbs);
  }, []);

  const plan = async () => {
    setJourneyErr("");
    const out = await registryGet<Journey>(
      `network/journey?from_id=${encodeURIComponent(from)}&to_id=${encodeURIComponent(to)}&stops=3`);
    if (!out) {
      setJourney(null);
      setJourneyErr("Use valid planet ids like movie-1, game-42, tv-50000, app-tool-100.");
      return;
    }
    setJourney(out);
  };

  const propose = async () => {
    if (title.trim().length < 3 || desc.trim().length < 10) {
      setProposalNote("Give it a title and a short description first.");
      return;
    }
    const r = await godPost<{ note?: string; credits_charged?: number }>(
      "v1/planets/proposals",
      { kind, title, description: desc, payload: {},
        idempotency_key: `prop-${Date.now()}-${Math.random().toString(36).slice(2, 10)}` },
      true).catch(() => null);
    setProposalNote(r?.live
      ? `Proposal queued for James via Sovereign (${r.data?.credits_charged ?? 1} credit on success; owner free). If adopted, you are credited and his agents build + publish it.`
      : "Sign in first (proposal = 1 credit on success, owner free), then send again — nothing was charged.");
  };

  return (
    <main id="main-content" className="mx-auto max-w-6xl px-4 py-8 space-y-5">
      <header className="text-center space-y-2">
        <p className="text-4xl" aria-hidden>🕸️</p>
        <h1 className="text-3xl font-bold text-white">Multiverse Network</h1>
        <p className="text-slate-300 max-w-3xl mx-auto">
          One network for the whole app + website:{" "}
          {status ? `${status.graph.planets.toLocaleString()} planets · ${status.graph.citizens_min.toLocaleString()}+ citizens · ${status.graph.skills} skills · ${status.graph.addressable_edges.toLocaleString()} addressable routes` : "1,000,153 planets · 500,076,500+ citizens (minimum; ~1.33 billion expected model) · 80 skills"}.
          Planets, citizens, friends, creators, agents, tools, events and ships —
          connected, mixed, and explorable.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Link href="/planets" className="rounded-full bg-fuchsia-600 px-4 py-2 text-white font-semibold">🪐 Browse all planets (1,000,153 base + James additions)</Link>
          <Link href="/multiverse" className="rounded-full bg-slate-700 px-4 py-2 text-white font-semibold">🗺️ Galaxy map</Link>
          <Link href="/starwire" className="rounded-full bg-slate-700 px-4 py-2 text-white font-semibold">📡 Starwire Prime</Link>
          <Link href="/my-galaxy" className="rounded-full bg-slate-700 px-4 py-2 text-white font-semibold">🏡 My home galaxy (15/3/2)</Link>
        </div>
      </header>

      {events && (
        <Card title="📡 Network events & Starwire ticker"
          sub="Deterministic daily events across mixed planets. Anything published anywhere in the Multiverse is findable on Starwire Prime.">
          <p className="text-sm text-amber-200 mb-2">{events.ticker.join("  ·  ")}</p>
          <ul className="grid gap-2 sm:grid-cols-2 text-sm">
            {events.events.map((e) => (
              <li key={e.planet_id}>
                <Link href={e.detail_path} className="text-cyan-200 hover:underline">{e.planet}</Link>
                <span className="text-slate-300"> — {e.event}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-slate-500">{events.note}</p>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {(status?.layers ?? []).map((l) => (
          <article key={l.id} className="glass epic-card p-4 space-y-1">
            <h2 className="font-semibold text-white">{l.name}</h2>
            <p className="text-sm text-slate-300">{l.blurb}</p>
            <Link href={l.href} className="text-sm text-cyan-200 hover:underline">Open →</Link>
          </article>
        ))}
      </div>

      <Card title="🧭 Journey planner — cross-class routes"
        sub="Portal rings, ship lanes and citizen-referral hops. Preview free; each entered planet counts allowance once + 1 credit per leg (owner free).">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm text-slate-300">From planet id
            <input value={from} onChange={(e) => setFrom(e.target.value)}
              className="mt-1 block rounded-lg bg-slate-800 px-3 py-2 text-white" />
          </label>
          <label className="text-sm text-slate-300">To planet id
            <input value={to} onChange={(e) => setTo(e.target.value)}
              className="mt-1 block rounded-lg bg-slate-800 px-3 py-2 text-white" />
          </label>
          <button onClick={plan} className="rounded-full bg-fuchsia-600 px-4 py-2 font-semibold text-white">
            Plan journey (free preview)
          </button>
          <div className="flex gap-2 text-xs">
            {[["movie-1", "tv-42"], ["app-tool-100", "game-7"], ["game-50000", "movie-50000"]].map(([a, b]) => (
              <button key={a + b} onClick={() => { setFrom(a); setTo(b); }}
                className="rounded-full bg-slate-700 px-2 py-1 text-slate-100">{a} → {b}</button>
            ))}
          </div>
        </div>
        {journeyErr && <p className="mt-2 text-sm text-amber-200" role="status">{journeyErr}</p>}
        {journey && (
          <div className="mt-3 space-y-2 text-sm">
            <p className="text-slate-200">
              Route: {journey.route.map((p, i) => (
                <span key={p.id}>
                  {i > 0 && " → "}
                  <Link href={p.detail_path} className="text-cyan-200 hover:underline">{p.name}</Link>
                  <span className="text-slate-400"> ({p.class_label})</span>
                </span>
              ))}
            </p>
            <ul className="text-slate-300">
              {journey.legs.map((l, i) => (
                <li key={i}>🛸 {l.from} → {l.to} via {l.lane} · ~{l.travel_minutes} min · {l.credit_cost} credit</li>
              ))}
            </ul>
            <p className="text-slate-400">
              Total {journey.total_credits} credits + ~{journey.total_travel_minutes} min travel.
              {" "}{journey.note}
            </p>
          </div>
        )}
      </Card>

      <Card title="🌱 Creation rights — who can add what"
        sub="Clear split, enforced server-side. Credit-paid actions inside your planet/galaxy never need owner approval; anything that would make James spend money stops for his explicit approval with the exact cost + free alternative.">
        <div className="grid gap-4 sm:grid-cols-3 text-sm">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <h3 className="font-semibold text-white">🏡 All users — home galaxy planets</h3>
            <p className="text-slate-300 mt-1">
              Add your own planets in your private invite-only home galaxy: capacity 15,
              you personally make up to 3, each invited co-builder friend adds up to 2
              (host-approved). Full customization, cast/citizens/brains, quests + citizen
              mini-quests, mini-games, app/tool features + skills, local custom
              features/skills, hologram/robot help. Planet create 25 credits shown first,
              charged on success. Guests tour/play; marketplace design listing grants no
              home-galaxy access. Personal planets never count toward the main 1,000,153 or
              your allowance.
            </p>
            <Link href="/my-galaxy" className="text-cyan-200 hover:underline">Build in my home galaxy →</Link>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <h3 className="font-semibold text-white">👑 James only — main Multiverse</h3>
            <p className="text-slate-300 mt-1">
              Only James, through Sovereign + his 5,000-agent workforce under his
              approvals, adds new main planets, new features and new skills/sub-skills:
              describe it → workforce drafts the full package → preview/test → James
              approves → published into registry, search, map, this Network and a Starwire
              announcement. The public total grows beyond 1,000,153 only by his published
              additions; drafts never inflate it. Versioning + rollback + audit on every
              publish.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <h3 className="font-semibold text-white">💡 Everyone else — proposals</h3>
            <p className="text-slate-300 mt-1">
              Users, hologram assistants, robot agents, companions and planet characters
              cannot add main planets/features/skills — that capability simply does not
              exist for them. Propose instead: James reviews via Sovereign, you are
              credited if adopted, and his agents build/publish it. 1 credit on success,
              owner free.
            </p>
            <div className="mt-2 space-y-2">
              <select value={kind} onChange={(e) => setKind(e.target.value)}
                className="w-full rounded-lg bg-slate-800 px-3 py-2 text-white" aria-label="Proposal kind">
                <option value="planet">New main planet idea</option>
                <option value="feature">New feature idea</option>
                <option value="skill">New skill / sub-skill idea</option>
              </select>
              <input value={title} onChange={(e) => setTitle(e.target.value)}
                placeholder="Title — e.g. Lantern Reef, a tide-powered music planet"
                className="w-full rounded-lg bg-slate-800 px-3 py-2 text-white" />
              <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={3}
                placeholder="Describe the theme, core app/tool, cast, quests, skills…"
                className="w-full rounded-lg bg-slate-800 px-3 py-2 text-white" />
              <button onClick={propose}
                className="rounded-full bg-fuchsia-600 px-4 py-2 font-semibold text-white">
                Send proposal to James (1 credit on success)
              </button>
              {proposalNote && <p className="text-xs text-amber-200" role="status">{proposalNote}</p>}
            </div>
          </div>
        </div>
      </Card>

      {status && (
        <Card title="🛡️ Presence, privacy, agents, economy" sub="Honest live-vs-roadmap labels.">
          <ul className="list-disc pl-5 text-sm text-slate-300 space-y-1">
            <li>{status.presence.note}</li>
            <li>{status.privacy}</li>
            <li>{status.agent_separation}</li>
            <li>{status.economy}</li>
          </ul>
        </Card>
      )}

      {dbs && (
        <Card title="🗄️ Multiple databases — how the app + website run"
          sub={dbs.architecture}>
          <div className="grid gap-3 sm:grid-cols-2">
            {dbs.stores.map((s) => (
              <div key={s.id} className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm">
                <h3 className="font-semibold text-white">{s.name}</h3>
                <p className="text-slate-400 text-xs">{s.physical}</p>
                <p className="text-slate-300 mt-1">{s.holds}</p>
                <p className="text-slate-400 text-xs mt-1">{s.consistency}</p>
                <p className="text-emerald-300 text-xs mt-1">Status: {s.status}</p>
              </div>
            ))}
          </div>
          <details className="mt-3 text-sm text-slate-300">
            <summary className="cursor-pointer text-cyan-200">Engineering, limits &amp; scale path</summary>
            <ul className="list-disc pl-5 mt-2 space-y-1">
              {Object.entries(dbs.engineering).map(([k, v]) => (
                <li key={k}><b className="text-white">{k.replace(/_/g, " ")}:</b> {v}</li>
              ))}
            </ul>
          </details>
        </Card>
      )}
    </main>
  );
}
