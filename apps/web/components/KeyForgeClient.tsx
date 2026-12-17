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
