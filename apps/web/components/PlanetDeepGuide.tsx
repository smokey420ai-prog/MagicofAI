"use client";
/* Deep Guide (Dec 23, 2026 6:44 PM EST): lots of detail in each
 * character, citizen and planet + more features/skills everywhere.
 * Renders seeded deep detail from lib/deepDetail — planet districts/
 * landmarks/ecology/culture/history/economy/factions/festivals,
 * extra app/tool features, skill learning paths, featured cast deep
 * profiles, and per-citizen deep profiles for the directory.
 * Browsing free; actions cost credits shown first, owner free. */
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  planetDeepDetail, citizenDeepDetail, characterDeepDetail,
  extraFeatures, skillPaths, planetFingerprint, type CitizenDeepDetail,
} from "@/lib/deepDetail";
import type { PlanetClass, SkillDef } from "@/lib/planetPackage";

const chip = "rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-slate-100";
const card = "rounded-3xl border border-white/10 bg-black/35 p-4";
const h = "text-sm font-black text-white";
const body = "mt-1 text-xs leading-relaxed text-slate-300";

export function CitizenDeepProfile({ detail, name }: { detail: CitizenDeepDetail; name: string }) {
  const a = detail.appearance;
  return (
    <div className="mt-2 rounded-xl bg-white/5 p-2.5 text-[11px] leading-relaxed text-slate-200"
      aria-label={`Deep profile of ${name}`}>
      <p>🎨 <b className="text-white">Look:</b> {a.species}, {a.build}; {a.face}; hair: {a.hair}; {a.eyes}; {a.skin}; {a.pattern}. Wears {a.outfit}; carries {a.accessory}. Signature effect: {a.effect}. Voice: {detail.voice}.</p>
      <p className="mt-1">🏠 <b className="text-white">Home:</b> {detail.homeDetail.address} — {detail.homeDetail.rooms.join("; ")}. Decor: {detail.homeDetail.decor}. Household: {detail.homeDetail.household}. Pet: {detail.pet}.</p>
      <p className="mt-1">👨‍👩‍👧 <b className="text-white">Family:</b> {detail.familyTree.map((f) => `${f.relation} ${f.name} (${f.note})`).join(" · ")}</p>
      <p className="mt-1">💞 <b className="text-white">Relationships:</b> {detail.relationships.map((x) => `${x.role} ${x.name} — ${x.state}`).join(" · ")}</p>
      <p className="mt-1">🕰️ <b className="text-white">Day:</b> {detail.schedule.map((s) => `${s.phase}: ${s.doing} (${s.where})`).join(" → ")}</p>
      <p className="mt-1">⭐ <b className="text-white">{detail.profession.titleRank} {detail.profession.title}</b> level {detail.profession.level} · skills {detail.profession.skills.map((s) => `${s.name} Lv${s.level}`).join(", ")} · can teach you {detail.profession.teaches}.</p>
      <p className="mt-1">🎒 <b className="text-white">Carries:</b> {detail.inventory.join(", ")}. Emotes: {detail.emotes.join(", ")}.</p>
      <p className="mt-1">💬 <b className="text-white">Ask about:</b> {detail.dialogueTopics.join(" · ")}</p>
      <p className="mt-1">🏅 <b className="text-white">Reputation:</b> {detail.reputation.localStanding} — known for {detail.reputation.knownFor}.</p>
      <p className="mt-1">👗 <b className="text-white">Wardrobe:</b> {detail.wardrobe.map((w) => `${w.context}: ${w.outfit}`).join(" · ")}</p>
      <p className="mt-1">🌅 <b className="text-white">Home life:</b> mornings — {detail.homeLife.morningRitual}; evenings — {detail.homeLife.eveningRitual}. Guests: {detail.homeLife.guestWelcome}. Keepsake: {detail.homeLife.keepsake}.</p>
      <p className="mt-1">💭 <b className="text-white">Inner life:</b> dream — {detail.innerLife.dream}; fear — {detail.innerLife.fear}; value — {detail.innerLife.value}; goal now — {detail.innerLife.currentGoal}; quietly, they {detail.innerLife.secretKindness}.</p>
      <p className="mt-1">📈 <b className="text-white">Skill journey:</b> learning {detail.skillJourney.learningNow} with mentor {detail.skillJourney.mentor}; milestone — {detail.skillJourney.milestone}; drill — {detail.skillJourney.practiceDrill}.</p>
      <p className="mt-1">🗺️ <b className="text-white">Personal quest {detail.questChapter.title}:</b> {detail.questChapter.hook}. Next step: {detail.questChapter.nextStep}. Diplomacy path: {detail.questChapter.diplomacyPath}. Reward: {detail.questChapter.reward}. <span className="text-slate-400">Accepting costs credits shown first; owner free.</span></p>
    </div>
  );
}

