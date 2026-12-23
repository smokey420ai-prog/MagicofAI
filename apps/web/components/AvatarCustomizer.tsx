"use client";

import { useEffect, useState } from "react";
import {
  ACCESSORY_OPTIONS,
  BUILDS,
  COLOR_SWATCHES,
  EFFECTS,
  EYE_COLORS,
  FACE_SHAPES,
  FACIAL_HAIR,
  HAIRSTYLES,
  HAIR_COLORS,
  OUTFIT_BOTTOMS,
  OUTFIT_MATERIALS,
  OUTFIT_OUTERWEAR,
  OUTFIT_TOPS,
  SHOE_STYLES,
  SKIN_TONES,
  VOICE_PRESETS,
  defaultAppearance,
  effectById,
  listEffects,
  suggestEffectFor,
  titleCase,
  type Appearance,
  type EffectDef,
} from "@/lib/characters";
import AvatarPreview from "./AvatarPreview";

/**
 * Character Forge / Avatar Maker form. Every control writes into the
 * shared `appearance` JSON — the same object persisted on the character
 * record and used by the preview, avatar and sheet.
 *
 * Galaxy theme: consumes the shared tokens (`.glass`, `.input`,
 * `.label`, `.btn-*`, `galaxy-*` Tailwind colors). Neon red/green from
 * the reference promo art is restyled to violet/cyan/pink glow.
 *
 * `canCloneVoice` is false on Starter: voice cloning is Creator-only
 * (server also enforces it) and the clone UI shows an upgrade note.
 */

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

function Select({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: readonly string[] | string[];
}) {
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => (
        <option key={o} value={o} className="bg-[#12121f] text-slate-100">
          {titleCase(o)}
        </option>
      ))}
    </select>
  );
}

function Swatches({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {COLOR_SWATCHES.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={`color ${c}`}
          onClick={() => onChange(c)}
          className={`h-8 w-8 rounded-full border-2 transition-[border-color,transform] ${value.toLowerCase() === c.toLowerCase() ? "scale-110 border-white shadow-glow" : "border-white/20 hover:border-white/60"}`}
          style={{ backgroundColor: c }}
        />
      ))}
      <input
        type="color"
        value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : "#8B5CF6"}
        onChange={(e) => onChange(e.target.value)}
        className="h-8 w-8 cursor-pointer rounded-full border border-white/20 bg-transparent"
        title="Custom color"
      />
    </div>
  );
}

