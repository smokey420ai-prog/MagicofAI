"use client";
/* Epic fine detail + Living Faces showcase (Dec 23, 2026, James:
 * facial expressions/features, blink + breathe idle, talking facial
 * movement for every character/citizen; really fine detail and depth
 * on everything incl. spaceships; make it epic looking).
 *
 * Original generated detail (seeded) + handcrafted flagships,
 * honestly labelled. CPU SVG/CSS, LOD near/mid/far, reduced-motion
 * respected, expression labelled in words, no lookalikes/assets.
 * Ambient faces/detail preview free; talking/actions keep shown
 * credit costs elsewhere (owner free). */
import { useMemo, useState } from "react";
import Card from "@/components/Card";
import LivingFace from "@/components/LivingFace";
import { Expression } from "@/lib/livingFace";
import {
  characterFineDetail, planetFineDetail, shipFineDetail,
} from "@/lib/epicDetail";

const FACES: { seed: string; name: string; role: string }[] = [
  { seed: "avatar:stage", name: "Your Avatar", role: "you" },
  { seed: "companion:stage", name: "Companion", role: "loyal friend" },
  { seed: "keeper:luma", name: "Keeper Luma", role: "Moon clue keeper" },
  { seed: "citizen:cartoon", name: "Cartoon Citizen", role: "TV Cartoon planet" },
  { seed: "citizen:horror", name: "Horror Citizen", role: "Horror planet" },
  { seed: "gody:wizard", name: "Your avatar assistant", role: "wizard guide (stylized face layer)" },
  { seed: "sovereign:owner", name: "Sovereign", role: "owner assistant" },
  { seed: "robot:crew", name: "Robot Crew", role: "ship AI face screen" },
];
const EXPRESSIONS: Expression[] = [
  "neutral", "happy", "excited", "curious", "thoughtful", "surprised",
  "worried", "sad", "determined", "playful", "proud", "embarrassed",
  "scared", "angry", "sleepy", "laughing",
];

