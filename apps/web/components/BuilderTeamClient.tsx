"use client";

/* Builder agent team (owner-only, Dec 13, 2026): each agent, its
   tasks/tests, run/assign/pause, ongoing-duty cycle, and a voice
   button — every agent can speak. Real backend only. */

import { useCallback, useEffect, useState } from "react";
import {
  assignBuilderTask, builderAgentStatus, getBuilderTeam, playSpeech,
  runBuilderCycle, runBuilderTask, speakText, speechToSpeech,
  type BuilderAgent,
} from "@/lib/v11";

export function BuilderTeamClient() {
  const [team, setTeam] = useState<BuilderAgent[]>([]);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [titles, setTitles] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const r = await getBuilderTeam();
    if (r.live && r.data) { setTeam(r.data.team); setNote(r.data.note); }
    else setError(r.error || "Could not load the builder team.");
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function act(key: string, fn: () => Promise<{ live: boolean; error?: string | null }>) {
    setBusy(key); setError(null);
    const r = await fn();
    if (!r.live) setError(r.error || "That did not work.");
    await load();
    setBusy(null);
  }

  async function hear(agent: BuilderAgent) {
    setBusy(`voice-${agent.role_key}`); setError(null);
    const queued = agent.tasks.find((t) => t.status === "queued");
    const text = `I am the ${agent.name}. ${agent.description} ` +
      (queued ? `My next task is: ${queued.title}.` : "My queue is clear; my ongoing duty continues.");
    const r = await speakText(agent.speaker, text);
    if (r.live && r.data) playSpeech(r.data);
    else setError(r.error || "Voice unavailable.");
    setBusy(null);
  }

  function talk(agent: BuilderAgent) {
    const w = window as unknown as {
      webkitSpeechRecognition?: new () => {
        lang: string; onresult: (e: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void;
        start: () => void;
      };
    };
    const Rec = w.webkitSpeechRecognition;
    if (!Rec) { setError("Browser speech recognition is not available here — type instead."); return; }
    const rec = new Rec();
    rec.lang = "en-US";
    rec.onresult = async (e) => {
      const transcript = e.results[0][0].transcript;
      const r = await speechToSpeech(agent.speaker, transcript);
      if (r.live && r.data) {
        playSpeech({ speaker: agent.speaker, label: agent.name, text: r.data.reply,
                     audio_b64: r.data.audio_b64, audio_format: "mp3",
                     provider: "", stub: !r.data.audio_b64, detail: r.data.detail,
                     browser_speech: r.data.browser_speech });
      } else setError(r.error || "Speech-to-speech unavailable.");
    };
    rec.start();
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-300">{error}</div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-primary" disabled={busy === "cycle"}
          onClick={() => void act("cycle", runBuilderCycle)}>
          {busy === "cycle" ? "Team working…" : "Run ongoing-duty cycle"}
        </button>
        <p className="text-sm text-slate-400">{note}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {team.map((agent) => (
          <div key={agent.role_key} className="rounded-2xl border border-white/10 bg-black/30 p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold text-white">{agent.name}</p>
              <span className="hud-chip">{agent.status}</span>
            </div>
            <p className="mt-1 text-sm text-slate-400">{agent.description}</p>
            <p className="mt-2 text-xs text-slate-500">
              Ongoing duty: {agent.ongoing_duty} · {agent.queued} queued · {agent.completed} completed
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="btn-ghost" disabled={busy === `voice-${agent.role_key}`}
                onClick={() => void hear(agent)}>🔊 Hear {agent.name.split(" ")[0]}</button>
              <button className="btn-ghost" onClick={() => talk(agent)}>🎙 Talk</button>
              <button className="btn-ghost"
                onClick={() => void act(agent.role_key, () =>
                  builderAgentStatus(agent.role_key, agent.status === "paused" ? "running" : "paused"))}>
                {agent.status === "paused" ? "Resume" : "Pause"}
              </button>
            </div>
            <div className="mt-3 space-y-2">
              {agent.tasks.slice(0, 6).map((t) => (
                <div key={t.id} className="rounded-xl border border-white/10 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm text-white">{t.title}</p>
                    <span className="hud-chip">{t.status}</span>
                  </div>
                  <p className="text-xs uppercase tracking-wide text-slate-500">{t.kind}</p>
                  {t.error && <p className="mt-1 text-sm text-red-300">{t.error}</p>}
                  {t.result && (
                    <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap text-xs text-slate-400">
                      {JSON.stringify(t.result, null, 1).slice(0, 1500)}
                    </pre>
                  )}
                  {t.status === "queued" && (
                    <button className="btn-ghost mt-2" disabled={busy === t.id}
                      onClick={() => void act(t.id, () => runBuilderTask(t.id))}>
                      {busy === t.id ? "Working…" : "Run task"}
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              <input className="input flex-1" placeholder={`Assign ${agent.name} a task…`}
                value={titles[agent.role_key] || ""}
                onChange={(e) => setTitles({ ...titles, [agent.role_key]: e.target.value })} />
              <button className="btn-primary"
                onClick={() => void act(`assign-${agent.role_key}`, () =>
                  assignBuilderTask(agent.role_key, titles[agent.role_key] || "", ""))}>
                Assign
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
