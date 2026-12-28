"use client";

/* V11.0 clients (continue-build 9): AI Network, Familiar Forge,
   Personal Memory, Learning Studio, Phone Studio themes, and the
   owner AI Network control center. Real backend only — errors
   surface verbatim, nothing is faked. */

import { useCallback, useEffect, useState } from "react";
import { godGet } from "@/lib/god";
import {
  agentHistory, applyTheme, assistantHistory, attemptQuiz, chatAgent,
  chatAssistant, collaborate, createAgent, createAssistant, createLearningSet,
  createMemory, deleteAgent, deleteAssistant,
  deleteMemory, getAssistantTemplates, getLearningSets, getMemory,
  getMyAgents, getMyAssistants, getNetwork, getTemplates, getThemes,
  ownerKillSwitch, ownerNodeStatus, patchMemory, playSpeech,
  routeCapability, setAgentStatus, setAssistantStatus, speakText,
  type LearningSet, type MemberAgent, type MemoryItem,
  type NetworkNode, type NetworkOverview, type ThemePack,
} from "@/lib/v11";

function ErrorBox({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <div className="mt-4 rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-300">
      {error}
    </div>
  );
}

function NodeCard({ node }: { node: NetworkNode }) {
  const available = node.credential_status === "configured" ||
    node.credential_status === "not_required";
  return (
    <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="font-semibold text-white">{node.name}</p>
        <span className={`hud-chip ${available && node.status === "active"
          ? "!border-emerald-400/40 !text-emerald-300" : ""}`}>
          {node.status !== "active" ? node.status
            : available ? "connected" : "not connected"}
        </span>
      </div>
      <p className="mt-1 text-xs uppercase tracking-wide text-slate-500">
        {node.kind.replace(/_/g, " ")}{node.model ? ` · ${node.model}` : ""}
        {node.mine ? " · yours" : ""}
      </p>
      {node.description && <p className="mt-2 text-sm text-slate-400">{node.description}</p>}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {node.capabilities.map((c) => (
          <span key={c} className="rounded-full border border-violet-400/30 px-2 py-0.5 text-[11px] text-violet-300">{c}</span>
        ))}
      </div>
      {node.why && <p className="mt-2 text-xs text-cyan-300">Why this route: {node.why}</p>}
      {node.free_tier && <p className="mt-2 text-[11px] text-slate-500">{node.free_tier}</p>}
    </div>
  );
}

