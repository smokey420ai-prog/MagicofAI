"use client";

/** Free AI tools directory — deep integration + skills in ONE version
 * of Magic of AI (Dec 23, 2026). Browsing free; every action inside
 * costs credits (open-inside/launch/download handoff 1 credit for
 * the launcher/inside experience — external tool free at its
 * official site, disclosed at the button). Owner always 0. Charge
 * only on successful handoff/viewer load, idempotent per action. */
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { godGet, godPost } from "@/lib/god";
import { DIRECTORY_FREE_TOOLS, TOTAL_FREE_TOOLS_LABEL } from "@/lib/toolCatalog";
import { PlanetVisual } from "@/components/Worlds";

interface DirTool {
  name: string; url: string; category: string; free_basis: string;
  source: string; signal: number; description: string; equivalent: string;
  tier: string; integration: string; embed_url: string;
  runs_inside: boolean; candidate: string;
  download_url: string; download_label: string; add_to_home: boolean;
  skills?: string[]; skill_labels?: string[];
}
interface SkillRow { id: string; label: string; tools: number;
  embedded_inside: number; in_app_surface: string }
interface PlanStep { step: number; kind: string; surface: string;
  action: string; label: string; cost: string }
interface WorkflowPlan { goal: string; steps: PlanStep[]; honesty: string;
  export_checklist?: string; credits_charged?: number;
  skills?: { id: string; label: string }[] }
interface Meta {
  directory_total: number; in_app_tools: number; grand_total: number;
  embedded_verified: number; external_only: number; runs_inside_total: number;
  launch_options?: { open_inside: number; launch_official: number;
    download_official: number; add_to_home_screen: number };
  skills?: { taxonomy_size: number; tools_tagged: number; tagged_pct: number;
    skills: SkillRow[] };
  categories: { id: string; label: string; count: number }[];
  free_basis_labels: Record<string, string>;
  source_labels: Record<string, string>;
}
interface Library { favorites: DirTool[]; recent: DirTool[];
  collections?: { name: string; tools: DirTool[] }[] }
interface Collection { id: string; name: string; goal: string;
  skill_labels: string[]; in_app: string[]; tools: DirTool[] }
interface Viewer { name: string; embed_url: string; url: string; key: string }
interface ChargeResult { ok: boolean; credits_charged: number;
  library?: Library }

const EMBED_OK = /^https:\/\/[a-z0-9-]+\.hf\.space\/?$/;
const DISCLOSURE =
  "1 credit pays for the Magic of AI launcher / inside experience. " +
  "The external tool itself is free at its official site — you may go " +
  "there directly. The credit does not buy the third-party tool, its " +
  "premium features, or the download itself. Owner: free forever.";

function newKey(prefix: string) {
  return `${prefix}:${Date.now()}:${Math.random().toString(36).slice(2, 10)}`;
}

