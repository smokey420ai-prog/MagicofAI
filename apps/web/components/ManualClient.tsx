"use client";
/* Summon Manual + Rules/Regulations + Details Manual.
 * Searchable, voice-readable, with a Summon Test (voice or typed)
 * teaching all three phrases. Public-safe content only. */
import { useMemo, useState } from "react";
import Link from "next/link";
import { MANUAL_CHAPTERS, MANUAL_VERSION } from "@/lib/manual";
import { detectSummon, SUMMON_PHRASES } from "@/lib/voiceCommands";
import LivingFace from "@/components/LivingFace";

export default function ManualClient() {
  const [q, setQ] = useState("");
  const [test, setTest] = useState("");
  const [testResult, setTestResult] = useState("");
  const [listening, setListening] = useState(false);
  const chapters = useMemo(() => {
    if (!q.trim()) return MANUAL_CHAPTERS;
    const n = q.toLowerCase();
    return MANUAL_CHAPTERS.filter((c) =>
      c.title.toLowerCase().includes(n) ||
      c.body.some((b) => b.toLowerCase().includes(n)));
  }, [q]);

  function runTest(raw: string) {
    const r = detectSummon(raw);
    setTestResult(r.summoned
      ? `✨ Summoned! “${raw}” works.${r.remainder ? ` Command heard too: “${r.remainder}”.` : " Your avatar assistant would appear and listen for your command."}`
      : `Not a summon phrase yet. Say one exactly: ${SUMMON_PHRASES.map((p) => `“${p}”`).join(" · ")}`);
    if (r.summoned) {
      try {
        const u = new SpeechSynthesisUtterance("Your avatar assistant summoned! Magic of AI is listening.");
        u.pitch = 0.85; speechSynthesis.cancel(); speechSynthesis.speak(u);
      } catch { /* text result remains */ }
    }
  }
  function listenTest() {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { setTestResult("This browser has no speech recognition — type a phrase below to test."); return; }
    const rec = new SR(); rec.lang = "en-US"; setListening(true);
    rec.onresult = (e: any) => { const t = e.results[0][0].transcript; setTest(t); runTest(t); };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.start();
  }
  function readChapter(title: string, body: string[]) {
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(`${title}. ${body.join(" ")}`);
      u.rate = 1.0; speechSynthesis.speak(u);
    } catch { /* reading unavailable */ }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <header className="rounded-3xl bg-gradient-to-br from-indigo-950 via-fuchsia-950 to-amber-900 p-6 text-center text-white">
        <div className="flex justify-center">
          <LivingFace seed="gody-manual" name="Your avatar assistant" size={96} expression="excited"
            talkingText="I summon Magic of AI" />
        </div>
        <h1 className="mt-2 text-3xl font-black">📖 Summon Manual</h1>
        <p className="text-fuchsia-100">Rules, regulations &amp; the details manual for the whole app · {MANUAL_VERSION}</p>
        <p className="mt-3 font-bold">✨ Summon Magic of AI by saying any one of these three phrases:</p>
        {SUMMON_PHRASES.map((p) => (
          <p key={p} className="text-xl font-black text-amber-200">“{p}”</p>
        ))}
        <p className="mt-2 text-sm text-fuchsia-100">
          App open + mic enabled → Your avatar assistant appears and listens. All three work equally.
          Voice never buys/pays/withdraws. Listening only while you enable it; nothing recorded or kept.
        </p>
      </header>

      <section className="rounded-3xl border p-5" aria-label="Summon test">
        <h2 className="text-xl font-bold">🎙️ Summon Test — practice here</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <button onClick={listenTest}
            className="min-h-[44px] rounded-full bg-fuchsia-600 px-5 font-bold text-white">
            {listening ? "🔴 Listening… say a phrase" : "🎙️ Say a summon phrase"}</button>
          <input value={test} onChange={(e) => setTest(e.target.value)}
            placeholder="…or type: Magic of AI summon"
            className="min-h-[44px] min-w-[220px] flex-1 rounded-full border px-4 text-black"
            onKeyDown={(e) => e.key === "Enter" && runTest(test)} />
          <button onClick={() => runTest(test)}
            className="min-h-[44px] rounded-full bg-slate-700 px-5 font-semibold text-white">Test</button>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {SUMMON_PHRASES.map((p) => (
            <button key={p} onClick={() => { setTest(p); runTest(p); }}
              className="min-h-[44px] rounded-full bg-amber-100 px-4 font-semibold text-amber-900">
              Try “{p}”</button>
          ))}
        </div>
        {testResult && <p className="mt-3 rounded-xl bg-violet-100 p-3 font-semibold text-violet-950"
          aria-live="polite">{testResult}</p>}
      </section>

      <input value={q} onChange={(e) => setQ(e.target.value)}
        placeholder="🔎 Search the manual — summon, credits, theater, refunds, companion…"
        aria-label="Search manual"
        className="min-h-[48px] w-full rounded-full border px-5 text-black" />

      {chapters.map((c) => (
        <section key={c.id} id={c.id} className="rounded-3xl border p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold">{c.icon} {c.title}</h2>
            <button onClick={() => readChapter(c.title, c.body)}
              className="min-h-[44px] rounded-full bg-slate-700 px-4 font-semibold text-white">
              🔊 Read aloud</button>
          </div>
          {c.body.map((b, i) => <p key={i} className="mt-2 leading-relaxed">{b}</p>)}
        </section>
      ))}
      {chapters.length === 0 && <p>No chapter matches “{q}” — try “summon”, “credits”, or “theater”.</p>}

      <footer className="rounded-3xl border p-5 text-sm">
        <p><b>Legal pages:</b>{" "}
          <Link className="underline" href="/legal/terms">Terms</Link> ·{" "}
          <Link className="underline" href="/legal/privacy">Privacy</Link> ·{" "}
          <Link className="underline" href="/legal/refunds">No-Refund Policy</Link> ·{" "}
          <Link className="underline" href="/legal/creator-commission">Creator Commission</Link> ·{" "}
          <Link className="underline" href="/pricing">Pricing</Link> ·{" "}
          <Link className="underline" href="/faq">FAQ</Link></p>
        <p className="mt-2 opacity-80">Your avatar assistant answers from this manual and cites the chapter.
          Ask: “Magic of AI summon, help” — or open your avatar assistant and ask about summoning, credits, Theater, or rules.</p>
      </footer>
    </div>
  );
}