export default function PlanetDeepGuide({ cls, name, genre, districts, skills, castNames }: {
  cls: PlanetClass; name: string; genre: string; districts: string[];
  skills: SkillDef[]; castNames?: string[];
}) {
  const deep = useMemo(() => planetDeepDetail(name, districts, genre), [name, districts, genre]);
  const extras = useMemo(() => extraFeatures(name, cls), [name, cls]);
  const paths = useMemo(() => skillPaths(name, skills), [name, skills]);
  const [openCast, setOpenCast] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      <div className={card}>
        <p className={h}>🌍 Deep planet guide — districts, ecology, culture, history, economy</p>
        <p className={body} aria-live="polite">🚀 Arrival: {deep.arrival}</p>
        <p className={body}>🧬 Uniqueness fingerprint <b className="text-white">{planetFingerprint(name, cls, genre, districts)}</b> — this planet's exact combination of class, theme, landmarks, biomes, economy and culture exists once in the 1,000,153-base-planet universe (plus James-published additions); the next planet you land on is built different from this one.</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {deep.districtsDetail.map((d) => (
            <p key={d.name} className="rounded-xl bg-white/5 p-2 text-[11px] leading-relaxed text-slate-300">
              <b className="text-white">{d.name}</b> — {d.knownFor}. Landmark: {d.landmark}.
            </p>
          ))}
        </div>
        <p className={body}>🏔️ Landmarks: {deep.landmarks.join(" · ")} · Biomes: {deep.biomes.join(", ")}.</p>
        <p className={body}>🐾 Creatures: {deep.creatures.join(", ")}. 🌿 Flora: {deep.flora.join(", ")}.</p>
        <p className={body}>🌦️ Climate: {deep.climate.dayCycle}. Seasons: {deep.climate.seasons.join(" · ")}.</p>
        <p className={body}>🗣️ Culture: {deep.culture.language}. Greeting: {deep.culture.greeting} Local law of kindness: {deep.culture.taboo}.</p>
        <p className={body}>📜 History: {deep.history.join("; ")}.</p>
        <p className={body}>💱 Economy: {deep.economy}. Institutions: {deep.institutions.join(", ")}. Factions & guilds: {deep.factions.join(", ")}.</p>
        <p className={body}>🎉 Festival calendar: {deep.festivalCalendar.map((f) => `${f.season}: ${f.event}`).join(" · ")}.</p>
        <p className={body}>🧭 Transport: {deep.transport.join(", ")}. 📸 Photo/movie spots: {deep.photoSpots.join(", ")}. 🏺 Collectibles: {deep.collectibles.join(", ")}.</p>
        <details className="mt-2 rounded-xl bg-white/5 p-2.5">
          <summary className="min-h-[44px] cursor-pointer text-xs font-black text-white">🌈 Senses, ecology, routes & daily rhythm</summary>
          <p className={body}>👀 Sky: {deep.sensory.sky}. 👂 Soundscape: {deep.sensory.soundscape}. 👃 Scent: {deep.sensory.scent}. 🦶 Underfoot: {deep.sensory.groundFeel}.</p>
          <p className={body}>🌱 Ecology: {deep.ecologyWeb.stewardship}. Migration: {deep.ecologyWeb.migration}. Conservation quest: {deep.ecologyWeb.conservationQuest}.</p>
          <p className={body}>🛤️ District routes: {deep.districtRoutes.map((x) => `${x.from} → ${x.to} via ${x.via} (${x.minutes} min; ${x.highlight})`).join(" · ")}.</p>
          <p className={body}>🕰️ Daily rhythm: {deep.dailyRhythm.map((x) => `${x.phase}: ${x.scene}`).join(" → ")}.</p>
          <p className={body}>🤝 Local etiquette: {deep.etiquette.join(" · ")}.</p>
          <p className={body}>♿ Accessibility: {deep.accessibility.stepFree}. Quiet zones: {deep.accessibility.quietZones}. {deep.accessibility.captions}. Rest: {deep.accessibility.restStops}.</p>
        </details>
        <details className="mt-2 rounded-xl bg-white/5 p-2.5">
          <summary className="min-h-[44px] cursor-pointer text-xs font-black text-white">💱 Economy detail & story hooks</summary>
          <p className={body}>Exports: {deep.economyDetail.exports}. Imports: {deep.economyDetail.imports}. Jobs in demand: {deep.economyDetail.jobsInDemand}. Market day: {deep.economyDetail.marketDay}.</p>
          <div className="mt-1.5 grid gap-1.5">
            {deep.storyHooks.map((x) => (
              <p key={x.title} className="text-[11px] leading-relaxed text-slate-300">
                📖 <b className="text-white">{x.title}</b> — {x.objective} vs {x.antagonist}; diplomacy: {x.diplomacy}; mini-game: {x.miniGame}.
              </p>
            ))}
          </div>
        </details>
      </div>

      <div className={card}>
        <p className={h}>✨ More features on this planet — extra app + tool surfaces (4 app + 3 tool per planet)</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {extras.map((f) => (
            <div key={f.name} className="rounded-2xl border border-white/10 bg-white/5 p-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-200">
                {f.kind === "app" ? "✨ App feature" : "🛠️ Tool feature"}
              </p>
              <p className="mt-0.5 text-sm font-black text-white">{f.name}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">{f.blurb}</p>
              <Link href={f.href} className="btn-primary mt-2 inline-flex min-h-[44px] items-center px-3 text-sm font-bold">
                Open {f.name} →
              </Link>
              <p className="mt-1 text-[10px] text-slate-400">{f.creditNote} · owner free · browsing free</p>
            </div>
          ))}
        </div>
      </div>

      <div className={card}>
        <p className={h}>🌙 Skill learning paths — sub-skills, levels, citizen teachers</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {paths.map((p) => (
            <div key={p.skill.id} className="rounded-2xl bg-white/5 p-3">
              <Link href={p.skill.surface} className="text-sm font-black text-cyan-100 hover:underline">
                {p.skill.label} →
              </Link>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {p.subSkills.map((s) => <span key={s} className={chip}>{s}</span>)}
              </div>
              <p className="mt-1.5 text-[11px] text-slate-300">Levels: {p.levels.join(" → ")}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{p.learnQuest}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-400">Drill: {p.practiceDrill}. Portfolio: {p.portfolioArtifact}. Quality check: {p.qualityCheck}.</p>
            </div>
          ))}
        </div>
      </div>

      {castNames && castNames.length > 0 && (
        <div className={card}>
          <p className={h}>🎭 Featured cast — deep profiles</p>
          <div className="mt-2 space-y-2">
            {castNames.slice(0, 5).map((cn) => (
              <div key={cn} className="rounded-2xl bg-white/5 p-3">
                <button type="button" aria-expanded={openCast === cn}
                  onClick={() => setOpenCast(openCast === cn ? null : cn)}
                  className="min-h-[44px] text-left text-sm font-black text-white">
                  {openCast === cn ? "▾" : "▸"} {cn} — look, home, family, schedule, skills
                </button>
                {openCast === cn && (
                  <CitizenDeepProfile name={cn} detail={characterDeepDetail(cn, name, districts)} />
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
