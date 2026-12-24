"use client";
/* StoryEverywherePanel (v37, Dec 24, 2026 — James: "Keep adding
 * stories to every planet… every planet has their own special
 * story and different story on each planet and themes… every
 * story has their own twist and turns and quest along the way.
 * and many games along the way… and many quest.").
 * 12-chapter main storyline with quest + checkpoint + reward per
 * chapter, 4 twists with setup/payoff (spoiler-controlled),
 * 3 side-quest arcs, 3 citizen mini-quest chains, faction +
 * exploration quests, daily/weekly events, 6 story-integrated
 * mini-games, 5 character arcs, story journal/timeline.
 * Preview/logline free; playing/talking costs credits shown
 * first, success-only, owner James always 0. Generated seeded
 * story combinations + handcrafted flagships. */
import { useMemo, useState } from "react";
import Card from "@/components/Card";
import { storyEverywhere } from "@/lib/storyEverywhereV37";
import type { PlanetVisualInput } from "@/lib/planetVisuals";

export default function StoryEverywherePanel({ planet }: { planet: PlanetVisualInput }) {
  const s = useMemo(() => storyEverywhere(planet), [planet]);
  const [spoilers, setSpoilers] = useState(false);
  return (
    <div className="space-y-5">
      <Card title={`📖 ${s.title}`}
        sub={`${s.arcLabel}. This planet's own special story — 12 chapters plus a Chapter 13 epilogue with sequel hook, 4 twists and turns, quests and games all along the way, different from the last planet. ${s.contentLabel}.`}>
        <p className="text-sm text-slate-200"><b className="text-white">Logline (free preview):</b> {s.logline}</p>
        <p className="mt-2 text-sm text-slate-300">{s.premise}</p>
        <ul className="mt-3 grid gap-2 text-xs text-slate-300 sm:grid-cols-2">
          <li>🎭 <b className="text-white">Theme:</b> {s.themeName} · motif: {s.motif}</li>
          <li>🎨 <b className="text-white">Tone:</b> {s.tone}</li>
          <li>🏳️ <b className="text-white">Faction:</b> {s.faction} · 🎉 {s.festival}</li>
          <li>🗝️ <b className="text-white">Story object:</b> {s.object}</li>
          <li>👽 <b className="text-white">Peoples:</b> {s.majorityLabel}</li>
          <li>📏 <b className="text-white">Story depth:</b> ~{s.wordCount.toLocaleString()} words of seeded story on this planet</li>
        </ul>
        <button type="button" aria-pressed={spoilers}
          onClick={() => setSpoilers((v) => !v)}
          className="mt-3 min-h-[44px] rounded-full bg-white/10 px-4 py-2 text-sm font-bold text-white ring-1 ring-white/25">
          {spoilers ? "🙈 Hide twists & endings" : "👀 Show twists & endings (spoilers)"}
        </button>
        <ol className="mt-4 space-y-3">
          {s.chapters.map((c) => (
            <li key={c.n} className="flex gap-3 text-sm text-slate-200">
              <span aria-hidden
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 font-bold text-white">
                {c.n}
              </span>
              <span>
                <b className="text-white">{c.title}.</b>{" "}
                {spoilers || c.n <= 3 ? c.body
                  : "…play this chapter to live it (spoilers hidden). Setup clues are planted fairly; payoffs land chapters later."}
                <span className="mt-1 block text-xs text-slate-400">
                  ⚔️ Quest ({c.quest.type}): {c.quest.objective} · 🚩 Checkpoint: {c.checkpoint}
                  {" "}· 🎁 Reward: {c.reward} · 😊 Cast emotion: {c.emotion}
                </span>
              </span>
            </li>
          ))}
        </ol>
        {/* v41 depth: Chapter 13 epilogue + sequel hook, spoiler-gated
            with the same toggle as twists/endings. */}
        <div className="mt-3 rounded-2xl border border-amber-300/25 bg-amber-500/10 p-3 text-sm text-amber-50">
          <p><b className="text-white">🌅 {s.epilogue.title}</b>
            <span className="text-xs text-amber-200/80">
              {" "}· 🚩 {s.epilogue.checkpoint} · preview free
            </span>
          </p>
          {spoilers ? (
            <>
              <p className="mt-1">{s.epilogue.body}</p>
              <p className="mt-1 text-emerald-100">{s.epilogue.sequelHook}</p>
              <p className="mt-1 text-xs text-amber-100/90">
                {s.epilogue.questPreview}
              </p>
            </>
          ) : (
            <p className="mt-1 text-slate-300">
              🔒 One season after the ending, this planet keeps something
              with your name on it — and a sequel hook waits at{" "}
              {s.place}. Tap “Show twists &amp; endings” above to spoil
              the epilogue, or play through chapter 12 and live it.
              Reading the preview is free; playing the epilogue quest
              is 1 credit shown first, success-only, owner James 0.
            </p>
          )}
        </div>
        <p className="mt-3 rounded-2xl border border-indigo-300/25 bg-indigo-500/10 p-3 text-sm text-indigo-50">
          🌑 <b>Three Hidden Moons echo:</b> {s.moonEcho}
        </p>
        <p className="mt-2 text-xs text-slate-400">
          Story fingerprint {s.fingerprint} · {s.signature}
        </p>
      </Card>

      <details className="glass rounded-3xl p-4">
        <summary className="min-h-[44px] cursor-pointer font-bold text-white">
          🌀 Twists &amp; turns — 4 per planet, clues planted fairly
        </summary>
        <ul className="mt-3 space-y-3">
          {s.twists.map((t) => (
            <li key={t.id} className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-200">
              <b className="text-white">{t.label}</b>
              <span className="block text-xs text-slate-400">{t.setup}</span>
              {spoilers ? (
                <>
                  <span className="mt-1 block">🔀 {t.turn}</span>
                  <span className="mt-1 block text-emerald-200">✅ {t.payoff}</span>
                </>
              ) : (
                <span className="mt-1 block text-slate-400">
                  Turn lands around chapter {t.payoffChapter - 4}–{t.payoffChapter};
                  tap “Show twists” above to spoil it.
                </span>
              )}
            </li>
          ))}
        </ul>
      </details>

      <details className="glass rounded-3xl p-4">
        <summary className="min-h-[44px] cursor-pointer font-bold text-white">
          🧭 Many quests along the way — side arcs, citizen chains, faction, exploration, events
        </summary>
        <div className="mt-3 space-y-4 text-sm text-slate-200">
          {s.sideArcs.map((a) => (
            <div key={a.title}>
              <p><b className="text-white">Side quest: {a.title}</b> · giver: {a.giver}</p>
              <ol className="mt-1 list-decimal space-y-1 pl-5">
                {a.beats.map((b) => <li key={b}>{b}</li>)}
              </ol>
              <p className="mt-1 text-xs text-slate-400">🎁 {a.reward}</p>
            </div>
          ))}
          {s.citizenChains.map((c) => (
            <div key={c.citizen}>
              <p><b className="text-white">Citizen mini-quest chain: {c.citizen}</b></p>
              <ol className="mt-1 list-decimal space-y-1 pl-5">
                {c.beats.map((b) => <li key={b}>{b}</li>)}
              </ol>
              <p className="mt-1 text-xs text-emerald-200">{c.chapterTwo}</p>
            </div>
          ))}
          <p>🏳️ <b className="text-white">Faction quest:</b> {s.factionQuest}</p>
          <p>🗺️ <b className="text-white">Exploration quest:</b> {s.explorationQuest}</p>
          <p>🌅 <b className="text-white">Daily event quest:</b> {s.dailyEvent}.</p>
          <p>📅 <b className="text-white">Weekly event quest:</b> {s.weeklyEvent}.</p>
          <p className="text-xs text-slate-400">
            Every citizen seed carries their own mini-quest chain; sampled
            chains above instantiate fully when you meet them. Quest costs
            shown first, success-only, owner free; anti-farm claim-once
            rewards, no gambling, no pay-to-win.
          </p>
        </div>
      </details>

      <details className="glass rounded-3xl p-4">
        <summary className="min-h-[44px] cursor-pointer font-bold text-white">
          🎮 Many games along the way — 6 story games on this planet
        </summary>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {s.games.map((g) => (
            <li key={g.engineId} className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-200">
              <b className="text-white">{g.name}</b>
              <span className="block text-xs font-semibold text-fuchsia-200">
                {g.kind} · difficulty {g.difficulty}
              </span>
              <span className="mt-1 block">{g.how}. {g.storyTie}</span>
              <span className="mt-1 block text-xs text-slate-400">
                ♿ Accessibility: {g.access} · 🎁 {g.reward} · 1 credit/day/planet
                shown first, success-only, owner free
              </span>
            </li>
          ))}
        </ul>
      </details>

      <details className="glass rounded-3xl p-4">
        <summary className="min-h-[44px] cursor-pointer font-bold text-white">
          🎭 Character arcs — motivations, flaws, growth, talk speech-to-speech
        </summary>
        <ul className="mt-3 space-y-3">
          {s.cast.map((c) => (
            <li key={c.role} className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-200">
              <b className="text-white">{c.role}: {c.name}</b>
              <span className="block text-xs font-semibold text-fuchsia-200">{c.speciesLabel} · emotion: {c.emotion}</span>
              <span className="mt-1 block">
                Wants {c.motivation}; flaw: {c.flaw}; growth: {c.growth}.
              </span>
              <span className="mt-1 block text-slate-300">{c.relationship}</span>
              <span className="mt-1 block italic">“{c.opener}”</span>
              <span className="mt-1 block text-xs text-slate-400">
                {c.continuity} Talk 1 credit/message shown first, success-only,
                owner free; captions + text fallback always.
              </span>
            </li>
          ))}
        </ul>
      </details>

      <details className="glass rounded-3xl p-4">
        <summary className="min-h-[44px] cursor-pointer font-bold text-white">
          🗓️ Story journal, map &amp; timeline — checkpoints and chapter replay
        </summary>
        <ol className="mt-3 space-y-1.5 text-sm text-slate-200">
          {s.journal.map((j) => <li key={j}>🚩 {j}</li>)}
        </ol>
        <p className="mt-3 text-xs text-slate-400">
          Checkpoint resume restores story state, inventory and companion;
          finished chapters replay from the journal; rewards and XP never
          duplicate. Choice consequences persist on-device with your story
          progress; account sync applies where the existing sync bridge
          already covers it. {s.creditsNote}
        </p>
      </details>
    </div>
  );
}
