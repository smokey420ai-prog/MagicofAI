#!/usr/bin/env node
/* Magic of AI Multiverse — v39 static full scan (read-only, no deps).
 *
 * Usage:
 *   node scripts/full-scan-v39.mjs            human table + lists + JSON summary
 *   node scripts/full-scan-v39.mjs --json     JSON only
 *   node scripts/full-scan-v39.mjs --strict   exit 1 if any check FAILs
 *                                             (default report mode: exit 0)
 *
 * Static source evidence only: this does NOT prove live deploy state,
 * signed-in behaviour, Stripe state, or runtime rendering. Parallel
 * agents may be mid-edit; generatedAt timestamps the snapshot.
 * Secrets are reported as file:line + pattern name only, never values.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const STRICT = process.argv.includes("--strict");
const JSON_ONLY = process.argv.includes("--json");
const GENERATED_AT = new Date().toISOString();

const rel = (p) => path.relative(ROOT, p).split(path.sep).join("/");
const exists = (p) => fs.existsSync(path.join(ROOT, p));
const read = (p) => { try { return fs.readFileSync(path.join(ROOT, p), "utf8"); } catch { return ""; } };

function walk(dir, exts, out = []) {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) return out;
  for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
    if (["node_modules", ".next", "__pycache__", ".git", ".venv", "venv", "site-packages"].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, exts, out);
    else if (!exts || exts.some((x) => e.name.endsWith(x))) out.push(p.split(path.sep).join("/"));
  }
  return out.sort();
}
const lineOf = (text, idx) => text.slice(0, idx).split("\n").length;
function grepLines(files, regex, { exclude = () => false } = {}) {
  const hits = [];
  for (const f of files) {
    if (exclude(f)) continue;
    const lines = read(f).split("\n");
    lines.forEach((line, i) => {
      regex.lastIndex = 0;
      let m;
      while ((m = regex.exec(line)) !== null) {
        hits.push({ file: f, line: i + 1, match: m[0], text: line.trim().slice(0, 220) });
        if (!regex.global) break;
        if (m[0] === "") regex.lastIndex++;
      }
    });
  }
  return hits;
}

/* ---------------- check bookkeeping ---------------- */
const areas = [];
function area(name, scanned, scannedLabel) {
  const a = { area: name, scanned, scannedLabel, checks: [], evidence: {} };
  areas.push(a);
  return {
    a,
    check(checkName, status, detail, severity = "medium") {
      a.checks.push({ name: checkName, status, detail, severity: status === "pass" ? null : severity });
    },
    pass(n, d) { this.check(n, "pass", d); },
    fail(n, d, sev = "medium") { this.check(n, "fail", d, sev); },
    queued(n, d, sev = "low") { this.check(n, "queued", d, sev); },
    ev(key, value) { a.evidence[key] = value; },
  };
}

/* ---------------- routes + hrefs ---------------- */
function routeOf(file, leaf) {
  let dir = path.posix.dirname(file.replace("apps/web/app/", "").replace("apps/web/app", ""));
  if (dir === ".") dir = "";
  const segs = dir.split("/").filter((s) => s && !/^\(.*\)$/.test(s) && !s.startsWith("@"));
  return "/" + segs.join("/");
}
const pageFiles = walk("apps/web/app", ["/page.tsx", "page.tsx"]).filter((f) => f.endsWith("/page.tsx") || f === "apps/web/app/page.tsx");
const apiRouteFiles = walk("apps/web/app/api", ["route.ts"]);
const pageRoutes = [...new Set(pageFiles.map((f) => routeOf(f)))].sort();
const apiRoutes = [...new Set(apiRouteFiles.map((f) => routeOf(f)))].sort();
function routeRegex(route) {
  const parts = route.split("/").filter(Boolean).map((s) => {
    if (/^\[\[\.\.\..+\]\]$/.test(s)) return "(?:/.*)?";
    if (/^\[\.\.\..+\]$/.test(s)) return "/.+";
    if (/^\[.+\]$/.test(s)) return "/[^/]+";
    return "/" + s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  });
  return new RegExp("^" + (parts.join("") || "/") + "$");
}
const pageRes = pageRoutes.map(routeRegex);
const apiRes = apiRoutes.map(routeRegex);
const GENERATED = new Set(["/robots.txt", "/sitemap.xml", "/manifest.webmanifest", "/sw.js", "/favicon.ico"]);
function hrefResolves(href) {
  const clean = href.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  if (GENERATED.has(clean)) return "generated/public";
  if (pageRes.some((r) => r.test(clean))) return "page";
  if (apiRes.some((r) => r.test(clean))) return "api-route";
  if (exists("apps/web/public" + clean) && fs.statSync(path.join(ROOT, "apps/web/public" + clean)).isFile()) return "public-file";
  return null;
}

