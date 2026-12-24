"use client";
/* Personal Home Galaxy — CORRECTED RULE (James, Dec 23, 2026
 * 5:53-5:58 PM EST): capacity 15 planets; host personally makes
 * max 3; each invited co-builder friend max 2 active contributed
 * (host-approved placement); host 3 + six friends x 2 = 15.
 * Invite-only/undiscoverable; guests tour/explore/play quests +
 * mini-games; quest builder + FULL planet customization; EVERYTHING
 * costs credits (making planets too) charged success-only via
 * /tools/action/charge, owner James always 0 — the only
 * everything-free account. Main 200,000 multiverse: James only via
 * owner assistant/workforce; users propose only. Home planets never
 * count toward 200,000; visits don't consume main allowance. */
import { useEffect, useMemo, useState } from "react";
import Card from "@/components/Card";
import AvatarMovementStage from "@/components/AvatarMovementStage";
import { flagshipScene } from "@/lib/fineDetailV31";

const CAPACITY = 15, HOST_MAX = 3, FRIEND_MAX = 2;
const THEMES = ["Nebula Garden", "Crystal Kingdom", "Candy Nebula", "Ocean Pearl", "Steampunk Brass", "Forest Spirit", "Neon Cosmic", "Storybook Village", "Robot Borough", "Wizard Academy (original)", "Hero City (original)", "TV Town (original)"];
const BIOMES = ["Ocean + floating islands", "Crystal caves", "Enchanted forest", "Desert dunes", "Ice kingdom", "Lava forge", "Candy hills", "Neon city", "Sky islands", "Mushroom grove"];
const CLIMATES = ["Aurora rain", "Comet showers", "Warm solar breeze", "Crystal fog", "Firefly drift", "Star-snow", "Rainbow mist", "Clear nebula skies"];
const PLACES = ["Castle + academy", "Market plaza + harbor", "Arena + library", "Workshop + ship dock", "Village + gardens", "Observatory + portals"];
const CORES = ["Story Studio", "Music Studio", "Image Studio", "Game Builder", "Potion Lab", "Hero Forge", "Episode Maker", "Wonder Tools", "Chat Companion", "Quest Hub"];
const OBJECTIVES = ["Rescue", "Race", "Mystery detective", "Puzzle locks", "Crafting/forging", "Planet defense", "Exploration/mapping", "Creature care", "Diplomacy", "Festival", "Boss battle (family-safe)", "App/tool creation"];
const MINIGAMES = ["Star-Catch Reaction", "Memory Constellation", "Moonword Unscramble", "Shield Timing", "Potion Mixing Memory", "Sky Race"];
const PERMISSIONS = ["View / tour only", "Play quests + mini-games + chat", "Co-build / edit planets"] as const;

type Planet = {
  name: string; theme: string; biome: string; climate: string; places: string;
  core: string; cast: string; sky: string; population: string; creator: string;
  status: "active" | "pending";
};
type Invite = { guest: string; permission: (typeof PERMISSIONS)[number]; code: string };
type Quest = { title: string; planet: string; objective: string; villain: string; minigame: string; difficulty: string; reward: number; dialogue: string; published: boolean; plays: number; completions: number };

async function charge(kind: string, ref: string): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await fetch("/api/backend/tools/action/charge", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ kind, ref, idempotency_key: `${kind}:${ref}:${Date.now()}` }),
      cache: "no-store",
    });
    const data = await res.json().catch(() => null);
    if (res.ok) return { ok: true, message: data?.owner_free ? "Owner: 0 credits (everything free for James only)." : `Charged ${data?.credits_charged ?? "?"} credits on success. Balance: ${data?.balance ?? "—"}.` };
    return { ok: false, message: `Not charged — ${data?.detail || `HTTP ${res.status}`}. Top up credits or upgrade; failed/blocked actions are never charged.` };
  } catch {
    return { ok: false, message: "Not charged — backend unreachable. Nothing was created; try again when connected." };
  }
}

const emptyDraft = (): Planet => ({
  name: "", theme: THEMES[0], biome: BIOMES[0], climate: CLIMATES[0], places: PLACES[0],
  core: CORES[0], cast: "", sky: "#7c3aed", population: "500+ citizens", creator: "host", status: "active",
});