function ShipArt({ seed }: { seed: string }) {
  const s = useMemo(() => shipFineDetail(seed), [seed]);
  const hull = `hsl(${s.colors.hull} 65% 52%)`;
  const accent = `hsl(${s.colors.accent} 85% 62%)`;
  const glow = `hsl(${s.colors.glow} 95% 72%)`;
  return (
    <div>
      <svg viewBox="0 0 520 220" className="w-full" role="img"
        aria-label={`${s.name}, registry ${s.registry}: ${s.hull}, ${s.panels}, ${s.wings}, ${s.engines}, ${s.trail}. Original spaceship design.`}>
        <defs>
          <linearGradient id="ship-hull" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accent} />
            <stop offset="55%" stopColor={hull} />
            <stop offset="100%" stopColor={`hsl(${s.colors.hull} 60% 30%)`} />
          </linearGradient>
          <radialGradient id="ship-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={glow} stopOpacity="0.95" />
            <stop offset="100%" stopColor={glow} stopOpacity="0" />
          </radialGradient>
        </defs>
        {Array.from({ length: 40 }).map((_, i) => (
          <circle key={i} cx={(i * 137) % 520} cy={(i * 89) % 200 + 8}
            r={i % 5 === 0 ? 1.8 : 1} fill="#fff" opacity={0.35 + (i % 4) * 0.15} />
        ))}
        {/* engine trail */}
        <path d="M118 118 Q 40 104 6 122 Q 44 138 118 130 Z" fill="url(#ship-glow)" />
        {/* wings / sails */}
        <path d="M250 96 Q 190 18 118 30 Q 196 66 226 108 Z" fill={accent} opacity="0.85" />
        <path d="M262 132 Q 204 196 132 190 Q 204 156 232 124 Z" fill={accent} opacity="0.7" />
        {/* ring */}
        <ellipse cx="300" cy="116" rx="86" ry="30" fill="none"
          stroke={glow} strokeWidth="5" opacity="0.8" />
        {/* hull with panel seams */}
        <path d="M118 116 Q 170 74 300 70 Q 430 74 486 110 Q 496 118 486 126 Q 420 162 292 162 Q 168 158 118 128 Q 106 122 118 116 Z"
          fill="url(#ship-hull)" stroke={`hsl(${s.colors.hull} 70% 26%)`} strokeWidth="2" />
        {[180, 240, 310, 380].map((x) => (
          <path key={x} d={`M${x} 76 Q ${x + 14} 116 ${x} 156`} fill="none"
            stroke="rgba(255,255,255,0.35)" strokeWidth="1.6" />
        ))}
        <path d="M140 100 Q 300 84 462 104" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="1.6" />
        <path d="M140 134 Q 300 150 462 128" fill="none" stroke="rgba(0,0,0,0.25)" strokeWidth="1.6" />
        {/* rivets */}
        {Array.from({ length: 18 }).map((_, i) => (
          <circle key={i} cx={160 + i * 17} cy={i % 2 ? 92 : 142} r="1.7"
            fill="rgba(255,255,255,0.75)" />
        ))}
        {/* cockpit dome + bridge windows */}
        <path d="M330 78 Q 372 34 420 72 Q 376 88 330 78 Z" fill="#bae6fd" opacity="0.92" />
        <path d="M344 72 Q 374 46 406 68" fill="none" stroke="#fff" strokeWidth="3" opacity="0.8" />
        {Array.from({ length: 9 }).map((_, i) => (
          <rect key={i} x={196 + i * 26} y="110" width="13" height="9" rx="3"
            fill={i % 3 ? "#fde68a" : glow} opacity="0.95" />
        ))}
        {/* engines */}
        {[96, 140].map((y) => (
          <g key={y}>
            <ellipse cx="122" cy={y} rx="16" ry="11" fill="#1f2937" />
            <ellipse cx="116" cy={y} rx="9" ry="6" fill={glow} />
          </g>
        ))}
        {/* emblem + name */}
        <text x="300" y="106" textAnchor="middle" fontSize="17" aria-hidden>🌙</text>
        <text x="300" y="196" textAnchor="middle" fontSize="15" fontWeight="700" fill="#fff">
          {s.name} · {s.registry}
        </text>
      </svg>
      <ul className="mt-2 grid gap-1 text-sm text-slate-300 sm:grid-cols-2">
        <li><b className="text-white">Hull:</b> {s.hull}</li>
        <li><b className="text-white">Panels:</b> {s.panels}</li>
        <li><b className="text-white">Cockpit:</b> {s.cockpit}</li>
        <li><b className="text-white">Wings:</b> {s.wings}</li>
        <li><b className="text-white">Engines:</b> {s.engines} · {s.trail}</li>
        <li><b className="text-white">Materials:</b> {s.materials}</li>
      </ul>
      <details className="mt-2 text-sm text-slate-300">
        <summary className="min-h-[44px] cursor-pointer font-semibold text-white">
          Interior rooms &amp; states
        </summary>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          {s.interior.map((room) => <li key={room}>{room}</li>)}
          <li>{s.states}</li>
        </ul>
      </details>
    </div>
  );
}

