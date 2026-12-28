"use client";

/** Free AI tools directory — deep integration + skills in ONE version
 * of Magic of AI Multiverse (Dec 23, 2026). Browsing free; every action inside
 * costs credits (open-inside/launch/download handoff 1 credit for
 * the launcher/inside experience — external tool free at its
 * official site, disclosed at the button). Owner always 0. Charge
 * only on successful handoff/viewer load, idempotent per action.
 * Planet allowance: stepping into a NEW planet counts once per
 * period (POST tools/planet-explore); revisits/favorites never
 * count again. Allowance exhausted (403 planet_allowance_exhausted)
 * still opens the sheet as a dreamy preview/teaser — cast talk
 * stays free, portals (open/launch/download) lock until upgrade or
 * reset. If the allowance endpoints are unavailable (older API),
 * fail open: no lock, meter labelled unavailable. */
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { godGet, godPost } from "@/lib/god";
import { DIRECTORY_FREE_TOOLS, TOTAL_FREE_TOOLS_LABEL } from "@/lib/toolCatalog";
import { PlanetVisual, seedHue } from "@/components/Worlds";
import PlanetCast from "@/components/PlanetCast";
import PlanetPackagePanel from "@/components/PlanetPackagePanel";
import PlanetQuestLayer from "@/components/PlanetQuestLayer";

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
/** GET tools/planet-allowance contract (allowance/remaining null =
 * unlimited: Multiverse ALL planets, owner). */
interface PlanetAllowance {
  tier?: string; allowance: number | null; explored_count: number;
  all_planets?: boolean; owner_all_planets?: boolean;
  meter_visible?: boolean; lock_applies?: boolean; credit_cost?: number | null;
  remaining: number | null; period?: string;
  reset_date?: string | null; unlimited?: boolean;
  credits?: { balance?: number | null;
    monthly_allowance?: number | null } | null;
}
/** POST tools/planet-explore {planet_id} success body; may also
 * carry fresh allowance fields. 403 detail
 * {code:"planet_allowance_exhausted", ...} = allowance used up. */
interface PlanetExploreResult extends Partial<PlanetAllowance> {
  counted?: boolean; revisit?: boolean; status?: string;
}
interface ExhaustedDetail extends Partial<PlanetAllowance> {
  code?: string; message?: string;
}

const EMBED_OK = /^https:\/\/[a-z0-9-]+\.hf\.space\/?$/;
const DISCLOSURE =
  "1 credit pays for the Magic of AI Multiverse launcher / inside experience. " +
  "The external tool itself is free at its official site — you may go " +
  "there directly. The credit does not buy the third-party tool, its " +
  "premium features, or the download itself. Owner: free forever.";

function newKey(prefix: string) {
  return `${prefix}:${Date.now()}:${Math.random().toString(36).slice(2, 10)}`;
}

/** Reset date for humans; date-only values are formatted as-is so
 * timezones never shift the day. */
function formatResetDate(value?: string | null): string | null {
  if (!value) return null;
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const month = months[Number(m[2]) - 1];
    if (month) return `${month} ${Number(m[3])}, ${m[1]}`;
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value
    : d.toLocaleDateString("en-US",
        { month: "short", day: "numeric", year: "numeric" });
}

/** 403 exhausted detail, however godPost surfaced it (detail object
 * lands in `error`); null for any other failure (fail open). */
function exhaustedDetail(error: unknown): ExhaustedDetail | null {
  if (error && typeof error === "object") {
    const d = error as ExhaustedDetail;
    return d.code === "planet_allowance_exhausted" ? d : null;
  }
  if (typeof error === "string" &&
      error.includes("planet_allowance_exhausted")) return {};
  return null;
}

/** "image-generation" / "image_generation" -> "Image Generation". */
function prettyCategory(raw: string) {
  const words = raw.replace(/[-_]+/g, " ").trim();
  return words ? words.replace(/\b\w/g, (c) => c.toUpperCase()) : "Free Tools";
}

/** Gody's original guide line for a planet world — varies by the
 * tool's category/skills and by whether it truly runs inside or is
 * an honest launch portal to the maker's official site. */
