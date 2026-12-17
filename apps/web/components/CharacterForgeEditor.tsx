"use client";

import { useState } from "react";
import AvatarCustomizer from "@/components/AvatarCustomizer";
import { useEntitlements } from "@/hooks/useEntitlements";
import { tierCanAccess, tierRank } from "@/lib/tiers";
import {
  defaultAppearance,
  type Appearance,
  type CharacterItem,
} from "@/lib/characters";

/**
 * Shared Character Forge editor: identity fields + full AvatarCustomizer.
 * Used by /characters/new, /characters/[id] (edit) and /avatar (Avatar Maker).
 * Saves through the callbacks the page supplies (live API or demo store).
 */
export default function CharacterForgeEditor({
  initial,
  onSave,
  saving,
  saveLabel = "Save character",
}: {
  initial?: CharacterItem | null;
  onSave: (payload: Partial<CharacterItem> & { name: string }) => Promise<void>;
  saving: boolean;
  saveLabel?: string;
}) {
  const { tier, loading } = useEntitlements();
  const canCloneVoice = loading || tierCanAccess(tier, "voice-cloning");
  const canUseAdvanced = loading || tierCanAccess(tier, "avatar-rigging");
  // Full 14-effect library is Creator+ (tier rank ≥ 2); Starter gets the 5 basic effects.
  const canUseFullEffects = loading || tierRank(tier) >= 2;

  const [name, setName] = useState(initial?.name ?? "");
  const [aliases, setAliases] = useState((initial?.aliases ?? []).join(", "));
  const [role, setRole] = useState(initial?.role ?? "");
  const [alignment, setAlignment] = useState(initial?.alignment ?? "");
  const [affiliation, setAffiliation] = useState(initial?.affiliation ?? "");
  const [backstory, setBackstory] = useState(initial?.backstory ?? "");
  const [height, setHeight] = useState(initial?.height ?? "");
  const [weight, setWeight] = useState(initial?.weight ?? "");
  const [build, setBuild] = useState(initial?.build ?? "");
  const [ageRange, setAgeRange] = useState(initial?.age_range ?? "");
  const [appearance, setAppearance] = useState<Appearance>(initial?.appearance ?? defaultAppearance());
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!name.trim()) {
      setError("Give your character a name first.");
      return;
    }
    setError(null);
    await onSave({
      name: name.trim(),
      aliases: aliases.split(",").map((a) => a.trim()).filter(Boolean),
      role: role.trim() || undefined,
      alignment: alignment.trim() || undefined,
      affiliation: affiliation.trim() || undefined,
      backstory: backstory.trim() || undefined,
      height: height.trim() || undefined,
      weight: weight.trim() || undefined,
      build: build.trim() || undefined,
      age_range: ageRange.trim() || undefined,
      style_preset: appearance.style,
      appearance,
    });
  };

  return (
    <div className="space-y-5">
      <div className="glass space-y-4 p-4 sm:p-5">
        <h2 className="text-sm font-bold uppercase tracking-[0.15em] text-violet-300">Identity</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="label">Character name *</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Mira Solen" />
          </label>
          <label className="block">
            <span className="label">Aliases (comma separated)</span>
            <input className="input" value={aliases} onChange={(e) => setAliases(e.target.value)} placeholder="The Star Cartographer" />
          </label>
          <label className="block">
            <span className="label">Role</span>
            <input className="input" value={role} onChange={(e) => setRole(e.target.value)} placeholder="Rogue cartographer" />
          </label>
          <label className="block">
            <span className="label">Alignment</span>
            <input className="input" value={alignment} onChange={(e) => setAlignment(e.target.value)} placeholder="Chaotic Good" />
          </label>
          <label className="block">
            <span className="label">Affiliation</span>
            <input className="input" value={affiliation} onChange={(e) => setAffiliation(e.target.value)} placeholder="The Charted Reaches" />
          </label>
          <label className="block">
            <span className="label">Height</span>
            <input className="input" value={height} onChange={(e) => setHeight(e.target.value)} placeholder="5'7&quot; (170 cm)" />
          </label>
          <label className="block">
            <span className="label">Weight</span>
            <input className="input" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="132 lbs (60 kg)" />
          </label>
          <label className="block">
            <span className="label">Build</span>
            <input className="input" value={build} onChange={(e) => setBuild(e.target.value)} placeholder="lean" />
          </label>
          <label className="block">
            <span className="label">Age range</span>
            <input className="input" value={ageRange} onChange={(e) => setAgeRange(e.target.value)} placeholder="26-30" />
          </label>
          <label className="block sm:col-span-2">
            <span className="label">Backstory</span>
            <textarea className="input min-h-[90px] resize-y" value={backstory} onChange={(e) => setBackstory(e.target.value)} placeholder="Maps stars that don't exist yet…" />
          </label>
        </div>
      </div>

      <AvatarCustomizer
        value={appearance}
        onChange={setAppearance}
        canCloneVoice={canCloneVoice}
        canUseAdvanced={canUseAdvanced}
        canUseFullEffects={canUseFullEffects}
        characterName={name || "Unnamed character"}
        role={role}
      />

      {error && <p className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-sm text-red-200">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={submit} disabled={saving || !name.trim()} className="btn-primary disabled:opacity-50">
          {saving ? "Saving…" : saveLabel}
        </button>
        <p className="text-xs text-slate-400">
          Starter: up to 5 characters, basic customization. Creator ($10/mo): 21 characters, voice cloning, rigging &amp; animation.
        </p>
      </div>
    </div>
  );
}