const uiFiles = [...walk("apps/web/app", [".tsx", ".ts"]), ...walk("apps/web/components", [".tsx", ".ts"])];
const hrefOccurrences = []; // {href,file,line,kind}
let dynamicHrefs = 0;
for (const f of uiFiles) {
  const text = read(f);
  const patterns = [
    { kind: 'href="..."', re: /href\s*=\s*"(\/[^"]*)"/g },
    { kind: "href={'...'}", re: /href\s*=\s*\{\s*["'](\/[^"']*)["']\s*\}/g },
    { kind: 'href: "..."', re: /\bhref\s*:\s*"(\/[^"]*)"/g },
    { kind: "href={`...`}", re: /href\s*=\s*\{\s*`(\/[^`]*)`\s*\}/g },
    { kind: "href: `...`", re: /\bhref\s*:\s*`(\/[^`]*)`/g },
  ];
  for (const { kind, re } of patterns) {
    let m;
    while ((m = re.exec(text)) !== null) {
      let href = m[1];
      if (href.includes("${")) {
        dynamicHrefs++;
        href = href.slice(0, href.indexOf("${")).replace(/\/+$/, "") || "/";
        // Static prefix must be a prefix of some page/api route (a dynamic
        // segment follows, e.g. /api/backend/${path} -> /api/backend/[...path]).
        // A mid-segment prefix (e.g. /planets/app-${id}) checks its parent.
        const parent = href.includes("/") ? href.slice(0, href.lastIndexOf("/")) || "/" : href;
        const ok = [...pageRoutes, ...apiRoutes].some((r) =>
          r === href || r.startsWith(href + "/") || r === parent || r.startsWith(parent + "/")) ||
          hrefResolves(href);
        hrefOccurrences.push({ href: m[1], file: f, line: lineOf(text, m.index), kind, dynamicPrefix: href, resolves: ok ? "dynamic-prefix" : null });
      } else {
        hrefOccurrences.push({ href, file: f, line: lineOf(text, m.index), kind, resolves: hrefResolves(href) });
      }
    }
  }
}
const missingByHref = new Map();
for (const h of hrefOccurrences) {
  if (h.resolves) continue;
  const key = h.href.split(/[?#]/)[0];
  if (!missingByHref.has(key)) missingByHref.set(key, { href: key, count: 0, locations: [] });
  const e = missingByHref.get(key);
  e.count++;
  if (e.locations.length < 5) e.locations.push(`${h.file}:${h.line}`);
}
const missingHrefs = [...missingByHref.values()].sort((a, b) => a.href.localeCompare(b.href));
const hrefKinds = {};
for (const h of hrefOccurrences) hrefKinds[h.kind] = (hrefKinds[h.kind] || 0) + 1;

{
  const A = area("Routes + internal hrefs", hrefOccurrences.length, "href occurrences (app+components)");
  A.ev("pageRouteCount", pageRoutes.length);
  A.ev("apiRouteCount", apiRoutes.length);
  A.ev("hrefOccurrences", hrefOccurrences.length);
  A.ev("hrefKinds", hrefKinds);
  A.ev("uniqueHrefs", new Set(hrefOccurrences.map((h) => h.href.split(/[?#]/)[0])).size);
  A.ev("dynamicTemplateHrefs", dynamicHrefs);
  A.ev("missingHrefs", missingHrefs);
  A.ev("pageRoutes", pageRoutes);
  if (pageRoutes.length > 0) A.pass("page routes enumerated", `${pageRoutes.length} page routes, ${apiRoutes.length} api route.ts routes`);
  else A.fail("page routes enumerated", "0 page routes found", "high");
  if (missingHrefs.length === 0) A.pass("all internal href literals resolve", `${hrefOccurrences.length} occurrences, 0 missing targets`);
  else A.fail("all internal href literals resolve", `${missingHrefs.length} unique missing target(s), ${missingHrefs.reduce((n, x) => n + x.count, 0)} occurrence(s) — see missingHrefs`, "high");
  A.queued("runtime navigation / signed-in reachability", "static only; middleware/layout gates scanned separately, live click-through not proven", "low");
}

/* ---------------- counts / copy ---------------- */
const copyFiles = [...walk("apps/web/app", [".tsx", ".ts"]), ...walk("apps/web/components", [".tsx", ".ts"]),
  ...walk("apps/web/lib", [".ts", ".tsx"]), "apps/web/public/manifest.webmanifest"]
  .filter((f) => f !== "apps/web/lib/version.ts");
const STALE = ["50,153", "23,068", "10,246", "200,153", "150,153"];
const HISTORICAL = /stale|corrected|formerly|previously|old total|no longer|was \d|used to/i;
const staleHits = [], staleHistorical = [];
for (const s of STALE) {
  const re = new RegExp(`(?<![0-9,])${s.replace(",", ",")}(?![0-9])`, "g");
  for (const h of grepLines(copyFiles, re)) {
    const cls = /^(\/\/|\/\*|\*)/.test(h.text) ? "comment (not rendered)" : "user-facing";
    const entry = { pattern: s, file: h.file, line: h.line, class: cls, text: h.text };
    (HISTORICAL.test(h.text) ? staleHistorical : staleHits).push(entry);
  }
}
const EXACT = ["1,000,153", "250,153", "200,614", "49,539", "80,000", "26,000"];
const exactCounts = {};
for (const s of EXACT) {
  const re = new RegExp(`(?<![0-9,])${s}(?![0-9])`, "g");
  const hits = grepLines(copyFiles, re);
  exactCounts[s] = { occurrences: hits.length, files: new Set(hits.map((h) => h.file)).size,
    sample: hits.slice(0, 4).map((h) => `${h.file}:${h.line}`) };
}
const horrorNear = grepLines(copyFiles, /26,000[^\n]{0,60}[Hh]orror|[Hh]orror[^\n]{0,60}26,000/g);
const cartoonNear = grepLines(copyFiles, /80,000[^\n]{0,60}[Cc]artoon|[Cc]artoon[^\n]{0,60}80,000/g);
{
  const A = area("Counts / stale copy", copyFiles.length, "user-facing files (excl. version.ts history, docs, tests)");
  A.ev("staleHits", staleHits);
  A.ev("staleHistoricalMentions", staleHistorical);
  A.ev("exactCounts", exactCounts);
  A.ev("horror26000Near", horrorNear.slice(0, 6).map((h) => `${h.file}:${h.line}`));
  A.ev("cartoon80000Near", cartoonNear.slice(0, 6).map((h) => `${h.file}:${h.line}`));
  if (staleHits.length === 0) A.pass("no stale totals in user-facing copy", `patterns ${STALE.join(" / ")}: 0 non-historical hits`);
  else A.fail("no stale totals in user-facing copy",
    `${staleHits.length} hit(s): ${staleHits.map((h) => `${h.file}:${h.line} [${h.pattern}, ${h.class}]`).join(", ")} (parallel agent may be fixing; snapshot ${GENERATED_AT})`,
    staleHits.every((h) => h.class.startsWith("comment")) ? "medium" : "high");
  for (const s of EXACT) {
    if (exactCounts[s].occurrences > 0) A.pass(`exact string ${s} present`, `${exactCounts[s].occurrences} occurrence(s) in ${exactCounts[s].files} file(s), e.g. ${exactCounts[s].sample[0]}`);
    else A.fail(`exact string ${s} present`, "not found outside version.ts", "high");
  }
  if (read("apps/web/public/manifest.webmanifest").includes("1,000,153")) A.pass("manifest carries 1,000,153", "apps/web/public/manifest.webmanifest");
  else A.fail("manifest carries 1,000,153", "manifest description lacks exact total", "medium");
  if (horrorNear.length) A.pass("26,000 tied to Horror", horrorNear.slice(0, 3).map((h) => `${h.file}:${h.line}`).join(", "));
  else A.queued("26,000 tied to Horror", "26,000 present but no same-line Horror tie found", "low");
  if (cartoonNear.length) A.pass("80,000 tied to Cartoon", cartoonNear.slice(0, 3).map((h) => `${h.file}:${h.line}`).join(", "));
  else A.queued("80,000 tied to Cartoon", "80,000 present but no same-line Cartoon tie found", "low");
}

/* ---------------- PWA ---------------- */
{
  const A = area("PWA manifest / SW / update", 3, "manifest + sw.js + version.ts");
  let manifest = null;
  try { manifest = JSON.parse(read("apps/web/public/manifest.webmanifest")); } catch { /* handled below */ }
  const versionTs = read("apps/web/lib/version.ts");
  const sw = read("apps/web/public/sw.js");
  const swVersionTs = (versionTs.match(/SW_VERSION\s*=\s*"([^"]+)"/) || [])[1] || null;
  const swVersionJs = (sw.match(/SW_VERSION\s*=\s*"([^"]+)"/) || [])[1] || null;
  const icons = (manifest?.icons || []).map((i) => ({ src: i.src, sizes: i.sizes, purpose: i.purpose || "any",
    exists: exists("apps/web/public" + i.src) }));
  const shortcutUrls = (manifest?.shortcuts || []).map((s) => ({ url: s.url, resolves: hrefResolves(s.url) }));
  A.ev("manifestFields", manifest ? Object.keys(manifest).sort() : null);
  A.ev("manifestName", manifest?.name || null);
  A.ev("manifestStartUrl", manifest?.start_url || null);
  A.ev("manifestDisplay", manifest?.display || null);
  A.ev("icons", icons);
  A.ev("shortcuts", shortcutUrls);
  A.ev("swVersionInVersionTs", swVersionTs);
  A.ev("swVersionInSwJs", swVersionJs);
  const required = ["name", "short_name", "start_url", "display", "icons", "theme_color", "background_color"];
  const missingFields = required.filter((k) => !manifest || !(k in manifest));
  if (manifest && missingFields.length === 0) A.pass("manifest parses with required fields", required.join(", "));
  else A.fail("manifest parses with required fields", `missing: ${missingFields.join(", ") || "unparseable"}`, "high");
  if (icons.length && icons.every((i) => i.exists)) A.pass("manifest icons exist in public/", icons.map((i) => `${i.src} ${i.sizes}`).join(", "));
  else A.fail("manifest icons exist in public/", JSON.stringify(icons.filter((i) => !i.exists)), "high");
  if (swVersionTs && swVersionTs === swVersionJs) A.pass("sw.js SW_VERSION matches lib/version.ts", swVersionTs);
  else A.fail("sw.js SW_VERSION matches lib/version.ts", `version.ts=${swVersionTs} sw.js=${swVersionJs} (may be mid-integration)`, "high");
  if (pageRoutes.includes("/update")) A.pass("/update route exists", "apps/web/app/update/page.tsx");
  else A.fail("/update route exists", "no /update page route", "high");
  const badShortcuts = shortcutUrls.filter((s) => !s.resolves);
  if (shortcutUrls.length && badShortcuts.length === 0) A.pass("manifest shortcut urls resolve", shortcutUrls.map((s) => s.url).join(", "));
  else if (shortcutUrls.length) A.fail("manifest shortcut urls resolve", JSON.stringify(badShortcuts), "medium");
  else A.queued("manifest shortcut urls resolve", "no shortcuts declared", "low");
  A.queued("install prompt / offline behaviour on device", "static only; not proven on a phone", "low");
}

/* ---------------- public docs closure + gated routes ---------------- */
{
  const main = read("apps/api/main.py");
  const mw = read("apps/web/middleware.ts");
  const userLayout = read("apps/web/app/(user)/layout.tsx");
  const ownerLayout = read("apps/web/app/(owner)/layout.tsx");
  const A = area("Public docs closure + gated routes", 4, "api main.py + middleware + user/owner layouts");
  const docsEvidence = ["docs_url", "redoc_url", "openapi_url"].map((k) => {
    const idx = main.indexOf(k);
    return idx >= 0 ? `apps/api/main.py:${lineOf(main, idx)} ${main.slice(idx, main.indexOf("\n", idx)).trim()}` : `${k}: NOT FOUND`;
  });
  A.ev("docsEvidence", docsEvidence);
  A.ev("middlewareOwnerGate", /\/owner/.test(mw) && /role !== "owner"/.test(mw));
  A.ev("middlewareAuthGate", /\/sign-in/.test(mw));
  A.ev("userLayoutGate", /getSession/.test(userLayout) && /redirect\("\/sign-in"\)/.test(userLayout));
  A.ev("ownerLayoutGate", /session\.role !== "owner"/.test(ownerLayout));
  const docsClosed = /docs_url\s*=.*None/.test(main) && /redoc_url\s*=.*None/.test(main) && /openapi_url\s*=.*None/.test(main);
  if (docsClosed) A.pass("FastAPI docs/redoc/openapi can be None (closed)", docsEvidence.join(" | "));
  else A.fail("FastAPI docs/redoc/openapi can be None (closed)", docsEvidence.join(" | "), "high");
  if (A.a.evidence.middlewareOwnerGate && A.a.evidence.ownerLayoutGate) A.pass("owner routes gated (middleware + owner layout)", "role!==owner redirected in both layers (static)");
  else A.fail("owner routes gated (middleware + owner layout)", `middleware=${A.a.evidence.middlewareOwnerGate} layout=${A.a.evidence.ownerLayoutGate}`, "high");
  if (A.a.evidence.middlewareAuthGate && A.a.evidence.userLayoutGate) A.pass("user routes auth-gated (middleware + user layout)", "no session/role -> /sign-in (static)");
  else A.fail("user routes auth-gated (middleware + user layout)", `middleware=${A.a.evidence.middlewareAuthGate} layout=${A.a.evidence.userLayoutGate}`, "high");
  A.queued("live /docs /redoc /openapi.json 404 + signed-in denial proof", "needs live/signed-in check; not done in static scan", "medium");
}

/* ---------------- credit registry parity ---------------- */
function parsePyDict(text, name) {
  const start = text.indexOf(name);
  if (start < 0) return {};
  const open = text.indexOf("{", start);
  let depth = 0, end = open;
  for (; end < text.length; end++) {
    if (text[end] === "{") depth++;
    if (text[end] === "}" && --depth === 0) break;
  }
  const body = text.slice(open, end + 1).replace(/#[^\n]*/g, "");
  const out = {};
  for (const m of body.matchAll(/"([a-z0-9_]+)"\s*:\s*(\d+(?:\.\d+)?)/g)) out[m[1]] = Number(m[2]);
  return out;
}
const pyCosts = parsePyDict(read("apps/api/core/credits.py"), "CREDIT_COSTS");
const tsCosts = {};
for (const m of read("apps/web/lib/creditPolicy.ts").matchAll(/action:\s*"([a-z0-9_]+)"[^}]*?baseCost:\s*(\d+)/g)) tsCosts[m[1]] = Number(m[2]);
{
  const A = area("Credit registry parity", Object.keys(pyCosts).length + Object.keys(tsCosts).length, "py CREDIT_COSTS + ts CREDIT_ACTION_REGISTRY entries");
  const onlyPy = Object.keys(pyCosts).filter((k) => !(k in tsCosts)).sort();
  const onlyTs = Object.keys(tsCosts).filter((k) => !(k in pyCosts)).sort();
  const costDiffs = Object.keys(pyCosts).filter((k) => k in tsCosts && pyCosts[k] !== tsCosts[k])
    .map((k) => ({ action: k, py: pyCosts[k], ts: tsCosts[k] }));
  A.ev("pyCount", Object.keys(pyCosts).length);
  A.ev("tsCount", Object.keys(tsCosts).length);
  A.ev("onlyInPy", onlyPy);
  A.ev("onlyInTs", onlyTs);
  A.ev("costDiffs", costDiffs);
  A.ev("partyHost", { py: pyCosts.party_host ?? null, ts: tsCosts.party_host ?? null });
  if (!onlyPy.length && !onlyTs.length && !costDiffs.length && Object.keys(pyCosts).length > 0)
    A.pass("action sets + base costs identical", `${Object.keys(pyCosts).length} actions both sides`);
  else A.fail("action sets + base costs identical",
    `onlyPy=[${onlyPy}] onlyTs=[${onlyTs}] costDiffs=${JSON.stringify(costDiffs)}`, "high");
}

/* ---------------- tiers / packs ---------------- */
{
  const tiersTs = read("apps/web/lib/tiers.ts");
  const plansPy = read("apps/api/core/plans.py");
  const creditsPy = read("apps/api/core/credits.py");
  const allowancePy = read("apps/api/core/planet_access.py");
  const IDS = ["starter", "creator", "pro", "studio", "universe", "multiverse"];
  const EXPECT_CENTS = { starter: 500, creator: 1000, pro: 2000, studio: 5000, universe: 7000, multiverse: 10000 };
  const EXPECT_CREDITS = { starter: 500, creator: 1500, pro: 4000, studio: 10000, universe: 15000, multiverse: 30000 };
  const EXPECT_PLANETS = { starter: 1000, creator: 5000, pro: 15000, studio: 30000, universe: 45000, multiverse: null };
  const web = {};
  for (const id of IDS) {
    const block = tiersTs.match(new RegExp(`id:\\s*"${id}",[\\s\\S]{0,400}?planets:\\s*(null|\\d+)`));
    const seg = block ? block[0] : "";
    web[id] = {
      priceUsd: Number((seg.match(/price:\s*(\d+)/) || [])[1] ?? NaN),
      monthlyCredits: Number((seg.match(/monthlyCredits:\s*(\d+)/) || [])[1] ?? NaN),
      planets: seg.match(/planets:\s*null/) ? null : Number((seg.match(/planets:\s*(\d+)/) || [])[1] ?? NaN),
    };
  }
  const apiCents = {};
  for (const id of IDS) {
    const m = plansPy.match(new RegExp(`${id.toUpperCase()}_PRICE_CENTS\\s*=\\s*(\\d+)`));
    apiCents[id] = m ? Number(m[1]) : null;
  }
  const monthly = parsePyDict(creditsPy, "MONTHLY_CREDITS");
  const allowance = {};
  {
    const start = allowancePy.indexOf("PLANET_ALLOWANCE");
    const body = start >= 0 ? allowancePy.slice(start, allowancePy.indexOf("}", start)) : "";
    for (const id of [...IDS, "trial"]) {
      const m = body.match(new RegExp(`"${id}"\\s*:\\s*(None|\\d+)`));
      allowance[id] = m ? (m[1] === "None" ? null : Number(m[1])) : undefined;
    }
  }
  const webPacks = [...tiersTs.matchAll(/\{\s*credits:\s*(\d+),\s*price:\s*(\d+)\s*\}/g)]
    .map((m) => ({ credits: Number(m[1]), priceUsd: Number(m[2]) }));
  const pyPackBody = (creditsPy.match(/CREDIT_PACKS[^=]*=\s*\{([^}]*)\}/) || [])[1] || "";
  const pyPacks = [...pyPackBody.matchAll(/(\d+)\s*:\s*(\d+)/g)]
    .map((m) => ({ credits: Number(m[1]), priceCents: Number(m[2]) }));
  const A = area("Tiers / packs", IDS.length + webPacks.length, "6 tiers + web credit packs");
  A.ev("webTiers", web);
  A.ev("apiPriceCents", apiCents);
  A.ev("apiMonthlyCredits", Object.fromEntries(IDS.map((i) => [i, monthly[i] ?? null])));
  A.ev("apiPlanetAllowance", allowance);
  A.ev("webPacks", webPacks);
  A.ev("apiPacks", pyPacks);
  const priceOk = IDS.every((id) => apiCents[id] === EXPECT_CENTS[id] && web[id].priceUsd * 100 === EXPECT_CENTS[id]);
  if (priceOk) A.pass("6 tier prices 500/1000/2000/5000/7000/10000 cents (web+api)",
    IDS.map((id) => `${id}=${apiCents[id]}`).join(" "));
  else A.fail("6 tier prices 500/1000/2000/5000/7000/10000 cents (web+api)",
    `web=${JSON.stringify(web)} api=${JSON.stringify(apiCents)}`, "high");
  const creditsOk = IDS.every((id) => web[id].monthlyCredits === EXPECT_CREDITS[id] && monthly[id] === EXPECT_CREDITS[id]);
  if (creditsOk) A.pass("tier monthly credits match (web+api)", IDS.map((id) => `${id}=${EXPECT_CREDITS[id]}`).join(" "));
  else A.fail("tier monthly credits match (web+api)",
    `web=${JSON.stringify(Object.fromEntries(IDS.map((i) => [i, web[i].monthlyCredits])))} api=${JSON.stringify(monthly)}`, "high");
  const planetsOk = IDS.every((id) => web[id].planets === EXPECT_PLANETS[id] &&
    (allowance[id] === EXPECT_PLANETS[id] || allowance[id] === undefined));
  if (planetsOk) A.pass("planet allowances 1000/5000/15000/30000/45000/all", `api PLANET_ALLOWANCE=${JSON.stringify(allowance)}`);
  else A.fail("planet allowances 1000/5000/15000/30000/45000/all",
    `web=${JSON.stringify(Object.fromEntries(IDS.map((i) => [i, web[i].planets])))} api=${JSON.stringify(allowance)}`, "high");
  const packsOk = webPacks.length === 10 && pyPacks.length === 10 &&
    webPacks.every((p, i) => pyPacks[i] && pyPacks[i].credits === p.credits && pyPacks[i].priceCents === p.priceUsd * 100);
  if (packsOk) A.pass("10 credit packs identical (web dollars = api cents)",
    webPacks.map((p) => `${p.credits}/$${p.priceUsd}`).join(" "));
  else A.fail("10 credit packs identical (web dollars = api cents)",
    `web=${JSON.stringify(webPacks)} api=${JSON.stringify(pyPacks)}`, "high");
  A.queued("live Stripe prices / checkout proof", "no test charges in this scan; source parity only", "medium");
}

/* ---------------- theater ---------------- */
{
  const th = read("apps/api/core/theater.py");
  const legalBlock = th.slice(th.indexOf("LEGAL_CATALOG"), th.indexOf("ORIGINALS"));
  const originalsBlock = th.slice(th.indexOf("ORIGINALS"), th.indexOf("FREE_NETWORKS") > 0 ? th.indexOf("FREE_NETWORKS") : undefined);
  const networksBlock = th.slice(th.indexOf("FREE_NETWORKS"));
  const legalIds = [...legalBlock.matchAll(/"id":\s*"(legal-[^"]+)"/g)].map((m) => m[1]);
  const true4k = [...legalBlock.matchAll(/"is_4k":\s*True/g)].length;
  const sintel4k = /"title":\s*"Sintel"[\s\S]{0,600}?"is_4k":\s*True/.test(legalBlock);
  const originalsPlayable = [...originalsBlock.matchAll(/"playable":\s*"canvas_animation"/g)].length;
  const originalsTotal = [...originalsBlock.matchAll(/"id":\s*"original-[^"]+"/g)].length ||
    [...originalsBlock.matchAll(/"status":\s*"(premiere|in_production)"/g)].length;
  const netCalls = [...networksBlock.matchAll(/_net\("/g)].length;
  const insideNets = [...networksBlock.matchAll(/mode\s*=\s*"inside_watchable_source"/g)].length;
  const explicitLaunch = [...networksBlock.matchAll(/mode\s*=\s*"launch_only"/g)].length;
  const launchNets = netCalls - insideNets; // _net default mode="launch_only"
  const partyGreps = grepLines(
    ["apps/api/core/credits.py", "apps/web/lib/creditPolicy.ts", "apps/web/components/MagicTheaterClient.tsx", "apps/web/lib/manual.ts"],
    /party[^\n]{0,80}base 2|base 2[^\n]{0,40}party|party_host[^\n]{0,30}\b2\b|2 credits base/gi);
  const partyOneCredit = grepLines(
    [...walk("apps/web/components", [".tsx"]), ...walk("apps/web/lib", [".ts"])].filter((f) => f !== "apps/web/lib/version.ts"),
    /(watch party|party host|hosting a party|host a party)[^\n]{0,60}\b1 credit\b/gi)
    .filter((h) => !/trial pays 1/i.test(h.text));
  const A = area("Theater catalog / networks / party price", legalIds.length + netCalls, "legal titles + free networks in source");
  A.ev("legalCount", legalIds.length);
  A.ev("legalIds", legalIds);
  A.ev("true4kCount", true4k);
  A.ev("sintelIsTrue4k", sintel4k);
  A.ev("originalsTotal", originalsTotal);
  A.ev("originalsPlayable", originalsPlayable);
  A.ev("freeNetworks", { total: netCalls, launchOnly: launchNets, explicitLaunch, inside: insideNets });
  A.ev("partyBase2Evidence", partyGreps.slice(0, 10).map((h) => `${h.file}:${h.line}`));
  A.ev("partyOneCreditSuspects", partyOneCredit.map((h) => ({ file: h.file, line: h.line, text: h.text })));
  if (legalIds.length === 13) A.pass("legal catalog = 13", legalIds.join(", "));
  else A.fail("legal catalog = 13", `found ${legalIds.length}: ${legalIds.join(", ")}`, "high");
  if (true4k === 1 && sintel4k) A.pass("true 4K = 1 (Sintel)", "only Sintel has is_4k True in LEGAL_CATALOG");
  else A.fail("true 4K = 1 (Sintel)", `is_4k True count=${true4k} sintel4k=${sintel4k}`, "high");
  if (originalsPlayable === 8) A.pass("Magic Originals playable = 8", `playable canvas_animation=${originalsPlayable} of ${originalsTotal} originals`);
  else A.fail("Magic Originals playable = 8", `playable=${originalsPlayable} of ${originalsTotal}`, "high");
  if (netCalls === 14 && launchNets === 12 && insideNets === 2)
    A.pass("Free Networks = 14 (12 launch-only + 2 inside sources)", "mode default launch_only; 2 explicit inside_watchable_source");
  else A.fail("Free Networks = 14 (12 launch-only + 2 inside sources)",
    `total=${netCalls} launch=${launchNets} inside=${insideNets}`, "high");
  if (pyCosts.party_host === 2 && tsCosts.party_host === 2 && partyOneCredit.length === 0)
    A.pass("party price base 2 consistent", `credits.py=2 creditPolicy.ts=2, evidence ${partyGreps.slice(0, 4).map((h) => `${h.file}:${h.line}`).join(", ")}`);
  else A.fail("party price base 2 consistent",
    `py=${pyCosts.party_host} ts=${tsCosts.party_host} one-credit suspects=${JSON.stringify(partyOneCredit.map((h) => `${h.file}:${h.line}`))}`, "high");
}

/* ---------------- flagship routes ---------------- */
{
  const FLAGSHIPS = ["aurelion-empyrean", "emberfall-abyss", "valstorm-reach", "storybook-crown-kingdom",
    "moonrise-adventure-isles", "heartlight-animation-vale", "starshield-champions-city",
    "nightbanner-guardians-metropolis", "magic-theater-planet", "starwire", "search-planet",
    "starquest", "magic-pot-world", "team-magic-avenge", "magic-royale", "starphone",
    "manual", "pricing", "legal/refunds"];
  const A = area("Flagship routes", FLAGSHIPS.length, "named flagship routes");
  const results = FLAGSHIPS.map((s) => ({ route: "/" + s, exists: pageRoutes.includes("/" + s) }));
  A.ev("flagships", results);
  const missing = results.filter((r) => !r.exists);
  if (!missing.length) A.pass("all 19 flagship routes exist", results.map((r) => r.route).join(" "));
  else A.fail("all 19 flagship routes exist", `missing: ${missing.map((r) => r.route).join(", ")}`, "high");
}

/* ---------------- sovereign/owner denials + secrets ---------------- */
{
  const ownerRouter = read("apps/api/routers/owner.py");
  const security = read("apps/api/core/security.py");
  const requireOwnerDeps = [...ownerRouter.matchAll(/Depends\(require_owner\)/g)].length;
  const scopedDeps = [...ownerRouter.matchAll(/Depends\(require_owner_assistant_scope\(/g)].length;
  const A = area("Sovereign/owner denials + secrets scan", 0, "owner router deps + apps/ files (secrets, redacted)");
  A.ev("sovereignRoute", pageRoutes.includes("/owner/assistant"));
  A.ev("ownerRouterRequireOwnerDeps", requireOwnerDeps);
  A.ev("ownerRouterScopedDeps", scopedDeps);
  A.ev("securityRequireOwner403", /def require_owner/.test(security) && /HTTP_403_FORBIDDEN/.test(security));
  if (pageRoutes.includes("/owner/assistant")) A.pass("Sovereign route /owner/assistant exists", "page route present; gated per middleware/layout area");
  else A.fail("Sovereign route /owner/assistant exists", "missing", "high");
  if (requireOwnerDeps + scopedDeps > 0 && A.a.evidence.securityRequireOwner403)
    A.pass("owner API auth dependency evidence", `routers/owner.py Depends(require_owner)=${requireOwnerDeps}, scoped=${scopedDeps}; core/security.py require_owner raises 403`);
  else A.fail("owner API auth dependency evidence", `deps=${requireOwnerDeps}+${scopedDeps} security403=${A.a.evidence.securityRequireOwner403}`, "high");
  A.queued("live non-owner denial (403/redirect) proof", "static dependency evidence only; no signed-in probe in this scan", "medium");

  const secretFiles = [...walk("apps", [".py", ".ts", ".tsx", ".js", ".mjs", ".json"])]
    .filter((f) => !f.includes("/tests/") && !/\.test\./.test(f) && !f.includes("node_modules"));
  A.a.scanned = secretFiles.length;
  const PATTERNS = [
    { name: "stripe-live-secret-key", re: /sk_live_[A-Za-z0-9]{8,}/g },
    { name: "aws-access-key-id", re: /\bAKIA[0-9A-Z]{16}\b/g },
    { name: "private-key-block", re: /-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/g },
    { name: "hardcoded-password-literal", re: /\bpassword\b\s*[:=]\s*["'][^"'\n]{4,}["']/gi },
  ];
  const secretHits = [];
  for (const f of secretFiles) {
    const lines = read(f).split("\n");
    lines.forEach((line, i) => {
      for (const p of PATTERNS) {
        p.re.lastIndex = 0;
        if (!p.re.test(line)) continue;
        if (p.name === "hardcoded-password-literal" &&
            /process\.env|os\.environ|getenv|placeholder|example|test|demo|changeme|your[-_ ]|xxx|\*\*\*|label|type\s*=|autocomplete/i.test(line)) continue;
        secretHits.push({ file: f, line: i + 1, pattern: p.name }); // NEVER the value/line text
      }
    });
  }
  A.ev("secretHitsRedacted", secretHits);
  A.ev("secretFilesScanned", secretFiles.length);
  if (!secretHits.length) A.pass("no secret-pattern hits in apps/ (excl. tests)", `${secretFiles.length} files, patterns: ${PATTERNS.map((p) => p.name).join(", ")}`);
  else A.fail("no secret-pattern hits in apps/ (excl. tests)",
    `${secretHits.length} hit(s) redacted: ${secretHits.map((h) => `${h.file}:${h.line} [${h.pattern}]`).join(", ")} — integrator must inspect/rotate if real`, "high");
}

/* ---------------- IP / trademark scan ---------------- */
{
  const TERMS = ["Disney", "DreamWorks", "Pixar", "Marvel", "DC Comics", "Harry Potter", "Hogwarts", "Fortnite", "Odin", "Thor"];
  const files = [...walk("apps/web/app", [".tsx", ".ts"]), ...walk("apps/web/components", [".tsx", ".ts"]),
    ...walk("apps/web/lib", [".ts", ".tsx"])];
  const hits = [];
  for (const term of TERMS) {
    const re = new RegExp(`\\b${term.replace(" ", "\\s+")}\\b`, "gi");
    for (const h of grepLines(files, re)) {
      let cls = "user-facing";
      // Multi-line BLOCKED/BANNED arrays: continuation lines carry no marker,
      // so look back up to 8 lines for an unclosed blocked-list opener.
      const srcLines = read(h.file).split("\n");
      // Prior lines only: the hit line itself may be the array's closing
      // line (… "sonic"];) and must not disqualify itself.
      const prior = srcLines.slice(Math.max(0, h.line - 9), h.line - 1).join("\n");
      const openerIdx = prior.search(/(BLOCKED|BANNED|PROHIBITED|DENYLIST|BLOCKLIST)[^\n]*=\s*\[/);
      const inBlockedList = openerIdx >= 0 && !/\];/.test(prior.slice(openerIdx));
      if (h.file === "apps/web/lib/version.ts") cls = "version-history";
      else if (h.file === "apps/web/lib/manual.ts") cls = "manual";
      else if (inBlockedList || /BLOCKED|BANNED|PROHIBITED|DENY|trademark|not affiliated|no affiliation|never copy|do not use|original names/i.test(h.text)) cls = "blocked/disclaimer";
      else if (/^(\/\/|\/\*|\*)/.test(h.text)) cls = "comment";
      hits.push({ term, file: h.file, line: h.line, class: cls, text: h.text.slice(0, 180) });
    }
  }
  const byClass = {};
  for (const h of hits) byClass[h.class] = (byClass[h.class] || 0) + 1;
  const userFacing = hits.filter((h) => h.class === "user-facing");
  const A = area("IP / trademark scan", files.length, "UI files (app+components+lib)");
  A.ev("terms", TERMS);
  A.ev("hitsByClass", byClass);
  A.ev("hits", hits.slice(0, 300));
  A.ev("hitsTruncated", hits.length > 300);
  if (!userFacing.length) A.pass("no unclassified user-facing IP proper names",
    `${hits.length} total hit(s) classified ${JSON.stringify(byClass)} (blocked/disclaimer, comment, manual, version-history excluded from fail)`);
  else A.fail("no unclassified user-facing IP proper names",
    `${userFacing.length} user-facing hit(s) of ${hits.length} total ${JSON.stringify(byClass)} — see hits[class=user-facing]; human/legal review queued, static grep cannot judge nominative/fair use`, "medium");
  A.queued("legal judgement on classified mentions", "grep classification only; disclaimer/manual/version mentions still need human eyeball", "low");
}

/* ---------------- accessibility static ---------------- */
{
  const files = [...walk("apps/web/app", [".tsx"]), ...walk("apps/web/components", [".tsx"])];
  let imgTotal = 0, imgNoAlt = [], imgSpread = 0;
  let buttonTotal = 0, buttonNoName = [];
  let ariaLabelCount = 0;
  const keyPanelRe = /(Starphone|Theater|Planet|Starquest|Coop|CoOp|Party|Manual|Pricing)/;
  const keyPanels = [];
  for (const f of files) {
    const text = read(f);
    ariaLabelCount += [...text.matchAll(/aria-label\s*=/g)].length;
    for (const m of text.matchAll(/<(img|Image)\b([^>]*)>/g)) {
      imgTotal++;
      if (/\{\.\.\./.test(m[2])) { imgSpread++; continue; }
      if (!/\balt\s*=/.test(m[2])) imgNoAlt.push({ file: f, line: lineOf(text, m.index) });
    }
    for (const m of text.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)) {
      buttonTotal++;
      if (/aria-label\s*=|aria-labelledby\s*=|title\s*=/.test(m[1])) continue;
      const innerText = m[2].replace(/<[^>]*>/g, " ").replace(/\{[^}]*\}/g, " ").replace(/[^A-Za-z0-9]/g, " ").trim();
      if (innerText.length >= 2) continue;
      buttonNoName.push({ file: f, line: lineOf(text, m.index) });
    }
    if (keyPanelRe.test(path.posix.basename(f))) {
      keyPanels.push({ file: f, ariaLabels: [...text.matchAll(/aria-label\s*=/g)].length,
        roles: [...text.matchAll(/\brole\s*=/g)].length });
    }
  }
  const reduced = grepLines([...files, ...walk("apps/web/lib", [".ts"]), "apps/web/app/globals.css"],
    /prefers-reduced-motion|reducedMotion|reduced-motion|motion-reduce/g);
  const A = area("Accessibility (static heuristic)", files.length, "tsx files (app+components)");
  A.ev("imgTotal", imgTotal);
  A.ev("imgWithoutAlt", imgNoAlt.slice(0, 50));
  A.ev("imgWithoutAltCount", imgNoAlt.length);
  A.ev("imgSpreadPropsUnknown", imgSpread);
  A.ev("buttonTotal", buttonTotal);
  A.ev("buttonNoAccessibleNameHeuristic", buttonNoName.slice(0, 50));
  A.ev("buttonNoAccessibleNameCount", buttonNoName.length);
  A.ev("ariaLabelCount", ariaLabelCount);
  A.ev("keyPanels", keyPanels);
  A.ev("reducedMotionHits", reduced.length);
  A.ev("reducedMotionFiles", [...new Set(reduced.map((h) => h.file))].slice(0, 30));
  if (!imgNoAlt.length) A.pass("img/Image without alt = 0", `${imgTotal} img/Image tags (${imgSpread} spread-props unknown)`);
  else A.fail("img/Image without alt = 0", `${imgNoAlt.length} of ${imgTotal} lack alt= (heuristic, first: ${imgNoAlt.slice(0, 5).map((h) => `${h.file}:${h.line}`).join(", ")})`, "medium");
  if (!buttonNoName.length) A.pass("buttons have accessible name (heuristic)", `${buttonTotal} buttons scanned`);
  else A.queued("buttons have accessible name (heuristic)",
    `${buttonNoName.length} of ${buttonTotal} flagged (icon/emoji/expression-only inner content, no aria-label/title) — needs human/AT check, e.g. ${buttonNoName.slice(0, 5).map((h) => `${h.file}:${h.line}`).join(", ")}`, "medium");
  const keyWithAria = keyPanels.filter((k) => k.ariaLabels > 0).length;
  if (ariaLabelCount > 0) A.pass("aria-labels present incl. key panels",
    `${ariaLabelCount} aria-label= total; key panels ${keyWithAria}/${keyPanels.length} files have >=1`);
  else A.fail("aria-labels present incl. key panels", "none found", "medium");
  if (reduced.length > 0) A.pass("reduced-motion handling present", `${reduced.length} hit(s) in ${new Set(reduced.map((h) => h.file)).size} file(s)`);
  else A.fail("reduced-motion handling present", "no prefers-reduced-motion/reducedMotion/motion-reduce hits", "medium");
  A.queued("screen-reader / keyboard / contrast proof", "static heuristic only; no AT or rendered-DOM audit", "medium");
}

/* ---------------- DB migrations ---------------- */
{
  const files = walk("packages/db/alembic/versions", [".py"]);
  const revs = [];
  for (const f of files) {
    const t = read(f);
    const revision = (t.match(/^revision(?::[^=]+)?\s*=\s*["']([^"']+)["']/m) || [])[1] || null;
    const downRaw = (t.match(/^down_revision(?::[^=]+)?\s*=\s*(.+)$/m) || [])[1] || "";
    const down = /None/.test(downRaw) ? null : (downRaw.match(/["']([^"']+)["']/) || [])[1] || null;
    revs.push({ file: f, revision, down_revision: down });
  }
  const referenced = new Set(revs.map((r) => r.down_revision).filter(Boolean));
  const heads = revs.filter((r) => r.revision && !referenced.has(r.revision)).map((r) => r.revision);
  const roots = revs.filter((r) => r.down_revision === null).map((r) => r.revision);
  const known = new Set(revs.map((r) => r.revision));
  const missingDown = revs.filter((r) => r.down_revision && !known.has(r.down_revision));
  const dupes = revs.map((r) => r.revision).filter((v, i, a) => v && a.indexOf(v) !== i);
  const A = area("DB migrations (alembic)", revs.length, "migration files in packages/db/alembic/versions");
  A.ev("migrationCount", revs.length);
  A.ev("heads", heads);
  A.ev("roots", roots);
  A.ev("chain", revs.map((r) => `${r.revision} <- ${r.down_revision}`));
  A.ev("missingDownRefs", missingDown);
  A.ev("duplicateRevisions", dupes);
  if (heads.length === 1 && !missingDown.length && !dupes.length)
    A.pass("single alembic head, chain intact", `${revs.length} migrations, head=${heads[0]}, root=${roots.join(",")}`);
  else A.fail("single alembic head, chain intact",
    `heads=${JSON.stringify(heads)} missingDown=${JSON.stringify(missingDown)} dupes=${JSON.stringify(dupes)}`, "high");
  A.queued("migration applied state on live DB", "static chain only; no DB connection in this scan", "medium");
}

/* ---------------- report ---------------- */
const summary = areas.map((a) => {
  const pass = a.checks.filter((c) => c.status === "pass").length;
  const fail = a.checks.filter((c) => c.status === "fail").length;
  const queuedChecks = a.checks.filter((c) => c.status === "queued");
  const sevRank = { high: 3, medium: 2, low: 1 };
  const worst = [...a.checks.filter((c) => c.status !== "pass")]
    .sort((x, y) => (sevRank[y.severity] || 0) - (sevRank[x.severity] || 0))[0];
  return { area: a.area, scanned: a.scanned, scannedLabel: a.scannedLabel, pass, fail,
    queued: queuedChecks.length, queuedSeverity: worst ? `${worst.status}:${worst.severity}` : "none" };
});
const totals = summary.reduce((t, s) => ({ pass: t.pass + s.pass, fail: t.fail + s.fail, queued: t.queued + s.queued }),
  { pass: 0, fail: 0, queued: 0 });
const report = {
  scan: "full-scan-v39", generatedAt: GENERATED_AT, root: ROOT,
  note: "Static source scan only — not live/signed-in/Stripe/device proof. Snapshot may be mid-integration (parallel agents). Secrets redacted to file:line+pattern.",
  totals, summary,
  areas: areas.map((a) => ({ area: a.area, scanned: a.scanned, scannedLabel: a.scannedLabel,
    checks: a.checks, evidence: a.evidence })),
};

if (!JSON_ONLY) {
  console.log(`Magic of AI Multiverse — v39 FULL SCAN (static, read-only) @ ${GENERATED_AT}`);
  console.log(`Totals: pass=${totals.pass} fail=${totals.fail} queued=${totals.queued}  (report mode${STRICT ? ", --strict" : ""})`);
  console.log("");
  console.log("| area | scanned | pass | fail | queued-severity |");
  console.log("|---|---:|---:|---:|---|");
  for (const s of summary) console.log(`| ${s.area} | ${s.scanned} ${s.scannedLabel} | ${s.pass} | ${s.fail} | ${s.queued} queued; worst ${s.queuedSeverity} |`);
  for (const a of areas) {
    console.log(`\n## ${a.area} (scanned ${a.scanned} ${a.scannedLabel})`);
    for (const c of a.checks) console.log(`- [${c.status.toUpperCase()}${c.severity ? "/" + c.severity : ""}] ${c.name}: ${c.detail}`);
  }
  console.log("\n---JSON---");
}
console.log(JSON.stringify(report, null, 2));
process.exit(STRICT && totals.fail > 0 ? 1 : 0);
