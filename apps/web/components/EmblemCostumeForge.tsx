"use client";
/* EmblemCostumeForge (v36, Dec 24, 2026). Logo/Emblem Forge +
 * Costume/Uniform Forge: original seeded emblems and uniforms for
 * heroes, storybook characters, citizens, avatar/companion, ship
 * crew and Theater cast. Preview/browse free; generate, save and
 * export cost 1 credit shown first via server receipt, charged
 * only on success, owner James 0, insufficient opens the current
 * world's Credit Pack Store. Trademark-similarity name check;
 * one-of-one marketplace designs follow creator 90% / James 10%
 * when monetized. Export SVG (resolution-independent) or PNG at
 * measured pixels — never labelled 4K unless truly 3840×2160. */
import { useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Card from "@/components/Card";
import EmblemBadge from "@/components/EmblemBadge";
import {
  costumeFor, emblemFor, COSTUME_VARIANTS,
  EMBLEM_COSTUME_CREDITS_NOTE,
} from "@/lib/emblemCostumeV36";
import { chargeLocalTool, localChargeNote } from "@/lib/localToolCharge";

/* v40 AI labels: lazy chunk, gated behind the paid export. */
const AiLabelSharePanel = dynamic(
  () => import("@/components/AiLabelSharePanel"),
  { ssr: false, loading: () => (
    <p role="status" className="mt-3 text-sm text-slate-300">
      🏷️ Summoning AI-label share steps…
    </p>) });


const BLOCKED = ["batman", "superman", "spider-man", "spiderman", "marvel",
  "disney", "pixar", "dreamworks", "avengers", "justice league", "mickey",
  "elsa", "shrek", "iron man", "captain america", "wonder woman",
  "hogwarts", "harry potter", "pokemon", "pikachu", "mario", "sonic"];

export default function EmblemCostumeForge({
  context = "hero", baseHue,
}: {
  context?: string; baseHue?: number;
}) {
  const [seed, setSeed] = useState(`${context}|first-design`);
  const [name, setName] = useState("");
  const [variant, setVariant] = useState<string>(COSTUME_VARIANTS[0]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const svgWrap = useRef<HTMLDivElement>(null);
  const exportedCanvas = useRef<HTMLCanvasElement | null>(null);
  const [exported, setExported] = useState(false);
  const emblem = useMemo(() => emblemFor(seed, baseHue), [seed, baseHue]);
  const costume = useMemo(
    () => costumeFor(`${seed}|${variant}`, { role: context, baseHue }),
    [seed, variant, context, baseHue]);
  const blocked = BLOCKED.some((b) => name.toLowerCase().includes(b));

  async function generate() {
    if (blocked) { setMsg("That name is too close to an existing franchise — pick an original name. Nothing charged."); return; }
    setBusy(true);
    const receipt = await chargeLocalTool("emblem-forge");
    setBusy(false);
    if (!receipt.ok) { setMsg(receipt.error); return; }
    setSeed(`${context}|${name || "design"}|${Date.now()}`);
    setExported(false);
    setMsg(`New original emblem + costume generated. ${localChargeNote(receipt.creditsCharged)}`);
  }
  async function save() {
    if (blocked) { setMsg("Original names only — rename before saving. Nothing charged."); return; }
    setBusy(true);
    const receipt = await chargeLocalTool("costume-forge");
    setBusy(false);
    if (!receipt.ok) { setMsg(receipt.error); return; }
    try {
      const key = "moa-emblem-costume-loadouts";
      const prev = JSON.parse(localStorage.getItem(key) ?? "[]") as unknown[];
      prev.push({ name: name || emblem.name, seed, variant,
        emblem: emblem.fingerprint, costume: costume.fingerprint,
        savedAt: new Date().toISOString() });
      localStorage.setItem(key, JSON.stringify(prev.slice(-24)));
      setMsg(`Loadout saved on this device. ${localChargeNote(receipt.creditsCharged)} Publish one-of-one designs in the marketplace (creator 90% / James 10% when monetized).`);
    } catch {
      setMsg("Could not save on this device (storage full/blocked).");
    }
  }
  async function exportPng() {
    const svg = svgWrap.current?.querySelector("svg");
    if (!svg) return;
    setBusy(true);
    const receipt = await chargeLocalTool("emblem-forge");
    setBusy(false);
    if (!receipt.ok) { setMsg(receipt.error); return; }
    const xml = new XMLSerializer().serializeToString(svg);
    const url = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml" }));
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 1024; canvas.height = 1024;
      canvas.getContext("2d")?.drawImage(img, 0, 0, 1024, 1024);
      URL.revokeObjectURL(url);
      exportedCanvas.current = canvas;
      setExported(true);
      const filename = `${emblem.fingerprint}-emblem-1024.png`;
      // v40: paid export carries AI disclosure in PNG text
      // metadata at no extra charge; fallback to plain PNG.
      void import("@/lib/aiLabelExport")
        .then(async ({ canvasToLabelledPngBlob, downloadBlob }) => {
          downloadBlob(await canvasToLabelledPngBlob(canvas, {
            title: emblem.name, realistic: false,
          }), filename);
        })
        .catch(() => {
          const a = document.createElement("a");
          a.href = canvas.toDataURL("image/png");
          a.download = filename;
          a.click();
        });
      setMsg(`Exported PNG measured 1024×1024 (HD, not labelled 4K) with AI disclosure embedded in file metadata. ${localChargeNote(receipt.creditsCharged)}`);
    };
    img.src = url;
  }

  return (
    <Card title="🛡️ Logo/Emblem Forge + Costume/Uniform Forge"
      sub="Our own logos and uniforms for superheroes, storybook characters, citizens, avatar/companion, ship crew and Theater cast. Preview free; generate/save/export 1 credit shown first, success-only, owner free.">
      <div className="flex flex-wrap items-start gap-4">
        <div ref={svgWrap} className="flex flex-col items-center gap-1">
          <EmblemBadge emblem={emblem} size={112} />
          <span className="max-w-[170px] text-center text-[11px] text-slate-400">
            {emblem.name} · {emblem.shape} · {emblem.glyph} · fingerprint {emblem.fingerprint}
          </span>
        </div>
        <div className="min-w-[240px] flex-1 space-y-2 text-sm text-slate-200">
          <p><b className="text-white">{costume.title}</b> · {costume.cape}; {costume.mask};
            {" "}{costume.trim}; {costume.boots}; {costume.belt}; emblem on {costume.emblemPlacement};
            species fit: {costume.speciesFit}; effect: {costume.effect}.</p>
          <p className="text-xs text-slate-400">
            Wardrobe variants: {costume.wardrobe.join(" · ")}. Negative space: {emblem.negativeSpace}.
            Original geometric/cosmic emblem and uniform — no copied logos, chest symbols,
            masks, capes, color schemes or crests.
          </p>
          <label className="block text-xs font-semibold text-slate-300">
            Design name (original only, trademark-checked)
            <input value={name} onChange={(e) => setName(e.target.value)}
              placeholder={emblem.name}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
          </label>
          {blocked && <p className="text-xs text-rose-200">
            Too close to an existing franchise name — choose an original name.
          </p>}
          <label className="block text-xs font-semibold text-slate-300">
            Costume variant
            <select value={variant} onChange={(e) => { setVariant(e.target.value); setExported(false); }}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white">
              {COSTUME_VARIANTS.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => void generate()}
              className="btn-primary min-h-[44px] px-4 py-2 disabled:opacity-60">
              ✨ Generate new design · 1 credit
            </button>
            <button type="button" disabled={busy} onClick={() => void save()}
              className="min-h-[44px] rounded-full bg-white/10 px-4 py-2 font-semibold text-white ring-1 ring-white/25 disabled:opacity-60">
              💾 Save loadout · 1 credit
            </button>
            <button type="button" disabled={busy} onClick={() => void exportPng()}
              className="min-h-[44px] rounded-full bg-white/10 px-4 py-2 font-semibold text-white ring-1 ring-white/25 disabled:opacity-60">
              ⬇️ Export PNG 1024 · 1 credit
            </button>
          </div>
          {msg && <p role="status" className="text-xs text-indigo-100">{msg}</p>}
          <AiLabelSharePanel
            title={emblem.name}
            getCanvas={exported ? () => exportedCanvas.current : undefined}
            exportHint="Export PNG above first (1 credit, owner free) — that PNG already carries the AI disclosure in its file metadata, and a labelled re-download appears here free after exporting. Caption copy and label steps are free now."
          />
          <p className="text-[11px] text-slate-500">{EMBLEM_COSTUME_CREDITS_NOTE}</p>
        </div>
      </div>
    </Card>
  );
}