function godyGuide(t: DirTool, galaxy: string) {
  const hay = `${t.category} ${(t.skill_labels ?? []).join(" ")}`.toLowerCase();
  const realm =
    /image|photo|art|design|logo|draw|illustrat/.test(hay)
      ? "a canvas realm — bring a clear picture in mind, then refine in small passes instead of starting over"
      : /video|film|animation|clip/.test(hay)
        ? "a moving-picture realm — start with one short scene, get the motion right, then stretch it longer"
        : /audio|music|voice|speech|song|sound|podcast/.test(hay)
          ? "a listening realm — headphones on, make a short first take, and keep the version that gives you goosebumps"
          : /code|developer|programming|api|website|app builder/.test(hay)
            ? "a builder's realm — describe the smallest working version first, then add one star at a time"
            : /data|research|search|analytics|chart|spreadsheet/.test(hay)
              ? "a star-chart realm — ask one sharp question at a time and check the source before you trust the map"
              : /writ|text|chat|story|copy|document/.test(hay)
                ? "a wordsmith realm — give it your goal, your audience, and one example of the voice you want"
                : /3d|game|model|world/.test(hay)
                  ? "a sculptor's realm — block out the big shapes first; detail moons can orbit in later"
                  : /business|marketing|social|seo|sales|productivity/.test(hay)
                    ? "a merchant-star realm — know who it's for before you make anything, and measure what actually lands"
                    : `a ${galaxy.toLowerCase()} realm — try the smallest real task first and see how this world answers`;
  const portal = t.runs_inside
    ? "This planet runs right here inside Magic of AI Multiverse, so you never leave the multiverse."
    : "This planet is a launch portal: the tool lives on its maker's official site under its real name, free there — Magic of AI Multiverse just opens the gate for you.";
  return `🧙 Your avatar assistant: “Welcome to ${t.name} Planet, traveler — ${realm}. ${portal}”`;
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
  const [altLoading, setAltLoading] = useState(false);
  const [compareUrls, setCompareUrls] = useState<string[]>([]);
  const [compareRows, setCompareRows] = useState<Record<string, unknown>[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [installPrompt, setInstallPrompt] = useState<Event | null>(null);
  const [installed, setInstalled] = useState(false);
  const [launching, setLaunching] = useState("");
  const [allowance, setAllowance] = useState<PlanetAllowance | null>(null);
  const [allowanceState, setAllowanceState] =
    useState<"loading" | "ready" | "unavailable">("loading");
  const [lockedPlanetUrl, setLockedPlanetUrl] = useState<string | null>(null);
  const [lockedResetDate, setLockedResetDate] = useState<string | null>(null);
  const exploreSeq = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const slowTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const viewerCharged = useRef<Set<string>>(new Set());
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const sheetCloseRef = useRef<HTMLButtonElement | null>(null);
  const sheetReturnFocus = useRef<HTMLElement | null>(null);

  function closeSheet() {
    setSheet(null);
    const target = sheetReturnFocus.current;
    sheetReturnFocus.current = null;
    if (target?.isConnected) {
      window.requestAnimationFrame(() => target.focus({ preventScroll: true }));
    }
  }

  /* Planet-world sheet: remember where focus came from, move focus
   * into the world, trap Tab inside it, Esc steps back out, lock
   * background scroll, and rewind to the top when stepping from one
   * related planet straight into another. */
  useEffect(() => {
    if (!sheet) return;
    const active = document.activeElement as HTMLElement | null;
    if (active && !sheetRef.current?.contains(active)) {
      sheetReturnFocus.current = active;
    }
    sheetRef.current?.scrollTo({ top: 0 });
    sheetCloseRef.current?.focus({ preventScroll: true });
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); closeSheet(); return; }
      if (e.key !== "Tab" || !sheetRef.current) return;
      const focusables = Array.from(sheetRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])',
      )).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault(); last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault(); first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet?.url]);

  const loadLibrary = useCallback(async () => {
    const r = await godGet<Library>("tools/library", true);
    if (r.live && r.data) setLibrary(r.data);
  }, []);

  const loadAllowance = useCallback(async () => {
    const r = await godGet<PlanetAllowance>("tools/planet-allowance", true);
    if (r.live && r.data && typeof r.data.explored_count === "number") {
      setAllowance(r.data); setAllowanceState("ready");
    } else {
      // Older API / endpoint unavailable: meter labelled unavailable,
      // directory fails open (no lock) — never break browsing.
      setAllowanceState("unavailable");
    }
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
        ? `1 credit charged for the Magic of AI Multiverse ${action === "open_inside" ? "inside experience" : "launcher handoff"} — ${t.name} itself is free at its official site.`
        : `Owner/free: 0 credits charged for ${t.name}.`);
      void loadAllowance();
      return true;
    }
    setError(r.error || "Launch could not be completed — no credit was charged. Check your credit balance (Buy Credits) or subscription, then retry.");
    return false;
  }

  async function launchExternal(t: DirTool, action: "launch" | "download") {
    if (lockedPlanetUrl === t.url) {
      setNotice("🔒 Planet allowance used up — portals are locked until you upgrade or your allowance resets. Revisits and favorites still work; previewing and cast talk stay free.");
      return;
    }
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
    void loadAllowance();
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
  }, [load, loadLibrary, loadAllowance]);

  function onSearch(v: string) {
    setQ(v);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void load(1, v, category, basis, tier, skill, sort), 350);
  }

  async function openSheet(t: DirTool) {
    // Sheet opens immediately as the planet preview; the explore
    // check decides whether its portals are unlocked or locked.
    const seq = ++exploreSeq.current;
    setSheet(t); setAlternatives([]); setAltLoading(true);
    setLockedPlanetUrl(null); setLockedResetDate(null);
    const [explore, alt] = await Promise.all([
      godPost<PlanetExploreResult>("tools/planet-explore",
        { planet_id: t.url }, true),
      godGet<{ alternatives: DirTool[] }>(
        `tools/alternatives?url=${encodeURIComponent(t.url)}&limit=6`, true),
    ]);
    if (seq !== exploreSeq.current) return; // stepped into another planet
    setAltLoading(false);
    if (alt.live && alt.data) setAlternatives(alt.data.alternatives);
    if (explore.live) {
      // Counted (new planet) or revisit (never counts again):
      // portals unlocked, meter updated from the response or refetch.
      setLockedPlanetUrl(null);
      if (explore.data &&
          typeof explore.data.explored_count === "number") {
        setAllowance((prev) => ({
          ...(prev ?? { allowance: null, explored_count: 0, remaining: null }),
          ...explore.data,
        } as PlanetAllowance));
        setAllowanceState("ready");
      } else {
        void loadAllowance();
      }
      return;
    }
    const exhausted = explore.status === 403
      ? exhaustedDetail(explore.error) : null;
    if (exhausted) {
      // Preview/teaser stays open, cast talk stays free, portals lock.
      setLockedPlanetUrl(t.url);
      setLockedResetDate(exhausted.reset_date ??
        allowance?.reset_date ?? null);
      if (typeof exhausted.explored_count === "number" ||
          exhausted.allowance !== undefined) {
        setAllowance((prev) => ({
          ...(prev ?? { allowance: null, explored_count: 0, remaining: null }),
          ...exhausted,
        } as PlanetAllowance));
        setAllowanceState("ready");
      } else {
        void loadAllowance();
      }
      setNotice("🪐 Planet allowance used up for this period — previewing is free and cast talk still works, but portals are locked until you upgrade or it resets. Revisits and favorites still work and never count again.");
      return;
    }
    // Fail open: endpoint unavailable (older API) or any other error
    // never locks the directory.
    if (explore.status === 404 || explore.status === 501) {
      setAllowanceState((prev) => prev === "ready" ? prev : "unavailable");
    }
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
  const allowanceUnlimited = !!allowance &&
    (allowance.unlimited === true || allowance.allowance === null);
  const allowanceRemaining = allowance && allowance.allowance !== null
    ? allowance.remaining ??
      Math.max(0, allowance.allowance - allowance.explored_count)
    : null;
  const allowancePct = allowance && allowance.allowance
    ? Math.min(100, Math.round(
        (allowance.explored_count / allowance.allowance) * 100))
    : 0;
  const allowanceReset = formatResetDate(allowance?.reset_date);
  const creditBalance = allowance?.credits?.balance ?? null;
  const creditMonthly = allowance?.credits?.monthly_allowance ?? null;
  const favUrls = new Set(library.favorites.map((t) => t.url));
  const skillRows = meta?.skills?.skills ?? [];

  /** Galaxy name for a tool: meta label when known, else prettified. */
  function galaxyOf(t: DirTool) {
    const hit = (meta?.categories ?? []).find(
      (c) => c.id === t.category || c.label === t.category);
    return hit?.label ?? prettyCategory(t.category);
  }

  function skillChips(t: DirTool, moon = false) {
    if (!t.skill_labels?.length) return null;
    return (
      <p className={`flex flex-wrap ${moon ? "mt-2 gap-1.5" : "mt-1.5 gap-1"}`}>
        {t.skill_labels.slice(0, moon ? 8 : 4).map((label, i) => (
          <button key={label}
            className={moon
              ? "dreamy-moon min-h-[36px] rounded-full border border-cyan-300/40 bg-cyan-500/10 px-3 py-1 text-[11px] font-semibold text-cyan-100 backdrop-blur motion-safe:transition hover:bg-cyan-500/25"
              : "rounded-full border border-cyan-400/30 px-2 py-0.5 text-[10px] text-cyan-200"}
            aria-label={`Filter the directory by skill: ${label} (browsing free)`}
            onClick={() => {
              const id = t.skills?.[i] ?? "";
              if (moon) closeSheet();
              setSkill(id); void load(1, q, category, basis, tier, id, sort);
            }}>
            {moon ? `🌙 ${label}` : label}
          </button>
        ))}
      </p>
    );
  }

  /** Related planet: a small world card that steps straight into
   * that tool's planet (browsing free; launching still 1 credit). */
  function relatedPlanet(t: DirTool) {
    return (
      <li key={t.url}>
        <button type="button"
          className="group flex min-h-[44px] w-full items-center gap-3 rounded-2xl border border-white/10 bg-black/40 p-3 text-left backdrop-blur motion-safe:transition hover:border-violet-300/50 hover:bg-violet-500/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-300"
          aria-label={`Step into ${t.name} Planet — ${t.runs_inside ? "runs inside Magic of AI Multiverse" : "launch portal to its official site"}; looking is free, launching costs 1 credit (owner free)`}
          onClick={() => void openSheet(t)}>
          <span className="shrink-0 motion-safe:transition motion-safe:group-hover:scale-110">
            <PlanetVisual seed={t.name + t.category} size={58}
              label={`Procedural planet for ${t.name}`} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold text-white">{t.name} Planet</span>
            <span className="block text-[11px] text-slate-400">
              {galaxyOf(t)} Galaxy · {t.runs_inside ? "▶ runs inside" : "🚀 launch portal"} ·{" "}
              {meta?.free_basis_labels[t.free_basis] ?? t.free_basis}
            </span>
            <span className="mt-0.5 line-clamp-2 block text-xs text-slate-400">{t.description}</span>
          </span>
          <span className="shrink-0 text-xs font-bold text-violet-200" aria-hidden="true">
            Step in →
          </span>
        </button>
      </li>
    );
  }

  function toolCard(t: DirTool) {
    const fav = favUrls.has(t.url);
    const inCompare = compareUrls.includes(t.url);
    return (
      <li key={t.url}
        className="group rounded-2xl border border-white/10 bg-black/30 p-3 motion-safe:transition hover:border-violet-300/40 hover:bg-violet-500/5 motion-safe:hover:-translate-y-0.5">
        <div className="flex items-start gap-3">
          <button type="button"
            className="shrink-0 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-300"
            aria-label={`Step into ${t.name} Planet in the ${galaxyOf(t)} Galaxy — looking around is free; launching costs 1 credit (owner free)`}
            onClick={() => void openSheet(t)}>
            <span className="block motion-safe:transition motion-safe:group-hover:scale-110">
              <PlanetVisual seed={t.name + t.category} size={62}
                label={`Procedural planet for ${t.name}`} />
            </span>
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <span className="font-semibold text-white">{t.name}</span>
              <span className={`badge shrink-0 ${t.runs_inside ? "badge-green" : "badge-violet"}`}>
                {t.runs_inside ? "▶ Runs in Magic of AI Multiverse" : "External free tool"}
              </span>
            </div>
            <p className="text-[10px] font-semibold uppercase tracking-[.16em] text-violet-300/80">
              🪐 {galaxyOf(t)} Galaxy
            </p>
            <p className="mt-1 text-xs text-slate-400">{t.description}</p>
            {skillChips(t)}
            <p className="mt-1 text-[11px] text-slate-500">
              {meta?.free_basis_labels[t.free_basis] ?? t.free_basis} · Source:{" "}
              {meta?.source_labels[t.source] ?? t.source}
              {t.candidate.startsWith("C_") ? " · Open-source port candidate (not inside yet)" : ""}
              {t.candidate.startsWith("D_") ? " · Free-API candidate (unverified, not inside yet)" : ""}
              {" "}· Launch/open: 1 credit (owner free)
            </p>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <button className="btn-primary min-h-[44px] flex-1 px-4 text-sm font-bold"
            aria-label={`Step into ${t.name} Planet — looking around is free; ${t.runs_inside ? "opening inside" : "launching to its official site"} costs 1 credit, tool free at official site`}
            onClick={() => void openSheet(t)}>
            🪐 Step into world →
            <span className="block text-[10px] font-normal opacity-80">
              free to look · {t.runs_inside ? "open inside" : "launch"} 1 credit
            </span>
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
          ✨ Or visit the in-app equivalent planet in Magic of AI Multiverse →
        </Link>
      </li>
    );
  }

  return (
    <section className="galaxy-panel p-5">
      <h2 className="font-bold text-white">
        🌐 Free AI tools — {TOTAL_FREE_TOOLS_LABEL} cataloged tools (49,725 directory + 428 in-app — a subset, not the total) inside 250,153 app/tool planets = 200,614 run/open inside + 49,539 launch-only
      </h2>
      <p className="mt-0.5 text-xs text-slate-400">
        One app, honest badges:{" "}
        <span className="text-slate-200">
          {(meta?.runs_inside_total ?? 614).toLocaleString("en-US")} run inside
        </span>{" "}
        ({(meta?.in_app_tools ?? 428).toLocaleString("en-US")} ours +{" "}
        {(meta?.embedded_verified ?? 186).toLocaleString("en-US")} embedded-verified free apps), and{" "}
        {(meta?.external_only ?? count).toLocaleString("en-US")} verified external free tools.
        Browsing and searching cards is free. Every action inside Magic of AI Multiverse costs credits:
        open-inside / launch / download handoff = <b className="text-slate-200">1 credit</b> for the
        Magic of AI Multiverse launcher/inside experience — the external tool itself is free at its official
        site and you may go there directly. Owner always free. Stepping into a new planet
        counts toward your monthly planet allowance (revisits and favorites never count
        again); credit-paid actions inside planets never need owner approval. Paid-only, dead and adult tools
        were removed, never padded.
      </p>
      {notice && <p className="mt-2 rounded-lg border border-emerald-400/30 bg-emerald-500/10 p-2 text-xs text-emerald-100" aria-live="polite">{notice}</p>}

      <div className="mt-3 rounded-xl border border-cyan-400/25 bg-cyan-500/5 p-3" aria-live="polite">
        {allowanceState === "ready" && allowance?.owner_all_planets ? null
        : allowanceState === "ready" && allowance ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-slate-200">
                <span className="font-semibold text-white">
                  🪐 Planet allowance{allowance.tier ? ` · ${allowance.tier} plan` : ""}
                </span>{" — "}
                {allowanceUnlimited ? (
                  <>Unlimited — ALL planets, explore freely
                    ({allowance.explored_count.toLocaleString("en-US")} explored
                    {allowance.period ? ` · period ${allowance.period}` : ""})</>
                ) : (
                  <>{allowance.explored_count.toLocaleString("en-US")} /{" "}
                    {allowance.allowance?.toLocaleString("en-US")} new planets explored
                    · {(allowanceRemaining ?? 0).toLocaleString("en-US")} left
                    {allowance.period ? ` · period ${allowance.period}` : ""}</>
                )}
              </p>
              {!allowanceUnlimited && (
                <Link href="/pricing"
                  className="text-xs font-semibold text-cyan-200 underline">
                  Upgrade for more planets →
                </Link>
              )}
            </div>
            {!allowanceUnlimited && (
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"
                role="progressbar" aria-label="Planet allowance used"
                aria-valuemin={0} aria-valuemax={100} aria-valuenow={allowancePct}>
                <div className={`h-full rounded-full ${allowancePct >= 100 ? "bg-amber-400" : "bg-cyan-400"}`}
                  style={{ width: `${allowancePct}%` }} />
              </div>
            )}
            <p className="mt-1.5 text-xs text-slate-400">
              {creditBalance !== null && (
                <>🪙 Credits balance:{" "}
                  <b className="text-slate-200">{creditBalance.toLocaleString("en-US")}</b>
                  {creditMonthly !== null &&
                    <> (monthly allowance {creditMonthly.toLocaleString("en-US")})</>}
                  {" · "}</>
              )}
              {allowanceReset && <>Allowance resets {allowanceReset}. </>}
              Stepping into a new planet counts once; revisits &amp; favorites never
              count again. Credit packs add credits only — they don&apos;t raise your
              planet allowance. Credit-paid actions inside planets never need owner approval.
            </p>
          </>
        ) : allowanceState === "loading" ? (
          <p className="text-xs text-slate-400">🪐 Checking your planet allowance…</p>
        ) : (
          <p className="text-xs text-slate-400">
            🪐 Planet allowance meter unavailable right now — browsing, previews and
            portals still work as before; nothing is locked by this meter.{" "}
            <Link href="/pricing" className="text-cyan-200 underline">
              See planet allowances by plan →
            </Link>
          </p>
        )}
      </div>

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
          <span className="badge badge-green">✓ Magic of AI Multiverse installed</span>
        ) : installPrompt ? (
          <button className="btn-primary min-h-[44px] px-4 text-sm font-bold"
            onClick={() => { (installPrompt as unknown as { prompt: () => void }).prompt(); }}>
            ⬇ Install Magic of AI Multiverse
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
            Curated bundles mixing Magic of AI Multiverse in-app steps with directory tools.
            Browsing/saving free; launching costs 1 credit, in-app work credits on success.
          </p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {collections.map((col) => (
              <div key={col.id} className="rounded-xl border border-white/10 bg-black/30 p-3">
                <p className="font-semibold text-white">{col.name}</p>
                <p className="text-xs text-slate-400">{col.goal} · {col.skill_labels.join(" · ")}</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  In Magic of AI Multiverse: {col.in_app.map((p) => (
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

      {sheet && (() => {
        const hue = seedHue(sheet.name + sheet.category);
        const hue2 = (hue + 70) % 360;
        const hue3 = (hue + 160) % 360;
        const galaxy = galaxyOf(sheet);
        const sheetLocked = lockedPlanetUrl === sheet.url;
        const lockedReset = formatResetDate(
          lockedResetDate ?? allowance?.reset_date);
        const statChips = [
          sheet.runs_inside
            ? "▶ Runs inside Magic of AI Multiverse"
            : "🚀 Launch portal to the official site",
          `Free basis: ${meta?.free_basis_labels[sheet.free_basis] ?? sheet.free_basis}`,
          `Source: ${meta?.source_labels[sheet.source] ?? sheet.source}`,
          "🪙 1-credit handoff · owner free",
          ...(sheet.download_url ? ["⬇ Official download page"] : []),
          ...(sheet.add_to_home ? ["📱 Add-to-home guidance"] : []),
          ...(sheet.candidate.startsWith("C_")
            ? ["Open-source port candidate (not inside yet)"] : []),
          ...(sheet.candidate.startsWith("D_")
            ? ["Free-API candidate (unverified, not inside yet)"] : []),
        ];
        return (
        <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/80 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog" aria-modal="true"
          aria-label={`${sheet.name} Planet — ${sheet.runs_inside ? "runs inside Magic of AI Multiverse" : "launch portal to its official site"}. Looking around is free; launching costs 1 credit (owner free). Press Escape to step back out.`}
          onClick={closeSheet}>
          <div key={sheet.url} ref={sheetRef}
            className="epic-rise relative h-[100dvh] w-full max-w-2xl overflow-y-auto border border-violet-400/30 shadow-2xl sm:h-auto sm:max-h-[92vh] sm:rounded-[2rem]"
            style={{ background:
              `radial-gradient(70% 45% at 18% 0%, hsl(${hue} 90% 55% / .38), transparent 65%),` +
              `radial-gradient(60% 40% at 88% 12%, hsl(${hue2} 90% 55% / .30), transparent 65%),` +
              `radial-gradient(80% 50% at 50% 112%, hsl(${hue3} 85% 45% / .26), transparent 65%),` +
              "linear-gradient(180deg, #0b0e24 0%, #070818 100%)" }}
            onClick={(e) => e.stopPropagation()}>
            <div aria-hidden="true"
              className="dreamy-aurora pointer-events-none absolute inset-0"
              style={{ background:
                `radial-gradient(55% 35% at 12% 6%, hsl(${hue2} 95% 65% / .28), transparent 60%),` +
                `radial-gradient(45% 30% at 90% 22%, hsl(${hue3} 95% 60% / .22), transparent 60%),` +
                `radial-gradient(65% 40% at 50% 105%, hsl(${hue} 90% 55% / .20), transparent 65%)` }} />
            <span aria-hidden="true" className="dreamy-sparkle pointer-events-none absolute right-16 top-14 hidden sm:block">✦</span>
            <span aria-hidden="true" className="dreamy-sparkle pointer-events-none absolute left-8 top-40 hidden sm:block">✦</span>
            <button ref={sheetCloseRef} type="button"
              className="btn-ghost absolute right-4 top-4 z-10 min-h-[44px] min-w-[44px] px-3 backdrop-blur"
              aria-label={`Step back out of ${sheet.name} Planet (Escape)`}
              onClick={closeSheet}>✕</button>
            <div className="relative p-5 pb-10 sm:p-7 sm:pb-10">
            <nav aria-label="World breadcrumb"
              className="pr-14 text-[11px] font-semibold uppercase tracking-[.18em] text-violet-300">
              <Link href="/multiverse" onClick={() => setSheet(null)}
                className="underline decoration-violet-400/50 underline-offset-4 hover:text-white">
                🌌 Multiverse
              </Link>
              <span aria-hidden="true"> → </span>
              <span>{galaxy} Galaxy</span>
              <span aria-hidden="true"> → </span>
              <span aria-current="page" className="text-white">{sheet.name} Planet</span>
            </nav>
            <div className="mt-4 flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
              <div className="relative shrink-0">
                <div aria-hidden="true"
                  className="dreamy-orbit pointer-events-none absolute -inset-3 rounded-full" />
                <div aria-hidden="true"
                  className="dreamy-sun pointer-events-none absolute inset-6 rounded-full opacity-60"
                  style={{ background: `radial-gradient(circle, hsl(${hue} 95% 65% / .45), transparent 70%)` }} />
                <span className="relative block">
                  <PlanetVisual seed={sheet.name + sheet.category} size={176}
                    label={`Procedural planet world for ${sheet.name}`} />
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-[.22em] text-violet-300">
                  🪐 You stepped into a whole new world
                </p>
                <h3 className="mt-1 text-2xl font-black leading-tight text-white sm:text-3xl">
                  {sheet.name} Planet
                </h3>
                <p className="mt-1 text-xs font-semibold text-slate-300">
                  {sheet.name} — {sheet.runs_inside
                    ? "the maker's free app, running inside Magic of AI Multiverse with attribution"
                    : "an external free tool by its maker; this planet is your launch portal to its official site"}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{sheet.description}</p>
                {/* CORE FIRST (James: quest/mini-game/cast sit ON TOP OF
                    the app/tool, never bury or gate it) — primary portal
                    reachable in 1 tap from planet entry. */}
                <div className="mt-3 flex flex-wrap gap-2">
                  {sheet.runs_inside && sheet.embed_url ? (
                    <button type="button" disabled={sheetLocked}
                      className="btn-primary min-h-[52px] flex-1 px-4 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
                      onClick={() => { openViewer({ name: sheet.name, embed_url: sheet.embed_url!, url: sheet.url, key: newKey("open_inside") }); setSheet(null); }}>
                      ▶ Use {sheet.name} now — open inside · 1 credit{sheetLocked ? " · 🔒 allowance" : ""}
                    </button>
                  ) : (
                    <button type="button" disabled={sheetLocked || launching === sheet.url + "launch"}
                      className="btn-primary min-h-[52px] flex-1 px-4 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
                      onClick={() => void launchExternal(sheet, "launch")}>
                      🚀 Use {sheet.name} now — launch official site · 1 credit ↗{sheetLocked ? " · 🔒 allowance" : ""}
                    </button>
                  )}
                  <Link href={sheet.equivalent} onClick={() => setSheet(null)}
                    className="btn-ghost inline-flex min-h-[52px] items-center px-4 text-sm font-semibold">
                    ✨ In-app equivalent
                  </Link>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">Core app/tool first — cast, quest and mini-game moons orbit below as an optional bonus layer.</p>
              </div>
            </div>
            <ul aria-label="World stats"
              className="mt-4 flex flex-wrap justify-center gap-1.5 sm:justify-start">
              {statChips.map((chip) => (
                <li key={chip}
                  className="rounded-full border border-white/15 bg-black/40 px-2.5 py-1 text-[11px] font-semibold text-slate-200 backdrop-blur">
                  {chip}
                </li>
              ))}
              <li className="rounded-full border border-violet-300/30 bg-violet-500/10 px-2.5 py-1 text-[11px] font-semibold backdrop-blur">
                <Link className="text-violet-200 underline" href={sheet.equivalent}
                  onClick={() => setSheet(null)}>
                  ✨ In-app equivalent planet: {sheet.equivalent}
                </Link>
              </li>
            </ul>
            {sheet.skill_labels?.length ? (
              <div className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-[.16em] text-cyan-200">
                  🌙 Skill moons in orbit
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Tap a moon to filter the whole galaxy by that skill — browsing is free.
                </p>
                {skillChips(sheet, true)}
              </div>
            ) : null}
            <p className="mt-4 rounded-2xl border border-violet-300/25 bg-black/40 p-3.5 text-sm leading-relaxed text-violet-100 backdrop-blur">
              {godyGuide(sheet, galaxy)}
            </p>
            {sheetLocked && (
              <div role="alert"
                className="mt-4 rounded-2xl border border-amber-300/50 bg-amber-500/15 p-4 backdrop-blur">
                <p className="text-sm font-bold text-amber-100">
                  🔒 Planet allowance used up — dreamy preview only
                </p>
                <p className="mt-1 text-sm leading-relaxed text-amber-50/90">
                  You&apos;ve explored all the new planets in this period&apos;s
                  allowance{lockedReset ? `, which resets ${lockedReset}` : ""}.
                  Look around and talk with the cast below for free — that&apos;s
                  the teaser. Portals (open inside / launch / download) are locked
                  until you upgrade or your allowance resets. Revisits to planets
                  you&apos;ve already explored and your favorites still work and
                  never count again. Credit packs add credits only — they
                  don&apos;t raise your planet allowance.
                </p>
                <Link href="/pricing" onClick={() => setSheet(null)}
                  className="btn-primary mt-3 inline-flex min-h-[44px] items-center px-4 text-sm font-bold">
                  Upgrade for more planets →
                </Link>
              </div>
            )}
            <PlanetCast planet={sheet.name} galaxy={galaxy}
              skills={sheet.skill_labels ?? []} description={sheet.description}
              runsInside={sheet.runs_inside} equivalent={sheet.equivalent} />
            <PlanetPackagePanel cls={sheet.runs_inside ? "app" : "tool"}
              name={sheet.name} genre={prettyCategory(sheet.category)} setting={galaxy}
              coreLabel={sheet.name} skillLabels={sheet.skill_labels ?? []} />
            <p className="mt-3 rounded-lg border border-amber-400/25 bg-amber-500/10 p-2.5 text-[11px] text-amber-100">
              {DISCLOSURE} No charge if the handoff/viewer fails. Higher tiers pay less on
              higher-cost actions (Multiverse lowest); 1-credit actions stay 1 credit.
            </p>
            <p className="mt-5 text-sm font-bold text-white">🌀 Portals from this planet</p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              {sheetLocked
                ? "🔒 Portals are locked while your planet allowance is used up — preview and cast talk above stay free, and revisits/favorites still work. Upgrade or wait for the reset to open portals again."
                : `Every portal below is a 1-credit Magic of AI Multiverse handoff (owner free), charged only on a successful open/launch — ${sheet.name} itself stays free at its official site.`}
            </p>
            <div className="mt-2.5 space-y-2">
              {sheet.runs_inside && sheet.embed_url && (
                <button className="btn-primary min-h-[52px] w-full px-4 text-left text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={sheetLocked}
                  aria-label={sheetLocked ? `Portal locked: planet allowance used up. Open inside ${sheet.name} unlocks after upgrade or allowance reset.` : undefined}
                  onClick={() => { openViewer({ name: sheet.name, embed_url: sheet.embed_url, url: sheet.url, key: newKey("open_inside") }); setSheet(null); }}>
                  ▶ Portal: Open inside Magic of AI Multiverse — 1 credit{sheetLocked ? " · 🔒 locked (allowance used up)" : ""}
                  <span className="block text-[11px] font-normal opacity-80">Maker&apos;s free app in the in-app viewer; charged only when it loads</span>
                </button>
              )}
              <button className="btn-primary min-h-[52px] block w-full px-4 py-3 text-left text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
                disabled={sheetLocked || launching === sheet.url + "launch"}
                aria-label={sheetLocked ? `Portal locked: planet allowance used up. Launching ${sheet.name} unlocks after upgrade or allowance reset.` : undefined}
                onClick={() => void launchExternal(sheet, "launch")}>
                🚀 Portal: Launch official site — 1 credit ↗{sheetLocked ? " · 🔒 locked (allowance used up)" : ""}
                <span className="block text-[11px] font-normal opacity-80">Launch portal to {sheet.name}&apos;s official site, under its real name — opens on your phone/browser; the tool is free there, go directly if you prefer</span>
              </button>
              {sheet.download_url && (
                <button className="btn-ghost min-h-[52px] block w-full px-4 py-3 text-left text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={sheetLocked || launching === sheet.url + "download"}
                  aria-label={sheetLocked ? `Portal locked: planet allowance used up. Downloading ${sheet.name} unlocks after upgrade or allowance reset.` : undefined}
                  onClick={() => void launchExternal(sheet, "download")}>
                  ⬇ Portal: {sheet.download_label || "Download / get the app"} — 1 credit ↗{sheetLocked ? " · 🔒 locked (allowance used up)" : ""}
                  <span className="block text-[11px] font-normal opacity-80">Official page only — downloads are never hosted by Magic of AI Multiverse; credit is for the launcher, not the download</span>
                </button>
              )}
              {!sheetLocked && sheet.add_to_home && (
                <p className="rounded-xl border border-white/10 bg-black/30 p-3 text-xs text-slate-300">
                  📱 <span className="font-semibold text-white">Put it on your phone:</span> launch it,
                  then browser menu → <span className="text-white">Add to Home screen</span>. Or keep
                  everything in one place with the Magic of AI Multiverse install button above and ★ Save here.
                </p>
              )}
              {sheetLocked ? (
                <button type="button" disabled
                  className="btn-ghost min-h-[52px] block w-full cursor-not-allowed px-4 py-3 text-left text-sm font-semibold opacity-50"
                  aria-label="Portal locked: planet allowance used up. The in-app equivalent planet unlocks after upgrade or allowance reset.">
                  ✨ Portal: In-app equivalent planet in Magic of AI Multiverse · 🔒 locked (allowance used up)
                  <span className="block text-[11px] font-normal opacity-80">Preview and cast talk stay free; revisits and favorites still work</span>
                </button>
              ) : (
                <Link className="btn-ghost min-h-[52px] block w-full px-4 py-3 text-left text-sm font-semibold"
                  href={sheet.equivalent} onClick={() => setSheet(null)}>
                  ✨ Portal: In-app equivalent planet in Magic of AI Multiverse →
                  <span className="block text-[11px] font-normal opacity-80">Do it without leaving the multiverse — credits only on real success, owner free</span>
                </Link>
              )}
              <button className="btn-ghost min-h-[48px] w-full px-4 text-sm"
                aria-pressed={favUrls.has(sheet.url)}
                onClick={() => void toggleFavorite(sheet)}>
                {favUrls.has(sheet.url) ? "★ Saved to your library (saving free)" : "☆ Save to your library (free)"}
              </button>
              <div className="flex flex-wrap gap-2">
                <button className="btn-ghost min-h-[48px] flex-1 px-4 text-sm"
                  aria-pressed={compareUrls.includes(sheet.url)}
                  aria-label={`Compare ${sheet.name} side by side with other planets (browsing free)`}
                  onClick={() => void toggleCompare(sheet)}>
                  {compareUrls.includes(sheet.url) ? "✓ In compare (free)" : "⚖ Compare this planet (free)"}
                </button>
                <button className="btn-ghost min-h-[48px] flex-1 px-4 text-sm"
                  aria-label={`Add ${sheet.name} to your workflow plan goal (free to add; building the plan costs 2 credits, owner free)`}
                  onClick={() => {
                    setGoal((prev) => prev.trim()
                      ? `${prev.trim()}, then use ${sheet.name}`
                      : `Use ${sheet.name} from the ${galaxy} Galaxy`);
                    setNotice(`${sheet.name} added to your workflow goal below — building the plan costs 2 credits (owner free), adding is free.`);
                    closeSheet();
                  }}>
                  🧭 Add to workflow plan (free)
                </button>
              </div>
            </div>
            <PlanetQuestLayer planet={sheet.name} galaxy={galaxy}
              skills={sheet.skill_labels ?? []} coreLabel={sheet.name} />
            <div className="mt-6">
              <p className="text-sm font-bold text-white">🪐 Related planets in nearby orbit</p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Same skills, different worlds — step straight into another planet.
                Looking around is free; launching from there is the usual 1-credit
                handoff (owner free), and each tool keeps its real name.
              </p>
              {altLoading ? (
                <p className="mt-2 text-xs text-slate-400" aria-live="polite">
                  🔭 Charting nearby planets…
                </p>
              ) : alternatives.length > 0 ? (
                <ul className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  {alternatives.slice(0, 6).map(relatedPlanet)}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-slate-400">
                  No related planets charted for this world yet — the in-app
                  equivalent planet above is your nearest neighbor.
                </p>
              )}
            </div>
            </div>
          </div>
        </div>
        );
      })()}

      {viewer && (
        <div className="mt-4 rounded-xl border border-emerald-400/30 bg-black/40 p-3" role="region" aria-label={`Embedded tool viewer: ${viewer.name}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-white">▶ {viewer.name} — running inside Magic of AI Multiverse</p>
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
            Opening it inside costs 1 credit for the Magic of AI Multiverse inside experience,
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
        <p className="text-sm font-semibold text-white">✨ Plan it with all {TOTAL_FREE_TOOLS_LABEL} cataloged tools</p>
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
                      {st.kind === "embedded_free" ? "▶ Run inside Magic of AI Multiverse · 1 credit" : "Open in Magic of AI Multiverse →"}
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
                  if (navigator.share) void navigator.share({ title: "Magic of AI Multiverse workflow", text });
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
          <option value="inside">▶ Runs in Magic of AI Multiverse (embedded)</option>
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
