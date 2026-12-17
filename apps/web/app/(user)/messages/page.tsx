"use client";

import { useState } from "react";
import Card from "@/components/Card";
import { conversations as seed, initialsBg, type Conversation } from "@/lib/mock";

export default function MessagesPage() {
  const [convos, setConvos] = useState<Conversation[]>(seed);
  const [activeId, setActiveId] = useState(seed[0].id);
  const [draft, setDraft] = useState("");

  const active = convos.find((c) => c.id === activeId)!;

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setConvos((cs) =>
      cs.map((c) =>
        c.id === activeId ? { ...c, msgs: [...c.msgs, { me: true, text, time }], preview: text, time: "now", unread: 0 } : c
      )
    );
    setDraft("");
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="page-title">Messages</h1>
        <p className="page-sub">Voice / video calling arrives with the comms rollout</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="!p-2">
          <ul className="space-y-1">
            {convos.map((c) => (
              <li key={c.id}>
                <button
                  onClick={() => setActiveId(c.id)}
                  className={`flex w-full items-center gap-3 rounded-xl p-3 text-left transition-colors ${
                    c.id === activeId ? "bg-white/10" : "hover:bg-white/5"
                  }`}
                >
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white"
                    style={{ background: initialsBg(c.initials) }}
                  >
                    {c.initials}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-white">{c.name}</span>
                      <span className="shrink-0 text-xs text-slate-500">{c.time}</span>
                    </span>
                    <span className="block truncate text-xs text-slate-400">{c.preview}</span>
                  </span>
                  {c.unread > 0 && (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-fuchsia-600 text-[10px] font-bold text-white">
                      {c.unread}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="flex min-h-[420px] flex-col lg:col-span-2">
          <div className="mb-4 flex items-center gap-3 border-b divider pb-4">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold text-white"
              style={{ background: initialsBg(active.initials) }}
            >
              {active.initials}
            </span>
            <div>
              <p className="font-semibold text-white">{active.name}</p>
              <p className="text-xs text-emerald-300">● online</p>
            </div>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto">
            {active.msgs.map((m, i) => (
              <div key={i} className={`flex ${m.me ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm ${
                    m.me
                      ? "rounded-br-md bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white"
                      : "rounded-bl-md border border-white/10 bg-white/5 text-slate-100"
                  }`}
                >
                  {m.text}
                  <span className="ml-2 text-[10px] opacity-60">{m.time}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex gap-2 border-t divider pt-4">
            <input
              className="input"
              placeholder={`Message ${active.name}…`}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
            />
            <button onClick={send} disabled={!draft.trim()} className="btn-primary shrink-0 disabled:opacity-50">
              Send
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}
