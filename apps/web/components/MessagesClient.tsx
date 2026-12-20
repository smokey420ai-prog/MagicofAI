"use client";

/** Real direct messages (epic pass — no demo conversations). */
import { useEffect, useState } from "react";
import { godGet, godPost } from "@/lib/god";

interface Convo { id: string; with: { name: string; username?: string }; last_message?: string }
interface Msg { id: string; mine: boolean; content: string }

export default function MessagesClient() {
  const [convos, setConvos] = useState<Convo[]>([]);
  const [active, setActive] = useState<Convo | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [to, setTo] = useState("");
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const r = await godGet<{ conversations: Convo[] }>("v1/messages/conversations", true);
    if (r.live && r.data) setConvos(r.data.conversations);
  }
  useEffect(() => { void load(); }, []);

  async function open(c: Convo) {
    setActive(c);
    const r = await godGet<{ messages: Msg[] }>(`v1/messages/conversations/${c.id}`, true);
    if (r.live && r.data) setMsgs(r.data.messages);
  }

  async function send() {
    const username = active?.with.username ?? to.trim().replace(/^@/, "");
    if (!username || !draft.trim()) { setError("Enter a username and a message."); return; }
    const r = await godPost("v1/messages", { to_username: username, content: draft.trim() }, true);
    if (r.live) { setDraft(""); setError(""); await load(); if (active) await open(active); }
    else setError("Could not send — check the username.");
  }

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <div className="galaxy-panel p-3">
        {convos.length === 0 && (
          <p className="p-2 text-sm text-slate-400">
            No conversations yet. Message a creator by username to start one.
          </p>
        )}
        <ul className="space-y-1">
          {convos.map((c) => (
            <li key={c.id}>
              <button onClick={() => void open(c)}
                className={`w-full rounded-xl p-3 text-left ${active?.id === c.id ? "bg-white/10" : "hover:bg-white/5"}`}>
                <span className="block truncate text-sm font-semibold text-white">{c.with.name}</span>
                <span className="block truncate text-xs text-slate-400">{c.last_message ?? ""}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="galaxy-panel flex min-h-[420px] flex-col p-5 lg:col-span-2">
        <div className="flex-1 space-y-3 overflow-y-auto">
          {msgs.map((m) => (
            <div key={m.id} className={`flex ${m.mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm ${m.mine
                ? "bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white"
                : "border border-white/10 bg-white/5 text-slate-100"}`}>{m.content}</div>
            </div>
          ))}
          {msgs.length === 0 && <p className="text-sm text-slate-400">Pick a conversation or start a new one below.</p>}
        </div>
        {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          {!active && (
            <input className="input" placeholder="@username" value={to}
              onChange={(e) => setTo(e.target.value)} aria-label="Username" />
          )}
          <input className="input flex-1" placeholder="Write a message…" value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") void send(); }} aria-label="Message" />
          <button className="btn-primary" onClick={() => void send()}>Send</button>
        </div>
      </div>
    </div>
  );
}
