"use client";
/* Inside Stories panel (v38): main plot acts, side quests, featured
 * + citizen inside stories, faction/villain/keeper/companion arcs,
 * history/mystery lore, journal/timeline, spoiler control.
 * Preview free; playing/talking credits shown first success-only,
 * owner James 0. Generated seeded + handcrafted flagships. */
import { useMemo, useState } from "react";
import Card from "@/components/Card";
import { insideStories, type InsideArc } from "@/lib/insideStoriesV38";
import type { PlanetVisualInput } from "@/lib/planetVisuals";

function ArcCard({ arc, spoiler }: { arc: InsideArc; spoiler: boolean }) {
  return (
    <article className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-200">
      <h4 className="font-bold text-white">
        {arc.role}: {arc.name} <span className="font-normal text-slate-400">
          · {arc.job} · living-face emotion: {arc.emotion}</span>
      </h4>
      <p className="mt-1"><b className="text-white">Home:</b> {arc.home}.{" "}
        <b className="text-white">Family:</b> {arc.family}</p>
      <p className="mt-1">{arc.backstory}</p>
      <p className="mt-1"><b className="text-white">Motivation:</b>{" "}
        {arc.motivation} <b className="text-white">Flaw:</b> {arc.flaw}{" "}
        <b className="text-white">Growth:</b> {arc.growth}</p>
      <p className="mt-1 text-slate-300">{arc.relationship}</p>
      <ol className="mt-2 list-decimal space-y-1 pl-5">
        {arc.personalQuest.map((q) => <li key={q}>{q}</li>)}
      </ol>
      {spoiler ? (
        <div className="mt-2 rounded-xl bg-fuchsia-500/10 p-2">
          <p><b className="text-white">Secret:</b> {arc.secret}</p>
          <p><b className="text-white">Twist:</b> {arc.twist}</p>
          <p><b className="text-white">Ending:</b> {arc.ending}</p>
        </div>
      ) : (
        <p className="mt-2 text-xs text-slate-400">
          🔒 Secret / twist / ending hidden by spoiler control.
        </p>
      )}
      <p className="mt-2 italic text-cyan-100">{arc.dialogueOpener}</p>
      <p className="mt-1 text-xs text-slate-400">
        🎙️ Talk speech-to-speech with {arc.name} from the cast/citizen
        panels (1 credit/message shown first, success-only, owner free;
        captions + text fallback). {arc.chapterTwoHook}
      </p>
    </article>
  );
}