export default function EpicDetailShowcase() {
  const [expression, setExpression] = useState<Expression>("happy");
  const [talking, setTalking] = useState("");
  const [reduced, setReduced] = useState(false);
  const planet = useMemo(() => planetFineDetail("planet:epic-sample"), []);
  const character = useMemo(() => characterFineDetail("avatar:stage"), []);
  const line = "Every planet tells a little story, and every face tells it with you — blink, breathe, smile, speak!";

  return (
    <div className="space-y-6">
      <Card title="😊 Living Faces — expressions, talking movement, blink & breathe"
        sub="Avatar, companion, characters, citizens, your avatar assistant, Sovereign, and robot face screens share this system. Faces match personality and feelings, move while talking, and stay alive idle. Ambient face life is free; talking/actions keep shown credit costs, owner free.">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Choose an expression">
          {EXPRESSIONS.map((e) => (
            <button key={e} onClick={() => setExpression(e)}
              aria-pressed={expression === e}
              className={`min-h-[44px] rounded-lg px-3 py-1.5 text-sm capitalize text-white ${expression === e ? "bg-violet-600" : "bg-white/10"}`}>
              {e}
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-4">
          {FACES.map((f) => (
            <div key={f.seed} className="text-center">
              <LivingFace seed={f.seed} name={f.name} expression={expression}
                talkingText={talking} size={92} reducedMotion={reduced} showLabel />
              <div className="text-[11px] text-slate-400">{f.role}</div>
            </div>
          ))}
          <div className="text-center">
            <LivingFace seed="citizen:far" name="Far citizen" expression={expression}
              size={64} lod="silhouette" reducedMotion={reduced} showLabel />
            <div className="text-[11px] text-slate-400">far crowd LOD</div>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button className="btn-primary min-h-[44px]"
            onClick={() => { setTalking(""); requestAnimationFrame(() => setTalking(line)); }}>
            🗣️ Preview talking faces
          </button>
          <label className="flex min-h-[44px] items-center gap-2 text-sm text-slate-200">
            <input type="checkbox" checked={reduced}
              onChange={(e) => setReduced(e.target.checked)} />
            Reduced motion (freeze idle animation)
          </label>
        </div>
        {talking && <p role="status" className="mt-2 text-sm text-violet-100">“{line}”</p>}
        <p className="mt-3 text-xs leading-relaxed text-slate-400">
          Distinct features per identity — eyes, brows, nose, jaw, cheeks, hair,
          markings, accessories — consistent between portrait and in-scene avatar.
          Expressions blend smoothly and react to personality, mood, story context,
          dialogue sentiment, movement, and how you act in conversation. No camera or
          biometric emotion inference. Near faces animate fully, mid crowds simplify
          to blink/breath/expression, far crowds are silhouettes — faces wake when you
          meet them; a billion citizens are never claimed simultaneously animated.
          Your avatar outfit detail: {character.outfitLayers}; {character.fabric};
          emblem {character.emblem}; {character.accessories}; prop {character.prop};
          posture {character.posture}; gesture {character.gesture};
          signature effect {character.effect}.
        </p>
      </Card>

      <Card title="🚀 Epic Spaceship Fine Detail"
        sub="Hull panels, seams, rivets, windows, cockpit, wings, engines, trails, emblem, name and registry — original designs, no franchise silhouettes. Cosmetic detail only, no pay-to-win.">
        <ShipArt seed="ship:avatar-stage" />
      </Card>

      <Card title="🌌 Epic Planet Fine Detail & Depth"
        sub="Layered terrain, cities, atmosphere, and parallax depth on every world — genre, cartoon, and horror looks stay distinct. Generated seeded detail plus handcrafted flagships.">
        <div className="relative overflow-hidden rounded-2xl ring-1 ring-white/15"
          role="img"
          aria-label={`Epic planet detail sample: ${planet.terrain}, ${planet.cities}, ${planet.atmosphere}, ${planet.weather}.`}>
          <div className="h-44 bg-gradient-to-b from-indigo-950 via-violet-800 to-emerald-900" />
          <div className="absolute inset-x-0 top-3 flex justify-between px-4 text-xl" aria-hidden>
            <span>🌙</span><span>✨ 🪐</span><span>🚀</span>
          </div>
          <div className="absolute inset-x-0 bottom-10 flex items-end justify-around text-2xl" aria-hidden>
            <span>🏰</span><span>🌲🏠🌲</span><span>🗼</span><span>🏮🏘️🏮</span><span>🌋</span>
          </div>
          <div className="absolute inset-x-0 bottom-0 flex justify-around bg-black/25 px-2 py-1 text-lg" aria-hidden>
            <span>🌿🍄🌿</span><span>🛤️</span><span>💡🌉💡</span><span>🌊⛵</span>
          </div>
        </div>
        <ul className="mt-3 grid gap-1 text-sm text-slate-300 sm:grid-cols-2">
          <li><b className="text-white">Terrain:</b> {planet.terrain}</li>
          <li><b className="text-white">Coastline:</b> {planet.coastline}</li>
          <li><b className="text-white">Mountains:</b> {planet.mountains}</li>
          <li><b className="text-white">Forests:</b> {planet.forests}</li>
          <li><b className="text-white">Cities:</b> {planet.cities}</li>
          <li><b className="text-white">Architecture:</b> {planet.architecture}</li>
          <li><b className="text-white">Materials:</b> {planet.materials}</li>
          <li><b className="text-white">Atmosphere:</b> {planet.atmosphere} · {planet.weather}</li>
          <li><b className="text-white">Flora:</b> {planet.flora}</li>
          <li><b className="text-white">Fauna:</b> {planet.fauna}</li>
          <li><b className="text-white">Lights:</b> {planet.lights}</li>
          <li><b className="text-white">Transport:</b> {planet.transport}</li>
        </ul>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {planet.layers.map((l) => (
            <div key={l.name} className="rounded-lg bg-white/5 px-3 py-2 text-sm text-slate-300">
              <b className="text-white">{l.name}</b> ({l.depth}): {l.detail}
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-400">
          Same fine-detail system rolls across planets, flagships, home galaxies and
          interiors, studios, marketplace, Oracle Lantern, Starwire, quests, and UI —
          CPU SVG/CSS, lazy/collapsible, device-power and data-saver scaling,
          reduced-motion and photosensitivity respect, captions and text fallback,
          no external or copyrighted assets.
        </p>
      </Card>
    </div>
  );
}
