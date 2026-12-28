import Link from "next/link";

export const metadata = { title: "Provider Keys — Verified Dec 20" };

/**
 * Owner-only ledger for the 16 provider keys verified through secure-entry
 * connectors on Dec 20, 2026 (evening key session).
 *
 * Honest state, as of that session: every key below was proven working
 * through its connector, but NONE of them was in the app yet — each still
 * has to be pasted by James into Vercel → magic-of-ai-api (the API project,
 * not the web project) → Settings → Environment Variables → Production,
 * then picked up by the next API deploy. Connector proof alone does not
 * put a key in the app. No key values ever appear here or in chat — env
 * names and status only.
 *
 * This page is deliberately static (no API fetch) so the paste list is
 * visible even before the API deploy that activates the keys.
 */

type Provider = {
  name: string;
  env: string;
  envNote?: string;
  use: string;
  verified: string;
  spendGuard: string;
  wiring: string;
};

const PROVIDERS: Provider[] = [
  {
    name: "Resend",
    env: "RESEND_API_KEY",
    envNote: "+ RESEND_FROM after a sending domain is verified",
    use: "Email — password-reset fallback behind Brevo",
    verified: "Verified Dec 20, 2026. No sending domain yet, so Brevo stays the password-reset sender.",
    spendGuard: "Free plan only: 3,000 emails/mo, 100/day. Fallback behind Brevo; do not send from Resend until a domain is verified and RESEND_FROM is set. No paid upgrade.",
    wiring: "Wired in API (config, KeyForge, free-provider slot).",
  },
  {
    name: "Exa",
    env: "EXA_API_KEY",
    use: "Research search — fallback",
    verified: "Verified Dec 20, 2026 — lite search returned real results.",
    spendGuard: "$10 credit/mo that resets monthly, no card (~2,500 lite searches). Lite/research-fallback use only; stop at the credit, never top up.",
    wiring: "Wired in API (config, KeyForge, research fallback).",
  },
  {
    name: "SiliconFlow",
    env: "SILICONFLOW_API_KEY",
    use: "Model lane — free models only",
    verified: "Verified Dec 20, 2026 — 77 models listed, Qwen chat OK.",
    spendGuard: "Only free models are defaulted (Qwen3-8B); paid models are never defaulted. International platform has just a $1 starter credit — keep the account spend limit at $0/low and do not plan free capacity on it.",
    wiring: "Wired in API (provider adapter, KeyForge).",
  },
  {
    name: "Z.ai",
    env: "ZAI_API_KEY",
    use: "Model lane — GLM free Flash",
    verified: "Verified Dec 20, 2026 — free GLM-4.5-Flash chat OK.",
    spendGuard: "Only the $0-permanent Flash models (GLM-4.5-Flash / GLM-4.7-Flash) are defaulted. Paid GLM models stay spend-guarded and are never routed.",
    wiring: "Wired in API (provider adapter, KeyForge).",
  },
  {
    name: "Gonka",
    env: "GONKA_BROKER_API_KEY",
    use: "Model lane — Gonka Broker free tokens",
    verified: "Verified Dec 20, 2026 — DeepSeek + GLM free routes OK.",
    spendGuard: "~1M tokens/mo free (6 RPM). Only catalog free models are defaulted; no top-up when the free tokens run out.",
    wiring: "Wired in API (provider adapter, KeyForge).",
  },
  {
    name: "Agnes",
    env: "AGNES_API_KEY",
    use: "Model lane — text fallback only",
    verified: "Verified Dec 20, 2026 — agnes-3.0-flash chat OK, 14 models listed, $0 trial.",
    spendGuard: "Fallback only: commercial-use terms are not stated by the provider, so Agnes is wired as a low-priority TEXT fallback only — image/video deliberately not wired. $0 trial; no paid plan.",
    wiring: "Wired in API (provider adapter, KeyForge) with the commercial-terms caution attached.",
  },
  {
    name: "TinyFish",
    env: "TINYFISH_API_KEY",
    use: "Research search + fetch — fallback",
    verified: "Verified Dec 20, 2026 — search and fetch both OK.",
    spendGuard: "Free search/fetch tier, research fallback slot. Stay inside the free tier; no paid upgrade.",
    wiring: "Wired in API (config, KeyForge, free-provider slot).",
  },
  {
    name: "Diffbot",
    env: "DIFFBOT_TOKEN",
    use: "Research extract — fallback",
    verified: "Verified Dec 20, 2026.",
    spendGuard: "Free 10,000 calls/mo cap. Research/extract slot only; stop at the cap, no paid plan.",
    wiring: "Wired in API (config, KeyForge, free-provider slot). Note the env name ends in _TOKEN, not _API_KEY.",
  },
  {
    name: "Linkup",
    env: "LINKUP_API_KEY",
    use: "Research search — fallback",
    verified: "Verified Dec 20, 2026.",
    spendGuard: "$20/mo credit. Research slot only; stop at the credit, never top up.",
    wiring: "Wired in API (config, KeyForge, free-provider slot).",
  },
  {
    name: "You.com",
    env: "YDC_API_KEY",
    envNote: "paste as YDC_API_KEY — that is the name the repo reads (not YOUCOM_API_KEY)",
    use: "Research search — fallback",
    verified: "Verified Dec 20, 2026.",
    spendGuard: "$100 credit / 60 days — finite and expiring, so fallback only. A keyless MCP tier also exists. No top-up when the credit ends.",
    wiring: "Wired in API (config, KeyForge, free-provider slot, MCP catalog) under YDC_API_KEY.",
  },
  {
    name: "Speechmatics",
    env: "SPEECHMATICS_API_KEY",
    use: "Speech-to-text — fallback",
    verified: "Verified Dec 20, 2026 with a fresh key.",
    spendGuard: "$100 credit / 12 months — finite, so STT fallback slot only. No top-up when the credit ends.",
    wiring: "Wired in API (config, KeyForge, free-provider slot).",
  },
  {
    name: "Requesty",
    env: "REQUESTY_API_KEY",
    use: "Model lane — free plan",
    verified: "Verified Dec 20, 2026 with a fresh key — free chat returned cost 0.",
    spendGuard: "Free plan: 200 free-model requests/day, 20 RPM, no card. Only zero-priced models are routed; never top up.",
    wiring: "Wired in API (provider adapter, KeyForge).",
  },
  {
    name: "Soniox",
    env: "SONIOX_API_KEY",
    envNote: "proposed name — reserved for the paste; see wiring note",
    use: "Speech-to-text — fallback only",
    verified: "Verified Dec 20, 2026 — fallback only, metered.",
    spendGuard: "Metered, so fallback only behind the established STT routes. Cap usage to the free/metered allowance; no top-up, no paid plan.",
    wiring: "Wired in API (config, KeyForge, STT chain) under SONIOX_API_KEY; metered guard: never routes unless SONIOX_METERED_ENABLED=true is set after spending approval.",
  },
  {
    name: "AIHubMix",
    env: "AIHUBMIX_API_KEY",
    use: "Model lane — verified free GLM, fallback only",
    verified: "Verified Dec 20, 2026 — 444 models listed, coding-glm-5.3-free chat OK, no top-up. coding-kimi-k3-free is NOT in the live catalog (403) and was removed.",
    spendGuard: "Fallback only; free quota depth unproven (trial vs $1-unlock sources conflict). Only coding-glm-5.3-free is routed; never top up.",
    wiring: "Wired in API (lane adapter, KeyForge, registry, key-health).",
  },
  {
    name: "Cerebras",
    env: "CEREBRAS_API_KEY",
    use: "Model lane — fast free-tier inference",
    verified: "Verified Dec 21, 2026 — 3 models listed, gpt-oss-120b chat OK on free tier.",
    spendGuard: "Free tier daily caps only; only gpt-oss-120b routed until other catalog models are proven free. Never top up.",
    wiring: "Wired in API (free lane, KeyForge, brain speed/your avatar assistant fast chain).",
  },
  {
    name: "Brave Search",
    env: "BRAVE_SEARCH_API_KEY",
    use: "Research search — fallback only",
    verified: "Verified Dec 21, 2026 — one web search returned 200 with 3 results.",
    spendGuard: "WARNING: no standalone free plan. Search is $5 per 1,000 requests prepaid; each plan includes $5/month credit (about 1,000 searches, resets monthly) and a card is required to activate. Keep the prepaid amount at $0 so only the monthly credit is used and nothing is ever charged. Never top up.",
    wiring: "Wired in API (config, KeyForge registry, free-tools adapter, verified search chain behind TinyFish/Exa/Linkup, brain learning).",
  },
];