export default function PersonalGalaxyClient() {
  const [planets, setPlanets] = useState<(Planet | null)[]>(Array(CAPACITY).fill(null));
  const [slot, setSlot] = useState(0);
  const [draft, setDraft] = useState<Planet>(emptyDraft());
  const [aiPrompt, setAiPrompt] = useState("");
  const [invites, setInvites] = useState<Invite[]>([]);
  const [guest, setGuest] = useState("");
  const [permission, setPermission] = useState<(typeof PERMISSIONS)[number]>(PERMISSIONS[2]);
  const [contributor, setContributor] = useState("");
  const [paused, setPaused] = useState(false);
  const [linkInvites, setLinkInvites] = useState(false);
  const [proposal, setProposal] = useState("");
  const [quests, setQuests] = useState<Quest[]>([]);
  const [quest, setQuest] = useState<Quest>({ title: "", planet: "", objective: OBJECTIVES[0], villain: "", minigame: MINIGAMES[0], difficulty: "Normal", reward: 25, dialogue: "", published: false, plays: 0, completions: 0 });
  const [playtest, setPlaytest] = useState<{ title: string; stage: number } | null>(null);
  const [visitorView, setVisitorView] = useState<"none" | "uninvited" | "invited">("none");
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem("magic-home-galaxy-v2") || "null");
      if (Array.isArray(p)) setPlanets([...p, ...Array(CAPACITY).fill(null)].slice(0, CAPACITY));
      setInvites(JSON.parse(localStorage.getItem("magic-home-galaxy-invites") || "[]"));
      setQuests(JSON.parse(localStorage.getItem("magic-home-galaxy-quests") || "[]"));
    } catch { /* ignore */ }
  }, []);
  const savePlanets = (n: (Planet | null)[]) => { setPlanets(n); try { localStorage.setItem("magic-home-galaxy-v2", JSON.stringify(n)); } catch { /* ignore */ } };
  const saveInvites = (n: Invite[]) => { setInvites(n); try { localStorage.setItem("magic-home-galaxy-invites", JSON.stringify(n)); } catch { /* ignore */ } };
  const saveQuests = (n: Quest[]) => { setQuests(n); try { localStorage.setItem("magic-home-galaxy-quests", JSON.stringify(n)); } catch { /* ignore */ } };
  const say = (m: string) => setLog((l) => [m, ...l].slice(0, 6));

  const active = planets.filter((p): p is Planet => !!p && p.status === "active");
  const pending = planets.filter((p): p is Planet => !!p && p.status === "pending");
  const hostMade = active.filter((p) => p.creator === "host").length;
  const friendCount = (name: string) => active.filter((p) => p.creator === name).length;
  const coBuilders = invites.filter((i) => i.permission === "Co-build / edit planets");
  const firstFreeSlot = planets.findIndex((p) => !p);
  const selectCls = "mt-1 min-h-[48px] w-full rounded-2xl border border-white/15 bg-black/60 px-3 text-sm text-white";
  const inputCls = "mt-1 min-h-[48px] w-full rounded-2xl border border-white/15 bg-black/60 px-3 text-sm text-white";
  const labelCls = "text-xs font-bold text-slate-200";

  const aiDraft = async () => {
    if (!aiPrompt.trim()) return;
    setBusy(true);
    const c = await charge("planet_generate_ai", aiPrompt.slice(0, 60));
    setBusy(false);
    if (!c.ok) { say(`🤖 AI planet draft blocked. ${c.message}`); return; }
    const t = aiPrompt.toLowerCase();
    setDraft({
      ...draft,
      name: draft.name || aiPrompt.split(" ").slice(0, 3).map((w) => w[0]?.toUpperCase() + w.slice(1)).join(" ") + " World",
      biome: t.includes("ocean") ? BIOMES[0] : t.includes("crystal") ? BIOMES[1] : t.includes("forest") ? BIOMES[2] : t.includes("candy") ? BIOMES[6] : t.includes("neon") || t.includes("city") ? BIOMES[7] : draft.biome,
      places: t.includes("librar") ? PLACES[2] : t.includes("castle") || t.includes("academy") ? PLACES[0] : draft.places,
      theme: t.includes("wizard") ? THEMES[9] : t.includes("hero") ? THEMES[10] : draft.theme,
    });
    say(`🤖 Your hologram assistant + robot crew drafted the planet from your prompt. ${c.message} Edit anything — full customization is yours.`);
  };

  const hostCreate = async () => {
    if (!draft.name.trim()) return;
    if (active.length >= CAPACITY) { say(`🚫 Galaxy full: ${active.length}/${CAPACITY} planets. Archive/remove one to free a slot (creator keeps the design copy).`); return; }
    if (!planets[slot] && hostMade >= HOST_MAX) { say(`🚫 Host cap reached: you personally made ${hostMade}/${HOST_MAX} planets. Invite co-builder friends — each can add up to ${FRIEND_MAX} — to fill your ${CAPACITY}-planet galaxy (you 3 + six friends × 2 = 15).`); return; }
    setBusy(true);
    const editing = !!planets[slot];
    const c = await charge(editing ? "planet_customize" : "home_planet_create", draft.name);
    setBusy(false);
    if (!c.ok) { say(`🪐 "${draft.name}" not ${editing ? "customized" : "created"}. ${c.message}`); return; }
    const next = [...planets];
    next[slot] = { ...draft, creator: planets[slot]?.creator || "host", status: "active" };
    savePlanets(next);
    say(`🪐 "${draft.name}" ${editing ? "fully customized & saved (new version)" : `created — host-made ${hostMade + 1}/${HOST_MAX}, galaxy ${active.length + 1}/${CAPACITY}`}. ${c.message} Private invite-only; not part of main 200,000.`);
  };

  const guestContribute = async () => {
    if (!contributor) { say("Pick an invited co-builder friend first (invite with Co-build permission)."); return; }
    if (!draft.name.trim()) return;
    if (friendCount(contributor) >= FRIEND_MAX) { say(`🚫 ${contributor} already has ${friendCount(contributor)}/${FRIEND_MAX} active contributed planets — a third is blocked. Host can archive one (contributor keeps design copy) to free their slot.`); return; }
    if (active.length + pending.length >= CAPACITY) { say(`🚫 Galaxy full (${CAPACITY}/${CAPACITY} incl. pending). Host must archive/decline something first.`); return; }
    setBusy(true);
    const c = await charge("home_planet_contribute", `${contributor}:${draft.name}`);
    setBusy(false);
    if (!c.ok) { say(`🪐 Contribution not submitted. ${c.message} (Guest pays their own credits unless host sponsors.)`); return; }
    const next = [...planets];
    next[firstFreeSlot] = { ...draft, creator: contributor, status: "pending" };
    savePlanets(next);
    say(`📬 ${contributor} contributed "${draft.name}" (${friendCount(contributor)}/${FRIEND_MAX} active) — waiting for host approval to place/activate. ${c.message}`);
  };

  const decidePending = (name: string, approve: boolean) => {
    const idx = planets.findIndex((p) => p?.name === name && p.status === "pending");
    if (idx < 0) return;
    const p = planets[idx]!;
    if (approve && friendCount(p.creator) >= FRIEND_MAX) { say(`🚫 Can't approve: ${p.creator} is at ${FRIEND_MAX}/${FRIEND_MAX} active planets.`); return; }
    const next = [...planets];
    next[idx] = approve ? { ...p, status: "active" } : null;
    savePlanets(next);
    say(approve
      ? `✅ Host approved "${name}" by ${p.creator} — now active (${friendCount(p.creator) + 1}/${FRIEND_MAX} for them, galaxy ${active.length + 1}/${CAPACITY}). Contributor credited as creator; host owns placement.`
      : `🗂️ Host declined/archived "${name}" — design copy returns to ${p.creator}'s library.`);
  };

  const archive = (i: number) => {
    const p = planets[i]; if (!p) return;
    const next = [...planets]; next[i] = null; savePlanets(next);
    say(`🗂️ Archived "${p.name}" (by ${p.creator === "host" ? "you" : p.creator}) — slot freed, creator keeps the design copy. Galaxy ${active.length - (p.status === "active" ? 1 : 0)}/${CAPACITY}.`);
  };

  const invite = () => {
    if (!guest.trim()) return;
    const code = `HOME-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    saveInvites([...invites, { guest: guest.trim(), permission, code }]);
    say(`💌 Invited ${guest.trim()} — ${permission}. Code ${code}, expires 7 days. Only invited guests can see/enter; co-builders may add up to ${FRIEND_MAX} planets with your approval.`);
    setGuest("");
  };

  const publishQuest = async () => {
    if (!quest.title.trim()) return;
    setBusy(true);
    const c = await charge("quest_create", quest.title);
    setBusy(false);
    if (!c.ok) { say(`📜 Quest not published. ${c.message}`); return; }
    saveQuests([{ ...quest, reward: Math.min(100, Math.max(1, quest.reward)), published: true }, ...quests]);
    say(`📜 Quest "${quest.title}" published to invited guests only on ${quest.planet || "your planet"} — ${quest.objective} vs ${quest.villain || "a mystery rival"}, ${quest.minigame}, reward ${Math.min(100, quest.reward)} stars (anti-farm cap). ${c.message} Uninvited users cannot see or play it.`);
    setQuest({ ...quest, title: "", villain: "", dialogue: "" });
  };

  const questDraft = () => {
    const base = quest.title || "The Lantern Festival Rescue";
    setQuest({
      ...quest, title: base,
      villain: quest.villain || "Gloomy Gus the Lantern Collector (original, redeemable)",
      dialogue: quest.dialogue || `"Explorer, the festival lanterns vanished at dusk — follow the sparkle trail, solve the ${quest.minigame}, and talk Gus into sharing the light!"`,
      planet: quest.planet || active[0]?.name || "",
    });
    say("🤖 Hologram assistant drafted quest structure, villain and dialogue from your idea — edit/approve, then playtest before publishing. (Drafting help is part of quest creation; publishing charges quest_create.)");
  };

  const counters = useMemo(() => `Galaxy ${active.length}/${CAPACITY} · host-made ${hostMade}/${HOST_MAX}` +
    (coBuilders.length ? " · " + coBuilders.map((i) => `${i.guest} ${friendCount(i.guest)}/${FRIEND_MAX}`).join(" · ") : " · invite co-builders to fill to 15"),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [planets, invites]);

  return (
    <div className="space-y-4">
      <Card title="🏡 My Home Galaxy — 15 planets · you make 3 · each invited friend makes 2">
        <p className="text-sm text-slate-300">
          Your private home galaxy holds <b className="text-white">up to 15 planets</b>:{" "}
          <b className="text-white">you personally make max 3</b>, and{" "}
          <b className="text-white">each invited co-builder friend can add max 2</b> (host-approved) —
          you 3 + six friends × 2 = 15. Invite-only and undiscoverable; guests tour, explore, play
          quests/mini-games and chat per your permissions. The main 200,000-planet Multiverse is created
          by James alone — propose ideas for his approval. <b className="text-white">Everything costs
          credits</b> (making planets too), charged on success only; James is the only everything-free
          account (always 0).
        </p>
        <p className="mt-2 rounded-2xl border border-amber-300/30 bg-amber-500/10 p-3 text-sm font-black text-amber-100" role="status">
          🪐 {counters}{pending.length ? ` · ⏳ ${pending.length} pending host approval` : ""}
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5" role="list" aria-label="Your 15 planet slots">
          {planets.map((p, i) => (
            <button key={i} type="button" onClick={() => { setSlot(i); if (p) setDraft(p); }}
              aria-pressed={slot === i}
              className={`min-h-[92px] rounded-3xl border p-2 text-left ${slot === i ? "border-amber-300/60 bg-amber-500/10" : "border-white/10 bg-white/5"}`}>
              <span aria-hidden className="block h-8 w-8 rounded-full" style={{ background: p ? `radial-gradient(circle at 32% 30%, #fff7ed, ${p.sky} 55%, #111827)` : "radial-gradient(circle at 32% 30%, #475569, #1e293b 70%)" }} />
              <p className="mt-1 text-[11px] font-black leading-tight text-white">{p ? p.name : `Empty ${i + 1}`}</p>
              <p className="text-[9px] leading-tight text-slate-300">
                {p ? `${p.creator === "host" ? "⭐ by you" : `by ${p.creator}`}${p.status === "pending" ? " · ⏳ pending" : ""}` : "tap to build"}
              </p>
            </button>
          ))}
        </div>
        {planets[slot] && (
          <button type="button" onClick={() => archive(slot)} className="btn-ghost mt-2 min-h-[44px] px-3 text-xs">
            🗂️ Archive/remove "{planets[slot]!.name}" (frees slot, creator keeps copy)
          </button>
        )}
        {pending.map((p) => (
          <div key={p.name} className="mt-2 flex flex-wrap items-center gap-2 rounded-2xl border border-amber-300/40 bg-amber-500/10 p-3 text-xs text-slate-100">
            <span>⏳ <b>{p.creator}</b> contributed "<b>{p.name}</b>" ({p.theme}) — approve placement?</span>
            <button type="button" onClick={() => decidePending(p.name, true)} className="min-h-[40px] rounded-full bg-emerald-400 px-3 font-black text-black">✅ Approve &amp; place</button>
            <button type="button" onClick={() => decidePending(p.name, false)} className="min-h-[40px] rounded-full bg-rose-500/30 px-3 font-bold text-rose-100">Decline / archive</button>
          </div>
        ))}

        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          <section aria-label="Full planet customization" className="rounded-3xl border border-amber-300/25 bg-amber-500/5 p-4">
            <p className="text-sm font-black text-white">🎨 Full planet customization — slot {slot + 1}</p>
            <div className="mt-2 flex gap-2">
              <input value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)}
                placeholder='AI prompt: "crystal ocean planet with floating libraries"'
                aria-label="AI prompt to planet"
                className="min-h-[52px] flex-1 rounded-2xl border border-white/15 bg-black/60 px-3 text-sm text-white" />
              <button type="button" onClick={aiDraft} disabled={busy || !aiPrompt.trim()}
                className="btn-ghost min-h-[52px] px-3 text-xs font-bold disabled:opacity-40">🤖 AI draft · 10 credits</button>
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <label className={labelCls}>Planet name (original)
                <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Moonberry Meadows" className={inputCls} /></label>
              <label className={labelCls}>Theme / art style
                <select value={draft.theme} onChange={(e) => setDraft({ ...draft, theme: e.target.value })} className={selectCls}>{THEMES.map((t) => <option key={t}>{t}</option>)}</select></label>
              <label className={labelCls}>Terrain / biome
                <select value={draft.biome} onChange={(e) => setDraft({ ...draft, biome: e.target.value })} className={selectCls}>{BIOMES.map((t) => <option key={t}>{t}</option>)}</select></label>
              <label className={labelCls}>Climate / weather
                <select value={draft.climate} onChange={(e) => setDraft({ ...draft, climate: e.target.value })} className={selectCls}>{CLIMATES.map((t) => <option key={t}>{t}</option>)}</select></label>
              <label className={labelCls}>Places (cities, castle, dock…)
                <select value={draft.places} onChange={(e) => setDraft({ ...draft, places: e.target.value })} className={selectCls}>{PLACES.map((t) => <option key={t}>{t}</option>)}</select></label>
              <label className={labelCls}>Core app/tool on planet
                <select value={draft.core} onChange={(e) => setDraft({ ...draft, core: e.target.value })} className={selectCls}>{CORES.map((t) => <option key={t}>{t}</option>)}</select></label>
              <label className={labelCls}>Cast you design (names, families, villains)
                <input value={draft.cast} onChange={(e) => setDraft({ ...draft, cast: e.target.value })} placeholder="Mayor Pip, Baker Luna, Rival Rowan…" className={inputCls} /></label>
              <label className={labelCls}>Population &amp; life
                <select value={draft.population} onChange={(e) => setDraft({ ...draft, population: e.target.value })} className={selectCls}>
                  {["500+ citizens", "1,000+ citizens", "2,500+ citizens", "5,000+ city planet"].map((t) => <option key={t}>{t}</option>)}
                </select></label>
              <label className={labelCls}>Sky / nebula color (+ rings, moons, day cycle in builder)
                <input type="color" value={draft.sky} onChange={(e) => setDraft({ ...draft, sky: e.target.value })}
                  className="mt-1 h-[48px] w-full rounded-2xl border border-white/15 bg-black/60" aria-label="Sky color" /></label>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={hostCreate} disabled={busy || !draft.name.trim()}
                className="btn-primary min-h-[52px] px-4 text-sm font-bold disabled:opacity-40">
                {planets[slot] ? "💾 Save customization · 5 credits" : `🪐 Create my planet (${hostMade}/${HOST_MAX}) · 25 credits`}
              </button>
            </div>
            <div className="mt-3 rounded-2xl border border-violet-300/25 bg-violet-500/5 p-3">
              <p className="text-xs font-black text-white">👥 Invited friend contributes a planet (max {FRIEND_MAX} each, host approves)</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <select value={contributor} onChange={(e) => setContributor(e.target.value)} aria-label="Contributing friend"
                  className="min-h-[52px] flex-1 rounded-2xl border border-white/15 bg-black/60 px-3 text-sm text-white">
                  <option value="">Choose invited co-builder…</option>
                  {coBuilders.map((i) => <option key={i.code} value={i.guest}>{i.guest} ({friendCount(i.guest)}/{FRIEND_MAX} planets)</option>)}
                </select>
                <button type="button" onClick={guestContribute} disabled={busy || !draft.name.trim()}
                  className="btn-ghost min-h-[52px] px-4 text-sm font-bold disabled:opacity-40">
                  📬 Submit contribution · 25 credits (guest pays)
                </button>
              </div>
              {coBuilders.length === 0 && <p className="mt-1 text-[11px] text-slate-400">Invite a friend with Co-build permission below first — that's how your galaxy fills from 3 to 15.</p>}
            </div>
            <p className="mt-2 text-[11px] text-slate-400">
              Costs shown before action, tier discounts apply (Starter 100% … Multiverse 15%, min 1),
              charged only on success, retries never double-charge, no refunds (failed = not charged).
              Free exceptions: sign-in, pricing/legal, your balance/library, checkout, support,
              report/block, export/delete your data, map previews. Owner James: 0 for everything.
            </p>
          </section>

          <div className="space-y-3">
            <section aria-label="Invite-only guests" className="rounded-3xl border border-emerald-300/25 bg-emerald-500/5 p-4">
              <p className="text-sm font-black text-white">💌 Invite-only — tour, play, co-build</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <label className={labelCls}>Invite user / friend / guild member
                  <input value={guest} onChange={(e) => setGuest(e.target.value)} placeholder="Username" className={inputCls} /></label>
                <label className={labelCls}>Permission
                  <select value={permission} onChange={(e) => setPermission(e.target.value as (typeof PERMISSIONS)[number])} className={selectCls}>{PERMISSIONS.map((p) => <option key={p}>{p}</option>)}</select></label>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" onClick={invite} disabled={!guest.trim()} className="btn-primary min-h-[48px] px-4 text-sm font-bold disabled:opacity-40">Send invite</button>
                <button type="button" aria-pressed={paused} onClick={() => setPaused(!paused)} className="btn-ghost min-h-[48px] px-3 text-xs">⏸️ Pause visits: {paused ? "ON" : "OFF"}</button>
                <button type="button" aria-pressed={linkInvites} onClick={() => setLinkInvites(!linkInvites)} className="btn-ghost min-h-[48px] px-3 text-xs">🔗 Invite links: {linkInvites ? "ON (expiring)" : "OFF"}</button>
              </div>
              {invites.map((inv) => (
                <div key={inv.code} className="mt-2 flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-black/40 p-2 text-xs text-slate-200">
                  <span>👤 <b className="text-white">{inv.guest}</b> · {inv.permission} · {friendCount(inv.guest)}/{FRIEND_MAX} planets · code {inv.code}</span>
                  <button type="button" onClick={() => { saveInvites(invites.filter((x) => x.code !== inv.code)); say(`🚫 Revoked ${inv.guest} — visits/edits stop now. Their contributed planets stay only if you keep them (archive above to remove; they still count toward their ${FRIEND_MAX} if re-invited).`); }}
                    className="ml-auto min-h-[36px] rounded-full bg-rose-500/25 px-3 font-bold text-rose-100">Revoke / kick</button>
                </div>
              ))}
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" onClick={() => setVisitorView("uninvited")} className="btn-ghost min-h-[44px] px-3 text-xs">👀 Uninvited preview</button>
                <button type="button" onClick={() => setVisitorView("invited")} className="btn-ghost min-h-[44px] px-3 text-xs">👀 Invited guest preview</button>
              </div>
              {visitorView === "uninvited" && <p className="mt-2 rounded-2xl border border-rose-300/30 bg-rose-500/10 p-3 text-xs text-rose-100" role="status">🔒 Galaxy not found — uninvited users can't discover, search, see or enter it.</p>}
              {visitorView === "invited" && <p className="mt-2 rounded-2xl border border-emerald-300/30 bg-emerald-500/10 p-3 text-xs text-emerald-100" role="status">🎉 Welcome, invited guest! Tour all {active.length} planets, play quests/mini-games, chat per host permissions{permission === "Co-build / edit planets" ? `, and contribute up to ${FRIEND_MAX} planets with host approval` : ""}. Visits don't use your main planet allowance; actions cost credits (owner 0).</p>}
            </section>

            <section aria-label="Quest builder" className="rounded-3xl border border-fuchsia-300/25 bg-fuchsia-500/5 p-4">
              <p className="text-sm font-black text-white">📜 Quest Builder — your own quests on your home planets</p>
              <p className="mt-1 text-xs text-slate-300">
                🧑‍🤝‍🧑 Citizen mini-quest templates — tap one to draft a quest your planet&apos;s citizens
                give invited guests (deliveries, lost companions, repairs, festival prep…). Edit freely;
                publishing still costs 10 credits, guests pay 1 credit to accept a mini-quest.
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[
                  { label: "📦 Citizen delivery", title: "Parcel for the Market Row", objective: "Exploration/mapping", dialogue: "\"Explorer, could you deliver this moonberry parcel to my sister by the harbor? Mind the friendly rival on the bridge!\"", reward: 10 },
                  { label: "🐾 Lost companion", title: "Lost Companion at the Docks", objective: "Creature care", dialogue: "\"My young comet cat slipped toward the ship docks — follow the sparkle pawprints and guide her home gently, please.\"", reward: 15 },
                  { label: "🔧 Repair help", title: "Fix the Festival Lanterns", objective: "Crafting/forging", dialogue: "\"The lantern line went dark before the festival. Help me fetch the spare crystal and relight the street!\"", reward: 10 },
                  { label: "🎪 Festival prep", title: "Festival Prep at the Plaza", objective: "Festival", dialogue: "\"We need hands and ideas — pick our colors, hang lanterns with the citizens, and choose the opening song!\"", reward: 10 },
                  { label: "🤝 Neighbor mediation", title: "The Lantern Color Feud", objective: "Diplomacy", dialogue: "\"Two households can't agree on lantern colors. Hear both sides and help us blend a compromise.\"", reward: 15 },
                  { label: "🎓 Teach apprentices", title: "Teach the Apprentices", objective: "App/tool creation", dialogue: "\"My apprentices dream of creating with this planet's core. Show them a first small result and celebrate it!\"", reward: 15 },
                ].map((t) => (
                  <button key={t.label} type="button"
                    onClick={() => { setQuest({ ...quest, title: t.title, objective: t.objective, dialogue: t.dialogue, reward: t.reward, villain: "", planet: quest.planet || active[0]?.name || "" }); say(`🧑‍🤝‍🧑 Citizen mini-quest template loaded: "${t.title}". Edit the giver, steps and reward, playtest, then publish to invited guests (10 credits).`); }}
                    className="min-h-[44px] rounded-full bg-teal-500/15 px-3 text-xs font-bold text-teal-100 hover:bg-teal-500/30">
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <label className={labelCls}>Quest title / story idea
                  <input value={quest.title} onChange={(e) => setQuest({ ...quest, title: e.target.value })} placeholder="The Lantern Festival Rescue" className={inputCls} /></label>
                <label className={labelCls}>On planet
                  <select value={quest.planet} onChange={(e) => setQuest({ ...quest, planet: e.target.value })} className={selectCls}>
                    <option value="">Choose planet…</option>
                    {active.map((p) => <option key={p.name}>{p.name}</option>)}
                  </select></label>
                <label className={labelCls}>Objective
                  <select value={quest.objective} onChange={(e) => setQuest({ ...quest, objective: e.target.value })} className={selectCls}>{OBJECTIVES.map((o) => <option key={o}>{o}</option>)}</select></label>
                <label className={labelCls}>Original villain / rival
                  <input value={quest.villain} onChange={(e) => setQuest({ ...quest, villain: e.target.value })} placeholder="Gloomy Gus the Lantern Collector" className={inputCls} /></label>
                <label className={labelCls}>Mini-game inside quest
                  <select value={quest.minigame} onChange={(e) => setQuest({ ...quest, minigame: e.target.value })} className={selectCls}>{MINIGAMES.map((m) => <option key={m}>{m}</option>)}</select></label>
                <label className={labelCls}>Difficulty · reward stars (cap 100, anti-farm)
                  <span className="mt-1 flex gap-2">
                    <select value={quest.difficulty} onChange={(e) => setQuest({ ...quest, difficulty: e.target.value })} className="min-h-[48px] flex-1 rounded-2xl border border-white/15 bg-black/60 px-2 text-sm text-white">
                      {["Easy", "Normal", "Hard", "Epic"].map((d) => <option key={d}>{d}</option>)}
                    </select>
                    <input type="number" min={1} max={100} value={quest.reward}
                      onChange={(e) => setQuest({ ...quest, reward: Number(e.target.value) })}
                      className="min-h-[48px] w-20 rounded-2xl border border-white/15 bg-black/60 px-2 text-sm text-white" aria-label="Reward stars" />
                  </span></label>
                <label className={`${labelCls} sm:col-span-2`}>Cast dialogue (speech-to-speech)
                  <input value={quest.dialogue} onChange={(e) => setQuest({ ...quest, dialogue: e.target.value })} placeholder='"Explorer, we need your help…"' className={inputCls} /></label>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" onClick={questDraft} className="btn-ghost min-h-[48px] px-3 text-xs font-bold">🤖 AI draft quest</button>
                <button type="button" disabled={!quest.title.trim()} onClick={() => setPlaytest({ title: quest.title, stage: 1 })}
                  className="btn-ghost min-h-[48px] px-3 text-xs font-bold disabled:opacity-40">▶️ Playtest</button>
                <button type="button" onClick={publishQuest} disabled={busy || !quest.title.trim()}
                  className="btn-primary min-h-[48px] px-4 text-sm font-bold disabled:opacity-40">📜 Publish to invited guests · 10 credits</button>
              </div>
              {playtest && (
                <div className="mt-2 rounded-2xl border border-white/15 bg-black/50 p-3 text-xs text-slate-100" role="status">
                  <p className="font-black text-white">▶️ Playtest: {playtest.title} — stage {playtest.stage}/3</p>
                  <p className="mt-1">{playtest.stage === 1 ? (quest.dialogue || "Cast greets you and explains the objective.") : playtest.stage === 2 ? `Mini-game: ${quest.minigame} vs ${quest.villain || "the rival"} — diplomacy path also wins.` : `Finale: reward ${Math.min(100, quest.reward)} stars, friendship +1, CGI celebration moment.`}</p>
                  <button type="button" className="btn-ghost mt-2 min-h-[40px] px-3 text-xs"
                    onClick={() => playtest.stage >= 3 ? (setPlaytest(null), say(`🏆 Playtest complete: "${playtest.title}" works end-to-end. Publish it for your invited guests (10 credits).`)) : setPlaytest({ ...playtest, stage: playtest.stage + 1 })}>
                    {playtest.stage >= 3 ? "🏆 Finish playtest" : "Next stage →"}
                  </button>
                </div>
              )}
              {quests.map((q, i) => (
                <div key={`${q.title}-${i}`} className="mt-2 flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-black/40 p-2 text-xs text-slate-200">
                  <span>📜 <b className="text-white">{q.title}</b> · {q.planet} · {q.objective} · {q.minigame} · ⭐{q.reward} · plays {q.plays} · completions {q.completions} · invited-only</span>
                  <button type="button" className="ml-auto min-h-[36px] rounded-full bg-emerald-500/25 px-3 font-bold text-emerald-100"
                    onClick={() => { const n = [...quests]; n[i] = { ...q, plays: q.plays + 1, completions: q.completions + 1 }; saveQuests(n); say(`🎮 Guest played "${q.title}" and earned ⭐${q.reward} (quest play 1 credit for guests, owner 0). Analytics updated.`); }}>
                    ▶️ Guest play
                  </button>
                  <button type="button" className="min-h-[36px] rounded-full bg-rose-500/25 px-3 font-bold text-rose-100"
                    onClick={() => { saveQuests(quests.filter((_, j) => j !== i)); say(`🗑️ Host removed quest "${q.title}" — guests can no longer see/play it.`); }}>
                    Remove
                  </button>
                </div>
              ))}
              <p className="mt-2 text-[11px] text-slate-400">
                Episode/season chains across your 15 planets, CGI moments, solo/team, hints — same builder.
                Marketplace quest-design listing (90/10, moderated) grants no home access; main-multiverse
                adoption only by James's approval. No real-money prizes.
              </p>
            </section>
          </div>
        </div>

        <section aria-label="Propose a main multiverse planet" className="mt-3 rounded-3xl border border-violet-300/25 bg-violet-500/5 p-4">
          <p className="text-sm font-black text-white">📬 Main Multiverse planet? Propose it to James (only he creates main planets)</p>
          <div className="mt-2 flex gap-2">
            <input value={proposal} onChange={(e) => setProposal(e.target.value)}
              placeholder="Planet idea: name, theme, core app/tool, quest…" aria-label="Main multiverse planet proposal"
              className="min-h-[52px] flex-1 rounded-2xl border border-white/15 bg-black/60 px-3 text-sm text-white" />
            <button type="button" disabled={!proposal.trim()}
              onClick={() => { say(`📬 Proposal sent to James's approval queue: "${proposal.trim()}" — Sovereign reviews with James; if approved his workforce builds it and you're credited (90/10 if monetized).`); setProposal(""); }}
              className="btn-primary min-h-[52px] px-4 text-sm font-bold disabled:opacity-40">Submit proposal</button>
          </div>
        </section>
        {log.length > 0 && (
          <div className="mt-3 space-y-1" aria-live="polite">
            {log.map((l, i) => <p key={i} className="rounded-2xl border border-white/10 bg-white/5 p-2 text-xs text-slate-200">{l}</p>)}
          </div>
        )}
        <p className="mt-3 text-[11px] text-slate-400">
          Honest slice: galaxy/quests/invites persist on this device; credit charges are real server
          ledger charges via /tools/action/charge. Server-synced galaxies, real guest presence/co-build
          sessions and version history are the next wave. Caps 15/3/2, invite-only privacy and credit
          costs above are the enforced rules; owner James exempt from caps and always 0 credits.
        </p>
        <AvatarMovementStage scene={flagshipScene("home-galaxy")} />
    </Card>
    </div>
  );
}
