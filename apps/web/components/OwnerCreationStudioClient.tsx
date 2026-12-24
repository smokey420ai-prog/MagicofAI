"use client";
/* James-only Main Multiverse Creation Studio (Dec 23, 2026 7:02 PM
 * EST). Rendered ONLY inside Sovereign's owner assistant page.
 * Server enforcement: every studio route requires verified owner +
 * 15-minute 'planet_main' Sovereign scope minted after explicit
 * confirmation. Drafts never inflate the public 1,000,153 count;
 * publish/rollback need explicit confirm; audit-logged. Users,
 * user assistants/agents, companions, characters and Gody have no
 * main-creation capability — proposals only. */
import { useState } from "react";
import Card from "@/components/Card";

interface Addition { id: string; kind: string; slug: string; title: string;
  planet_class?: string; status: string; version: number;
  counts_toward_public_total: boolean }
interface Proposal { id: string; kind: string; title: string;
  description: string; status: string }

async function scoped(path: string, token: string, method = "GET", body?: unknown) {
  const res = await fetch(`/api/backend/${path}`, {
    method,
    headers: { "Content-Type": "application/json", Accept: "application/json",
               "X-Owner-Assistant-Scope": token },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}

export default function OwnerCreationStudioClient() {
  const [token, setToken] = useState("");
  const [note, setNote] = useState("");
  const [kind, setKind] = useState("planet");
  const [planetClass, setPlanetClass] = useState("featured");
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [additions, setAdditions] = useState<Addition[]>([]);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [publicTotal, setPublicTotal] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const stepUp = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/backend/owner-assistant/scope", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ confirm: true, scopes: ["planet_main"] }),
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.scope_token) {
        setToken(data.scope_token);
        setNote("🔓 Creation Studio unlocked through Sovereign for 15 minutes — only you can add main planets, features and skills. Drafts don't change the public 1,000,153 count until you publish.");
        const list = await scoped("v1/planets/studio/additions", data.scope_token);
        if (list.ok) {
          setAdditions(list.data.additions || []);
          setPublicTotal(list.data.public_total);
        }
        const props = await scoped("v1/planets/studio/proposals", data.scope_token);
        if (props.ok) setProposals(props.data.proposals || []);
      } else {
        setNote(`🔒 Step-up denied (${res.status}). Only James's verified owner account, only through Sovereign.`);
      }
    } catch {
      setNote("🔒 Backend unreachable — nothing unlocked.");
    } finally { setBusy(false); }
  };

  const draft = async () => {
    if (!token) { setNote("Confirm the Sovereign step-up first."); return; }
    if (title.trim().length < 3) { setNote("Give it a title first."); return; }
    setBusy(true);
    const r = await scoped("v1/planets/studio/draft", token, "POST", {
      kind, title, description: desc,
      planet_class: kind === "planet" ? planetClass : null, payload: {},
    });
    setBusy(false);
    if (r.ok) {
      setNote(`📝 Draft created: ${r.data.title} (${r.data.slug}). Preview/test it, then publish when you're ready — public count unchanged until publish.`);
      setAdditions([r.data, ...additions]);
      setTitle(""); setDesc("");
    } else {
      setNote(`Draft failed (${r.status}): ${r.data?.detail || "try re-confirming step-up"}. Nothing published, count unchanged.`);
    }
  };

  const act = async (a: Addition, action: "publish" | "rollback") => {
    if (!window.confirm(action === "publish"
      ? `Publish "${a.title}" to the main Multiverse? ${a.kind === "planet" ? "Public planet total grows by 1." : "Feature/skill wires to relevant planets/tools."}`
      : `Roll back "${a.title}"? It leaves the public Multiverse; record + audit stay.`)) return;
    setBusy(true);
    const r = await scoped(`v1/planets/studio/${a.id}/${action}`, token, "POST",
      { confirm: true });
    setBusy(false);
    if (r.ok) {
      setAdditions(additions.map((x) => (x.id === a.id ? r.data : x)));
      if (r.data.public_total) setPublicTotal(r.data.public_total);
      setNote(action === "publish"
        ? `🚀 Published "${a.title}". Starwire announcement queued owner-approved; Multiverse + owner get all current + future planets, allowances unchanged.`
        : `↩ Rolled back "${a.title}".`);
    } else {
      setNote(`${action} failed (${r.status}): ${r.data?.detail || "re-confirm step-up"}.`);
    }
  };

  return (
    <Card title="👑 Creation Studio — James adds main planets, features & skills (Sovereign only)">
      <p className="text-sm text-slate-300">
        Your rule: <b className="text-white">all users add planets in their own invite-only home
        galaxies (15 capacity / host 3 / each co-builder 2)</b>, and <b className="text-white">only you
        add new planets, features and skills to the main Multiverse</b>, through Sovereign + your
        workforce. Describe it here (or by voice to Sovereign) → draft package (theme, core,
        app+tool features, skills, cast, citizens, quests, mini-game, population, fingerprint,
        network links) → preview/test → you approve → publish into registry/search/map/Network/
        Starwire. Users/agents/characters can only propose (below); adopted proposers are credited.
        {publicTotal !== null && <> Public total now: <b className="text-white">{publicTotal.toLocaleString()}</b> (base 1,000,153 + your published planet additions only).</>}
      </p>
      <button type="button" onClick={stepUp} disabled={busy}
        className="btn-primary mt-3 min-h-[52px] px-4 text-sm font-bold disabled:opacity-50">
        {token ? "🔓 Studio unlocked — re-confirm to extend" : "🔐 Confirm step-up with Sovereign (unlock Creation Studio)"}
      </button>
      {note && <p className="mt-2 text-xs text-slate-200" role="status">{note}</p>}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm text-slate-300">Add a…
          <select value={kind} onChange={(e) => setKind(e.target.value)}
            className="mt-1 w-full rounded-lg bg-slate-800 px-3 py-2 text-white">
            <option value="planet">New main planet</option>
            <option value="feature">New feature (app/tool/studio)</option>
            <option value="skill">New skill / sub-skill</option>
          </select>
        </label>
        {kind === "planet" && (
          <label className="text-sm text-slate-300">Planet class
            <select value={planetClass} onChange={(e) => setPlanetClass(e.target.value)}
              className="mt-1 w-full rounded-lg bg-slate-800 px-3 py-2 text-white">
              <option value="featured">Featured / flagship</option>
              <option value="app_tool">App / tool</option>
              <option value="movie">Movie world</option>
              <option value="game">Game world</option>
              <option value="tv">TV world</option>
            </select>
          </label>
        )}
        <label className="text-sm text-slate-300 sm:col-span-2">Title (original Magic of AI Multiverse name)
          <input value={title} onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Lantern Reef — tide-powered music planet"
            className="mt-1 w-full rounded-lg bg-slate-800 px-3 py-2 text-white" />
        </label>
        <label className="text-sm text-slate-300 sm:col-span-2">Describe it to Sovereign / workforce
          <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={3}
            placeholder="Theme, core app/tool, cast, citizens, quests, mini-game, skills, look…"
            className="mt-1 w-full rounded-lg bg-slate-800 px-3 py-2 text-white" />
        </label>
      </div>
      <button type="button" onClick={draft} disabled={busy || !token}
        className="mt-3 rounded-full bg-fuchsia-600 px-4 py-2 font-semibold text-white disabled:opacity-40">
        📝 Draft package (does not change public count)
      </button>

      {additions.length > 0 && (
        <div className="mt-4 space-y-2">
          <h3 className="font-semibold text-white">Your additions</h3>
          {additions.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-white/5 p-3 text-sm">
              <span className="text-white font-semibold">{a.title}</span>
              <span className="text-slate-400">{a.kind}{a.planet_class ? ` · ${a.planet_class}` : ""} · {a.status} · v{a.version} · {a.slug}</span>
              {a.status !== "published" && (
                <button onClick={() => act(a, "publish")} disabled={busy}
                  className="rounded-full bg-emerald-600 px-3 py-1 text-white font-semibold">🚀 Approve + publish</button>
              )}
              {a.status === "published" && (
                <button onClick={() => act(a, "rollback")} disabled={busy}
                  className="rounded-full bg-slate-700 px-3 py-1 text-white font-semibold">↩ Rollback</button>
              )}
            </div>
          ))}
        </div>
      )}

      {proposals.length > 0 && (
        <div className="mt-4 space-y-2">
          <h3 className="font-semibold text-white">User proposals awaiting your review</h3>
          {proposals.slice(0, 20).map((p) => (
            <div key={p.id} className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm">
              <p className="text-white font-semibold">{p.title}
                <span className="text-slate-400 font-normal"> · {p.kind} · {p.status}</span></p>
              <p className="text-slate-300">{p.description}</p>
              <button onClick={() => { setKind(p.kind); setTitle(p.title); setDesc(p.description); }}
                className="mt-1 text-cyan-200 hover:underline">
                Load into draft form (adopt → your agents build/publish, proposer credited) →
              </button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