export default function ProviderKeysPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">🗝️ Provider Keys — 16 Verified Dec 20-21</h1>
        <p className="page-sub">
          The 16 keys proven working in the Dec 20, 2026 evening key session:
          env names, what each one proved, its spend guard, and its paste state.
          Owner-only. No key values here, ever — names and status only.
        </p>
      </div>

      <section className="galaxy-panel p-5">
        <h2 className="font-bold text-white">⏳ All 16 are paste-pending — verified ≠ in the app</h2>
        <p className="mt-2 text-sm text-amber-300">
          Each key below was verified through its secure-entry connector on
          Dec 20, 2026, but a Dec 20 evening audit found none of them in
          Vercel <b>magic-of-ai-api</b> yet. Until James pastes them there,
          the app cannot use any of them.
        </p>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-slate-300">
          <li>
            Vercel → <b className="text-white">magic-of-ai-api</b> (the API
            project, not the web project) → Settings → Environment Variables.
          </li>
          <li>
            Add each env name below with its key value,{" "}
            <b className="text-white">Production</b> only, and save. Never
            paste a key value in chat.
          </li>
          <li>
            After pasting, presence is verified by env <i>name</i> only
            (never values), and the next API deploy makes the wired ones live.
          </li>
        </ol>
        <p className="mt-3 text-sm text-slate-400">
          Standing rule for every row: free tiers and finite credits only —
          no spending, no top-ups, no paid plans. When a credit or free cap
          runs out, that lane simply stops and routing falls back.
        </p>
        <p className="mt-2 text-sm text-slate-400">
          Not in this list on purpose: Deepgram and Gladia keys were still
          rejected (401) after fresh keys on Dec 20 — do not paste them.
          Rev AI was skipped (email not accepted). Also do not paste: Mistral (402, no free API), Novita ($0 balance), GitHub Models (retired Jul 30, 2026) — all slot/catalog only in KeyForge, never routed. See also{" "}
          <Link href="/owner/free-ai" className="text-fuchsia-300 underline">
            Free AI
          </Link>{" "}
          and{" "}
          <Link href="/owner/keyforge" className="text-fuchsia-300 underline">
            KeyForge
          </Link>
          .
        </p>
      </section>

      <section className="galaxy-panel overflow-x-auto p-5">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2 pr-3 font-semibold">Provider</th>
              <th className="py-2 pr-3 font-semibold">Env name to paste</th>
              <th className="py-2 pr-3 font-semibold">Verified Dec 20, 2026</th>
              <th className="py-2 pr-3 font-semibold">Spend guard</th>
              <th className="py-2 font-semibold">Paste state</th>
            </tr>
          </thead>
          <tbody>
            {PROVIDERS.map((p) => (
              <tr key={p.env} className="border-b border-slate-800 align-top">
                <td className="py-3 pr-3">
                  <b className="text-white">{p.name}</b>
                  <div className="text-xs text-slate-400">{p.use}</div>
                </td>
                <td className="py-3 pr-3">
                  <code className="rounded bg-slate-800 px-1.5 py-0.5 text-xs text-fuchsia-200">
                    {p.env}
                  </code>
                  {p.envNote && (
                    <div className="mt-1 text-xs text-amber-300">{p.envNote}</div>
                  )}
                  <div className="mt-1 text-xs text-slate-500">{p.wiring}</div>
                </td>
                <td className="py-3 pr-3 text-slate-300">
                  <span className="badge badge-green">✅ verified</span>{" "}
                  {p.verified}
                </td>
                <td className="py-3 pr-3 text-slate-300">{p.spendGuard}</td>
                <td className="py-3">
                  <span className="badge badge-amber">⏳ paste pending</span>
                  <div className="mt-1 text-xs text-slate-400">
                    Vercel magic-of-ai-api · Production
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-xs text-slate-500">
          {PROVIDERS.length} providers · status as of the Dec 20, 2026 evening
          session. Once a name is pasted and the API redeploys, KeyForge /
          key-health presence checks become the live source of truth; update
          this page&apos;s paste state at that point.
        </p>
      </section>
    </div>
  );
}
