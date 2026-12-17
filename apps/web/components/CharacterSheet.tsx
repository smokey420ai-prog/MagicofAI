"use client";

import type { CharacterItem } from "@/lib/characters";
import { defaultSheet, effectById, placeholderArt, titleCase } from "@/lib/characters";
import AvatarPreview from "./AvatarPreview";
import CharacterEffect from "./CharacterEffect";

/**
 * Character sheet — the reference layout, with per-character data:
 * header (name/aliases/role/stats), 360° turnaround strip, facial
 * expressions row, phonemes grid, action poses row, costume & detail
 * close-ups, weapons & gear, color palette (real hex codes from the
 * character's colors), technical specs panel.
 *
 * Artwork: until an image provider key exists the gateway returns stub
 * art, so each cell renders deterministic labelled placeholder art
 * ("Demo art — connect an image provider for real renders"). Layout,
 * data model and page are real and working.
 *
 * Galaxy theme: consumes shared tokens (`.glass`, `galaxy-*` colors,
 * violet/cyan/pink glow). All characters are original creations.
 */

function Cell({ img, label, sub, effectId, effectIntensity }: { img: string; label: string; sub?: string; effectId?: string; effectIntensity?: number }) {
  return (
    <figure className="relative overflow-hidden rounded-xl border border-white/10 bg-galaxy-panel">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={img} alt={label} className="aspect-[3/4] w-full object-cover" />
      {effectId && <CharacterEffect effectId={effectId} intensity={effectIntensity ?? 0.5} />}
      <figcaption className="relative border-t border-white/10 px-2 py-1.5 text-center">
        <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-200">{label}</span>
        {sub && <span className="block text-[10px] text-slate-400">{sub}</span>}
      </figcaption>
    </figure>
  );
}