export function AiNetworkClient({ owner = false }: { owner?: boolean }) {
  const [data, setData] = useState<NetworkOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [capability, setCapability] = useState("reasoning");
  const [routes, setRoutes] = useState<NetworkNode[] | null>(null);
  const [goal, setGoal] = useState("");
  const [pattern, setPattern] = useState("sequential");
  const [collab, setCollab] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await getNetwork();
    if (r.live && r.data) setData(r.data);
    else setError(r.error || "AI Network is not reachable right now.");
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function doRoute() {
    setBusy(true); setError(null);
    const r = await routeCapability(capability);
    setBusy(false);
    if (r.live && r.data) setRoutes(r.data.routes);
    else setError(r.error || "Routing failed.");
  }

  async function doCollab() {
    if (!goal.trim()) return;
    setBusy(true); setError(null); setCollab(null);
    const r = await collaborate(goal.trim(), pattern);
    setBusy(false);
    if (r.live && r.data) {
      setCollab(r.data.final ||
        (r.data.steps || []).map((s) => `[${s.role}] ${s.output}`).join("\n\n") ||
        r.data.note || "Done.");
    } else setError(r.error || "Collaboration failed — nothing was faked.");
  }

  if (!data) return <div className="space-y-4"><p className="text-sm text-slate-400">Loading the AI Network…</p><ErrorBox error={error} /></div>;

  return (
    <div className="space-y-8">
      <p className="text-center text-sm italic text-violet-300">“{data.tagline}”</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-black/30 p-4 text-center">
          <p className="text-3xl font-black text-white">{data.node_count}</p>
          <p className="text-xs text-slate-500">AI nodes visible to you</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-black/30 p-4 text-center">
          <p className="text-3xl font-black text-white">{data.active_count}</p>
          <p className="text-xs text-slate-500">active</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-black/30 p-4 text-center">
          <p className="text-3xl font-black text-white">{data.configured_count}</p>
          <p className="text-xs text-slate-500">with credentials connected</p>
        </div>
      </div>
      {data.kill_switch_on && (
        <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-300">
          The owner kill switch is on — routing and collaboration are paused.
        </div>
      )}
      <p className="text-xs text-slate-500">{data.note}</p>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-white">Smart routing</h2>
        <p className="text-sm text-slate-400">Pick a capability and the network ranks the best connected AIs for it — with the reason why.</p>
        <div className="flex flex-wrap gap-2">
          <select className="input max-w-xs" value={capability}
                  onChange={(e) => setCapability(e.target.value)}>
            {data.capabilities.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <button className="btn-primary btn-sm" disabled={busy} onClick={doRoute}>
            Find the best AI
          </button>
        </div>
        {routes && (
          <div className="grid gap-3 sm:grid-cols-2">
            {routes.map((n) => <NodeCard key={n.slug} node={n} />)}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-white">Agent collaboration</h2>
        <p className="text-sm text-slate-400">
          Give a goal and a pattern — specialist agents work it step by step
          (research → plan → create → validate, debate, ensemble and more).
        </p>
        <textarea className="input" rows={3} value={goal}
                  placeholder="e.g. Plan a galaxy-themed birthday party for a 10-year-old"
                  onChange={(e) => setGoal(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          <select className="input max-w-xs" value={pattern}
                  onChange={(e) => setPattern(e.target.value)}>
            {data.patterns.map((p) => <option key={p} value={p}>{p.replace(/_/g, " ")}</option>)}
          </select>
          <button className="btn-primary btn-sm" disabled={busy || !goal.trim()} onClick={doCollab}>
            {busy ? "Agents working…" : "Run collaboration"}
          </button>
        </div>
        {collab && (
          <div className="rounded-2xl border border-violet-400/30 bg-violet-400/5 p-4">
            <p className="whitespace-pre-wrap text-sm text-slate-200">{collab}</p>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-white">
          {owner ? "All nodes (owner view)" : "Connected AIs & systems"}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {data.nodes.map((n) => (
            <div key={n.slug} className="space-y-2">
              <NodeCard node={n} />
              {owner && (
                <div className="flex flex-wrap gap-2 px-1">
                  {["active", "paused", "quarantined", "disabled"].map((s) => (
                    <button key={s} className="btn-ghost btn-sm"
                            onClick={async () => { await ownerNodeStatus(n.slug, s); void load(); }}>
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {owner && (
        <section className="space-y-3 rounded-2xl border border-red-400/30 bg-red-400/5 p-4">
          <h2 className="text-lg font-bold text-white">Emergency kill switch</h2>
          <p className="text-sm text-slate-400">Pauses AI Network routing and collaboration for all members instantly.</p>
          <button className="btn-ghost btn-sm !border-red-400/40 !text-red-300"
                  onClick={async () => { await ownerKillSwitch(!data.kill_switch_on); void load(); }}>
            {data.kill_switch_on ? "Turn kill switch OFF" : "Turn kill switch ON"}
          </button>
        </section>
      )}
      <ErrorBox error={error} />
    </div>
  );
}


/** Skill picker from the 80-skill tool taxonomy (Dec 23, 2026).
 * Browsing skills is free; creating/chatting costs credits as labeled. */
function SkillPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [skills, setSkills] = useState<{ id: string; label: string; tools: number }[]>([]);
  useEffect(() => {
    void godGet<{ skills: { id: string; label: string; tools: number }[] }>(
      "tools/skills", true).then((r) => {
      if (r.live && r.data) setSkills(r.data.skills.slice(0, 24));
    });
  }, []);
  if (!skills.length) return null;
  return (
    <div>
      <label className="label">Skills (from all 250,153 app/tool planets — pick up to 12)</label>
      <div className="flex flex-wrap gap-1.5">
        {skills.map((sk) => {
          const on = value.includes(sk.id);
          return (
            <button key={sk.id} type="button" aria-pressed={on}
              className={`min-h-[36px] rounded-full border px-2.5 py-1 text-[11px] ${on ? "border-cyan-300 bg-cyan-500/20 text-white" : "border-white/15 text-slate-300"}`}
              onClick={() => onChange(on ? value.filter((x) => x !== sk.id) : [...value, sk.id].slice(0, 12))}>
              {sk.label}
            </button>
          );
        })}
      </div>
      {value.length > 0 && <p className="mt-1 text-xs text-cyan-200">{value.length} skill{value.length === 1 ? "" : "s"} selected — your agent routes work to Magic of AI Multiverse tools for these skills.</p>}
    </div>
  );
}

export function MyAgentsClient() {
  const [agents, setAgents] = useState<MemberAgent[]>([]);
  const [templates, setTemplates] = useState<{ id: string; label: string; description: string }[]>([]);
  const [limit, setLimit] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [template, setTemplate] = useState("researcher");
  const [instructions, setInstructions] = useState("");
  const [pickedSkills, setPickedSkills] = useState<string[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<{ role: string; content: string }[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [a, t] = await Promise.all([getMyAgents(), getTemplates()]);
    if (a.live && a.data) { setAgents(a.data.agents); setLimit(a.data.limit); }
    else setError(a.error || "Familiar Forge is not reachable right now.");
    if (t.live && t.data) setTemplates(t.data.templates);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function create() {
    setBusy(true); setError(null);
    const r = await createAgent({ name, template, instructions, skills: pickedSkills });
    setBusy(false);
    if (r.live) { setName(""); setInstructions(""); void load(); }
    else setError(r.error || "Could not create the agent.");
  }

  async function openChat(id: string) {
    setChatId(id);
    const r = await agentHistory(id);
    if (r.live && r.data) setMessages(r.data.messages);
  }

  async function send() {
    if (!chatId || !draft.trim()) return;
    setBusy(true); setError(null);
    const text = draft.trim(); setDraft("");
    setMessages((prev) => [...prev, { role: "user", content: text }]);
    const r = await chatAgent(chatId, text);
    setBusy(false);
    if (r.live && r.data) {
      setMessages((prev) => [...prev, { role: "agent", content: r.data!.reply }]);
      void load();
    } else setError(r.error || "Your agent could not reply — nothing was faked.");
  }

  return (
    <div className="space-y-8">
      <section className="space-y-3 rounded-2xl border border-white/10 bg-black/30 p-4">
        <h2 className="text-lg font-bold text-white">Create your agent</h2>
        <p className="text-sm text-slate-400">
          18 templates — researcher, writer, tutor, coder and more. Your agents
          are private to you{limit !== null ? ` (your plan: up to ${limit})` : ""}.
          Or ask your avatar: “make me an agent named Nova Scout, a researcher”. Credits: 10 to create, 5 per chat run (higher tiers pay less; owner free).
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Name</label>
            <input className="input" value={name} placeholder="Nova Scout"
                   onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="label">Template</label>
            <select className="input" value={template}
                    onChange={(e) => setTemplate(e.target.value)}>
              {templates.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="label">Instructions</label>
          <textarea className="input" rows={3} value={instructions}
                    placeholder="What should this agent do, and how?"
                    onChange={(e) => setInstructions(e.target.value)} />
        </div>
        <SkillPicker value={pickedSkills} onChange={setPickedSkills} />
        <button className="btn-primary btn-sm" disabled={busy || !name.trim() || !instructions.trim()}
                onClick={create}>Create agent · 10 credits base</button>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-white">Your agents ({agents.length})</h2>
        {agents.length === 0 && <p className="text-sm text-slate-400">No agents yet — create your first one above.</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          {agents.map((a) => (
            <div key={a.id} className="rounded-2xl border border-white/10 bg-black/30 p-4">
              <p className="font-semibold text-white">{a.name}</p>
              <p className="text-xs uppercase tracking-wide text-slate-500">
                {a.template.replace(/_/g, " ")} · {a.status} · v{a.version} · {a.run_count} runs
              </p>
              <p className="mt-2 text-sm text-slate-400">{a.description}</p>
              {(a.skill_labels?.length || a.skills?.length) ? (
                <p className="mt-1.5 flex flex-wrap gap-1">
                  {(a.skill_labels?.length ? a.skill_labels : a.skills).map((x) => (
                    <span key={x} className="rounded-full border border-cyan-400/30 px-2 py-0.5 text-[10px] text-cyan-200">{x}</span>
                  ))}
                </p>
              ) : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <button className="btn-primary btn-sm" onClick={() => void openChat(a.id)}>Chat</button>
                {a.status === "active"
                  ? <button className="btn-ghost btn-sm" onClick={async () => { await setAgentStatus(a.id, "paused"); void load(); }}>Pause</button>
                  : <button className="btn-ghost btn-sm" onClick={async () => { await setAgentStatus(a.id, "active"); void load(); }}>Resume</button>}
                <button className="btn-ghost btn-sm !border-red-400/30 !text-red-300"
                        onClick={async () => { await deleteAgent(a.id); if (chatId === a.id) setChatId(null); void load(); }}>
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {chatId && (
        <section className="space-y-3 rounded-2xl border border-violet-400/30 bg-violet-400/5 p-4">
          <h2 className="text-lg font-bold text-white">
            Chat with {agents.find((a) => a.id === chatId)?.name || "your agent"}
          </h2>
          <div className="space-y-2">
            {messages.map((msg, i) => (
              <div key={i} className={msg.role === "user" ? "text-right" : ""}>
                <span className={`inline-block max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${
                  msg.role === "user" ? "bg-violet-600/40 text-white" : "bg-black/40 text-slate-200"}`}>
                  {msg.content}
                  {msg.role !== "user" && chatId && (
                    <button className="ml-2 text-xs text-violet-300" title="Hear your agent"
                      onClick={async () => {
                        const r = await speakText(`member-agent:${chatId}`, msg.content);
                        if (r.live && r.data) playSpeech(r.data);
                      }}>🔊</button>
                  )}
                </span>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <input className="input" value={draft} placeholder="Ask your agent…"
                   onChange={(e) => setDraft(e.target.value)}
                   onKeyDown={(e) => { if (e.key === "Enter") void send(); }} />
            <button className="btn-primary btn-sm" disabled={busy || !draft.trim()} onClick={send}>
              {busy ? "Thinking…" : "Send"}
            </button>
          </div>
        </section>
      )}
      <ErrorBox error={error} />
    </div>
  );
}

export function MyAssistantsClient() {
  const [agents, setAgents] = useState<MemberAgent[]>([]);
  const [templates, setTemplates] = useState<{ id: string; label: string; description: string }[]>([]);
  const [limit, setLimit] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [template, setTemplate] = useState("daily_helper");
  const [instructions, setInstructions] = useState("");
  const [pickedSkills, setPickedSkills] = useState<string[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<{ role: string; content: string }[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [a, t] = await Promise.all([getMyAssistants(), getAssistantTemplates()]);
    if (a.live && a.data) { setAgents(a.data.assistants); setLimit(a.data.limit); }
    else setError(a.error || "Companion Forge is not reachable right now.");
    if (t.live && t.data) setTemplates(t.data.templates);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function create() {
    setBusy(true); setError(null);
    const r = await createAssistant({ name, template, instructions, skills: pickedSkills });
    setBusy(false);
    if (r.live) { setName(""); setInstructions(""); void load(); }
    else setError(r.error || "Could not create the assistant.");
  }

  async function openChat(id: string) {
    setChatId(id);
    const r = await assistantHistory(id);
    if (r.live && r.data) setMessages(r.data.messages);
  }

  async function send() {
    if (!chatId || !draft.trim()) return;
    setBusy(true); setError(null);
    const text = draft.trim(); setDraft("");
    setMessages((prev) => [...prev, { role: "user", content: text }]);
    const r = await chatAssistant(chatId, text);
    setBusy(false);
    if (r.live && r.data) {
      setMessages((prev) => [...prev, { role: "agent", content: r.data!.reply }]);
      void load();
    } else setError(r.error || "Your assistant could not reply — nothing was faked.");
  }

  return (
    <div className="space-y-8">
      <section className="space-y-3 rounded-2xl border border-white/10 bg-black/30 p-4">
        <h2 className="text-lg font-bold text-white">Create your assistant</h2>
        <p className="text-sm text-slate-400">
          12 templates — daily helper, study buddy, writing coach and more. Your assistants
          are private to you{limit !== null ? ` (your plan: up to ${limit})` : ""}.
          Or ask your avatar: “make me an agent named Nova Helper, a researcher”. Credits: 10 to create, 2 per chat (higher tiers pay less; owner free).
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Name</label>
            <input className="input" value={name} placeholder="Nova Helper"
                   onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="label">Template</label>
            <select className="input" value={template}
                    onChange={(e) => setTemplate(e.target.value)}>
              {templates.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="label">Instructions</label>
          <textarea className="input" rows={3} value={instructions}
                    placeholder="How should this assistant help you, and in what style?"
                    onChange={(e) => setInstructions(e.target.value)} />
        </div>
        <SkillPicker value={pickedSkills} onChange={setPickedSkills} />
        <button className="btn-primary btn-sm" disabled={busy || !name.trim() || !instructions.trim()}
                onClick={create}>Create assistant · 10 credits base</button>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-white">Your assistants ({agents.length})</h2>
        {agents.length === 0 && <p className="text-sm text-slate-400">No assistants yet — create your first one above.</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          {agents.map((a) => (
            <div key={a.id} className="rounded-2xl border border-white/10 bg-black/30 p-4">
              <p className="font-semibold text-white">{a.name}</p>
              <p className="text-xs uppercase tracking-wide text-slate-500">
                {a.template.replace(/_/g, " ")} · {a.status} · v{a.version} · {a.run_count} runs
              </p>
              <p className="mt-2 text-sm text-slate-400">{a.description}</p>
              {(a.skill_labels?.length || a.skills?.length) ? (
                <p className="mt-1.5 flex flex-wrap gap-1">
                  {(a.skill_labels?.length ? a.skill_labels : a.skills).map((x) => (
                    <span key={x} className="rounded-full border border-cyan-400/30 px-2 py-0.5 text-[10px] text-cyan-200">{x}</span>
                  ))}
                </p>
              ) : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <button className="btn-primary btn-sm" onClick={() => void openChat(a.id)}>Chat</button>
                {a.status === "active"
                  ? <button className="btn-ghost btn-sm" onClick={async () => { await setAssistantStatus(a.id, "paused"); void load(); }}>Pause</button>
                  : <button className="btn-ghost btn-sm" onClick={async () => { await setAssistantStatus(a.id, "active"); void load(); }}>Resume</button>}
                <button className="btn-ghost btn-sm !border-red-400/30 !text-red-300"
                        onClick={async () => { await deleteAssistant(a.id); if (chatId === a.id) setChatId(null); void load(); }}>
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {chatId && (
        <section className="space-y-3 rounded-2xl border border-violet-400/30 bg-violet-400/5 p-4">
          <h2 className="text-lg font-bold text-white">
            Chat with {agents.find((a) => a.id === chatId)?.name || "your assistant"}
          </h2>
          <div className="space-y-2">
            {messages.map((msg, i) => (
              <div key={i} className={msg.role === "user" ? "text-right" : ""}>
                <span className={`inline-block max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${
                  msg.role === "user" ? "bg-violet-600/40 text-white" : "bg-black/40 text-slate-200"}`}>
                  {msg.content}
                  {msg.role !== "user" && chatId && (
                    <button className="ml-2 text-xs text-violet-300" title="Hear your assistant"
                      onClick={async () => {
                        const r = await speakText(`member-agent:${chatId}`, msg.content);
                        if (r.live && r.data) playSpeech(r.data);
                      }}>🔊</button>
                  )}
                </span>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <input className="input" value={draft} placeholder="Ask your assistant…"
                   onChange={(e) => setDraft(e.target.value)}
                   onKeyDown={(e) => { if (e.key === "Enter") void send(); }} />
            <button className="btn-primary btn-sm" disabled={busy || !draft.trim()} onClick={send}>
              {busy ? "Thinking…" : "Send"}
            </button>
          </div>
        </section>
      )}
      <ErrorBox error={error} />
    </div>
  );
}


export function MyMemoryClient() {
  const [items, setItems] = useState<MemoryItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("general");
  const [pinned, setPinned] = useState(false);
  const [query, setQuery] = useState("");

  const load = useCallback(async (q?: string) => {
    const r = await getMemory(q);
    if (r.live && r.data) { setItems(r.data.items); setCategories(r.data.categories); }
    else setError(r.error || "Memory is not reachable right now.");
  }, []);
  useEffect(() => { void load(); }, [load]);

  return (
    <div className="space-y-8">
      <p className="text-sm text-slate-400">
        Your personal memory — private to you. Pinned items are shared with
        your own agents. Never store passwords or API keys here.
        Your private content is never used to train shared models.
      </p>
      <section className="space-y-3 rounded-2xl border border-white/10 bg-black/30 p-4">
        <h2 className="text-lg font-bold text-white">Remember something</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Title</label>
            <input className="input" value={title} placeholder="Favorite theme"
                   onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <label className="label">Category</label>
            <select className="input" value={category}
                    onChange={(e) => setCategory(e.target.value)}>
              {categories.map((c) => <option key={c} value={c}>{c.replace(/_/g, " ")}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="label">What to remember</label>
          <textarea className="input" rows={2} value={content}
                    onChange={(e) => setContent(e.target.value)} />
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
          Pin it (share with my agents)
        </label>
        <button className="btn-primary btn-sm" disabled={!title.trim() || !content.trim()}
                onClick={async () => {
                  const r = await createMemory({ title, content, category, pinned });
                  if (r.live) { setTitle(""); setContent(""); setPinned(false); void load(); }
                  else setError(r.error || "Could not save.");
                }}>Save to memory</button>
      </section>

      <section className="space-y-3">
        <div className="flex gap-2">
          <input className="input" value={query} placeholder="Search your memory…"
                 onChange={(e) => setQuery(e.target.value)} />
          <button className="btn-ghost btn-sm" onClick={() => void load(query)}>Search</button>
        </div>
        {items.length === 0 && <p className="text-sm text-slate-400">Nothing remembered yet.</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          {items.map((it) => (
            <div key={it.id} className="rounded-2xl border border-white/10 bg-black/30 p-4">
              <p className="font-semibold text-white">
                {it.pinned ? "📌 " : ""}{it.title}
              </p>
              <p className="text-xs uppercase tracking-wide text-slate-500">
                {it.category.replace(/_/g, " ")} · v{it.version} · {it.enabled ? "enabled" : "disabled"}
              </p>
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-300">{it.content}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button className="btn-ghost btn-sm"
                        onClick={async () => { await patchMemory(it.id, { pinned: !it.pinned }); void load(query); }}>
                  {it.pinned ? "Unpin" : "Pin"}
                </button>
                <button className="btn-ghost btn-sm"
                        onClick={async () => { await patchMemory(it.id, { enabled: !it.enabled }); void load(query); }}>
                  {it.enabled ? "Disable" : "Enable"}
                </button>
                <button className="btn-ghost btn-sm !border-red-400/30 !text-red-300"
                        onClick={async () => { await deleteMemory(it.id); void load(query); }}>
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
      <ErrorBox error={error} />
    </div>
  );
}

export function LearningSetsClient() {
  const [sets, setSets] = useState<LearningSet[]>([]);
  const [progress, setProgress] = useState<{ sets_created: number; attempts: number; average_percent: number | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState("flashcards");
  const [topic, setTopic] = useState("");
  const [level, setLevel] = useState("beginner");
  const [busy, setBusy] = useState(false);
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  const [answers, setAnswers] = useState<Record<string, number[]>>({});
  const [scores, setScores] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const r = await getLearningSets();
    if (r.live && r.data) { setSets(r.data.sets); setProgress(r.data.progress); }
    else setError(r.error || "Learning Studio is not reachable right now.");
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function create() {
    setBusy(true); setError(null);
    const r = await createLearningSet({ kind, topic, level, count: 8 });
    setBusy(false);
    if (r.live) { setTopic(""); void load(); }
    else setError(r.error || "Could not generate — nothing was faked.");
  }

  return (
    <div className="space-y-8">
      {progress && (
        <p className="text-sm text-slate-400">
          {progress.sets_created} sets created · {progress.attempts} quiz attempts
          {progress.average_percent !== null ? ` · average score ${progress.average_percent}%` : ""}
        </p>
      )}
      <section className="space-y-3 rounded-2xl border border-white/10 bg-black/30 p-4">
        <h2 className="text-lg font-bold text-white">Make flashcards or a quiz</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="label">Type</label>
            <select className="input" value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="flashcards">Flashcards</option>
              <option value="quiz">Quiz</option>
            </select>
          </div>
          <div>
            <label className="label">Topic</label>
            <input className="input" value={topic} placeholder="The solar system"
                   onChange={(e) => setTopic(e.target.value)} />
          </div>
          <div>
            <label className="label">Level</label>
            <select className="input" value={level} onChange={(e) => setLevel(e.target.value)}>
              <option value="kids">Kids</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
        </div>
        <button className="btn-primary btn-sm" disabled={busy || !topic.trim()} onClick={create}>
          {busy ? "Generating…" : "Generate"}
        </button>
        <p className="text-xs text-slate-500">Or ask your avatar in chat: “make me flashcards about space”.</p>
      </section>

      {sets.map((set) => (
        <section key={set.id} className="space-y-3 rounded-2xl border border-white/10 bg-black/30 p-4">
          <h3 className="font-bold text-white">
            {set.kind === "quiz" ? "🧠 Quiz" : "🃏 Flashcards"} — {set.topic}
            <span className="ml-2 text-xs font-normal text-slate-500">{set.level}</span>
          </h3>
          {set.kind === "flashcards" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {set.items.map((it, i) => {
                const key = `${set.id}-${i}`;
                return (
                  <button key={key} className="rounded-xl border border-violet-400/30 bg-violet-400/5 p-4 text-left"
                          onClick={() => setFlipped((p) => ({ ...p, [key]: !p[key] }))}>
                    <p className="text-sm text-slate-200">
                      {flipped[key] ? String(it.back) : String(it.front)}
                    </p>
                    <p className="mt-2 text-[11px] text-slate-500">Tap to flip</p>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-4">
              {set.items.map((it, qi) => (
                <div key={qi}>
                  <p className="text-sm font-semibold text-white">{qi + 1}. {String(it.question)}</p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {(it.options as string[]).map((opt, oi) => (
                      <button key={oi}
                              className={`btn-ghost btn-sm justify-start ${
                                (answers[set.id] || [])[qi] === oi ? "!border-violet-400 !text-violet-200" : ""}`}
                              onClick={() => setAnswers((p) => {
                                const next = [...(p[set.id] || [])];
                                next[qi] = oi;
                                return { ...p, [set.id]: next };
                              })}>
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <button className="btn-primary btn-sm"
                      disabled={(answers[set.id] || []).filter((a) => a !== undefined).length !== set.items.length}
                      onClick={async () => {
                        const r = await attemptQuiz(set.id, answers[set.id] || []);
                        if (r.live && r.data) {
                          setScores((p) => ({ ...p, [set.id]:
                            `You scored ${r.data!.score}/${r.data!.total} (${r.data!.percent}%)` }));
                          void load();
                        } else setError(r.error || "Scoring failed.");
                      }}>
                Score my quiz
              </button>
              {scores[set.id] && <p className="text-sm text-emerald-300">{scores[set.id]}</p>}
            </div>
          )}
        </section>
      ))}
      <ErrorBox error={error} />
    </div>
  );
}

export function PhoneThemesClient() {
  const [themes, setThemes] = useState<ThemePack[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [applied, setApplied] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const r = await getThemes();
      if (r.live && r.data) setThemes(r.data.themes);
      else setError(r.error || "Phone Studio themes are not reachable right now.");
    })();
  }, []);

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2">
        {themes.map((t) => (
          <div key={t.id} className="overflow-hidden rounded-2xl border border-white/10">
            <div className="h-36" style={{ background: t.css || "#0a0a18" }} />
            <div className="space-y-2 bg-black/40 p-4">
              <p className="font-semibold" style={{ color: t.accent }}>{t.name}</p>
              <p className="text-sm text-slate-400">{t.description}</p>
              <p className="text-[11px] text-slate-500">{t.price_note}</p>
              <button className="btn-primary btn-sm"
                      onClick={async () => {
                        const r = await applyTheme(t.id);
                        if (r.live) setApplied(t.name);
                        else setError(r.error || "Could not apply the theme.");
                      }}>
                Apply theme
              </button>
            </div>
          </div>
        ))}
      </div>
      {applied && (
        <p className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-sm text-emerald-300">
          {applied} applied — look around, the whole app wears it now.
        </p>
      )}
      <p className="text-sm text-slate-400">
        Want a full home-screen theme? Open the AI Makers and try the
        <strong className="text-white"> Phone Launcher Theme Maker</strong> —
        one download with wallpaper, matching icons and widget styling — or
        ask your avatar: “make me a launcher theme of galaxy wizards”. Theme packs
        above are free for everyone, and every user can generate a custom
        AI background in Settings.
      </p>
      <ErrorBox error={error} />
    </div>
  );
}
