"use client";
/* Sovereign Agent Command Center (Dec 24, 2026 — James direction).
 * Owner-only UI: Theater teammate agents (movies/TV only), James's
 * personal team, agent architects who spawn specialists, and the
 * 5,000-agent whole-app coverage map. Talk speech-to-speech with
 * living faces (browser STT/TTS, captions), spawn/activate/pause/
 * kill/retire specialists. Honest concurrency: roster standby,
 * active pools within free quotas/CPU — never fake simultaneous
 * thousands of calls. Server enforces require_owner on every call. */
import { useCallback, useEffect, useState } from "react";
import { godGet, godPost } from "@/lib/god";
import LivingFace from "@/components/LivingFace";

type Agent = Record<string, any>;

function TeamGrid({ title, agents, onTalk }: {
  title: string; agents: Agent[]; onTalk: (a: Agent) => void;
}) {
  return (
    <div>
      <h3 className="mt-4 text-lg font-bold">{title}</h3>
      <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {agents.map((a) => (
          <div key={a.role_key} className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <div className="flex items-center gap-3">
              <LivingFace seed={a.face_seed || `agent-${a.role_key}`} name={a.name}
                size={64} expression={a.expression || "curious"} />
              <div>
                <p className="font-bold leading-tight">{a.name}</p>
                <p className="text-xs opacity-80">{a.role}</p>
                {a.pipeline_stage && <p className="text-xs text-amber-300">Stage: {a.pipeline_stage}</p>}
                {a.status && <p className="text-xs text-cyan-300">Status: {a.status}</p>}
              </div>
            </div>
            <p className="mt-1 text-xs opacity-75">{a.personality}</p>
            <p className="text-xs opacity-75">Skills: {(a.skills ?? []).join(" · ")}</p>
            <button onClick={() => onTalk(a)}
              className="mt-2 min-h-[44px] rounded-full bg-fuchsia-600 px-4 font-semibold text-white">
              🎙️ Talk</button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AgentOrgPanel() {
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [talking, setTalking] = useState<Agent | null>(null);
  const [message, setMessage] = useState("");
  const [reply, setReply] = useState<any>(null);
  const [spawnTask, setSpawnTask] = useState("");
  const [listening, setListening] = useState(false);
  const [ops, setOps] = useState<any>(null);

  const load = useCallback(async () => {
    const r = await godGet<any>("owner-assistant/org/teams", true);
    if (r.live && r.data) { setData(r.data);
      const o = await godGet<any>("owner-assistant/org/ops", true);
      if (o.live && o.data) setOps(o.data);
    }
    else setErr(r.error || "Agent organization could not load (owner sign-in required).");
  }, []);
  useEffect(() => { load(); }, [load]);

  async function sendTalk() {
    if (!talking || !message.trim()) return;
    const r = await godPost<any>("owner-assistant/org/talk",
      { role_key: talking.role_key, message }, true);
    if (r.live && r.data) {
      setReply(r.data);
      try {
        const u = new SpeechSynthesisUtterance(r.data.reply);
        u.pitch = r.data.voice?.pitch ?? 1; u.rate = r.data.voice?.rate ?? 1;
        speechSynthesis.cancel(); speechSynthesis.speak(u);
      } catch { /* captions remain */ }
    } else setNote(r.error || "Talk failed.");
  }
  function listen() {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { setNote("Voice input is not supported in this browser — type instead, replies still speak."); return; }
    const rec = new SR(); rec.lang = "en-US"; setListening(true);
    rec.onresult = (e: any) => setMessage(e.results[0][0].transcript);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.start();
  }
  async function autoProduce() {
    const r = await godPost<any>("v1/theater/agent-studio/auto-produce", {}, true);
    setNote(r.live
      ? `🎬 ${r.data.title} — ${r.data.published ? "AUTO-PREMIERED on Magic Theater Planet" : "held draft"}: ${r.data.note}`
      : (r.error || "Auto-production failed."));
  }
  async function spawn() {
    const r = await godPost<any>("owner-assistant/org/spawn",
      { task: spawnTask, division: "BLD", skills: [] }, true);
    setNote(r.live ? r.data.note : (r.error || "Spawn failed."));
    if (r.live) { setSpawnTask(""); load(); }
  }
  async function lifecycle(a: Agent, action: string) {
    const r = await godPost<any>(`owner-assistant/org/spawn/${a.role_key}/${action}`, {}, true);
    setNote(r.live ? r.data.note : (r.error || "Action failed."));
    if (r.live) load();
  }

  const s = data?.summary;
  return (
    <section className="rounded-3xl border border-amber-400/30 bg-slate-950/80 p-5 text-white">
      <h2 className="text-2xl font-black">👑 Sovereign Agent Command Center</h2>
      <p className="mt-1 text-sm opacity-90">
        Your 5,000 agents run and build the whole app under Sovereign — Theater teammates make movies/TV,
        your personal team does anything inside the app for you, and the architects build more agents
        whenever a new task needs one. Standby roster, active pools within free quotas/CPU — honest
        concurrency, never fake work. Hard bounds (spending, credentials, billing/security code, pricing,
        deletion, withdrawals + passkey, main publish, public posting) always come back to you.
      </p>
      {err && <p className="mt-2 rounded bg-red-900/60 p-2">{err}</p>}
      {note && <p className="mt-2 rounded bg-black/60 p-2" aria-live="polite">{note}</p>}
      {s && <p className="mt-2 text-amber-200">
        Roster {s.roster_total.toLocaleString()} + {s.spawned_specialists} spawned specialists
        = {s.total_roles.toLocaleString()} roles · 🎬 {s.theater_team} Theater teammates ·
        👑 {s.personal_team} personal team · 🏗️ {s.architects} agent architects ·
        🗺️ {s.coverage_areas} whole-app coverage areas</p>}

      {talking && (
        <div className="mt-4 rounded-2xl bg-white/5 p-4">
          <div className="flex items-center gap-3">
            <LivingFace seed={reply?.face_seed || talking.face_seed || `agent-${talking.role_key}`}
              name={talking.name} size={84}
              expression={reply?.expression || talking.expression || "curious"}
              talkingText={reply?.reply || ""} />
            <div><p className="font-bold">{talking.name}</p>
              <p className="text-sm opacity-80">{talking.role} — blinks, breathes, lip-syncs while talking.</p></div>
          </div>
          {reply && <p className="mt-2 rounded bg-black/60 p-3" aria-live="polite">{reply.reply}</p>}
          <div className="mt-2 flex flex-wrap gap-2">
            <input value={message} onChange={(e) => setMessage(e.target.value)}
              placeholder={`Tell ${talking.name} what to do…`}
              className="min-h-[44px] min-w-[220px] flex-1 rounded-full border px-4 text-black"
              onKeyDown={(e) => e.key === "Enter" && sendTalk()} />
            <button onClick={listen} className="min-h-[44px] rounded-full bg-slate-700 px-4 font-semibold">
              {listening ? "🎙️ Listening…" : "🎙️ Speak"}</button>
            <button onClick={sendTalk} className="min-h-[44px] rounded-full bg-fuchsia-600 px-5 font-bold">Send</button>
            <button onClick={() => { setTalking(null); setReply(null); speechSynthesis?.cancel(); }}
              className="min-h-[44px] rounded-full bg-slate-700 px-4">Close</button>
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={autoProduce}
          className="min-h-[44px] rounded-full bg-amber-500 px-5 font-bold text-black">
          🎬 Theater agents: auto-make + auto-publish a movie/TV now (no per-title approval, gates decide)
        </button>
        <a href="/magic-theater-planet" className="min-h-[44px] rounded-full bg-slate-700 px-5 py-2 font-semibold">
          Open Magic Theater Planet</a>
      </div>
      {data && <>
        <TeamGrid title="🎬 Theater Teammate Agents — movies & TV only" agents={data.theater_team}
          onTalk={(a) => { setTalking(a); setReply(null); }} />
        <TeamGrid title="👑 Your Personal Team — anything inside the app, for James only"
          agents={data.personal_team} onTalk={(a) => { setTalking(a); setReply(null); }} />
        <TeamGrid title="🏗️ Agent Architects — build more agents as needed"
          agents={data.architects} onTalk={(a) => { setTalking(a); setReply(null); }} />

        <div className="mt-5 rounded-2xl bg-white/5 p-4">
          <h3 className="font-bold">➕ Spawn a specialist teammate for a new task</h3>
          <p className="text-sm opacity-85">Architects design the role, least-privilege permissions and
            James-only memory scope; sandbox eval gates before activation; pause/kill/retire anytime,
            everything audit-logged. Hard-bound tasks are refused.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <input value={spawnTask} onChange={(e) => setSpawnTask(e.target.value)}
              placeholder="e.g. Build new horror planet districts and upgrade citizen quests"
              className="min-h-[44px] min-w-[260px] flex-1 rounded-full border px-4 text-black" />
            <button onClick={spawn} className="min-h-[44px] rounded-full bg-amber-500 px-5 font-bold text-black">
              🏗️ Build this agent</button>
          </div>
          {(data.spawned ?? []).map((a: Agent) => (
            <div key={a.role_key} className="mt-2 flex flex-wrap items-center gap-2 rounded-xl bg-black/40 p-3">
              <LivingFace seed={a.face_seed} name={a.name} size={48} expression={a.expression || "curious"} />
              <span className="font-semibold">{a.name}</span>
              <span className="text-sm text-cyan-300">{a.status} · eval {a.eval?.state}</span>
              {a.status === "sandbox" && <button onClick={() => lifecycle(a, "activate")}
                className="min-h-[44px] rounded-full bg-emerald-600 px-4 font-semibold">✅ Pass eval & activate</button>}
              {a.status === "standby" && <button onClick={() => lifecycle(a, "pause")}
                className="min-h-[44px] rounded-full bg-slate-600 px-4">Pause</button>}
              {a.status === "paused" && <button onClick={() => lifecycle(a, "resume")}
                className="min-h-[44px] rounded-full bg-emerald-600 px-4">Resume</button>}
              {!["killed", "retired"].includes(a.status) && <>
                <button onClick={() => lifecycle(a, "kill")}
                  className="min-h-[44px] rounded-full bg-red-700 px-4">Kill switch</button>
                <button onClick={() => lifecycle(a, "retire")}
                  className="min-h-[44px] rounded-full bg-slate-600 px-4">Retire</button></>}
              <button onClick={() => { setTalking(a); setReply(null); }}
                className="min-h-[44px] rounded-full bg-fuchsia-600 px-4 font-semibold">🎙️ Talk</button>
            </div>
          ))}
        </div>

        <div className="mt-5">
          {ops?.queue && (
            <div className="mt-6">
              <h3 className="font-bold">📋 Operations board — standing queue ({ops.areas} areas, {ops.approval_gated} approval-gated)</h3>
              <p className="text-xs opacity-75">{ops.note}</p>
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {ops.queue.map((q: any) => (
                  <li key={q.id} className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm">
                    <b>{q.area}</b> <span className="opacity-70">[{q.division_code} · {q.commander}]</span>
                    <br />Next: {q.next_action}
                    <br /><span className={q.status === "approval_gated" ? "text-amber-300" : "text-emerald-300"}>
                      {q.status === "approval_gated" ? "🔐 " : "▶ "}{q.approval}</span>
                    <br /><span className="text-xs opacity-70">{q.concurrency}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <h3 className="font-bold">🗺️ 5,000 agents run the whole app — coverage map</h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {data.coverage.map((c: any) => (
              <div key={c.area} className="rounded-xl bg-white/5 p-3 text-sm">
                <b>{c.area}</b><br />
                <span className="opacity-75">Division {c.division_code} · commander {c.commander}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm opacity-85">
            Governance: {s.governance.hierarchy}. {s.governance.auto_run_low_risk}{" "}
            Explicit James approval: {s.governance.explicit_james_approval.join("; ")}.{" "}
            {s.governance.never.join("; ")}. {s.governance.isolation}
          </p>
        </div>
      </>}
    </section>
  );
}
