#!/usr/bin/env node
/**
 * Proxy <-> frontend contract test (Round 2, Dec 19, 2026).
 *
 * Every backend path the web frontend calls (god*, backendGet/Post/Put,
 * nonai request helpers, characters backendFetch, literal /api/backend
 * fetches) must be allowlisted in app/api/backend/[...path]/route.ts
 * for at least one role, owner-only internals must NOT be reachable by
 * a regular user, and no browser code may call the FastAPI origin
 * directly (NEXT_PUBLIC_API_URL fetches carry no session token).
 *
 * Run: node scripts/check-proxy-contract.mjs   (exit 1 on failure)
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const routeSrc = readFileSync(join(root, "app/api/backend/[...path]/route.ts"), "utf8");

function prefixList(name) {
  const m = routeSrc.match(new RegExp(`const ${name} = \\[([\\s\\S]*?)\\];`));
  if (!m) throw new Error(`prefix list ${name} not found`);
  return [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
}
const USER = prefixList("USER_PREFIXES");
const OWNER_ONLY = prefixList("OWNER_ONLY_PREFIXES");
const matches = (joined, prefixes) =>
  prefixes.some((p) => {
    const base = p.endsWith("/") ? p.slice(0, -1) : p;
    return joined === base || joined.startsWith(base + "/");
  });
const userAllowed = (j) => !matches(j, OWNER_ONLY) && matches(j, USER);
const ownerAllowed = (j) => matches(j, [...USER, ...OWNER_ONLY]);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (!["node_modules", ".next"].includes(name)) walk(p, out);
    } else if (/\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}

const files = [...walk(join(root, "app")), ...walk(join(root, "components")), ...walk(join(root, "lib"))]
  .filter((f) => !f.includes("/app/api/"));

const callRe =
  /(?:godGet|godPost|godDelete|godPatch|backendGet|backendPost|backendPut|backendFetch|proxyUrl|get|post|patch|del)(?:<[^>]*>)?\(\s*["`]([^"`]+)["`]/g;
const literalProxyRe = /\/api\/backend\/([A-Za-z0-9/_-]+)/g;

const paths = new Set();
const directCalls = [];
for (const file of files) {
  const src = readFileSync(file, "utf8");
  for (const m of src.matchAll(callRe)) {
    let p = m[1].replace(/\$\{[^}]*\}/g, "x").split("?")[0].replace(/^\//, "");
    if (!p || p.startsWith("api/") || p.includes(" ") || (!p.includes("/") && !["search","recommendations","products","users","posts","rules"].includes(p))) continue;
    // Only backend-shaped paths (skip local routes / hrefs).
    if (/^(login|register|sign-in|signup|home|pricing|features|faq|contact)/.test(p)) continue;
    paths.add(p);
  }
  for (const m of src.matchAll(literalProxyRe)) paths.add(m[1]);
  if (/NEXT_PUBLIC_API_URL/.test(src) && !file.endsWith("lib/backend.ts")) {
    directCalls.push(file.replace(root + "/", ""));
  }
}

let failures = 0;
for (const p of [...paths].sort()) {
  if (!userAllowed(p) && !ownerAllowed(p)) {
    console.error(`FAIL not allowlisted for any role: ${p}`);
    failures++;
  }
}
for (const f of directCalls) {
  console.error(`FAIL direct API-origin reference in browser code: ${f}`);
  failures++;
}
// Round 2 required user routes + owner-only guards.
for (const p of ["v1/crypto-agents/market", "v1/ai-network", "v1/my-agents",
  "v1/my-assistants", "v1/my-assistants/templates", "mcp/catalog",
  "mcp/server", "storage/capacity", "storage/adapters",
  "v1/my-memory", "v1/learning-sets", "v1/phone/themes", "v1/speech/speak",
  "v1/universe", "search", "search/web", "planning/plans", "analytics/dashboard",
  "tools/reference", "rag/search", "pipeline/projects"]) {
  if (!userAllowed(p)) { console.error(`FAIL user route blocked: ${p}`); failures++; }
}
for (const p of ["v1/owner/builder-team", "v1/ai-network/owner/kill-switch",
  "cerebras/catalog", "qwen/catalog", "kimi/catalog", "free-ai/catalog",
  "mcp/owner/local-ai", "n8n/owner/status", "sap/owner/status",
  "storage/owner/archive-plan",
  "v1/brain/overview", "v1/keyforge/registry", "promo/drafts",
  "finance/summary", "owner/users", "agents/runs", "rules"]) {
  if (userAllowed(p)) { console.error(`FAIL owner-only reachable by user: ${p}`); failures++; }
  if (!ownerAllowed(p)) { console.error(`FAIL owner route blocked for owner: ${p}`); failures++; }
}

console.log(`proxy contract: ${paths.size} frontend backend paths checked, ${failures} failures`);
process.exit(failures ? 1 : 0);
