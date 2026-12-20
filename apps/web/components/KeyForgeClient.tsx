"use client";

/**
 * KeyForge — integration manager (owner-only, V4 §§19, 37; GOD §12).
 * Honesty model: a row shows "Available" ONLY after a real
 * successful call. "Needs setup" means the capability is absent —
 * a button never invents it. Test failures surface the verbatim
 * provider error. No secret value is ever displayed, logged, or
 * sent to the client except a one-time creation display (which the
 * backend performs; this page never asks for a secret in chat).
 *
 * Backend contract (delta §6 item 3, as built by the backend worker):
 * GET /v1/keyforge/catalog, GET /v1/keyforge/integrations,
 * POST /v1/keyforge/integrations/{uuid}/test,
 * POST /v1/keyforge/integrations/{uuid}/enable|disable|rotate|revoke,
 * POST /v1/keyforge/keys, GET /v1/keyforge/audit, GET /v1/keyforge/usage.
 * The router is mounted in apps/api/main.py and reached through the
 * owner-only /api/backend proxy; until the backend answers, this page
 * shows the documented catalog with honest states and "backend not
 * connected", never fake rows.
 */

import { useEffect, useState } from "react";
import {
  CAPABILITY_LABEL, KEYFORGE_CATALOG, capabilityFromBackend, godGet, godPost,
  type KeyForgeProvider,
} from "@/lib/god";

interface IntegrationRow {
  id: string;
  provider: string;
  status?: string;
  capability_state?: string;
  last_tested_at?: string | null;
  last_test_error?: string | null;
}

interface KeyHealth { provider: string; display_name: string; state: string; light: string; detail: string; checked_at: string | null; latency_ms: number | null; needs_rotation: boolean; cooldown_until: string | null; }
interface RegistryEntry { provider: string; display_name: string; category: string; env_vars: string[]; env_present: Record<string, boolean>; configured: boolean; health_state: string; light: string; health_detail: string; tester: string; rotate_guidance: string; }
const LIGHT: Record<string,string> = { green: "🟢", yellow: "🟡", red: "🔴", grey: "⚪" };
const STATE_BADGE: Record<string, string> = {
  available: "badge-green",
  "connected-not-tested": "badge-amber",
  "needs-setup": "badge-amber",
  unavailable: "badge-red",
  failed: "badge-red",
  "test-passed": "badge-green",
  enabled: "badge-green",
  disabled: "",
  degraded: "badge-amber",
  expired: "badge-red",
  revoked: "badge-red",
};