export default function InsideStoriesPanel({
  planet,
}: { planet: PlanetVisualInput }) {
  const story = useMemo(() => insideStories(planet), [planet]);
  const [spoiler, setSpoiler] = useState(false);
  const [showCitizens, setShowCitizens] = useState(false);

  const readAloud = () => {
    try {
      const utter = new SpeechSynthesisUtterance(
        `${story.title}. ${story.logline} ${story.mainPlot.acts.join(" ")}`);
      utter.rate = 0.98;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utter);
    } catch { /* read-aloud is an accessibility extra, never required */ }
  };

  return (
    <Card title="📚 Inside stories — every character & citizen"
      sub="Full-detail main plot + side quests + different inside stories for featured characters and sampled citizens, mini-quest chains with chapter-two hooks, faction/villain/keeper/companion arcs, history & mystery lore. Every planet, formula-covered; generated seeded + handcrafted flagships.">
      <h3 className="text-lg font-bold text-white">{story.title}</h3>
      <p className="mt-1 text-sm text-slate-200">{story.logline}</p>
      <p className="mt-1 text-xs text-slate-400">
        {story.coverage.formula} Arcs here: {story.coverage.arcs} ·
        citizen samples {story.coverage.citizenSamples} (every citizen
        seed instantiates the same package when met) · mini-quest
        chains {story.coverage.miniQuestChains} · ~{story.wordCount}{" "}
        words of inside-story detail · fingerprint {story.fingerprint}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={() => setSpoiler((v) => !v)} aria-pressed={spoiler}
          className="min-h-[44px] rounded-full bg-fuchsia-600 px-4 py-2 text-sm font-semibold text-white">
          {spoiler ? "🙈 Hide spoilers" : "👁️ Reveal secrets/twists/endings"}
        </button>
        <button onClick={readAloud}
          className="min-h-[44px] rounded-full bg-slate-700 px-4 py-2 text-sm font-semibold text-white">
          🔊 Read plot aloud (free accessibility)
        </button>
        <button onClick={() => setShowCitizens((v) => !v)}
          aria-expanded={showCitizens}
          className="min-h-[44px] rounded-full bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">
          {showCitizens ? "Hide citizen inside stories"
            : "Show 6 citizen inside stories"}
        </button>
      </div>
      <p className="mt-2 text-xs text-slate-400">{story.spoilerNote}</p>

      <h4 className="mt-4 font-bold text-white">Main plot (full detail)</h4>
      <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm text-slate-200">
        {story.mainPlot.acts.map((act) => <li key={act}>{act}</li>)}
      </ol>
      <p className="mt-1 text-xs text-slate-400">{story.mainPlot.note}</p>

      <h4 className="mt-4 font-bold text-white">Side-quest story arcs</h4>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {story.sideQuests.map((quest) => (
          <article key={quest.title}
            className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-200">
            <b className="text-white">{quest.title}</b> — from {quest.giver}
            <ol className="mt-1 list-decimal space-y-1 pl-5">
              {quest.beats.map((beat) => <li key={beat}>{beat}</li>)}
            </ol>
            <p className="mt-1 text-xs text-amber-100">
              Reward: {quest.reward}. Routes into this planet&apos;s
              playable mini-games below.
            </p>
          </article>
        ))}
        <article className="rounded-2xl border border-amber-300/25 bg-amber-500/10 p-3 text-sm text-amber-50">
          <b className="text-white">Faction inside plot — {story.factionPlot.faction}</b>
          <p className="mt-1">{story.factionPlot.inside}</p>
          <p className="mt-1">{story.factionPlot.quest}</p>
          {spoiler && <p className="mt-1"><b>Twist:</b> {story.factionPlot.twist}</p>}
        </article>
      </div>

      <h4 className="mt-4 font-bold text-white">
        Featured inside stories (keeper · rival/villain · teacher ·
        companion guide · faction voice)
      </h4>
      <div className="mt-2 grid gap-2 lg:grid-cols-2">
        {story.featuredInside.map((arc) => (
          <ArcCard key={arc.role + arc.name} arc={arc} spoiler={spoiler} />
        ))}
      </div>

      {showCitizens && (
        <>
          <h4 className="mt-4 font-bold text-white">
            Citizen inside stories + mini-quest chains
          </h4>
          <div className="mt-2 grid gap-2 lg:grid-cols-2">
            {story.citizenInside.map((arc) => (
              <ArcCard key={arc.role + arc.name} arc={arc} spoiler={spoiler} />
            ))}
          </div>
        </>
      )}

      <details className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-200">
        <summary className="min-h-[44px] cursor-pointer font-bold text-white">
          🏛️ Planet history, mystery lore, clues, choices & consequences
        </summary>
        <p className="mt-2">{story.historyLore.founding}</p>
        <p className="mt-1">{story.historyLore.mystery}</p>
        <h5 className="mt-3 font-bold text-white">History timeline</h5>
        <ol className="list-decimal space-y-1 pl-5">
          {story.historyLore.timeline.map((t) => <li key={t}>{t}</li>)}
        </ol>
        <h5 className="mt-3 font-bold text-white">Interconnected clues</h5>
        <ul className="list-disc space-y-1 pl-5">
          {story.historyLore.clues.map((c) => <li key={c}>{c}</li>)}
        </ul>
        <h5 className="mt-3 font-bold text-white">Choices</h5>
        <ul className="list-disc space-y-1 pl-5">
          {story.historyLore.choices.map((c) => <li key={c}>{c}</li>)}
        </ul>
        <h5 className="mt-3 font-bold text-white">Consequences</h5>
        <ul className="list-disc space-y-1 pl-5">
          {story.historyLore.consequences.map((c) => <li key={c}>{c}</li>)}
        </ul>
      </details>

      <details className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-200">
        <summary className="min-h-[44px] cursor-pointer font-bold text-white">
          🗓️ Story journal & timeline
        </summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {story.journal.map((j) => <li key={j}>{j}</li>)}
        </ul>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          {story.timeline.map((t) => <li key={t}>{t}</li>)}
        </ol>
      </details>

      <p className="mt-3 text-xs text-slate-400">{story.creditsNote}</p>
    </Card>
  );
}
