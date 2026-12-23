"use client";

/** Your realm: your own assistant/avatar/agents/library/creations.
 * Do anything you can dream of through your assistant or directly
 * with tools — assistant is a door, not a gate. Owner systems are
 * separate and invisible here. Preview free; execute charges
 * planning once, steps charge on success, owner free. */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { godGet, godPost } from "@/lib/god";

interface Realm {
  tier: string; owner: boolean; my_assistants: number; my_agents: number;
  my_avatars_characters: number;
  library: { favorites: number; recent: number; collections: number };
  creations: number; doors: Record<string, string>;
  capabilities: string; honest_limits: string; separation: string;
}
interface Preview {
  skills: { id: string; label: string }[];
  steps_preview: { step: number; kind: string; label: string; cost: string }[];
  estimated_credits: number; approval_required: boolean;
  approval_reasons: string[]; charge_rule: string; honest_limits: string;
}
interface Team {
  trust_level: string;
  trust_levels: { id: string; note: string }[];
  needs_you: { id: string; kind: string; title: string; detail: string }[];
  schedules: { id: string; goal: string; cadence: string }[];
  corrections: { text: string }[];
  honest_limits: string;
}
interface Executed extends Preview {
  credits_charged: number; export_checklist?: string;
  saved_to_library?: { collection: string; tools_saved: number } | null;
  execution_rule: string;
  steps: { step: number; kind: string; action: string; surface: string; cost: string }[];
}

