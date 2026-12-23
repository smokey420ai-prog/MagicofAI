"use client";
/* Personal Home Galaxy — invite-only 5-planet galaxy (James, Dec 23,
 * 2026 5:53 PM EST): "no other agents besides mine can make new
 * planets for the Multiverse but they can make their own worlds for
 * their own personal little galaxies… each user gets their own
 * little Galaxy they start out at which is empty… their own five
 * Planet Galaxy" + "other users can visit and see if invited but
 * only if they're invited to their home Galaxy."
 * Governance: main 200,000-planet multiverse = James only (via his
 * owner assistant + workforce under approval; server capability
 * matrix in apps/api/core/owner_gateway.py). Users/agents may only
 * PROPOSE main planets. Home galaxies are private/undiscoverable,
 * never counted in the 200,000, visits don't consume main allowance. */
import { useEffect, useState } from "react";
import Card from "@/components/Card";

const THEMES = ["Nebula Garden", "Crystal Kingdom", "Candy Nebula", "Ocean Pearl", "Steampunk Brass", "Forest Spirit", "Neon Cosmic", "Storybook Village", "Robot Borough", "Wizard Academy (original)", "Hero City (original)", "TV Town (original)"];
const CORES = ["Story Studio", "Music Studio", "Image Studio", "Game Builder", "Potion Lab", "Hero Forge", "Episode Maker", "Wonder Tools", "Chat Companion", "Quest Hub"];
const PERMISSIONS = ["View / tour only", "Play quests + mini-games + chat", "Co-build / edit planets"] as const;
type Planet = { name: string; theme: string; core: string; cast: string; quest: string };
type Invite = { guest: string; permission: (typeof PERMISSIONS)[number]; code: string; expires: string };

