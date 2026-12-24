"use client";
/* SpeciesPortrait (v36, Dec 24, 2026). Detailed original SVG
 * portrait rendered from a citizen's species anatomy: body plan
 * (biped/quadruped/serpentine/floating/mech/blob), wings, horns,
 * antlers, ears, antennae, third eye, fangs, beak, snout, mane,
 * feathers, scales, fur, crystal, robot panels, ghost translucency,
 * mushroom cap, slime form, halo, fins, gills, crest, spikes,
 * shell, claws, hooves, markings and glow. Mixed-ancestry citizens
 * blend both families' features and palettes. Resolution-
 * independent SVG (sharp at any size; 2160p poster export lives in
 * the planet hero HD tools). CPU-only, no external assets, no
 * lookalikes. Decorative preview; talking/quests follow credit
 * rules shown first, success-only, owner free. */
import { useMemo } from "react";
import type { CitizenSpecies } from "@/lib/speciesV36";

export default function SpeciesPortrait({
  citizen, name, size = 104,
}: {
  citizen: CitizenSpecies; name: string; size?: number;
}) {
  const c = citizen;
  const f = useMemo(() => new Set(c.features), [c.features]);
  const skin = `hsl(${c.hue} 68% 70%)`;
  const deep = `hsl(${c.hue} 60% 34%)`;
  const accent = `hsl(${c.accentHue} 90% 62%)`;
  const cloth = `hsl(${(c.hue + 160) % 360} 72% 46%)`;
  const uid = `sp-${c.fingerprint}`;
  const ghost = f.has("ghost");
  const robot = f.has("robot") || c.family.body === "mech";
  const threeEyes = c.eyes.includes("three");
  const oneEye = c.eyes.includes("one great");
  const label = `${name}: ${c.label}, ${c.family.kind}. ${c.anatomy}. ` +
    `Wearing ${c.outfit}, carrying ${c.accessory}, ${c.effect} signature effect. ` +
    `Portrait fingerprint ${c.fingerprint}.`;
  const eyeY = 52;
  const eyes = oneEye ? [60] : threeEyes ? [46, 74, 60] : [48, 72];

  return (
    <figure className="inline-flex flex-col items-center gap-1 text-center">
      <svg width={size} height={size} viewBox="0 0 120 120" role="img"
        aria-label={label} className="shrink-0">
        <defs>
          <radialGradient id={uid} cx="38%" cy="26%" r="88%">
            <stop offset="0%" stopColor={`hsl(${c.accentHue} 95% 86%)`} />
            <stop offset="55%" stopColor={cloth} />
            <stop offset="100%" stopColor={deep} />
          </radialGradient>
        </defs>
        <circle cx="60" cy="60" r="56" fill={`url(#${uid})`} opacity="0.3" />
        <circle cx="60" cy="60" r="56" fill="none" stroke={accent}
          strokeWidth="2" strokeDasharray="4 6" opacity="0.75" />
        <g opacity={ghost ? 0.72 : 1}>
          {/* wings behind body */}
          {f.has("wings") && (<>
            <path d="M34 62 Q6 34 12 16 Q30 30 40 48 Z" fill={accent} opacity="0.75" />
            <path d="M86 62 Q114 34 108 16 Q90 30 80 48 Z" fill={accent} opacity="0.75" />
          </>)}
          {f.has("wings-bat") && (<>
            <path d="M36 64 L8 40 L20 52 L10 62 L30 72 Z" fill={deep} opacity="0.9" />
            <path d="M84 64 L112 40 L100 52 L110 62 L90 72 Z" fill={deep} opacity="0.9" />
          </>)}
          {/* tail / tail fin */}
          {f.has("tail") && (
            <path d="M86 96 Q112 92 108 70" fill="none" stroke={deep}
              strokeWidth="7" strokeLinecap="round" />
          )}
          {f.has("tail-fin") && (<>
            <path d="M60 78 Q44 100 30 108 Q52 112 60 102 Q68 112 90 108 Q76 100 60 78Z"
              fill={accent} opacity="0.9" />
          </>)}
          {f.has("fins") && (<>
            <path d="M30 74 Q12 80 16 94 Q28 92 34 84Z" fill={accent} opacity="0.8" />
            <path d="M90 74 Q108 80 104 94 Q92 92 86 84Z" fill={accent} opacity="0.8" />
          </>)}
          {/* body by plan */}
          {c.family.body === "blob" || f.has("slime") ? (
            <path d="M28 104 Q24 58 60 52 Q96 58 92 104 Q76 112 60 108 Q44 112 28 104Z"
              fill={skin} stroke={deep} strokeWidth="2" opacity="0.92" />
          ) : c.family.body === "quadruped" ? (<>
            <ellipse cx="60" cy="92" rx="38" ry="20" fill={cloth}
              stroke="rgba(5,5,20,0.5)" strokeWidth="2" />
            {[36, 52, 70, 84].map((x) => (
              <rect key={x} x={x} y="104" width="7" height="12" rx="3" fill={deep} />
            ))}
          </>) : c.family.body === "serpentine" ? (
            <path d="M42 66 Q60 58 78 66 L84 96 Q60 108 36 96Z" fill={cloth}
              stroke="rgba(5,5,20,0.5)" strokeWidth="2" />
          ) : c.family.body === "floating" ? (
            <path d="M40 62 Q60 54 80 62 L88 104 Q74 96 66 106 Q58 96 50 106 Q42 96 32 104Z"
              fill={cloth} stroke="rgba(5,5,20,0.5)" strokeWidth="2" opacity={ghost ? 0.8 : 1} />
          ) : (
            <ellipse cx="60" cy="94" rx="30" ry="26" fill={cloth}
              stroke="rgba(5,5,20,0.5)" strokeWidth="2" />
          )}
          {/* outfit sash + markings */}
          <path d="M38 82 L82 100 L80 108 L40 92Z" fill={accent} opacity="0.85" />
          {f.has("scales") && [78, 88, 98].map((y) => (
            <path key={y} d={`M36 ${y} Q48 ${y + 7} 60 ${y} Q72 ${y + 7} 84 ${y}`}
              fill="none" stroke={skin} strokeWidth="2.4" opacity="0.8" />
          ))}
          {f.has("fur") && [40, 52, 64, 76].map((x) => (
            <path key={x} d={`M${x} 80 l3 12 M${x + 5} 80 l-2 12`} stroke={deep}
              strokeWidth="2" opacity="0.55" />
          ))}
          {f.has("feathers") && [44, 60, 76].map((x) => (
            <ellipse key={x} cx={x} cy="90" rx="7" ry="13" fill={accent} opacity="0.55" />
          ))}
          {f.has("shell") && (
            <path d="M34 88 Q60 66 86 88 Q60 100 34 88Z" fill={deep} opacity="0.85" />
          )}
          {f.has("crystal") && (<>
            <polygon points="60,58 68,76 60,88 52,76" fill={accent} opacity="0.95" />
            <polygon points="38,70 44,82 36,88" fill={skin} opacity="0.9" />
            <polygon points="82,70 76,82 84,88" fill={skin} opacity="0.9" />
          </>)}
          {/* head */}
          {robot ? (
            <rect x="34" y="26" width="52" height="44" rx="13" fill={skin}
              stroke={deep} strokeWidth="2.5" />
          ) : c.family.body !== "blob" && !f.has("slime") ? (
            <circle cx="60" cy="50" r="24" fill={skin}
              stroke="rgba(5,5,20,0.45)" strokeWidth="2" />
          ) : null}
          {/* ears / horns / antennae / caps */}
          {f.has("ears-long") && (<>
            <path d="M42 36 Q30 6 40 4 Q48 18 48 34Z" fill={skin} stroke={deep} />
            <path d="M78 36 Q90 6 80 4 Q72 18 72 34Z" fill={skin} stroke={deep} />
          </>)}
          {f.has("ears-pointy") && (<>
            <polygon points="38,42 24,26 44,30" fill={skin} stroke={deep} />
            <polygon points="82,42 96,26 76,30" fill={skin} stroke={deep} />
          </>)}
          {f.has("ears-round") && !robot && (<>
            <circle cx="37" cy="38" r="8" fill={skin} stroke={deep} />
            <circle cx="83" cy="38" r="8" fill={skin} stroke={deep} />
          </>)}
          {f.has("horns") && (<>
            <path d="M42 32 Q30 12 40 6 Q46 20 48 30Z" fill={accent} stroke={deep} />
            <path d="M78 32 Q90 12 80 6 Q74 20 72 30Z" fill={accent} stroke={deep} />
          </>)}
          {f.has("antennae") && (<>
            <path d="M50 28 Q42 12 34 10" fill="none" stroke={deep} strokeWidth="2.6" />
            <path d="M70 28 Q78 12 86 10" fill="none" stroke={deep} strokeWidth="2.6" />
            <circle cx="33" cy="10" r="4.5" fill={accent} />
            <circle cx="87" cy="10" r="4.5" fill={accent} />
          </>)}
          {f.has("mushroom") && (<>
            <path d="M28 40 Q60 4 92 40 Q60 50 28 40Z" fill={accent} stroke={deep} strokeWidth="2" />
            {[44, 60, 76].map((x) => (
              <circle key={x} cx={x} cy={x === 60 ? 24 : 32} r="4.5" fill="#fff7e6" opacity="0.95" />
            ))}
          </>)}
          {f.has("crest") && (
            <path d="M48 30 Q60 8 72 30 Q66 20 60 30 Q54 20 48 30Z" fill={accent} />
          )}
          {f.has("spikes") && [44, 60, 76].map((x) => (
            <polygon key={x} points={`${x - 6},30 ${x},12 ${x + 6},30`}
              fill={deep} opacity="0.9" />
          ))}
          {f.has("mane") && (
            <path d="M36 52 Q30 22 60 24 Q90 22 84 52 Q88 72 76 66 Q84 44 60 40 Q36 44 44 66 Q32 72 36 52Z"
              fill={deep} opacity="0.9" />
          )}
          {f.has("halo") && (
            <ellipse cx="60" cy="16" rx="17" ry="5" fill="none"
              stroke="#ffe9a8" strokeWidth="3.4" opacity="0.95" />
          )}
          {/* face */}
          {eyes.map((x, i) => (
            <g key={i}>
              <circle cx={x} cy={i === 2 ? eyeY - 14 : eyeY}
                r={oneEye ? 8 : i === 2 ? 5 : 6.4} fill="#fff" />
              <circle cx={x} cy={i === 2 ? eyeY - 14 : eyeY}
                r={oneEye ? 4.4 : 3.4}
                fill={f.has("glow-eyes") ? accent : "#1c1430"} />
              <circle cx={x + 1.6} cy={(i === 2 ? eyeY - 14 : eyeY) - 1.6}
                r="1.3" fill="#fff" />
            </g>
          ))}
          {f.has("beak") ? (
            <polygon points="52,60 68,60 60,72" fill="#f59e0b" stroke={deep} />
          ) : f.has("snout") ? (<>
            <ellipse cx="60" cy="64" rx="13" ry="9" fill={skin} stroke={deep} />
            <circle cx="60" cy="60" r="3.4" fill={deep} />
            <path d="M50 68 Q60 74 70 68" fill="none" stroke={deep} strokeWidth="2.4" />
          </>) : (
            <path d="M50 64 Q60 71 70 64" fill="none" stroke={deep}
              strokeWidth="2.6" strokeLinecap="round" />
          )}
          {f.has("fangs") && (<>
            <polygon points="52,66 56,66 54,73" fill="#fff" />
            <polygon points="64,66 68,66 66,73" fill="#fff" />
          </>)}
          {f.has("gills") && [0, 1, 2].map((i) => (
            <path key={i} d={`M38 ${56 + i * 6} q6 3 0 7 M82 ${56 + i * 6} q-6 3 0 7`}
              fill="none" stroke={deep} strokeWidth="2" opacity="0.7" />
          ))}
          <circle cx="44" cy="60" r="4" fill={accent} opacity="0.45" />
          <circle cx="76" cy="60" r="4" fill={accent} opacity="0.45" />
          {/* claws / hooves */}
          {f.has("claws") && [34, 86].map((x) => (
            <path key={x} d={`M${x} 96 l-5 8 M${x + 6} 98 l-3 8`} stroke="#fff7e6"
              strokeWidth="2.6" strokeLinecap="round" />
          ))}
          {f.has("hooves") && [42, 72].map((x) => (
            <rect key={x} x={x} y="108" width="10" height="7" rx="2" fill={deep} />
          ))}
        </g>
        <text x="102" y="24" fontSize="15" textAnchor="middle" aria-hidden>
          {c.family.icon}
        </text>
      </svg>
      <figcaption className="max-w-[150px] text-[10px] leading-tight text-slate-400">
        {c.label} · fingerprint {c.fingerprint}
      </figcaption>
    </figure>
  );
}
