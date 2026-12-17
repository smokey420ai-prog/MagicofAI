"use client";

import type { Appearance } from "@/lib/characters";
import { effectById } from "@/lib/characters";
import CharacterEffect from "./CharacterEffect";

/**
 * Live SVG preview of a character, driven entirely by `appearance` —
 * the same JSON that drives the forge, the avatar and the sheet, so the
 * character renders consistently everywhere. Galaxy-styled: nebula
 * gradient backdrop, violet/cyan glow. This is a stylised preview,
 * labelled as such; real renders come from the image gateway once a
 * provider key exists.
 */
export default function AvatarPreview({
  appearance,
  label,
  className = "",
}: {
  appearance: Appearance | null;
  label?: string;
  className?: string;
}) {
  const a = appearance;
  const skin = a?.colors.skin ?? a?.skin.tone_hex ?? "#C68E5E";
  const hair = a?.colors.hair ?? a?.hair.color ?? "#2B1B12";
  const outfit = a?.colors.outfit ?? a?.outfit.color ?? "#1F1B2E";
  const accent = a?.colors.accent ?? "#8B5CF6";
  const pants = "#171728";
  const shoes = a?.shoes.color ?? "#1A1512";
  const longHair = (a?.hair.length ?? "long") !== "short";
  const beard = (a?.face.facial_hair ?? "none") !== "none";
  const uid = `pv-${(label ?? "x").replace(/[^a-z0-9]/gi, "")}`;
  const effectId = a?.effect?.id ?? "cosmic";
  const effectIntensity = a?.effect?.intensity ?? 0.7;

  return (
    <div className={`relative overflow-hidden rounded-2xl border border-white/10 ${className}`}>
      <svg viewBox="0 0 300 380" className="h-full w-full" role="img" aria-label={label ?? "Character preview"}>
        <defs>
          <radialGradient id={`${uid}-bg`} cx="50%" cy="18%">
            <stop offset="0%" stopColor={accent} stopOpacity="0.5" />
            <stop offset="55%" stopColor="#171728" />
            <stop offset="100%" stopColor="#05060f" />
          </radialGradient>
        </defs>
        <rect width="300" height="380" fill={`url(#${uid}-bg)`} />
        <g fill="#fff" opacity="0.8">
          <circle cx="48" cy="60" r="1.6" /><circle cx="250" cy="42" r="2" /><circle cx="272" cy="150" r="1.4" />
          <circle cx="30" cy="180" r="1.8" /><circle cx="230" cy="220" r="1.4" /><circle cx="80" cy="300" r="1.5" />
        </g>
        {/* figure */}
        <g>
          <ellipse cx="150" cy="352" rx="64" ry="10" fill="#000" opacity="0.45" />
          {/* legs */}
          <path d="M132 236 L124 330 L146 330 L150 240 Z" fill={pants} />
          <path d="M168 236 L176 330 L154 330 L150 240 Z" fill={pants} />
          {/* shoes */}
          <rect x="118" y="328" width="30" height="16" rx="5" fill={shoes} />
          <rect x="152" y="328" width="30" height="16" rx="5" fill={shoes} />
          {/* torso / outfit */}
          <path d="M116 152 Q150 138 184 152 L198 244 Q198 272 184 272 L116 272 Q102 272 102 244 Z" fill={outfit} />
          <path d="M116 152 Q150 138 184 152 L184 168 Q150 156 116 168 Z" fill={accent} opacity="0.35" />
          {/* arms */}
          <path d="M116 160 Q96 210 104 258" stroke={outfit} strokeWidth="20" strokeLinecap="round" fill="none" />
          <path d="M184 160 Q204 210 196 258" stroke={outfit} strokeWidth="20" strokeLinecap="round" fill="none" />
          <circle cx="104" cy="262" r="9" fill={skin} />
          <circle cx="196" cy="262" r="9" fill={skin} />
          {/* head */}
          <circle cx="150" cy="112" r="36" fill={skin} />
          {/* hair */}
          {longHair ? (
            <path d="M114 112 Q150 58 186 112 L186 148 Q176 118 150 116 Q124 118 114 148 Z" fill={hair} />
          ) : (
            <path d="M114 112 Q150 62 186 112 Q186 92 150 84 Q114 92 114 112 Z" fill={hair} />
          )}
          {/* beard */}
          {beard && <path d="M122 128 Q150 168 178 128 Q178 152 150 156 Q122 152 122 128 Z" fill={hair} opacity="0.9" />}
          {/* eyes */}
          <circle cx="137" cy="112" r="4" fill="#1a1a1a" />
          <circle cx="163" cy="112" r="4" fill="#1a1a1a" />
          <path d="M143 134 Q150 139 157 134" stroke="#7c2d12" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        </g>
        {/* glow rim */}
        <rect x="1" y="1" width="298" height="378" rx="14" fill="none" stroke={accent} strokeOpacity="0.5" strokeWidth="2" />
      </svg>
      <CharacterEffect effectId={effectId} intensity={effectIntensity} />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-3 pb-2 pt-6">
        <p className="truncate text-sm font-semibold text-white">{label ?? "Preview"}</p>
        <p className="text-[11px] text-slate-300">
          {a?.outfit.outerwear ?? "cloak"} · {a?.hair.style ?? ""} · {a?.shoes.style ?? ""} · voice: {a?.voice.preset ?? ""} · ✦ {effectById(effectId).name}
        </p>
        <p className="text-[10px] text-violet-300">Stylised preview — real renders need an image provider key</p>
      </div>
    </div>
  );
}