export default function CharacterSheet({ character }: { character: CharacterItem }) {
  const sheet = character.sheet ?? defaultSheet(character.appearance, character.name);
  const accent = character.appearance?.colors.accent ?? "#8B5CF6";
  const art = (kind: string, label: string) => placeholderArt(kind, label, accent);
  const effectId = character.appearance?.effect?.id ?? "cosmic";
  const effectIntensity = character.appearance?.effect?.intensity ?? 0.7;
  const effect = effectById(effectId);

  const stats: [string, string][] = [
    ["Role", character.role ?? "—"],
    ["Alignment", character.alignment ?? "—"],
    ["Affiliation", character.affiliation ?? "—"],
    ["Height", character.height ?? "—"],
    ["Weight", character.weight ?? "—"],
    ["Build", character.build ?? character.appearance?.body.build ?? "—"],
    ["Hair", `${character.appearance?.hair.style ?? "—"} · ${character.appearance?.hair.color ?? ""}`],
    ["Age", character.age_range ?? "—"],
  ];

  return (
    <div className="space-y-5">
      {/* ---- header ---- */}
      <section className="glass grid gap-5 p-5 shadow-glow sm:grid-cols-[240px_1fr]">
        <AvatarPreview appearance={character.appearance} label={character.name} className="aspect-[3/4]" />
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">Character Sheet</p>
          <h1 className="page-title mt-1">{character.name}</h1>
          {(character.aliases?.length ?? 0) > 0 && (
            <p className="mt-1 text-sm text-slate-300">Aliases: {character.aliases!.join(", ")}</p>
          )}
          {character.backstory && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">{character.backstory}</p>}
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
            {stats.map(([k, v]) => (
              <div key={k}>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{k}</dt>
                <dd className="text-sm text-slate-100">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-slate-400">
            Style preset: <span className="text-violet-300">{character.style_preset}</span> · Voice:{" "}
            <span className="text-cyan-300">{character.appearance?.voice.preset ?? "—"}</span>
            {character.appearance?.voice.clone_requested ? " · voice clone requested (stub — needs ElevenLabs key)" : ""}
          </p>
        </div>
      </section>

      {/* ---- signature effect ---- */}
      <section className="glass relative overflow-hidden p-5">
        <CharacterEffect effectId={effectId} intensity={effectIntensity} />
        <div className="relative flex flex-wrap items-center gap-4">
          <div
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-2xl shadow-glow"
            style={{ background: `linear-gradient(135deg, ${effect.colors.aura}, ${effect.colors.glow})` }}
          >
            ✦
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">Signature Effect — {effect.name}</h2>
            <p className="mt-1 text-sm text-slate-200">{effect.description}</p>
            <p className="mt-1 text-xs text-slate-400">
              {effect.tier === "creator" ? "Creator effect — full library on the Creator plan ($10/mo)." : "Starter effect — included on every plan."}{" "}
              Intensity {Math.round(effectIntensity * 100)}% · change it in the Character Forge.
            </p>
          </div>
          <div className="flex gap-1.5">
            {Object.entries(effect.colors).map(([name, hex]) => (
              <div key={name} title={`${name} ${hex}`}>
                <div className="h-8 w-8 rounded-md border border-white/20" style={{ backgroundColor: hex }} />
                <p className="mt-0.5 text-center font-mono text-[9px] text-slate-400">{hex}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---- 360° turnaround ---- */}
      <section>
        <h2 className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-amber-300">360° Turnaround</h2>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {sheet.turnaround_views.map((view, i) => (
            <Cell key={`${view}-${i}`} img={art("turnaround", view)} label={view} effectId={effectId} effectIntensity={effectIntensity} />
          ))}
        </div>
      </section>

      {/* ---- expressions + phonemes ---- */}
      <section className="grid gap-5 lg:grid-cols-[2fr_1fr]">
        <div>
          <h2 className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-amber-300">Facial Expressions</h2>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
            {sheet.expressions.map((expr) => (
              <Cell key={expr} img={art("expression", expr)} label={expr} effectId={effectId} effectIntensity={effectIntensity} />
            ))}
          </div>
        </div>
        <div>
          <h2 className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-amber-300">Speech / Phonemes</h2>
          <div className="grid grid-cols-5 gap-2">
            {sheet.phonemes.map((ph) => (
              <Cell key={ph} img={art("phoneme", ph)} label={ph} effectId={effectId} effectIntensity={effectIntensity} />
            ))}
          </div>
        </div>
      </section>

      {/* ---- action poses ---- */}
      <section>
        <h2 className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-amber-300">Action Poses</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {sheet.poses.map((pose) => (
            <Cell key={pose} img={art("pose", pose)} label={pose} effectId={effectId} effectIntensity={effectIntensity} />
          ))}
        </div>
      </section>

      {/* ---- costume, gear, palette, specs ---- */}
      <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        <div className="glass p-4">
          <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-amber-300">Costume &amp; Detail</h2>
          <div className="grid grid-cols-2 gap-2">
            {sheet.costume_details.map((d) => (
              <div key={d.label} className="overflow-hidden rounded-lg border border-white/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={art("detail", d.label)} alt={d.label} className="aspect-[3/4] w-full object-cover" />
                <p className="bg-white/5 px-2 py-1.5 text-center text-[11px] font-semibold text-slate-200">{d.label}</p>
                <p className="bg-white/5 px-2 pb-1.5 text-center text-[10px] text-slate-400">{d.note}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="glass p-4">
          <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-amber-300">Weapons &amp; Gear</h2>
          {sheet.gear.length === 0 ? (
            <p className="text-sm text-slate-400">No gear yet — add accessories in the Character Forge.</p>
          ) : (
            <ul className="space-y-2">
              {sheet.gear.map((g) => (
                <li key={g.name} className="flex items-start gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2">
                  <span className="text-cyan-300">✦</span>
                  <span>
                    <span className="block text-sm font-medium text-white">{titleCase(g.name)}</span>
                    <span className="block text-xs text-slate-400">{g.detail}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-[11px] text-slate-500">Gear renders are placeholder art until an image provider is connected.</p>
        </div>

        <div className="glass p-4">
          <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-amber-300">Color Palette</h2>
          <div className="flex gap-1.5">
            {sheet.palette.map((c) => (
              <div key={c.name} className="flex-1">
                <div className="h-16 rounded-md border border-white/15" style={{ backgroundColor: c.hex }} title={`${c.name} ${c.hex}`} />
                <p className="mt-1 text-center text-[10px] font-medium text-slate-300">{c.name}</p>
                <p className="text-center font-mono text-[10px] text-slate-400">{c.hex}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[11px] text-slate-500">Hex codes come from this character&apos;s saved colors — change them in the forge and the palette updates.</p>
        </div>

        <div className="glass p-4">
          <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-amber-300">Technical Specs</h2>
          <ul className="space-y-2.5">
            {Object.entries(sheet.specs).map(([k, v]) => (
              <li key={k} className="flex gap-2.5">
                <span className="text-violet-300">◆</span>
                <span>
                  <span className="block text-xs font-bold uppercase tracking-wider text-white">{k.replace(/_/g, " ")}</span>
                  <span className="block text-xs text-slate-400">{v}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <p className="rounded-xl border border-violet-500/30 bg-violet-500/10 px-4 py-3 text-xs text-violet-200">
        Demo art — connect an image provider (fal.ai key) for real renders. Request renders via POST /characters/{character.id}/sheet/render (gateway stub until then).
      </p>
    </div>
  );
}