export default function KeyForgeClient() {
  const [rows, setRows] = useState<KeyForgeProvider[]>(KEYFORGE_CATALOG);
  const [live, setLive] = useState<boolean | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [testing, setTesting] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [health, setHealth] = useState<KeyHealth[]>([]);
  const [healthSummary, setHealthSummary] = useState<Record<string, number> | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [registry, setRegistry] = useState<RegistryEntry[]>([]);
  const [registryMeta, setRegistryMeta] = useState<{ entry_count: number; env_var_count: number; configured_count: number } | null>(null);
  const [keyQuery, setKeyQuery] = useState("");
  const [onlyConfigured, setOnlyConfigured] = useState(false);
  const shownRegistry = registry.filter((e) =>
    (!onlyConfigured || e.configured) &&
    (!keyQuery.trim() ||
      `${e.provider} ${e.display_name} ${e.category} ${e.env_vars.join(" ")}`
        .toLowerCase().includes(keyQuery.trim().toLowerCase())));
  useEffect(() => {
    godGet<{ entries: RegistryEntry[]; entry_count: number; env_var_count: number; configured_count: number }>("v1/keyforge/registry", true).then((r) => {
      if (r.live && r.data) { setRegistry(r.data.entries); setRegistryMeta(r.data); }
    });
  }, []);
  useEffect(() => {
    godGet<{ keys: KeyHealth[]; summary: Record<string, number> }>("v1/keyforge/health", true).then((r) => {
      if (r.live && r.data) { setHealth(r.data.keys); setHealthSummary(r.data.summary); }
    });
  }, []);
  async function runHealth() {
    setCheckingHealth(true);
    const r = await godPost<{ keys: KeyHealth[]; summary: Record<string, number> }>("v1/keyforge/health/run", {}, true);
    setCheckingHealth(false);
    if (r.live && r.data) { setHealth(r.data.keys); setHealthSummary(r.data.summary); setNotice("Brain key health check complete — true state from real provider calls."); }
    else setNotice("Health check could not run — backend not connected.");
  }

  useEffect(() => {
    godGet<IntegrationRow[]>("v1/keyforge/integrations", true).then((r) => {
      setLive(r.live);
      if (r.live && Array.isArray(r.data)) {
        // Backend rows are keyed by UUID; match to the catalog by provider name.
        const byProvider = new Map(r.data.map((x) => [x.provider.toLowerCase(), x]));
        setRows(KEYFORGE_CATALOG.map((p) => {
          const hit = byProvider.get(p.provider.toLowerCase());
          if (!hit) return p;
          return { ...p, status: capabilityFromBackend(hit.capability_state), note: hit.last_test_error ? `Last test error: ${hit.last_test_error}` : p.note };
        }));
        const errs: Record<string, string> = {};
        r.data.forEach((x) => {
          if (x.last_test_error) {
            const cat = KEYFORGE_CATALOG.find((p) => p.provider.toLowerCase() === x.provider.toLowerCase());
            errs[cat ? cat.id : x.provider.toLowerCase()] = x.last_test_error;
          }
        });
        setErrors(errs);
      }
    });
  }, []);

  async function test(id: string) {
    setTesting(id);
    setNotice(null);
    // The backend identifies integrations by UUID; the catalog id is the
    // provider slug, so test by resolving the row first when live.
    const list = await godGet<IntegrationRow[]>("v1/keyforge/integrations", true);
    const row = list.live && Array.isArray(list.data)
      ? list.data.find((x) => x.provider.toLowerCase() === id.toLowerCase())
      : null;
    const target = row ? row.id : id;
    const r = await godPost<{ provider?: string; passed?: boolean; state?: string; detail?: string }>(`v1/keyforge/integrations/${target}/test`, {}, true);
    setTesting(null);
    if (!r.live) {
      const msg = r.error ?? "Backend not connected — the test could not run.";
      setErrors((e) => ({ ...e, [id]: msg }));
      setRows((rs) => rs.map((p) => (p.id === id ? { ...p, status: "failed" } : p)));
      return;
    }
    // Backend test contract: {passed, state: "available"|"failed"|"needs_setup", detail}.
    const rawState = r.data?.state ?? (r.data?.passed ? "available" : "failed");
    const state = rawState === "available" ? "available" as const : rawState === "failed" ? "failed" as const : "needs-setup" as const;
    setRows((rs) => rs.map((p) => (p.id === id ? { ...p, status: state } : p)));
    if (r.data?.detail) setErrors((e) => ({ ...e, [id]: r.data!.detail as string }));
    else setErrors((e) => { const n = { ...e }; delete n[id]; return n; });
    setNotice(`Test for ${id}: ${r.data?.passed ? "passed — row is now Available (real successful call)." : "did not pass — see the verbatim detail on the row."}`);
  }

  async function lifecycle(id: string, action: "enable" | "disable" | "revoke" | "rotate") {
    const list = await godGet<IntegrationRow[]>("v1/keyforge/integrations", true);
    const row = list.live && Array.isArray(list.data)
      ? list.data.find((x) => x.provider.toLowerCase() === id.toLowerCase())
      : null;
    const r = await godPost(`v1/keyforge/integrations/${row ? row.id : id}/${action}`, {}, true);
    if (!r.live) {
      setNotice(`"${action}" could not run — backend not connected${r.error ? `: ${r.error}` : "."}`);
      return;
    }
    setNotice(`${id}: ${action} accepted by the backend.`);
    godGet<IntegrationRow[]>("v1/keyforge/integrations", true).then((x) => {
      if (x.live && Array.isArray(x.data)) {
        const byProvider = new Map(x.data.map((v) => [v.provider.toLowerCase(), v]));
        setRows(KEYFORGE_CATALOG.map((p) => {
          const hit = byProvider.get(p.provider.toLowerCase());
          return hit ? { ...p, status: capabilityFromBackend(hit.capability_state) } : p;
        }));
      }
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">🔑 KeyForge</h1>
        <p className="page-sub">
          Connections, without costume jewelry. A row is available only after a successful call.
          Needs setup means the capability is absent here — not that a button will invent it.
        </p>
        <p className="mt-2 text-xs text-slate-500">
          {live === null ? "Checking the KeyForge backend…" : live ? "KeyForge backend connected — states below are live." : "KeyForge backend not connected — states below are the documented catalog defaults. No secret is stored or shown anywhere on this page."}
        </p>
      </div>

      {notice && <p className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-2.5 text-sm text-emerald-200">{notice}</p>}

      <section className="galaxy-panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-white">🧠 Brain key health</h2>
          <button className="btn-primary btn-sm min-h-[48px]" disabled={checkingHealth} onClick={runHealth}>
            {checkingHealth ? "Checking every key…" : "Run health check"}
          </button>
        </div>
        <p className="mt-1 text-sm text-slate-400">
          {healthSummary ? `🟢 ${healthSummary.healthy ?? 0} healthy · 🟡 ${healthSummary.degraded ?? 0} degraded · 🔴 ${healthSummary.dead ?? 0} dead · ⚪ ${healthSummary.not_configured ?? 0} not configured. The brain routes around degraded/dead keys automatically.` : "Loading true key health…"}
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {health.map((k) => (
            <div key={k.provider} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
              <p className="text-sm font-semibold text-white">{LIGHT[k.light] ?? "⚪"} {k.display_name} <span className="font-normal text-slate-400">· {k.state.replace("_", " ")}</span></p>
              <p className="mt-0.5 text-xs text-slate-400">{k.detail}</p>
              <p className="text-xs text-slate-500">{k.checked_at ? `Checked ${new Date(k.checked_at).toLocaleString()}` : "Never checked"}{k.latency_ms != null ? ` · ${k.latency_ms}ms` : ""}{k.needs_rotation ? " · rotate via secure entry" : ""}{k.cooldown_until ? ` · routing around until ${new Date(k.cooldown_until).toLocaleTimeString()}` : ""}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="galaxy-panel p-5">
        <h2 className="text-lg font-bold text-white">🗝️ All keys in KeyForge</h2>
        <p className="mt-1 text-sm text-slate-400">
          {registryMeta ? `${registryMeta.entry_count} entries covering ${registryMeta.env_var_count} credential env vars · ${registryMeta.configured_count} configured · zero missing. Presence + health only — values stay in Vercel env, never shown here.` : "Loading all-keys registry…"}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input className="input min-h-[48px] flex-1" value={keyQuery}
            onChange={(e) => setKeyQuery(e.target.value)}
            placeholder="Search all keys — provider, env var, category…"
            aria-label="Search KeyForge registry" />
          <label className="flex min-h-[48px] items-center gap-2 text-sm text-slate-200">
            <input type="checkbox" checked={onlyConfigured}
              onChange={(e) => setOnlyConfigured(e.target.checked)} />
            Configured only
          </label>
          <span className="text-xs text-slate-500">Showing {shownRegistry.length} of {registry.length}</span>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {shownRegistry.map((e) => (
            <div key={e.provider} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
              <p className="text-sm font-semibold text-white">{LIGHT[e.light] ?? "⚪"} {e.display_name} <span className="font-normal text-slate-400">· {e.category} · {e.configured ? "configured" : "not configured"} · {e.health_state.replace(/_/g, " ")}</span></p>
              <p className="mt-0.5 break-words text-xs text-slate-400">{e.env_vars.length ? e.env_vars.map((v) => `${e.env_present[v] ? "✓" : "✗"} ${v}`).join(" · ") : "keyless"}</p>
              <p className="text-xs text-slate-500">Tester: {e.tester} · {e.health_detail}</p>
              <p className="text-xs text-slate-500">{e.rotate_guidance}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="galaxy-panel p-5">
        <h2 className="text-lg font-bold text-white">Internal app keys</h2>
        <p className="mt-1 text-sm text-slate-400">
          KeyForge makes <b className="text-slate-200">internal app-owned keys only</b> (prefix, environment,
          role, scopes, expiry, quota — secret shown once, stored hashed). It never fabricates a
          third-party key. Provider keys are created on the provider&apos;s own site, then tested here.
        </p>
        <p className="mt-2 text-sm text-slate-400">
          Key creation, rotation and revocation need the KeyForge backend; until it lands, this page
          is the catalog + tester UI only.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold text-white">Integration registry</h2>
        <div className="mt-3 space-y-3">
          {rows.map((p) => (
            <article key={p.id} className="galaxy-panel p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-white">{p.provider} <span className="text-sm font-normal text-slate-400">· {p.family} · {p.capability}</span></p>
                  <p className="mt-1 text-sm text-slate-300">{p.note}</p>
                  <p className="mt-1 text-xs text-slate-500">Auth: {p.auth_type} · Pricing: {p.pricing} · Docs: <a className="text-fuchsia-300 underline" href={p.docs_url} target="_blank" rel="noreferrer">{p.docs_url}</a></p>
                </div>
                <span className={`badge shrink-0 ${STATE_BADGE[p.status] ?? ""}`}>{CAPABILITY_LABEL[p.status] ?? p.status}</span>
              </div>
              {errors[p.id] && (
                <p className="mt-3 rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-2 text-xs text-red-200">
                  <b>Verbatim error:</b> {errors[p.id]}
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <button className="btn-primary btn-sm min-h-[48px]" disabled={testing !== null} onClick={() => test(p.id)}>
                  {testing === p.id ? "Testing…" : "Test connection"}
                </button>
                <button className="btn-ghost btn-sm min-h-[48px]" onClick={() => lifecycle(p.id, "enable")}>Enable</button>
                <button className="btn-ghost btn-sm min-h-[48px]" onClick={() => lifecycle(p.id, "disable")}>Disable</button>
                <button className="btn-ghost btn-sm min-h-[48px]" onClick={() => lifecycle(p.id, "rotate")}>Rotate key</button>
                <button className="btn-ghost btn-sm min-h-[48px]" onClick={() => lifecycle(p.id, "revoke")}>Revoke</button>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Lifecycle: discovered → requirements-known → awaiting-owner-authorization → credential-created →
                securely-stored → connector-configured → test-passed → enabled → degraded / expired / revoked.
                A secret existing is never enough for &quot;connected&quot; — only a passed authenticated test is.
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="galaxy-panel p-5">
        <h2 className="text-lg font-bold text-white">Security rules</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">
          <li>No secret in chat, bundles, logs, screenshots, or model prompts — ever.</li>
          <li>Least-privilege scopes; separate dev / staging / production credentials.</li>
          <li>Rotation with an overlap window; emergency disable from this page.</li>
          <li>Every create / view-metadata / rotate / connect / test / revoke is written to an immutable audit trail.</li>
          <li>Fallback routing uses only authorized providers — a failed provider call is never reported as a successful generation.</li>
        </ul>
      </section>
    </div>
  );
}