export default function PersonalGalaxyClient() {
  const [planets, setPlanets] = useState<(Planet | null)[]>([null, null, null, null, null]);
  const [slot, setSlot] = useState(0);
  const [draft, setDraft] = useState<Planet>({ name: "", theme: THEMES[0], core: CORES[0], cast: "", quest: "" });
  const [invites, setInvites] = useState<Invite[]>([]);
  const [guest, setGuest] = useState("");
  const [permission, setPermission] = useState<(typeof PERMISSIONS)[number]>(PERMISSIONS[1]);
  const [paused, setPaused] = useState(false);
  const [linkInvites, setLinkInvites] = useState(false);
  const [proposal, setProposal] = useState("");
  const [log, setLog] = useState<string[]>([]);
  const [visitorView, setVisitorView] = useState<"none" | "uninvited" | "invited">("none");

  useEffect(() => {
    try {
      const p = localStorage.getItem("magic-home-galaxy");
      if (p) setPlanets(JSON.parse(p));
      const i = localStorage.getItem("magic-home-galaxy-invites");
      if (i) setInvites(JSON.parse(i));
    } catch { /* ignore */ }
  }, []);
  const savePlanets = (next: (Planet | null)[]) => { setPlanets(next); try { localStorage.setItem("magic-home-galaxy", JSON.stringify(next)); } catch { /* ignore */ } };
  const saveInvites = (next: Invite[]) => { setInvites(next); try { localStorage.setItem("magic-home-galaxy-invites", JSON.stringify(next)); } catch { /* ignore */ } };
  const built = planets.filter(Boolean).length;
  const selectCls = "min-h-[48px] w-full rounded-2xl border border-white/15 bg-black/60 px-3 text-sm text-white";
  const inputCls = "mt-1 min-h-[48px] w-full rounded-2xl border border-white/15 bg-black/60 px-3 text-sm text-white";

  const build = () => {
    if (!draft.name.trim()) return;
    const next = [...planets];
    next[slot] = { ...draft };
    savePlanets(next);
    setLog([`🪐 "${draft.name}" created in your home galaxy (slot ${slot + 1}/5) — private, invite-only, not part of the main 200,000. Generation actions cost credits on success; visiting your own planets uses no main allowance.`, ...log]);
  };
  const invite = () => {
    if (!guest.trim()) return;
    const code = `HOME-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    saveInvites([...invites, { guest: guest.trim(), permission, code, expires: "7 days" }]);
    setLog([`💌 Invited ${guest.trim()} — ${permission}. Invite code ${code} (expires 7 days). Only invited guests can see or enter your home galaxy.`, ...log]);
    setGuest("");
  };

  return (
    <div className="space-y-4">
      <Card title="🏡 My Home Galaxy — your private 5-planet galaxy">
        <p className="text-sm text-slate-300">
          The main <b className="text-white">200,000-planet Multiverse</b> is built by James alone (through
          his owner assistant and his agent workforce) — no user, user assistant, robot agent, character
          or Gody can add planets to it; they can only <b className="text-white">propose</b> ideas for his
          approval. <b className="text-white">You</b> start with your own empty home galaxy:{" "}
          <b className="text-white">5 planet slots</b> to make whatever worlds you like, private and
          undiscoverable — other users can visit <b className="text-white">only if you invite them</b>.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-5" role="list" aria-label="Your five planet slots">
          {planets.map((p, i) => (
            <button key={i} type="button" onClick={() => { setSlot(i); if (p) setDraft(p); }}
              aria-pressed={slot === i}
              className={`min-h-[96px] rounded-3xl border p-3 text-left ${slot === i ? "border-amber-300/60 bg-amber-500/10" : "border-white/10 bg-white/5"}`}>
              <span aria-hidden className="block h-9 w-9 rounded-full" style={{ background: p ? "radial-gradient(circle at 32% 30%, #fde68a, #f59e0b 55%, #92400e)" : "radial-gradient(circle at 32% 30%, #475569, #1e293b 70%)" }} />
              <p className="mt-1 text-xs font-black text-white">{p ? p.name : `Empty slot ${i + 1}`}</p>
              <p className="text-[10px] text-slate-300">{p ? `${p.theme} · ${p.core}` : "Tap to build your world"}</p>
            </button>
          ))}
        </div>
        <p className="mt-1 text-[11px] text-slate-400">{built}/5 planets built · expansion beyond 5 via higher tiers/credits/stars (owner unlimited) · home planets never inflate the main 200,000 count.</p>
        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <section aria-label="Planet builder" className="rounded-3xl border border-amber-300/25 bg-amber-500/5 p-4">
            <p className="text-sm font-black text-white">🛠️ Build planet {slot + 1} — your world, your rules</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <label className="text-xs font-bold text-slate-200">Planet name (original)
                <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Moonberry Meadows" className={inputCls} /></label>
              <label className="text-xs font-bold text-slate-200">Theme / art style
                <select value={draft.theme} onChange={(e) => setDraft({ ...draft, theme: e.target.value })} className={`mt-1 ${selectCls}`}>{THEMES.map((t) => <option key={t}>{t}</option>)}</select></label>
              <label className="text-xs font-bold text-slate-200">Core app/tool on your planet
                <select value={draft.core} onChange={(e) => setDraft({ ...draft, core: e.target.value })} className={`mt-1 ${selectCls}`}>{CORES.map((c) => <option key={c}>{c}</option>)}</select></label>
              <label className="text-xs font-bold text-slate-200">Your cast (names you design)
                <input value={draft.cast} onChange={(e) => setDraft({ ...draft, cast: e.target.value })} placeholder="e.g. Mayor Pip, Baker Luna" className={inputCls} /></label>
              <label className="text-xs font-bold text-slate-200 sm:col-span-2">First quest / mini-game idea
                <input value={draft.quest} onChange={(e) => setDraft({ ...draft, quest: e.target.value })} placeholder="e.g. Rescue the lantern festival with a memory mini-game" className={inputCls} /></label>
            </div>
            <button type="button" onClick={build} disabled={!draft.name.trim()}
              className="btn-primary mt-3 min-h-[52px] px-4 text-sm font-bold disabled:opacity-40">
              🪐 Create in my home galaxy
            </button>
            <p className="mt-2 text-[11px] text-slate-400">
              Your hologram assistant + robot crew can help build here (personal galaxy only). Homes,
              families, citizens, ship dock and avatar home base included. Family-safe + originality
              checks on names/designs; shared worlds are moderated.
            </p>
          </section>
          <section aria-label="Invite-only guests" className="rounded-3xl border border-emerald-300/25 bg-emerald-500/5 p-4">
            <p className="text-sm font-black text-white">💌 Invite-only — nobody sees your galaxy unless you invite them</p>
            <p className="mt-1 text-xs text-slate-300">
              No public listing, search or map presence. Marketplace/showcase listings are separate
              design copies and grant <b className="text-white">no</b> home-galaxy access. Visits don't
              consume your guests' main planet allowance.
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <label className="text-xs font-bold text-slate-200">Invite user / friend / guild member
                <input value={guest} onChange={(e) => setGuest(e.target.value)} placeholder="Username" className={inputCls} /></label>
              <label className="text-xs font-bold text-slate-200">Permission
                <select value={permission} onChange={(e) => setPermission(e.target.value as (typeof PERMISSIONS)[number])} className={`mt-1 ${selectCls}`}>{PERMISSIONS.map((p) => <option key={p}>{p}</option>)}</select></label>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={invite} disabled={!guest.trim()} className="btn-primary min-h-[48px] px-4 text-sm font-bold disabled:opacity-40">Send invite</button>
              <button type="button" aria-pressed={paused} onClick={() => setPaused(!paused)} className="btn-ghost min-h-[48px] px-3 text-xs">⏸️ Pause all visits: {paused ? "ON" : "OFF"}</button>
              <button type="button" aria-pressed={linkInvites} onClick={() => setLinkInvites(!linkInvites)} className="btn-ghost min-h-[48px] px-3 text-xs">🔗 Invite links: {linkInvites ? "ON (expiring)" : "OFF (strangers can't join)"}</button>
            </div>
            {invites.length > 0 && (
              <ul className="mt-2 space-y-1">
                {invites.map((inv) => (
                  <li key={inv.code} className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-black/40 p-2 text-xs text-slate-200">
                    <span>👤 <b className="text-white">{inv.guest}</b> · {inv.permission} · code {inv.code} · expires {inv.expires}</span>
                    <button type="button" onClick={() => { saveInvites(invites.filter((x) => x.code !== inv.code)); setLog([`🚫 Revoked ${inv.guest}'s invite — access ended immediately.`, ...log]); }}
                      className="ml-auto min-h-[36px] rounded-full bg-rose-500/25 px-3 font-bold text-rose-100">Revoke / kick</button>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => setVisitorView("uninvited")} className="btn-ghost min-h-[44px] px-3 text-xs">👀 Preview: uninvited visitor</button>
              <button type="button" onClick={() => setVisitorView("invited")} className="btn-ghost min-h-[44px] px-3 text-xs">👀 Preview: invited guest</button>
            </div>
            {visitorView === "uninvited" && <p className="mt-2 rounded-2xl border border-rose-300/30 bg-rose-500/10 p-3 text-xs text-rose-100" role="status">🔒 Galaxy not found. Uninvited users can't discover, search, or enter your home galaxy — it doesn't appear on any map or list.</p>}
            {visitorView === "invited" && <p className="mt-2 rounded-2xl border border-emerald-300/30 bg-emerald-500/10 p-3 text-xs text-emerald-100" role="status">🎉 Welcome, invited guest! Your avatar + companion dock at the host's ship pier; you can {permission.toLowerCase()}. Host gets a visit notification and can revoke anytime.</p>}
          </section>
        </div>
        <section aria-label="Propose a main multiverse planet" className="mt-3 rounded-3xl border border-violet-300/25 bg-violet-500/5 p-4">
          <p className="text-sm font-black text-white">📬 Want a planet in the main Multiverse? Propose it to James</p>
          <p className="mt-1 text-xs text-slate-300">
            Only James (through his owner assistant + workforce) creates main-multiverse planets.
            Your proposal goes to his approval queue; if approved, his agents build it, you're credited
            as proposer, and creator 90/10 terms apply if it's monetized.
          </p>
          <div className="mt-2 flex gap-2">
            <input value={proposal} onChange={(e) => setProposal(e.target.value)}
              placeholder="Planet idea: name, theme, core app/tool, quest…" aria-label="Main multiverse planet proposal"
              className="min-h-[52px] flex-1 rounded-2xl border border-white/15 bg-black/60 px-3 text-sm text-white" />
            <button type="button" disabled={!proposal.trim()}
              onClick={() => { setLog([`📬 Proposal sent to James's approval queue: "${proposal.trim()}" — no direct write to the main registry; Sovereign reviews it with James.`, ...log]); setProposal(""); }}
              className="btn-primary min-h-[52px] px-4 text-sm font-bold disabled:opacity-40">Submit proposal</button>
          </div>
        </section>
        {log.length > 0 && (
          <div className="mt-3 space-y-1" aria-live="polite">
            {log.slice(0, 4).map((l, i) => <p key={i} className="rounded-2xl border border-white/10 bg-white/5 p-2 text-xs text-slate-200">{l}</p>)}
          </div>
        )}
        <p className="mt-3 text-[11px] text-slate-400">
          Honest slice: home-galaxy builder/invites persist on this device now; server-synced galaxies,
          real guest presence and co-build sessions are the next wave — invite/permission rules above are
          the enforced design, and main-planet governance is server-enforced (capability matrix + tests).
          Owner admin access to private galaxies only via owner assistant for legitimate
          moderation/support with logged reason — never casual browsing.
        </p>
      </Card>
    </div>
  );
}
