"use client";

/**
 * Learning Companions (V4 §14) — lesson plans, quizzes, spaced
 * repetition, progress. Lessons are real structured content stored
 * locally; the /learning backend (profiles, adaptive difficulty,
 * parent/teacher controls) is not built yet, and this page says so.
 * Clear boundary: no medical, legal, financial or other
 * high-stakes advice — the companion teaches craft, not counsel.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { LESSONS, godPost, loadLocal, saveLocal } from "@/lib/god";

export default function LearningClient() {
  const [selected, setSelected] = useState(LESSONS[0].id);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [done, setDone] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    setDone(loadLocal<string[]>("learning.done", []));
  }, []);

  const lesson = LESSONS.find((l) => l.id === selected)!;
  const correct = lesson.quiz.filter((q, i) => answers[`${lesson.id}-${i}`] === q.answer).length;

  function markDone() {
    if (!done.includes(lesson.id)) {
      const next = [...done, lesson.id];
      setDone(next);
      saveLocal("learning.done", next);
    }
  }


  async function exportMarimo() {
    // Save the lesson server-side, then download its Marimo notebook.
    const r = await godPost<{ id: string }>("v1/learning/lessons", {
      title: lesson.title, level: lesson.level,
      content: { goals: lesson.goals, steps: lesson.steps }, quiz: lesson.quiz,
    }, true);
    if (r.live && r.data?.id) {
      window.location.href = `/api/backend/v1/learning/lessons/${r.data.id}/marimo.py`;
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
        <p className="text-sm text-slate-300">
          Your learning companion: lessons, quizzes, spaced review and progress. Progress below is
          stored in this browser; learner profiles, adaptive difficulty and parent/teacher controls
          arrive with the /learning backend. Boundaries: this companion teaches creative craft —
          it does not give medical, legal or financial advice.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-3">
          {LESSONS.map((l) => (
            <button key={l.id} type="button" onClick={() => { setSelected(l.id); setChecked(false); }} className={`galaxy-panel w-full p-4 text-left ${selected === l.id ? "ring-2 ring-fuchsia-400/60" : ""}`}>
              <p className="font-semibold text-white">{l.title}</p>
              <p className="text-sm text-slate-400">{l.level} · {l.minutes} min {done.includes(l.id) ? "· ✓ completed" : ""}</p>
            </button>
          ))}
          <p className="text-sm text-slate-400">Progress: {done.length} of {LESSONS.length} lessons completed (this browser).</p>
          <Link href="/assistant" className="btn-ghost min-h-[48px]">Ask your avatar a question →</Link>
        </div>

        <article className="galaxy-panel p-5 lg:col-span-2">
          <h2 className="text-lg font-bold text-white">{lesson.title}</h2>
          <p className="text-sm text-slate-400">{lesson.level} · about {lesson.minutes} minutes</p>
          <p className="mt-3 text-sm font-semibold text-white">Goals</p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-slate-300">{lesson.goals.map((g, i) => <li key={i}>{g}</li>)}</ul>
          <p className="mt-4 text-sm font-semibold text-white">Steps</p>
          <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm text-slate-300">{lesson.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>

          <p className="mt-5 text-sm font-semibold text-white">Check what you learned</p>
          {lesson.quiz.map((q, qi) => (
            <div key={qi} className="mt-3 rounded-xl bg-black/30 p-4">
              <p className="text-sm text-white">{q.q}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {q.options.map((opt, oi) => {
                  const key = `${lesson.id}-${qi}`;
                  const picked = answers[key] === oi;
                  const show = checked && oi === q.answer;
                  return (
                    <button key={oi} type="button" onClick={() => setAnswers((a) => ({ ...a, [key]: oi }))}
                      className={`badge min-h-[48px] ${picked ? "badge-violet" : ""} ${show ? "!border-emerald-400/60 !bg-emerald-400/10 !text-emerald-200" : ""}`}>
                      {opt}
                    </button>
                  );
                })}
              </div>
              {checked && <p className="mt-2 text-xs text-slate-400">{answers[`${lesson.id}-${qi}`] === q.answer ? "✓ Correct." : `Not quite — the answer is: ${q.options[q.answer]}.`}</p>}
            </div>
          ))}
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="btn-primary min-h-[48px]" onClick={() => setChecked(true)}>Check answers</button>
            <button className="btn-ghost min-h-[48px]" onClick={markDone}>Mark lesson complete</button>
            <button className="btn-ghost min-h-[48px]" onClick={() => void exportMarimo()}>
              ⬇ Marimo notebook (.py)
            </button>
          </div>
          {checked && <p className="mt-2 text-sm text-slate-300">You got {correct} of {lesson.quiz.length} right. Spaced review: come back tomorrow and retake the quiz — repeated recall is what makes it stick.</p>}
        </article>
      </div>
    </div>
  );
}