export default function AvatarCustomizer({
  value,
  onChange,
  canCloneVoice,
  canUseAdvanced,
  canUseFullEffects,
  characterName,
  role,
}: {
  value: Appearance;
  onChange: (next: Appearance) => void;
  canCloneVoice: boolean;
  canUseAdvanced: boolean;
  canUseFullEffects: boolean;
  characterName: string;
  role?: string;
}) {
  const [tab, setTab] = useState<"look" | "outfit" | "voice" | "effects" | "advanced">("look");
  const [apiEffects, setApiEffects] = useState<EffectDef[] | null>(null);
  useEffect(() => {
    listEffects().then(({ effects }) => setApiEffects(effects));
  }, []);
  // Availability comes from the API when connected (server-side tier
  // check); offline, fall back to the tier heuristic.
  const effectsList: EffectDef[] =
    apiEffects ??
    EFFECTS.map((e) => ({ ...e, available: e.tier === "starter" || canUseFullEffects }));
  const suggestedEffect = suggestEffectFor(role, characterName);
  const currentEffect = effectById(value.effect?.id);
  const currentIntensity = value.effect?.intensity ?? 0.7;
  const set = <K extends keyof Appearance>(key: K, patch: Partial<Appearance[K]>) =>
    onChange({ ...value, [key]: { ...(value[key] as object), ...patch } });
  const setTop = <K extends keyof Appearance>(key: K, v: Appearance[K]) => onChange({ ...value, [key]: v });

  const tabs = [
    ["look", "Face & Body"],
    ["outfit", "Outfit & Shoes"],
    ["voice", "Voice"],
    ["effects", "✦ Effects"],
    ["advanced", "Advanced"],
  ] as const;

  return (
    <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
      <div className="space-y-3">
        <AvatarPreview appearance={value} label={characterName || "Unnamed character"} className="aspect-[3/4] shadow-glow" />
        <div className="glass p-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-violet-300">Live preview</p>
          <p className="mt-1 text-xs text-slate-400">
            Every choice updates the same appearance record used by the avatar and the character sheet — one look, everywhere.
          </p>
        </div>
      </div>

      <div className="glass p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap gap-2">
          {tabs.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                tab === id
                  ? "border-fuchsia-500/60 bg-gradient-to-r from-violet-600/40 to-fuchsia-600/30 text-white shadow-glow"
                  : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "look" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Face shape">
              <Select value={value.face.shape} options={FACE_SHAPES} onChange={(v) => set("face", { shape: v })} />
            </Field>
            <Field label="Eye color">
              <Select value={value.face.eye_color} options={EYE_COLORS} onChange={(v) => set("face", { eye_color: v })} />
            </Field>
            <Field label="Facial hair">
              <Select value={value.face.facial_hair} options={FACIAL_HAIR} onChange={(v) => set("face", { facial_hair: v })} />
            </Field>
            <Field label="Build">
              <Select value={value.body.build} options={BUILDS} onChange={(v) => set("body", { build: v })} />
            </Field>
            <div className="sm:col-span-2">
              <span className="label">Skin tone</span>
              <div className="flex flex-wrap gap-2">
                {SKIN_TONES.map((t) => (
                  <button
                    key={t.name}
                    type="button"
                    onClick={() => { set("skin", { tone: t.name, tone_hex: t.hex }); set("colors", { skin: t.hex }); }}
                    className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                      value.skin.tone === t.name ? "border-white bg-white/15 text-white shadow-glow" : "border-white/15 bg-white/5 text-slate-300 hover:bg-white/10"
                    }`}
                  >
                    <span className="h-4 w-4 rounded-full border border-white/30" style={{ backgroundColor: t.hex }} />
                    {titleCase(t.name)}
                  </button>
                ))}
              </div>
            </div>
            <Field label="Hairstyle">
              <Select value={value.hair.style} options={HAIRSTYLES} onChange={(v) => set("hair", { style: v, length: v.includes("long") || v.includes("wavy") ? "long" : v === "bald" ? "none" : "short" })} />
            </Field>
            <div>
              <span className="label">Hair color</span>
              <div className="flex flex-wrap gap-2">
                {HAIR_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`hair color ${c}`}
                    onClick={() => { set("hair", { color: c }); set("colors", { hair: c }); }}
                    className={`h-8 w-8 rounded-full border-2 ${value.hair.color.toLowerCase() === c.toLowerCase() ? "scale-110 border-white shadow-glow" : "border-white/20"}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            <div className="sm:col-span-2">
              <span className="label">Primary color</span>
              <Swatches value={value.colors.primary} onChange={(v) => set("colors", { primary: v })} />
            </div>
            <div className="sm:col-span-2">
              <span className="label">Accent glow color</span>
              <Swatches value={value.colors.accent} onChange={(v) => set("colors", { accent: v })} />
            </div>
          </div>
        )}

        {tab === "outfit" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Top">
              <Select value={value.outfit.top} options={OUTFIT_TOPS} onChange={(v) => set("outfit", { top: v })} />
            </Field>
            <Field label="Bottom">
              <Select value={value.outfit.bottom} options={OUTFIT_BOTTOMS} onChange={(v) => set("outfit", { bottom: v })} />
            </Field>
            <Field label="Outerwear">
              <Select value={value.outfit.outerwear} options={OUTFIT_OUTERWEAR} onChange={(v) => set("outfit", { outerwear: v })} />
            </Field>
            <Field label="Material">
              <Select value={value.outfit.material} options={OUTFIT_MATERIALS} onChange={(v) => set("outfit", { material: v })} />
            </Field>
            <Field label="Shoes">
              <Select value={value.shoes.style} options={SHOE_STYLES} onChange={(v) => set("shoes", { style: v })} />
            </Field>
            <div>
              <span className="label">Outfit color</span>
              <Swatches value={value.colors.outfit} onChange={(v) => { set("colors", { outfit: v }); set("outfit", { color: v }); }} />
            </div>
            <div className="sm:col-span-2">
              <span className="label">Accessories</span>
              <div className="flex flex-wrap gap-2">
                {ACCESSORY_OPTIONS.map((acc) => {
                  const on = value.accessories.includes(acc);
                  return (
                    <button
                      key={acc}
                      type="button"
                      onClick={() =>
                        setTop("accessories", on ? value.accessories.filter((a) => a !== acc) : [...value.accessories, acc])
                      }
                      className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                        on ? "border-cyan-400/60 bg-cyan-400/15 text-cyan-100 shadow-glow" : "border-white/15 bg-white/5 text-slate-300 hover:bg-white/10"
                      }`}
                    >
                      {on ? "✓ " : ""}{titleCase(acc)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === "voice" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <span className="label">Pick a voice</span>
              <div className="grid gap-2 sm:grid-cols-2">
                {VOICE_PRESETS.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => set("voice", { preset: v.id })}
                    className={`rounded-xl border p-3 text-left transition-[border-color,background-color] ${
                      value.voice.preset === v.id ? "border-fuchsia-500/60 bg-fuchsia-500/10 shadow-glow" : "border-white/10 bg-white/5 hover:bg-white/10"
                    }`}
                  >
                    <p className="text-sm font-semibold text-white">🎙️ {v.name}</p>
                    <p className="mt-0.5 text-xs text-slate-400">{v.note}</p>
                  </button>
                ))}
              </div>
            </div>
            <Field label="Pitch">
              <Select value={value.voice.pitch} options={["low", "medium", "high"]} onChange={(v) => set("voice", { pitch: v })} />
            </Field>
            <Field label="Speed">
              <Select value={value.voice.speed} options={["slow", "normal", "fast"]} onChange={(v) => set("voice", { speed: v })} />
            </Field>
            <div className="sm:col-span-2 rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <p className="text-sm font-semibold text-white">Clone your own voice</p>
              {canCloneVoice ? (
                <>
                  <p className="mt-1 text-xs text-slate-400">
                    Voice cloning is not connected yet — it activates when a cloning lane is connected — no audio is uploaded or cloned in this build.
                  </p>
                  <label className="mt-3 flex items-center gap-2 text-sm text-slate-200">
                    <input
                      type="checkbox"
                      checked={value.voice.clone_requested}
                      onChange={(e) => set("voice", { clone_requested: e.target.checked })}
                      className="h-4 w-4 accent-fuchsia-500"
                    />
                    Request voice clone (queued — activates when the cloud voice lane is connected)
                  </label>
                </>
              ) : (
                <p className="mt-1 text-xs text-slate-400">
                  Voice cloning needs the Creator plan ($10/mo) or the 7-day free trial. Pick a preset voice for now — the server also enforces this.
                </p>
              )}
            </div>
          </div>
        )}

        {tab === "effects" && (
          <div className="space-y-4">
            <p className="text-xs text-slate-400">
              Every character gets a signature effect like the wizard&apos;s arcane magic — aura, particles and glow that follow them on cards, sheets and the gallery.{" "}
              <span className="text-violet-300">Suggested for this character: {effectById(suggestedEffect).name}.</span>{" "}
              Starter includes 5 effects; the full library of 14 needs Creator ($10/mo) or the free trial.
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {effectsList.map((fx) => {
                const selected = currentEffect.id === fx.id;
                const locked = fx.available === false;
                return (
                  <button
                    key={fx.id}
                    type="button"
                    disabled={locked}
                    onClick={() => setTop("effect", { id: fx.id, intensity: currentIntensity })}
                    className={`relative rounded-xl border p-3 text-left transition-[border-color,background-color] ${
                      selected
                        ? "border-fuchsia-500/60 bg-fuchsia-500/10 shadow-glow"
                        : locked
                          ? "cursor-not-allowed border-white/5 bg-white/[0.02] opacity-55"
                          : "border-white/10 bg-white/5 hover:bg-white/10"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="flex gap-1">
                        {[fx.colors.aura, fx.colors.primary, fx.colors.secondary].map((c) => (
                          <span key={c} className="h-3.5 w-3.5 rounded-full border border-white/30" style={{ backgroundColor: c }} />
                        ))}
                      </span>
                      <span className="text-sm font-semibold text-white">✦ {fx.name}</span>
                      {fx.id === suggestedEffect && (
                        <span className="rounded-full bg-violet-500/25 px-2 py-0.5 text-[10px] font-semibold text-violet-200">Suggested</span>
                      )}
                      {fx.tier === "creator" && (
                        <span className="ml-auto rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                          {locked ? "🔒 Creator" : "Creator"}
                        </span>
                      )}
                    </span>
                    <span className="mt-1 block text-xs leading-relaxed text-slate-400">{fx.description}</span>
                  </button>
                );
              })}
            </div>
            <div>
              <span className="label">Effect intensity — {Math.round(currentIntensity * 100)}%</span>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={currentIntensity}
                onChange={(e) => setTop("effect", { id: currentEffect.id, intensity: Number(e.target.value) })}
                className="w-full accent-fuchsia-500"
                aria-label="Effect intensity"
              />
              <p className="mt-1 text-xs text-slate-500">The preview updates live — the same effect renders on the character sheet and gallery.</p>
            </div>
          </div>
        )}

        {tab === "advanced" && (
          <div className="space-y-4">
            {canUseAdvanced ? (
              <>
                <label className="flex items-center gap-2 text-sm text-slate-200">
                  <input
                    type="checkbox"
                    checked={value.advanced.rigging}
                    onChange={(e) => set("advanced", { rigging: e.target.checked })}
                    className="h-4 w-4 accent-fuchsia-500"
                  />
                  Full-body + face rig (Creator)
                </label>
                <div>
                  <span className="label">Animation clips</span>
                  <div className="flex flex-wrap gap-2">
                    {["idle", "walk", "wave", "point", "bow"].map((clip) => {
                      const on = value.advanced.animation_clips.includes(clip);
                      return (
                        <button
                          key={clip}
                          type="button"
                          onClick={() =>
                            set("advanced", { animation_clips: on ? value.advanced.animation_clips.filter((c) => c !== clip) : [...value.advanced.animation_clips, clip] })
                          }
                          className={`rounded-full border px-3 py-1.5 text-xs font-medium ${on ? "border-violet-400/60 bg-violet-500/15 text-violet-100" : "border-white/15 bg-white/5 text-slate-300"}`}
                        >
                          {titleCase(clip)}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-xs text-slate-400">Rigging/animation metadata is stored on the character; the 3D rig pipeline itself is a stub in this build.</p>
                </div>
              </>
            ) : (
              <p className="text-sm text-slate-300">
                Advanced customization — rigging and animation clips — needs the Creator plan ($10/mo) or the 7-day free trial. Basic customization (face, body, skin, hair, outfit, shoes, colors, accessories, preset voices) is included on Starter.
              </p>
            )}
            <div>
              <span className="label">Render style preset</span>
              <div className="flex flex-wrap gap-2">
                {["cinematic-realistic", "stylized-cartoon"].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setTop("style", s)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium ${value.style === s ? "border-fuchsia-500/60 bg-fuchsia-500/15 text-white shadow-glow" : "border-white/15 bg-white/5 text-slate-300"}`}
                  >
                    {s === "cinematic-realistic" ? "Cinematic Realistic" : "Stylized Cartoon"}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-slate-400">
                Cinematic Realistic for generated characters and sheets — and the look of Gody, the Magic of AI Multiverse wizard assistant. Stylized Cartoon is for mascot/sticker art.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export { defaultAppearance };