export default function FreeDirectoryClient() {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [tools, setTools] = useState<DirTool[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [basis, setBasis] = useState("");
  const [tier, setTier] = useState("");
  const [skill, setSkill] = useState("");
  const [sort, setSort] = useState("");
  const [needSkills, setNeedSkills] = useState<{ id: string; label: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [goal, setGoal] = useState("");
  const [plan, setPlan] = useState<WorkflowPlan | null>(null);
  const [planning, setPlanning] = useState(false);
  const [planError, setPlanError] = useState("");
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [viewerLoaded, setViewerLoaded] = useState(false);
  const [viewerSlow, setViewerSlow] = useState(false);
  const [library, setLibrary] = useState<Library>({ favorites: [], recent: [], collections: [] });
  const [sheet, setSheet] = useState<DirTool | null>(null);
  const [alternatives, setAlternatives] = useState<DirTool[]>([]);
  const [compareUrls, setCompareUrls] = useState<string[]>([]);
  const [compareRows, setCompareRows] = useState<Record<string, unknown>[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [installPrompt, setInstallPrompt] = useState<Event | null>(null);
  const [installed, setInstalled] = useState(false);
  const [launching, setLaunching] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const slowTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const viewerCharged = useRef<Set<string>>(new Set());

  const loadLibrary = useCallback(async () => {
    const r = await godGet<Library>("tools/library", true);
    if (r.live && r.data) setLibrary(r.data);
  }, []);

  async function toggleFavorite(t: DirTool) {
    const r = await godPost<Library>("tools/library/favorite", { url: t.url }, true);
    if (r.live && r.data) setLibrary(r.data);
  }

  async function chargeLaunch(t: DirTool, action: string, key: string) {
    const r = await godPost<ChargeResult>("tools/launch",
      { url: t.url, action, idempotency_key: key }, true);
    if (r.live && r.data?.ok) {
      if (r.data.library) setLibrary(r.data.library);
      setNotice(r.data.credits_charged > 0
        ? `1 credit charged for the Magic of AI ${action === "open_inside" ? "inside experience" : "launcher handoff"} — ${t.name} itself is free at its official site.`
        : `Owner/free: 0 credits charged for ${t.name}.`);
      return true;
    }
    setError(r.error || "Launch could not be completed — no credit was charged. Check your credit balance (Buy Credits) or subscription, then retry.");
    return false;
  }

  async function launchExternal(t: DirTool, action: "launch" | "download") {
    const win = window.open("about:blank", "_blank");
    setLaunching(t.url + action); setError("");
    const ok = await chargeLaunch(t, action, newKey(action));
    setLaunching("");
    const target = action === "download" ? t.download_url : t.url;
    if (ok) {
      if (win) { win.opener = null; win.location.href = target; }
      else window.location.href = target;
      setSheet(null);
    } else if (win) win.close();
  }

  function openViewer(v: Viewer) {
    if (!EMBED_OK.test(v.embed_url)) return;
    setViewer(v); setViewerLoaded(false); setViewerSlow(false);
    if (slowTimer.current) clearTimeout(slowTimer.current);
    slowTimer.current = setTimeout(() => setViewerSlow(true), 20000);
  }

  async function onViewerLoad() {
    setViewerLoaded(true); setViewerSlow(false);
    if (!viewer || viewerCharged.current.has(viewer.key)) return;
    viewerCharged.current.add(viewer.key);
    const fake = { name: viewer.name, url: viewer.url } as DirTool;
    const ok = await chargeLaunch(fake, "open_inside", viewer.key);
    if (!ok) setViewer(null);
  }

  async function makePlan() {
    if (!goal.trim()) return;
    setPlanning(true); setPlanError(""); setPlan(null);
    const r = await godPost<WorkflowPlan>("tools/graph/plan",
      { goal: goal.trim(), idempotency_key: newKey("plan") }, true);
    setPlanning(false);
    if (r.live && r.data) setPlan(r.data);
    else setPlanError(r.error || "Planner not reachable — sign in and retry. Nothing was charged or faked.");
  }

  const load = useCallback(async (p: number, query: string, cat: string,
    b: string, t: string, sk: string, so: string) => {
    setBusy(true); setError("");
    const params = new URLSearchParams({ page: String(p), page_size: "24" });
    if (query.trim()) params.set("q", query.trim());
    if (cat) params.set("category", cat);
    if (b) params.set("free_basis", b);
    if (t) params.set("tier", t);
    if (sk) params.set("skill", sk);
    if (so) params.set("sort", so);
    const r = await godGet<{ tools: DirTool[]; total: number; pages: number;
      need_skills?: { id: string; label: string }[] }>(
      `tools/directory?${params.toString()}`, true);
    setBusy(false);
    if (r.live && r.data) {
      setTools(r.data.tools); setTotal(r.data.total);
      setPages(r.data.pages); setPage(p);
      setNeedSkills(r.data.need_skills ?? []);
    } else {
      setError(r.error || "Directory not reachable — sign in and retry. Nothing was faked.");
    }
  }, []);

  useEffect(() => {
    void (async () => {
      const r = await godGet<Meta>("tools/directory/meta", true);
      if (r.live && r.data) setMeta(r.data);
      const c = await godGet<{ collections: Collection[] }>("tools/collections", true);
      if (c.live && c.data) setCollections(c.data.collections);
    })();
    void load(1, "", "", "", "", "", "");
    void loadLibrary();
    const onBip = (e: Event) => { e.preventDefault(); setInstallPrompt(e); };
    const onInstalled = () => { setInstalled(true); setInstallPrompt(null); };
    window.addEventListener("beforeinstallprompt", onBip);
    window.addEventListener("appinstalled", onInstalled);
    if (window.matchMedia?.("(display-mode: standalone)").matches) setInstalled(true);
    try {
      const sp = new URLSearchParams(window.location.search);
      const embed = sp.get("embed") ?? "";
      const official = sp.get("official") ?? "";
      if (EMBED_OK.test(embed) && official.startsWith("https://huggingface.co/spaces/")) {
        openViewer({ name: sp.get("name") || "Embedded free app",
          embed_url: embed, url: official, key: newKey("open_inside") });
      }
    } catch { /* no deep link */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, loadLibrary]);

  function onSearch(v: string) {
    setQ(v);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void load(1, v, category, basis, tier, skill, sort), 350);
  }

  async function openSheet(t: DirTool) {
    setSheet(t); setAlternatives([]);
    const r = await godGet<{ alternatives: DirTool[] }>(
      `tools/alternatives?url=${encodeURIComponent(t.url)}&limit=6`, true);
    if (r.live && r.data) setAlternatives(r.data.alternatives);
  }

  async function toggleCompare(t: DirTool) {
    const next = compareUrls.includes(t.url)
      ? compareUrls.filter((u) => u !== t.url)
      : [...compareUrls, t.url].slice(-4);
    setCompareUrls(next);
    if (next.length < 2) { setCompareRows([]); return; }
    const r = await godGet<{ compare: Record<string, unknown>[] }>(
      `tools/compare?urls=${next.map(encodeURIComponent).join(",")}`, true);
    if (r.live && r.data) setCompareRows(r.data.compare);
  }

  async function saveCollection(col: Collection) {
    const r = await godPost<Library>("tools/library/collection",
      { name: col.name, urls: col.tools.map((t) => t.url) }, true);
    if (r.live && r.data) {
      setLibrary(r.data);
      setNotice(`Saved “${col.name}” to your library (saving is free; launching a tool costs 1 credit).`);
    }
  }

  async function exportLibrary() {
    const r = await godGet<{ export: Library }>("tools/library/export", true);
    if (!r.live || !r.data) return;
    const blob = new Blob([JSON.stringify(r.data.export, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "magic-of-ai-tool-library.json"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  const count = meta?.directory_total ?? DIRECTORY_FREE_TOOLS;
  const favUrls = new Set(library.favorites.map((t) => t.url));
  const skillRows = meta?.skills?.skills ?? [];

  function skillChips(t: DirTool) {
    if (!t.skill_labels?.length) return null;
    return (
      <p className="mt-1.5 flex flex-wrap gap-1">
        {t.skill_labels.slice(0, 4).map((label, i) => (
          <button key={label} className="rounded-full border border-cyan-400/30 px-2 py-0.5 text-[10px] text-cyan-200"
            onClick={() => { const id = t.skills?.[i] ?? ""; setSkill(id); void load(1, q, category, basis, tier, id, sort); }}>
            {label}
          </button>
        ))}
      </p>
    );
  }

  function toolCard(t: DirTool) {
    const fav = favUrls.has(t.url);
    const inCompare = compareUrls.includes(t.url);
    return (
      <li key={t.url} className="rounded-xl border border-white/10 bg-black/30 p-3">
        <div className="flex items-start justify-between gap-2">
          <span className="font-semibold text-white">{t.name}</span>
          <span className={`badge shrink-0 ${t.runs_inside ? "badge-green" : "badge-violet"}`}>
            {t.runs_inside ? "▶ Runs in Magic of AI" : "External free tool"}
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-400">{t.description}</p>
        {skillChips(t)}
        <p className="mt-1 text-[11px] text-slate-500">
          {meta?.free_basis_labels[t.free_basis] ?? t.free_basis} · Source:{" "}
          {meta?.source_labels[t.source] ?? t.source}
          {t.candidate.startsWith("C_") ? " · Open-source port candidate (not inside yet)" : ""}
          {t.candidate.startsWith("D_") ? " · Free-API candidate (unverified, not inside yet)" : ""}
          {" "}· Launch/open: 1 credit (owner free)
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button className="btn-primary min-h-[44px] flex-1 px-4 text-sm font-bold"
            aria-label={`Launch ${t.name} — 1 credit launcher, tool free at official site`}
            onClick={() => void openSheet(t)}>
            🚀 Launch{t.runs_inside ? " inside" : ""} · 1 credit
          </button>
          <button className="btn-ghost min-h-[44px] px-3" aria-pressed={fav}
            aria-label={fav ? `Remove ${t.name} from favorites` : `Save ${t.name} to favorites (free)`}
            onClick={() => void toggleFavorite(t)}>
            {fav ? "★ Saved" : "☆ Save"}
          </button>
          <button className="btn-ghost min-h-[44px] px-3" aria-pressed={inCompare}
            aria-label={`Compare ${t.name} side by side (browsing free)`}
            onClick={() => void toggleCompare(t)}>
            {inCompare ? "✓ Comparing" : "⚖ Compare"}
          </button>
        </div>
        <Link className="mt-1.5 inline-block text-xs text-violet-300 underline" href={t.equivalent}>
          Or do it in Magic of AI →
        </Link>
      </li>
    );
  }

  return (
    <section className="galaxy-panel p-5">
      <h2 className="font-bold text-white">
        🌐 Free AI tools — {TOTAL_FREE_TOOLS_LABEL} in one Magic of AI
      </h2>
      <p className="mt-0.5 text-xs text-slate-400">
        One app, honest badges:{" "}
        <span className="text-slate-200">
          {(meta?.runs_inside_total ?? 595).toLocaleString("en-US")} run inside
        </span>{" "}
        ({(meta?.in_app_tools ?? 409).toLocaleString("en-US")} ours +{" "}
        {(meta?.embedded_verified ?? 186).toLocaleString("en-US")} embedded-verified free apps), and{" "}
        {(meta?.external_only ?? count).toLocaleString("en-US")} verified external free tools.
        Browsing and searching cards is free. Every action inside Magic of AI costs credits:
        open-inside / launch / download handoff = <b className="text-slate-200">1 credit</b> for the
        Magic of AI launcher/inside experience — the external tool itself is free at its official
        site and you may go there directly. Owner always free. Paid-only, dead and adult tools
        were removed, never padded.
      </p>
      {notice && <p className="mt-2 rounded-lg border border-emerald-400/30 bg-emerald-500/10 p-2 text-xs text-emerald-100" aria-live="polite">{notice}</p>}

      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-cyan-400/20 bg-cyan-500/5 p-3">
        <p className="min-w-[220px] flex-1 text-xs text-slate-300">
          📱 <span className="font-semibold text-white">One app on your phone launches everything:</span>{" "}
          {(meta?.launch_options?.open_inside ?? 186).toLocaleString("en-US")} open inside, all{" "}
          {(meta?.launch_options?.launch_official ?? count).toLocaleString("en-US")} launch from here
          (1 credit handoff),{" "}
          {(meta?.launch_options?.download_official ?? 1829).toLocaleString("en-US")} have an official
          install/download page, web tools can be added to your home screen.
        </p>
        {installed ? (
          <span className="badge badge-green">✓ Magic of AI installed</span>
        ) : installPrompt ? (
          <button className="btn-primary min-h-[44px] px-4 text-sm font-bold"
            onClick={() => { (installPrompt as unknown as { prompt: () => void }).prompt(); }}>
            ⬇ Install Magic of AI
          </button>
        ) : (
          <span className="text-[11px] text-slate-400">
            Install: browser menu → <span className="text-slate-200">Add to Home screen</span>
          </span>
        )}
      </div>

      {skillRows.length > 0 && (
        <div className="mt-4 rounded-xl border border-cyan-400/20 bg-black/30 p-3">
          <p className="text-sm font-semibold text-white">
            🧠 Skills across all tools — {meta?.skills?.taxonomy_size} skills,{" "}
            {(meta?.skills?.tools_tagged ?? count).toLocaleString("en-US")} tools tagged
            ({meta?.skills?.tagged_pct}%)
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            Tap a skill to filter. Or type a need like “I need to remove a background” —
            the tool graph routes by skill and prefers tools that run inside.
            Browsing skills is free; actions cost credits.
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {skillRows.slice(0, 18).map((sk) => (
              <button key={sk.id} aria-pressed={skill === sk.id}
                className={`min-h-[36px] rounded-full border px-2.5 py-1 text-[11px] ${skill === sk.id ? "border-cyan-300 bg-cyan-500/20 text-white" : "border-white/15 text-slate-300"}`}
                onClick={() => { const id = skill === sk.id ? "" : sk.id; setSkill(id); void load(1, q, category, basis, tier, id, sort); }}>
                {sk.label} · {sk.tools.toLocaleString("en-US")}
                {sk.embedded_inside > 0 ? ` · ▶${sk.embedded_inside}` : ""}
              </button>
            ))}
          </div>
          {needSkills.length > 0 && (
            <p className="mt-2 text-xs text-cyan-200">
              Skill match: {needSkills.map((x) => x.label).join(", ")} — best inside-runnable tools first.
            </p>
          )}
        </div>
      )}

      {collections.length > 0 && (
        <div className="mt-4">
          <p className="text-sm font-semibold text-white">🎒 Collections by goal</p>
          <p className="mt-0.5 text-xs text-slate-400">
            Curated bundles mixing Magic of AI in-app steps with directory tools.
            Browsing/saving free; launching costs 1 credit, in-app work credits on success.
          </p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {collections.map((col) => (
              <div key={col.id} className="rounded-xl border border-white/10 bg-black/30 p-3">
                <p className="font-semibold text-white">{col.name}</p>
                <p className="text-xs text-slate-400">{col.goal} · {col.skill_labels.join(" · ")}</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  In Magic of AI: {col.in_app.map((p) => (
                    <Link key={p} href={p} className="mr-2 text-violet-300 underline">{p}</Link>
                  ))}
                </p>
                <ul className="mt-2 space-y-1.5">{col.tools.slice(0, 4).map(toolCard)}</ul>
                <button className="btn-ghost btn-sm mt-2" onClick={() => void saveCollection(col)}>
                  ☆ Save collection to my library (free)
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {compareRows.length >= 2 && (
        <div className="mt-4 overflow-x-auto rounded-xl border border-violet-400/25 bg-black/30 p-3">
          <p className="text-sm font-semibold text-white">⚖ Compare tools (browsing free)</p>
          <table className="mt-2 w-full min-w-[560px] text-left text-xs">
            <thead><tr className="border-b border-white/10 text-slate-300">
              <th className="py-1.5 pr-3">Tool</th><th className="py-1.5 pr-3">Runs</th>
              <th className="py-1.5 pr-3">Free basis</th><th className="py-1.5 pr-3">Skills</th>
              <th className="py-1.5 pr-3">Credit cost</th><th className="py-1.5">In-app equivalent</th>
            </tr></thead>
            <tbody>
              {compareRows.map((r, i) => (
                <tr key={i} className="border-b border-white/5 text-slate-300">
                  <td className="py-1.5 pr-3 font-semibold text-white">{String(r.name)}</td>
                  <td className="py-1.5 pr-3">{r.runs_inside ? "▶ Inside (embedded)" : "External launch"}</td>
                  <td className="py-1.5 pr-3">{String(r.free_basis_label ?? r.free_basis)}</td>
                  <td className="py-1.5 pr-3">{((r.skill_labels as string[]) ?? []).join(", ")}</td>
                  <td className="py-1.5 pr-3">1 credit handoff (owner free)</td>
                  <td className="py-1.5"><Link className="text-violet-300 underline" href={String(r.equivalent)}>{String(r.equivalent)}</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-1 text-[11px] text-slate-500">{DISCLOSURE}</p>
        </div>
      )}

      {sheet && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center"
          role="dialog" aria-modal="true" aria-label={`Launch ${sheet.name}`}
          onClick={() => setSheet(null)}>
          <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-violet-400/30 bg-[#0b0e24] p-5 pb-8 sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <PlanetVisual seed={sheet.name + sheet.category} size={84} />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-[.2em] text-violet-300">
                  🪐 Tool world · {sheet.category} · {sheet.runs_inside ? "runs inside Magic of AI" : "launch portal to official site"}
                </p>
                <p className="text-lg font-bold text-white">{sheet.name}</p>
                <p className="mt-0.5 text-xs text-slate-400">{sheet.description}</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  World stats: 1-credit handoff (owner free) · free basis {sheet.free_basis}
                  {sheet.download_url ? " · official download available" : ""}
                  {sheet.add_to_home ? " · add-to-home guidance" : ""} · in-app equivalent world:{" "}
                  <Link className="text-violet-300 underline" href={sheet.equivalent}>{sheet.equivalent}</Link>
                </p>
                {skillChips(sheet)}
              </div>
              <button className="btn-ghost min-h-[44px] px-3" aria-label="Close launch options"
                onClick={() => setSheet(null)}>✕</button>
            </div>
            <p className="mt-3 rounded-lg border border-amber-400/25 bg-amber-500/10 p-2.5 text-[11px] text-amber-100">
              {DISCLOSURE} No charge if the handoff/viewer fails. Higher tiers pay less on
              higher-cost actions (Multiverse lowest); 1-credit actions stay 1 credit.
            </p>
            <div className="mt-4 space-y-2">
              {sheet.runs_inside && sheet.embed_url && (
                <button className="btn-primary min-h-[52px] w-full px-4 text-left text-sm font-bold"
                  onClick={() => { openViewer({ name: sheet.name, embed_url: sheet.embed_url, url: sheet.url, key: newKey("open_inside") }); setSheet(null); }}>
                  ▶ Open inside Magic of AI — 1 credit
                  <span className="block text-[11px] font-normal opacity-80">Maker&apos;s free app in the in-app viewer; charged only when it loads</span>
                </button>
              )}
              <button className="btn-primary min-h-[52px] block w-full px-4 py-3 text-left text-sm font-bold"
                disabled={launching === sheet.url + "launch"}
                onClick={() => void launchExternal(sheet, "launch")}>
                🚀 Launch official site — 1 credit ↗
                <span className="block text-[11px] font-normal opacity-80">Opens on your phone/browser; tool is free there — go directly if you prefer</span>
              </button>
              {sheet.download_url && (
                <button className="btn-ghost min-h-[52px] block w-full px-4 py-3 text-left text-sm font-semibold"
                  disabled={launching === sheet.url + "download"}
                  onClick={() => void launchExternal(sheet, "download")}>
                  ⬇ {sheet.download_label || "Download / get the app"} — 1 credit ↗
                  <span className="block text-[11px] font-normal opacity-80">Official page only — downloads are never hosted by Magic of AI; credit is for the launcher, not the download</span>
                </button>
              )}
              {sheet.add_to_home && (
                <p className="rounded-xl border border-white/10 bg-black/30 p-3 text-xs text-slate-300">
                  📱 <span className="font-semibold text-white">Put it on your phone:</span> launch it,
                  then browser menu → <span className="text-white">Add to Home screen</span>. Or keep
                  everything in one place with the Magic of AI install button above and ★ Save here.
                </p>
              )}
              <Link className="btn-ghost min-h-[52px] block w-full px-4 py-3 text-left text-sm font-semibold"
                href={sheet.equivalent} onClick={() => setSheet(null)}>
                ✨ Or do it in Magic of AI →
                <span className="block text-[11px] font-normal opacity-80">In-app equivalent — credits only on real success, owner free</span>
              </Link>
              <button className="btn-ghost min-h-[48px] w-full px-4 text-sm"
                aria-pressed={favUrls.has(sheet.url)}
                onClick={() => void toggleFavorite(sheet)}>
                {favUrls.has(sheet.url) ? "★ Saved to your library (saving free)" : "☆ Save to your library (free)"}
              </button>
            </div>
            {alternatives.length > 0 && (
              <div className="mt-4">
                <p className="text-sm font-semibold text-white">Similar tools (same skills)</p>
                <ul className="mt-2 space-y-1.5">{alternatives.slice(0, 4).map(toolCard)}</ul>
              </div>
            )}
          </div>
        </div>
      )}

      {viewer && (
        <div className="mt-4 rounded-xl border border-emerald-400/30 bg-black/40 p-3" role="region" aria-label={`Embedded tool viewer: ${viewer.name}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-white">▶ {viewer.name} — running inside Magic of AI</p>
            <div className="flex flex-wrap gap-2">
              <a className="btn-ghost btn-sm" href={viewer.url} target="_blank" rel="noopener noreferrer">
                Official page (free there) ↗
              </a>
              <button className="btn-ghost btn-sm"
                onClick={() => void launchExternal(
                  { name: viewer.name, url: viewer.url } as DirTool, "launch")}>
                Embed blocked? Brain fallback: Launch official site · 1 credit
              </button>
              <button className="btn-ghost btn-sm" onClick={() => setViewer(null)}>Close viewer</button>
            </div>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Free app by its maker on Hugging Face Spaces, embedded with attribution.
            Opening it inside costs 1 credit for the Magic of AI inside experience,
            charged only when it loads (owner free); it is free at the official page.
            If it stays blank, the maker may be waking up or blocking embeds — no
            charge, use Official page instead. Nothing is faked.
          </p>
          {!viewerLoaded && <p className="mt-2 text-xs text-slate-400" aria-live="polite">Loading embedded app…{viewerSlow ? " Still loading — free apps can take a while to wake. Brain fallback: use Launch official site above (1 credit handoff; failed embed not charged) or the free Official page." : ""}</p>}
          <iframe
            key={viewer.embed_url + viewer.key}
            title={`${viewer.name} (embedded free app)`}
            src={viewer.embed_url}
            className="mt-2 h-[70vh] min-h-[420px] w-full rounded-lg border border-white/10 bg-white"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads"
            referrerPolicy="no-referrer"
            allow="camera; microphone; clipboard-write; fullscreen"
            loading="lazy"
            onLoad={() => void onViewerLoad()}
          />
        </div>
      )}

      <div className="mt-4 rounded-xl border border-violet-400/20 bg-violet-500/5 p-3">
        <p className="text-sm font-semibold text-white">✨ Plan it with all {TOTAL_FREE_TOOLS_LABEL} tools</p>
        <p className="mt-0.5 text-xs text-slate-400">
          Tell the tool graph your goal. Planning costs <b className="text-slate-200">2 credits</b>
          {" "}(owner free, charged only when the plan is generated). It mixes in-app steps
          (credits on real success), embedded apps (1 credit to open inside), and external
          tools (1 credit launcher handoff; free at their official sites) — every step
          labeled with its skill and cost. Export/share the checklist below.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <input className="input min-w-[220px] flex-1" value={goal}
            placeholder="e.g. remove a background, make a logo and a promo video"
            aria-label="Workflow goal"
            onChange={(e) => setGoal(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") void makePlan(); }} />
          <button className="btn-primary btn-sm" disabled={planning || !goal.trim()}
            onClick={() => void makePlan()}>
            {planning ? "Planning…" : "Build my workflow · 2 credits"}
          </button>
        </div>
        {planError && <p className="mt-2 text-sm text-red-300">{planError}</p>}
        {plan && (
          <>
            <p className="mt-2 text-xs text-slate-400">
              {plan.credits_charged ? `${plan.credits_charged} credits charged for this plan. ` : "0 credits charged (owner/free). "}
              {plan.skills?.length ? `Skills: ${plan.skills.map((x) => x.label).join(", ")}.` : ""}
            </p>
            <ol className="mt-3 space-y-2">
              {plan.steps.map((st) => (
                <li key={st.step} className="rounded-lg border border-white/10 bg-black/30 p-2.5 text-xs">
                  <span className="font-semibold text-white">Step {st.step} · {st.label}</span>
                  <span className="mt-0.5 block text-slate-300">{st.action}</span>
                  <span className="mt-0.5 block text-slate-500">{st.cost}</span>
                  {st.surface.startsWith("http") ? (
                    <span className="mt-1 block text-slate-500">
                      Launch it from its tool card above (1 credit handoff) or free at the official site.
                    </span>
                  ) : (
                    <Link className="mt-1 inline-block text-violet-300 underline" href={st.surface}>
                      {st.kind === "embedded_free" ? "▶ Run inside Magic of AI · 1 credit" : "Open in Magic of AI →"}
                    </Link>
                  )}
                </li>))}
            </ol>
            {plan.export_checklist && (
              <div className="mt-3 flex flex-wrap gap-2">
                <button className="btn-ghost btn-sm" onClick={() => {
                  void navigator.clipboard?.writeText(plan.export_checklist ?? "");
                  setNotice("Workflow checklist copied — share it anywhere.");
                }}>📋 Copy checklist</button>
                <button className="btn-ghost btn-sm" onClick={() => {
                  const blob = new Blob([plan.export_checklist ?? ""], { type: "text/plain" });
                  const a = document.createElement("a");
                  a.href = URL.createObjectURL(blob);
                  a.download = "magic-of-ai-workflow.txt"; a.click();
                  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
                }}>⬇ Download checklist</button>
                <button className="btn-ghost btn-sm" onClick={() => {
                  const text = plan.export_checklist ?? "";
                  if (navigator.share) void navigator.share({ title: "Magic of AI workflow", text });
                  else void navigator.clipboard?.writeText(text);
                }}>↗ Share plan</button>
              </div>
            )}
          </>
        )}
      </div>

      {(library.favorites.length > 0 || library.recent.length > 0 ||
        (library.collections?.length ?? 0) > 0) && (
        <div className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-white">📚 Your personal library (private)</p>
            <div className="flex gap-2">
              <button className="btn-ghost btn-sm" onClick={() => void exportLibrary()}>⬇ Export</button>
              <button className="btn-ghost btn-sm" onClick={async () => {
                const r = await godPost<Library>("tools/library/clear", {}, true);
                if (r.live && r.data) setLibrary(r.data);
              }}>🗑 Delete library</button>
            </div>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Favorites, recent launches and saved collections. Saving/browsing/exporting is
            free; launching a tool costs the usual 1-credit handoff (owner free).
          </p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {library.favorites.length > 0 && (
              <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                <p className="text-sm font-semibold text-white">★ Your favorites</p>
                <ul className="mt-2 space-y-1.5">{library.favorites.slice(0, 8).map(toolCard)}</ul>
              </div>
            )}
            {library.recent.length > 0 && (
              <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                <p className="text-sm font-semibold text-white">🕘 Recently launched</p>
                <ul className="mt-2 space-y-1.5">{library.recent.slice(0, 8).map(toolCard)}</ul>
              </div>
            )}
            {(library.collections ?? []).map((col) => (
              <div key={col.name} className="rounded-xl border border-white/10 bg-black/30 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-white">🎒 {col.name}</p>
                  <button className="btn-ghost btn-sm" onClick={async () => {
                    const r = await godPost<Library>("tools/library/collection/delete",
                      { name: col.name, urls: [] }, true);
                    if (r.live && r.data) setLibrary(r.data);
                  }}>Delete</button>
                </div>
                <ul className="mt-2 space-y-1.5">{col.tools.slice(0, 6).map(toolCard)}</ul>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <input className="input min-w-[200px] flex-1" value={q}
          placeholder="Search by tool or need… (e.g. I need to remove a background)"
          aria-label="Search free AI tools directory by tool or skill need"
          onChange={(e) => onSearch(e.target.value)} />
        <select className="input" value={skill} aria-label="Skill filter"
          onChange={(e) => { setSkill(e.target.value); void load(1, q, category, basis, tier, e.target.value, sort); }}>
          <option value="">All skills</option>
          {skillRows.map((sk) => (
            <option key={sk.id} value={sk.id}>{sk.label} ({sk.tools.toLocaleString("en-US")})</option>))}
        </select>
        <select className="input" value={sort} aria-label="Sort tools"
          onChange={(e) => { setSort(e.target.value); void load(1, q, category, basis, tier, skill, e.target.value); }}>
          <option value="">Best first (inside + quality)</option>
          <option value="popular">Most popular</option>
          <option value="trending">Trending (inside + popular)</option>
        </select>
        <select className="input" value={tier} aria-label="Runs inside or external"
          onChange={(e) => { setTier(e.target.value); void load(1, q, category, basis, e.target.value, skill, sort); }}>
          <option value="">Inside + external</option>
          <option value="inside">▶ Runs in Magic of AI (embedded)</option>
          <option value="external">External launch</option>
          <option value="C">Open-source port candidates</option>
          <option value="D">Free-API candidates</option>
        </select>
        <select className="input" value={category} aria-label="Category"
          onChange={(e) => { setCategory(e.target.value); void load(1, q, e.target.value, basis, tier, skill, sort); }}>
          <option value="">All categories</option>
          {(meta?.categories ?? []).map((c) => (
            <option key={c.id} value={c.id}>{c.label} ({c.count.toLocaleString("en-US")})</option>))}
        </select>
        <select className="input" value={basis} aria-label="Free basis"
          onChange={(e) => { setBasis(e.target.value); void load(1, q, category, e.target.value, tier, skill, sort); }}>
          <option value="">All free types</option>
          {Object.entries(meta?.free_basis_labels ?? {}).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>))}
        </select>
      </div>
      <p className="mt-2 text-xs text-slate-500" aria-live="polite">
        {busy ? "Searching…" : `${total.toLocaleString("en-US")} matching free tools · browsing free, actions cost credits · page ${page} of ${Math.max(pages, 1)}`}
      </p>
      {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
      {!busy && tools.length === 0 && !error && (
        <p className="mt-3 text-sm text-slate-400">No verified free tool matches that yet — try fewer words or another skill.</p>)}
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">{tools.map(toolCard)}</ul>
      {pages > 1 && (
        <div className="mt-4 flex items-center gap-2">
          <button className="btn-ghost btn-sm" disabled={busy || page <= 1}
            onClick={() => void load(page - 1, q, category, basis, tier, skill, sort)}>← Prev</button>
          <span className="text-xs text-slate-400">Page {page} / {pages.toLocaleString("en-US")}</span>
          <button className="btn-ghost btn-sm" disabled={busy || page >= pages}
            onClick={() => void load(page + 1, q, category, basis, tier, skill, sort)}>Next →</button>
        </div>)}
    </section>
  );
}