export default function UserRealmClient() {
  const [realm, setRealm] = useState<Realm | null>(null);
  const [goal, setGoal] = useState("");
  const [threshold, setThreshold] = useState(25);
  const [confirmExternal, setConfirmExternal] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [executed, setExecuted] = useState<Executed | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [team, setTeam] = useState<Team | null>(null);
  const [schedGoal, setSchedGoal] = useState("");
  const [cadence, setCadence] = useState("daily");
  const [correction, setCorrection] = useState("");

  const load = useCallback(async () => {
    const r = await godGet<Realm>("tools/my-realm", true);
    if (r.live && r.data) setRealm(r.data);
    else setError(r.error || "Sign in to see your realm.");
  }, []);
  useEffect(() => { void load(); }, [load]);
  const loadTeam = useCallback(async () => {
    const r = await godGet<Team>("tools/my-team", true);
    if (r.live && r.data) setTeam(r.data);
  }, []);
  useEffect(() => { void loadTeam(); }, [loadTeam]);
  async function teamPost(path: string, body: unknown) {
    const r = await godPost<Team>(path, body, true);
    if (r.live && r.data) setTeam(r.data);
    else setError(r.error || "That did not go through — nothing charged for a failed action.");
  }

  async function plan() {
    if (!goal.trim()) return;
    setBusy(true); setError(""); setExecuted(null);
    const r = await godPost<Preview>("tools/my-assistant/plan",
      { goal: goal.trim(), credit_threshold: threshold,
        confirm_external: confirmExternal }, true);
    setBusy(false);
    if (r.live && r.data) setPreview(r.data);
    else setError(r.error || "Assistant could not plan that — nothing charged.");
  }

  async function execute(approved: boolean) {
    setBusy(true); setError("");
    const r = await godPost<Executed>("tools/my-assistant/execute",
      { goal: goal.trim(), credit_threshold: threshold,
        confirm_external: confirmExternal, approved,
        idempotency_key: `assistant:${Date.now()}:${Math.random().toString(36).slice(2, 10)}` },
      true);
    setBusy(false);
    if (r.live && r.data) { setExecuted(r.data); await load(); }
    else setError(r.error || "Execution setup did not go through — check approval/balance. Nothing fake was created.");
  }

  return (
    <div className="space-y-5">
      <section className="galaxy-panel p-5">
        <h2 className="font-bold text-white">✨ Your assistant, your avatar, your universe</h2>
        <p className="mt-1 text-sm text-slate-300">
          {realm?.capabilities ||
            "Plan and execute anything the tools/skills support — through your own assistant/avatar, or directly with makers, studios and tools."}
        </p>
        <p className="mt-2 text-xs text-slate-400">{realm?.honest_limits}</p>
        <p className="mt-1 text-xs text-slate-500">{realm?.separation}</p>
        {realm && (
          <>
            <div className="mt-3 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
              {[["My assistants", realm.my_assistants], ["My agents", realm.my_agents],
                ["Avatars/characters", realm.my_avatars_characters],
                ["Creations", realm.creations],
                ["Favorites", realm.library.favorites],
                ["Collections", realm.library.collections],
                ["Recent launches", realm.library.recent],
                ["Tier", realm.tier]].map(([label, v]) => (
                <div key={String(label)} className="rounded-xl border border-white/10 bg-black/30 p-3">
                  <p className="text-lg font-bold text-white">{v}</p>
                  <p className="text-[11px] text-slate-400">{label}</p>
                </div>))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {Object.entries(realm.doors).map(([label, href]) => (
                <Link key={href} href={href} className="btn-ghost btn-sm">
                  {label.replaceAll("_", " ")} →
                </Link>))}
            </div>
          </>)}
        {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
      </section>

      <section className="galaxy-panel p-5">
        <h2 className="font-bold text-white">🌠 Dream it — your assistant plans it</h2>
        <p className="mt-0.5 text-xs text-slate-400">
          Preview is free with a cost estimate. Execute charges workflow
          planning once (owner free); each step then charges only on its
          own success. Publishing, external handoffs (if you enable
          confirm) and deleting always ask first — never auto-run.
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <input className="input min-w-[240px] flex-1" value={goal}
            placeholder="e.g. research a niche, remove a background, make a logo, promo video and app landing page"
            aria-label="What do you want to create?"
            onChange={(e) => setGoal(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") void plan(); }} />
          <label className="text-xs text-slate-400">Ask above credits
            <input className="input ml-1 w-20" type="number" min={0}
              value={threshold} aria-label="Credit approval threshold"
              onChange={(e) => setThreshold(Number(e.target.value))} />
          </label>
          <label className="flex items-center gap-1 text-xs text-slate-300">
            <input type="checkbox" checked={confirmExternal}
              onChange={(e) => setConfirmExternal(e.target.checked)} />
            Confirm external launches
          </label>
          <button className="btn-primary btn-sm" disabled={busy || !goal.trim()}
            onClick={() => void plan()}>
            {busy ? "Planning…" : "Preview plan (free)"}
          </button>
        </div>
        {preview && !executed && (
          <div className="mt-3 rounded-xl border border-violet-400/25 bg-black/30 p-3 text-sm">
            <p className="text-slate-200">
              Skills: {preview.skills.map((s) => s.label).join(", ") || "general"} ·
              estimated <b className="text-white">{preview.estimated_credits} credits</b> total
              if every step runs.
            </p>
            <ol className="mt-2 space-y-1 text-xs text-slate-300">
              {preview.steps_preview.map((st) => (
                <li key={st.step}>Step {st.step} · {st.kind} — {st.label} ({st.cost})</li>))}
            </ol>
            <p className="mt-2 text-xs text-slate-400">{preview.charge_rule}</p>
            {preview.approval_required &&
              <p className="mt-1 text-xs text-amber-200">
                Approval needed: {preview.approval_reasons.join("; ")}.
              </p>}
            <button className="btn-primary btn-sm mt-3" disabled={busy}
              onClick={() => void execute(preview.approval_required)}>
              {preview.approval_required
                ? "Approve & execute setup"
                : "Execute setup · planning credits once"}
            </button>
          </div>)}
        {executed && (
          <div className="mt-3 rounded-xl border border-emerald-400/25 bg-black/30 p-3 text-sm">
            <p className="text-emerald-100">
              Assistant workflow ready — {executed.credits_charged} credits charged
              for planning{executed.saved_to_library
                ? `; saved ${executed.saved_to_library.tools_saved} tool(s) to “${executed.saved_to_library.collection}” in your library`
                : ""}.
            </p>
            <ol className="mt-2 space-y-1.5 text-xs text-slate-300">
              {executed.steps.map((st) => (
                <li key={st.step}>
                  Step {st.step} · {st.action} ({st.cost}){" "}
                  {st.surface.startsWith("/") &&
                    <Link className="text-violet-300 underline" href={st.surface}>Open →</Link>}
                </li>))}
            </ol>
            <p className="mt-2 text-xs text-slate-400">{executed.execution_rule}</p>
          </div>)}
      </section>

      <section className="galaxy-panel p-5">
        <h2 className="font-bold text-white">🤖 My Agent Team</h2>
        <p className="mt-0.5 text-xs text-slate-400">
          Your team researches, writes, builds and schedules inside Magic of AI Multiverse,
          remembers your approvals and corrections, and stops in
          <b className="text-slate-200"> Needs you </b>
          before sending, publishing, spending or deleting — one tap:
          send, change, or not now. {team?.honest_limits}
        </p>
        {team && (
          <>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-300">Trust level:</span>
              {team.trust_levels.map((t) => (
                <button key={t.id} title={t.note}
                  className={team.trust_level === t.id ? "btn-primary btn-sm" : "btn-ghost btn-sm"}
                  onClick={() => void teamPost("tools/my-team/trust", { trust_level: t.id })}>
                  {t.id}
                </button>))}
              <span className="text-[11px] text-slate-500">
                {team.trust_levels.find((t) => t.id === team.trust_level)?.note}
              </span>
            </div>
            <h3 className="mt-4 text-sm font-bold text-white">
              🙋 Needs you ({team.needs_you.length})
            </h3>
            {team.needs_you.length === 0
              ? <p className="text-xs text-slate-500">Nothing waiting — your team only stops for the big calls.</p>
              : team.needs_you.map((a) => (
                <div key={a.id} className="mt-2 rounded-xl border border-amber-400/25 bg-black/30 p-3">
                  <p className="text-sm text-slate-100">{a.kind}: {a.title}</p>
                  {a.detail && <p className="text-xs text-slate-400">{a.detail}</p>}
                  <div className="mt-2 flex gap-2">
                    {(["send", "change", "not_now"] as const).map((d) => (
                      <button key={d} className="btn-ghost btn-sm"
                        onClick={() => void teamPost(`tools/my-team/approval/${a.id}/decide`, { decision: d })}>
                        {d === "not_now" ? "Not now" : d[0].toUpperCase() + d.slice(1)}
                      </button>))}
                  </div>
                </div>))}
            <h3 className="mt-4 text-sm font-bold text-white">🗓️ Scheduled goals</h3>
            {team.schedules.map((sc) => (
              <p key={sc.id} className="mt-1 text-xs text-slate-300">
                {sc.cadence} — {sc.goal}{" "}
                <button className="text-red-300 underline"
                  onClick={() => void teamPost(`tools/my-team/schedule/${sc.id}/delete`, {})}>
                  delete
                </button>
              </p>))}
            <div className="mt-2 flex flex-wrap gap-2">
              <input className="input min-w-[220px] flex-1" value={schedGoal}
                placeholder="e.g. weekly research report + social post drafts"
                aria-label="Scheduled goal"
                onChange={(e) => setSchedGoal(e.target.value)} />
              <select className="input" value={cadence} aria-label="Cadence"
                onChange={(e) => setCadence(e.target.value)}>
                <option value="daily">daily</option>
                <option value="weekly">weekly</option>
                <option value="monthly">monthly</option>
              </select>
              <button className="btn-primary btn-sm" disabled={!schedGoal.trim()}
                onClick={() => void teamPost("tools/my-team/schedule",
                  { goal: schedGoal.trim(), cadence,
                    idempotency_key: `sched:${Date.now()}:${Math.random().toString(36).slice(2, 10)}` })
                  .then(() => setSchedGoal(""))}>
                Schedule · planning credits once
              </button>
            </div>
            <h3 className="mt-4 text-sm font-bold text-white">✏️ Correct your team</h3>
            <p className="text-[11px] text-slate-500">
              Corrections are remembered (your data only) and trust drops one
              level until your team earns it back.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <input className="input min-w-[220px] flex-1" value={correction}
                placeholder="e.g. always show prices before drafting outreach"
                aria-label="Correction for your team"
                onChange={(e) => setCorrection(e.target.value)} />
              <button className="btn-ghost btn-sm" disabled={!correction.trim()}
                onClick={() => void teamPost("tools/my-team/correction",
                  { correction: correction.trim() }).then(() => setCorrection(""))}>
                Save correction
              </button>
            </div>
            {team.corrections.length > 0 &&
              <p className="mt-1 text-[11px] text-slate-500">
                Remembered: {team.corrections.map((c) => c.text).join(" · ")}
              </p>}
          </>)}
      </section>
    </div>
  );
}
