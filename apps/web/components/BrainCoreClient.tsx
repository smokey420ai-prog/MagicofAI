"use client";

/**
 * Brain Core — the app's brain (owner-only, Dec 8, 2026 build).
 *
 * Seventy-two subsystems in one panel — the Brain Core front door (this
 * panel's header, wizard as its face) + three coding engines + fifty cores,
 * all plugged into the big AI Motherboard at the center of the panel
 * (model gateway + smart routing, RAG + canon graph, memory, NEXUS jobs,
 * KeyForge, cost ledger, rules engine, and the 2-hour cycle):
 *   Coding engines:
 *     1. Template / Scaffold Synthesis — deterministic, zero-key.
 *     2. Multi-Agent Coding Pipeline — via the model gateway.
 *     3. Test-Driven Self-Repair — generate, test, diagnose, patch,
 *        re-test until green. No engine may claim code "works" without
 *        a passing verification run.
 *   Cores (migration 0011):
 *     4. Research Core — researches first, then codes from what it
 *        learned (web / codebase via RAG / libraries via KeyForge).
 *     5. Integration Core — the conductor; coordinates the other
 *        cores and resolves conflicts when two cores touch the same code.
 *     6. Upgrade Core — scans for staleness and proposes upgrades
 *        through the staged-proposal + owner-approval path; a proposal
 *        is never shown as applied unless actually applied.
 *     7. Self-Improvement Core — continuously improves itself, the
 *        other cores, and the app via staged, test-gated proposals
 *        with rollback.
 *     8. Self-Evolving + Self-Healing Core — watches for failing jobs,
 *        broken routes, stale data, degraded evals; diagnoses and
 *        repairs, or honestly escalates High/Critical items.
 *     9. Universal Generation Core — the generation face of the whole
 *        brain (text, code, images, video, music, voice, stories,
 *        episodes, games, characters, worlds) via the gateway, with
 *        provenance and honest key-gating — never a fake artifact.
 *     10. Key Detector — which keys/integrations are needed, missing,
 *        or unhealthy (detection/reporting only, never invents keys).
 *     11. Code Gap Detector — missing/broken/incomplete code, each
 *        finding filed with evidence.
 *     12. Dependency Detector — outdated dependencies, what each
 *        update changes, what breaks, what is safe.
 *     13. Performance Detector — slow routes/jobs/generation, with
 *        real measurements, not guesses.
 *     14. Security + Health Detector — auth holes, leaking surfaces,
 *        secrets in logs/responses, failing health checks, with
 *        severity; High/Critical need explicit owner approval.
 *     15. Financial Core — revenue, ledger, costs, budgets, payouts,
 *        reconciliation, reports. Money never moves without
 *        explicit owner approval — payouts/refunds are prepared and
 *        queued, never executed.
 *     16. Business Core — business services, customers, orders,
 *        fulfillment tracking; payment verified server-side before
 *        fulfillment.
 *     17. Promoting Core — promotion drafts, campaigns, calendar,
 *        social content, performance. Nothing goes public without
 *        explicit owner approval — publishing is blocked until approved.
 *     18. Tax Core — tax summaries, estimates, deductions, documents,
 *        prepared filings. Everything is a PREPARED DRAFT, not a filed
 *        return, until the owner approves; filing/paying need approval.
 *     19. Paperwork + Documents Core — generates, fills, and signs
 *        routine paperwork automatically, every signature audit-logged
 *        with a full document copy. Never auto-signs anything
 *        authorizing a payment or money commitment — those go to the
 *        approval queue instead. Auto-sign can be switched off here.
 *     20. Crypto Core — paper trading and trading research (kill switch
 *        on by default, trade journal, signals labeled research), cloud
 *        mining scaffolding (honest — no real mining/payouts), crypto
 *        pool scaffolding (registry, read-only stats, reward accounting
 *        structure), price tracking (CoinGecko read-only, honest empty
 *        quotes when unreachable, never fabricated), TOSHI token
 *        tracking (price/market data/liquidity read-only, paper trading
 *        in TOSHI, portfolio tracking for TOSHI holdings), and investing
 *        research — labeled RESEARCH, never financial advice, never a
 *        profit guarantee. Paper only — no live orders by design.
 *   Free-intelligence cores (migration 0011, all built on researched
 *   best-free AI tech — docs/INTELLIGENCE-SOURCES.md):
 *     22. Speed Core — fastest free inference, Gemini Flash (free
 *        tier, no card); reports real latency + remaining daily quota
 *        honestly.
 *     23. Long-Context Core — Gemini Flash / Flash-Lite, up to 1M-token
 *        context. Catch, labeled honestly: free-tier prompts may be
 *        used to improve Google products.
 *     24. Cloud Models Core — cloud open models, no device connected,
 *        no limits, private; says clearly when the Ollama server is
 *        not running.
 *     25. OpenRouter Core — free-model variety, :free models, 20/min,
 *        50/day free. (1,000/day needs a $10 top-up — not spent.)
 *     26. Voice Core — cloud voice: ElevenLabs TTS +
 *        faster-whisper STT + Edge TTS (free, no key) + Chatterbox
 *        cloning (MIT). Cloning needs consent.
 *     27. Vision Core — free cloud vision: Gemini free-tier vision
 *        local vision models.
 *     28. Image + Media Core — free media: Pollinations (free, no key)
 *        + AI Horde (free, anonymous) images; browser CPU Canvas/WebM motion;
 *        ccMixter / Openverse CC audio sources. Each artifact labeled
 *        with source + license.
 *     29. Search + Knowledge Core — free research: Tavily free credits
 *        + local search + local RAG / canon graph, with citations +
 *        staleness labels.
 *     30. Automation + Offline Core — free non-AI intelligence, zero
 *        keys, no connection: rules, planning, calculators, converters,
 *        local RAG, offline PWA.
 *     31. Payment Core — subscription checkout ($5 Starter / $10
 *        Creator, 7-day free trial with EVERYTHING (same as Universe $70)), billing,
 *        receipts, failed-payment retries, proration, cancellation.
 *        Stripe-only, credential-gated — until keys exist it
 *        is an honest stub: nothing is charged, no fake charge or
 *        receipt is ever shown.
 *     32. Withdrawal Core — the owner withdraws earnings via Stripe,
 *        bank, or debit card. Every withdrawal is an explicit owner
 *        action for that withdrawal — never automatic; requests stay
 *        queued until approved AND until real payout credentials exist.
 *        Full audit log; payout methods are owner-only, never exposed.
 *   Creative/studio maker cores (migration 0011):
 *     33. Speech-to-Speech — real-time voice conversation (STT → brain
 *        → TTS) over /ws/assistant; faster-whisper STT, Kokoro/Edge TTS,
 *        Gemini fallback; ElevenLabs cloning paid-only, key-gated.
 *     34. AI Avatar Maker — full avatars (face, body, skin, hair,
 *        outfits, shoes, colors, accessories, voice presets); images
 *        via Pollinations (free, no key) where a model key is absent.
 *     35. Character Maker — full character sheets (360° turnaround,
 *        expressions, phonemes, poses, costume, gear, palette, tech
 *        specs) + the 14-effect library.
 *     36. 3D Model Maker — procedural Three.js models (zero keys) +
 *        fal.ai 3D key-gated (paid-only); exports labeled by producer.
 *     37. Cartoon Maker — script → storyboard → frames (Pollinations
 *        free) → animated Ken Burns motion in-browser on CPU → voices via Voice core.
 *     38. Voice Maker — narration, character/cartoon voices; Kokoro
 *        TTS, Edge TTS (400+ voices, free), Chatterbox cloning (MIT,
 *        free); ElevenLabs cloning paid-only, key-gated; cloning needs
 *        the voice-consent gate.
 *     39. App + Website Maker — full scaffolds (pages, API routes, DB
 *        models, auth, PWA) via Template Synthesis + Multi-Agent
 *        Pipeline engines, Phase 2 proof pipeline where it applies.
 *     40. TV Show + Movie Maker — 17-stage story pipeline, scenes,
 *        episodes, /tv surfaces.
 *     41. Episode Maker — individual episodes (script, scenes,
 *        dialogue, audio, assembly) wired to the episodes/scenes tables.
 *     42. Audiobook Maker — text → narration (Kokoro/Edge TTS free) →
 *        chapters → finished audio with timing.
 *     43. Comic Audiobook Maker — comic panels (Pollinations free) +
 *        narration + sound, playable audio comic.
 *     44. Moving Picture Book Maker — illustrated pages with motion
 *        (Ken Burns directions; WebM renders in-browser on CPU) + narration + music.
 *     45. Novel Builder — long-form writing (Gemini free tier),
 *        grounded in RAG/canon/projects with citations, chapter + canon
 *        consistency checks.
 *     46. API Maker — API routers, schemas, docs from a plain-language
 *        spec, following the existing 287-path patterns, tests generated
 *        alongside and run before anything is called working.
 *     47. UI Maker — pages, components, layouts in the Galaxy theme,
 *        Grok design-ui skills, 48px touch targets, reduced-motion
 *        support.
 *     48. Companion Maker — AI companions (friends, assistants,
 *        characters to talk to) with personality, memory, voice, and
 *        appearance; user-scoped; consent rules for cloned
 *        voice/likeness.
 *     49. Combiner — combines anything with anything (character +
 *        voice, story + game, song + video, API + UI, world +
 *        companion) into one working thing, verified end to end;
 *        reuses the Integration Core's conflict handling.
 *     50. World Building — builds worlds (geography, factions,
 *        timelines, history, cultures, rules, canon) with canon
 *        consistency checks, built on the existing worlds backend.
 *     51. Security + Copyright — protects the AI Core and the brain so
 *        no one can copy them: owner-only enforcement everywhere, audit
 *        logging of every access/change, secret protection, rate
 *        limiting, intrusion flags, health monitoring, license
 *        headers/notices, watermarking on generated artifacts (images,
 *        audio, video, documents) identifying them as Magic of AI Multiverse
 *        outputs, license terms enforcement, detection/logging of
 *        unauthorized copying attempts (bulk exports, unusual
 *        downloads). HONEST LIMIT, stated plainly in the panel: no
 *        system can make copying literally impossible — anyone who
 *        already holds the files can copy them. The core locks
 *        everything down as far as software can: only the owner
 *        reaches the code/brain/controls, everything generated is
 *        watermarked and licensed, every access/export is logged,
 *        detectable attempts are flagged. Never claim unbreakable
 *        protection.
 *     52. Social Media — the user's own social page inside the app
 *        (post what they made, like, share, follow, comment, built on
 *        the existing social feed) plus sharing to linked external
 *        platforms (Instagram, Facebook, Threads, TikTok, X, YouTube)
 *        tracked through KeyForge. An unlinked platform says so
 *        clearly and offers the link step — a share to a platform that
 *        is not linked is never faked.
 *     53. Publishing — one pipeline for everything (stories, episodes,
 *        videos, movies, comics, audiobooks, picture books, novels,
 *        songs, characters, avatars, games, apps, websites, APIs):
 *        draft → review → publish, with versioning and rollback.
 *        PUBLISHING BOUND, stated plainly wherever publishing is
 *        shown: a user publishing their OWN creation to their OWN
 *        in-app page is direct; anything going public outside the app,
 *        or published by agents on someone's behalf, goes through the
 *        approval queue and needs explicit approval first. Nothing
 *        goes public outside the app without explicit approval.
 *        Every publish is logged (what, where, when, by whom, with a
 *        copy) and is reversible where the platform allows.
 *     54. App Connector — automatically connects and links apps to
 *        Magic of AI Multiverse: discovers apps/services from the KeyForge
 *        catalog (20+ integrations) and the connected-services list,
 *        proposes connections, and links them. Auto-links where an
 *        authorized connection already exists; for a new app it
 *        prepares everything and takes the user through that app's
 *        own OAuth/consent in one tap. LINKING BOUND, stated plainly
 *        wherever App Connector work is shown: linking always goes
 *        through each app's own authorization — nothing is connected
 *        without that account's own consent flow. The core never
 *        bypasses an app's authorization, never invents credentials,
 *        never connects an account without consent. Keeps links
 *        healthy: tests each linked app, reports broken links, and
 *        re-links expired tokens through the proper re-authorization
 *        flow.
 *   Plus the 2-hour core update cycle: every 2 hours while the app is
 *   running, the CORE updates and the CORES upgrade themselves —
 *   detect → propose → verify → apply-or-queue — covering all
 *   seventy-two subsystems. Auto-apply only inside the pre-approval
 *   window and hard bounds.
 *   Plus the 24-hour app upgrade cycle: every 24 hours while the app
 *   is running, verified self-upgrades from the cores are turned into
 *   new/improved features and skills for the app itself — FEATURE
 *   upgrades (new/improved app capabilities) and SKILL upgrades
 *   (new/improved entries in the brain's skill library — prompts,
 *   tools, routines, capabilities). Each cycle: gather → evals + smoke
 *   tests → apply per approval rules → log with rollback. Only ships
 *   if tests pass. Approval rules apply (pre-approval window to Mar 7,
 *   2027 with hard bounds; after the window the gate returns). Honest
 *   limit, stated plainly in the cycle section: both cycles run while
 *   the app is running. They can't run while the app is off.
 *   Plus the research stream (next to the motherboard, which it feeds):
 *   the Research Core + R&D agents research new AI technology online
 *   and stream findings into the board — one pass each 2-hour cycle,
 *   plus an on-demand "Research now" run. Honest limit, stated plainly
 *   in the stream section: a scheduled research feed, not a literal
 *   second-by-second feed of the whole internet. New tech is wired in
 *   only through proposal → test-gate → approval, never silently.
 *
 * All data comes from GET/POST /v1/brain/* through the owner-only
 * /api/backend proxy (godGet/godPost with viaProxy=true). The backend
 * worker owns those endpoints; until they answer, this panel says
 * "backend not connected" and shows no fake engines, cores, tasks, or
 * verification results. A missing key is shown as "needs setup —
 * add the Gemini key in KeyForge", never as a success.
 *
 * All data comes from GET/POST /v1/brain/* through the owner-only
 * /api/backend proxy (godGet/godPost with viaProxy=true). The backend
 * worker owns those endpoints; until they answer, this panel says
 * "backend not connected" and shows no fake engines, tasks, or
 * verification results. A missing key is shown as "needs setup —
 * add the Gemini key in KeyForge", never as a success.
 *
 * The wizard (Logo lockup, animated) is the face of the panel —
 * same artwork and animation as everywhere else in the app.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import Logo from "@/components/Logo";
import { NotConnected } from "@/components/DemoBanner";
import { godGet, godPost } from "@/lib/god";
import {
  ENGINE_CHOICES,
  ENGINE_STATUS_BADGE,
  ENGINE_STATUS_LABEL,
  FREE_INTELLIGENCE_CORE_IDS,
  FREE_TIER_META,
  KEY_CAPABILITIES,
  KIND_CHOICES,
  buildRoster,
  coreLabel,
  engineLabel,
  isTaskRunning,
  keyCapability,
  keyDisplayName,
  kindLabel,
  motherboardFromRoster,
  orderedFlow,
  progressSteps,
  learningFallbackBadge,
  researchStreamStatusBadge,
  researchStreamStatusLabel,
  rosterStatusBadge,
  rosterStatusLabel,
  taskStatusBadge,
  verificationBadge,
  verificationLabel,
  type BrainCore,
  type BrainCycle,
  type BrainCyclesList,
  type BrainEngine,
  type BrainEngineRun,
  type BrainAppUpgradeCycle,
  type BrainAppUpgradeCycleRun,
  type BrainAppUpgrade,
  type BrainLearningCapability,
  type BrainLearningEvent,
  type BrainLearningEventList,
  type BrainLearningGrowth,
  type BrainLearningList,
  type BrainMotherboard,
  type BrainOverview,
  type BrainTaskCreated,
  type BrainTaskDetail,
  type BrainTaskSummary,
  type BrainWithdrawal,
  type BrainWithdrawalCreated,
  type BrainWithdrawalList,
  type EngineChoice,
  type PaperworkSettings,
  type ResearchStreamEntry,
  type ResearchStreamList,
  type ResearchStreamRun,
  type ResearchStreamRunCreated,
  type ResearchStreamRunList,
  type RosterEntry,
  type TaskKind,
  type TaskScope,
  type WithdrawalDestinationType,
} from "@/lib/brain";

const POLL_MS = 3000;
const MAX_POLLS = 120; // ~6 minutes, then stop and point at history.

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

/** Render a plan object defensively — the contract leaves its shape open. */
function PlanView({ plan }: { plan: Record<string, unknown> | null | undefined }) {
  if (!plan) return <p className="text-sm text-slate-400">No plan recorded for this task.</p>;
  const tasks = plan.tasks;
  return (
    <div className="space-y-2">
      {typeof plan.goal === "string" && (
        <p className="text-sm text-slate-200">
          <b>Goal:</b> {plan.goal}
        </p>
      )}
      {Array.isArray(tasks) && tasks.length > 0 ? (
        <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-300">
          {tasks.map((t, i) => (
            <li key={i}>
              {typeof t === "string"
                ? t
                : `${String((t as Record<string, unknown>).title ?? (t as Record<string, unknown>).id ?? `step ${i + 1}`)}${
                    (t as Record<string, unknown>).detail ? ` — ${String((t as Record<string, unknown>).detail)}` : ""
                  }`}
            </li>
          ))}
        </ol>
      ) : (
        <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-black/40 p-3 text-xs text-slate-300">
          {JSON.stringify(plan, null, 2)}
        </pre>
      )}
    </div>
  );
}

function JobsView({ jobs, nexusJobId }: { jobs?: Record<string, unknown>[]; nexusJobId?: string | null }) {
  if ((!jobs || jobs.length === 0) && !nexusJobId) {
    return <p className="text-sm text-slate-400">No NEXUS jobs recorded for this task.</p>;
  }
  return (
    <ul className="space-y-2">
      {(jobs ?? []).map((j, i) => {
        // Integration Core coordination: who owns this job and who routed it.
        const owner = [j.owner, j.owned_by, j.coordinator, j.coordinated_by].find((x) => typeof x === "string");
        const routed = [j.routed_by, j.routed_from].find((x) => typeof x === "string");
        return (
          <li key={String(j.id ?? i)} className="rounded-lg bg-black/30 p-3 text-sm">
            <span className="font-medium text-white">
              {String(j.title ?? j.kind ?? j.id ?? `Job ${i + 1}`)}
            </span>
            {typeof j.status === "string" && <span className={`badge ml-2 ${taskStatusBadge(j.status)}`}>{j.status}</span>}
            {typeof j.detail === "string" && <p className="mt-1 text-xs text-slate-400">{j.detail}</p>}
            {owner && <p className="mt-1 text-xs text-slate-400">Owner: <span className="text-slate-200">{owner as string}</span></p>}
            {routed && <p className="mt-1 text-xs text-slate-400">Routed by: <span className="text-slate-200">{routed as string}</span></p>}
            {typeof j.id === "string" && <p className="mt-1 text-xs text-slate-500">job {j.id}</p>}
          </li>
        );
      })}
      {(!jobs || jobs.length === 0) && nexusJobId && (
        <li className="rounded-lg bg-black/30 p-3 text-sm text-slate-300">
          NEXUS job <span className="font-mono text-xs">{nexusJobId}</span> — detail not returned by the backend.
        </li>
      )}
    </ul>
  );
}

/**
 * One engine/core run: per-iteration test results (failed tests named
 * exactly), the researched brief + sources when a Research Core run
 * carries them, and the artifacts with their verification labels.
 * Used for both `engine_runs` and `core_runs` — same contract shape.
 */
function RunsView({ runs, emptyNote, labelFor }: { runs?: BrainEngineRun[]; emptyNote: string; labelFor: (id: string) => string }) {
  if (!runs || runs.length === 0) {
    return <p className="mt-2 text-sm text-slate-400">{emptyNote}</p>;
  }
  const failedTotal = runs.flatMap((r) => (r.tests ?? []).filter((x) => !x.passed)).length;
  return (
    <div className="mt-2 space-y-3">
      {runs.map((r, i) => {
        const failed = (r.tests ?? []).filter((x) => !x.passed);
        const passed = (r.tests ?? []).filter((x) => x.passed);
        return (
          <div key={i} className="rounded-xl bg-black/30 p-3">
            <p className="text-sm font-medium text-white">
              {labelFor(r.engine)}
              {r.method ? <span className="font-normal text-slate-400"> · {r.method}</span> : ""}
              {typeof r.iterations === "number" && (
                <span className="font-normal text-slate-400"> · {r.iterations} iteration{r.iterations === 1 ? "" : "s"}</span>
              )}
              {r.verification && (
                <span className={`badge ml-2 ${verificationBadge(r.verification)}`}>
                  {verificationLabel(r.verification)}
                </span>
              )}
            </p>
            {r.brief && (
              <div className="mt-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Researched brief</p>
                <p className="mt-1 text-sm text-slate-300">{r.brief}</p>
              </div>
            )}
            {r.sources && r.sources.length > 0 && (
              <div className="mt-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Sources</p>
                <ul className="mt-1 space-y-1 text-sm">
                  {r.sources.map((s, j) => (
                    <li key={j}>
                      {s.url ? (
                        <a className="text-fuchsia-300 underline" href={s.url} target="_blank" rel="noreferrer">
                          {s.title || s.url}
                        </a>
                      ) : (
                        <span className="text-slate-300">{s.title}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {r.tests && r.tests.length > 0 ? (
              <ul className="mt-2 space-y-1 text-sm">
                {passed.map((x, j) => (
                  <li key={`p-${j}`} className="text-emerald-300">
                    ✓ {x.name}
                    {x.detail ? <span className="text-slate-400"> — {x.detail}</span> : ""}
                  </li>
                ))}
                {failed.map((x, j) => (
                  <li key={`f-${j}`} className="rounded-lg border border-red-400/30 bg-red-400/10 px-2 py-1 text-red-200">
                    ✗ FAILED: {x.name}
                    {x.detail ? <span className="block text-xs text-red-300/80">{x.detail}</span> : ""}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-slate-400">No test results recorded for this run.</p>
            )}
            {r.artifacts && r.artifacts.length > 0 && (
              <ul className="mt-2 space-y-1 text-xs text-slate-400">
                {r.artifacts.map((a, j) => (
                  <li key={j}>
                    <span className="font-mono text-slate-300">{a.path}</span>
                    {a.language ? ` · ${a.language}` : ""}
                    {a.verification ? ` · ${verificationLabel(a.verification)}` : ""}
                    {a.provider || a.model ? (
                      <span className="block text-slate-500">
                        Provenance: {a.provider ?? "unknown provider"}
                        {a.model ? ` / ${a.model}` : ""}
                        {a.provenance ? ` — ${a.provenance}` : ""}
                      </span>
                    ) : a.provenance ? (
                      <span className="block text-slate-500">Provenance: {a.provenance}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
      {failedTotal > 0 && (
        <p className="text-sm font-medium text-red-300">
          {failedTotal} test{failedTotal === 1 ? "" : "s"} failed — see the exact failures above.
          This build is not verified green.
        </p>
      )}
    </div>
  );
}

/** One Brain Core subsystem card — engines and cores share this shape.
 *  `number` is the roster number (1–54); `reported` false means the
 *  backend has not reported this subsystem yet — it still renders,
 *  labelled "Not reported", so no roster slot can silently disappear.
 *  `freeTier` is the live free-tier info from GET /v1/brain/cores when
 *  the backend reports it; otherwise the documented free tier from
 *  FREE_TIER_META is shown, labelled as documented — never as live. */
function SubsystemCard({
  number,
  name,
  method,
  status,
  keyRequired,
  keyPresent,
  lastVerification,
  reported = true,
  freeTier,
}: {
  number?: number;
  name: string;
  method: string;
  status: string;
  keyRequired: string | null;
  keyPresent: boolean;
  lastVerification: { result: string; at: string } | null;
  reported?: boolean;
  freeTier?: { provider: string; limit: string; catch?: string | null } | null;
}) {
  return (
    <Card className="!p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="font-semibold text-white">
          {typeof number === "number" && (
            <span
              aria-label={`Subsystem ${number} of 54`}
              className="mr-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-fuchsia-500/20 text-sm font-bold text-fuchsia-200"
            >
              {number}
            </span>
          )}
          {name}
        </p>
        <span className={`badge shrink-0 ${ENGINE_STATUS_BADGE[status as keyof typeof ENGINE_STATUS_BADGE] ?? ""}`}>
          {ENGINE_STATUS_LABEL[status as keyof typeof ENGINE_STATUS_LABEL] ?? status}
        </span>
      </div>
      <p className="mt-2 text-sm text-slate-300">{method}</p>
      {freeTier && (
        <p className="mt-2 rounded-lg bg-emerald-400/10 px-2.5 py-2 text-xs text-emerald-200">
          <span className="badge badge-green mr-2">Free tier · checked live</span>
          {freeTier.provider} — {freeTier.limit}
          {freeTier.catch ? <span className="block text-amber-200">Catch: {freeTier.catch}</span> : null}
          <span className="block text-slate-400">Limits change; checked live from provider status.</span>
        </p>
      )}
      {!reported && (
        <p className="mt-2 text-xs text-amber-300">
          ⚠️ Not reported by the backend yet — this subsystem is on the roster but the backend
          has not reported it. Nothing is faked here.
        </p>
      )}
      <div className="mt-3 space-y-1 text-xs text-slate-400">
        <p>
          Key required:{" "}
          {keyRequired ? (
            <>
              <span className="font-mono text-slate-300">{keyRequired}</span> —{" "}
              {keyPresent ? (
                <span className="text-emerald-300">present in KeyForge</span>
              ) : (
                <span className="text-amber-300">
                  missing — needs setup. Add {keyDisplayName(keyRequired)} in{" "}
                  <Link href="/owner/keyforge" className="text-fuchsia-300 underline">
                    KeyForge
                  </Link>
                  .
                </span>
              )}
            </>
          ) : (
            <span className="text-emerald-300">none — zero-key subsystem</span>
          )}
        </p>
        <p>
          Last verification:{" "}
          {lastVerification ? (
            <>
              <span className="text-slate-200">{lastVerification.result}</span>
              {lastVerification.at ? ` · ${fmtDate(lastVerification.at)}` : ""}
            </>
          ) : (
            "never verified"
          )}
        </p>
      </div>
    </Card>
  );
}

/**
 * The big AI Motherboard — the central substrate all 54 subsystems plug
 * into (model gateway + smart routing, RAG + canon graph, memory, NEXUS
 * jobs, KeyForge, cost ledger, rules engine, and the 2-hour cycle).
 * Data comes from GET /v1/brain/motherboard through the owner-only
 * /api/backend proxy. Until that endpoint lands, the same view is
 * derived from the overview/roster and the unreported parts are
 * honestly labelled "not reported": the plugged-in count counts only
 * subsystems the backend has actually reported — never the 54-slot
 * roster size — and the technology list is the documented list from
 * docs/INTELLIGENCE-SOURCES.md, labelled as documented, never as live.
 */
function MotherboardSection({ roster, live }: { roster: RosterEntry[]; live: boolean }) {
  const [board, setBoard] = useState<BrainMotherboard | null>(null);
  const [boardLive, setBoardLive] = useState<boolean | null>(null);
  const [boardError, setBoardError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await godGet<BrainMotherboard>("v1/brain/motherboard", true);
    setBoardLive(r.live);
    if (r.live && r.data) {
      setBoard(r.data);
      setBoardError(null);
    } else {
      setBoardError(r.error ?? "Backend unreachable");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Live board when the endpoint answers; otherwise the honest
  // roster-derived view (plugged-in counts only reported subsystems).
  const derived = boardLive !== true || board === null;
  const view: BrainMotherboard = board ?? motherboardFromRoster(roster);
  const byId = new Map(roster.map((r) => [r.id, r]));

  return (
    <Card className="!p-5 !border-cyan-400/40">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-white">🧠 AI Motherboard — the board everything plugs into</p>
          <p className="mt-1 text-sm text-slate-400">
            The central substrate of the brain: model gateway + smart routing, RAG + canon graph,
            memory, NEXUS jobs, KeyForge, cost ledger, rules engine, and the 2-hour cycle. The
            {` ${roster.length} `}core cards below are the subsystems plugged into it.
          </p>
          {boardLive === null ? (
            <p className="mt-2 text-xs text-slate-500">Checking the motherboard endpoint…</p>
          ) : derived ? (
            <p className="mt-2 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
              ⚠️ Motherboard endpoint not reported yet
              {boardError ? ` — ${boardError}` : ""}. This view is derived from the overview
              data: the plugged-in count counts only subsystems the backend has actually
              reported, and the technologies are the documented list, not a live report.
              Nothing here is faked.
            </p>
          ) : (
            <p className="mt-2 text-xs text-emerald-300">
              ✓ Reported live by GET /v1/brain/motherboard.
            </p>
          )}
          {!live && (
            <p className="mt-2 text-xs text-amber-300">
              ⚠️ Backend not connected — the board below is the documented roster, not live status.
            </p>
          )}
        </div>
        <div className="flex shrink-0 gap-2">
          <span className="rounded-full bg-cyan-500/20 px-3 py-1.5 text-xs font-semibold text-cyan-200">
            Plugged in: {view.plugged_in} / {roster.length}
          </span>
          <span className="rounded-full bg-emerald-400/15 px-3 py-1.5 text-xs font-semibold text-emerald-300">
            Live: {view.live}
          </span>
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <h3 className="text-sm font-semibold text-white">Providers on the board</h3>
          {view.providers.length === 0 ? (
            <p className="mt-1 text-sm text-slate-400">No providers reported.</p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {view.providers.map((p) => (
                <li key={p.name} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-black/30 px-3 py-2 text-sm">
                  <span className="text-slate-200">{p.name}</span>
                  <span className={`badge ${p.status === "live" || p.status === "available" ? "badge-green" : p.status === "needs setup" ? "badge-amber" : ""}`}>
                    {p.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h3 className="text-sm font-semibold text-white">Missing keys — and what each unlocks</h3>
          {view.missing_keys.length === 0 ? (
            <p className="mt-1 text-sm text-slate-400">
              {derived
                ? "No missing keys reported by the overview data."
                : "No keys missing — everything the board needs is present in KeyForge."}
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {view.missing_keys.map((m) => (
                <li key={m.key} className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm">
                  <p className="font-medium text-amber-200">
                    <span className="font-mono">{m.key}</span>{" "}
                    <span className="badge badge-amber ml-1">Missing — needs setup</span>
                  </p>
                  <p className="mt-1 text-xs text-slate-300">{m.unlocks}</p>
                  <p className="mt-1 text-xs text-amber-300">
                    Add {keyDisplayName(m.key)} in{" "}
                    <Link href="/owner/keyforge" className="text-fuchsia-300 underline">
                      KeyForge
                    </Link>
                    .
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="mt-4">
        <h3 className="text-sm font-semibold text-white">
          Technologies on the board{" "}
          <span className={`badge ml-1 ${derived ? "badge-amber" : "badge-green"}`}>
            {derived ? "Documented — not reported live" : "Reported live"}
          </span>
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          The best free AI technology researched on the internet (docs/INTELLIGENCE-SOURCES.md).
          Free tiers change — limits are checked live where the backend reports them.
        </p>
        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
          {view.technologies.map((t) => (
            <li key={t.name} className="rounded-lg bg-black/30 px-3 py-2 text-sm">
              <p className="font-medium text-white">{t.name}</p>
              <p className="mt-0.5 text-xs text-slate-400">Source: {t.source}</p>
              <p className="mt-0.5 text-xs text-slate-400">License: {t.license}</p>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-4">
        <h3 className="text-sm font-semibold text-white">What each plugged-in subsystem runs on</h3>
        <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {view.cores.map((c) => {
            const slot = byId.get(c.id);
            const number = c.number ?? slot?.number;
            const status = c.status === "not_reported" ? "not_reported" : c.status;
            return (
              <li key={c.id} className="rounded-lg bg-black/30 px-3 py-2 text-sm">
                <p className="font-medium text-white">
                  {typeof number === "number" && (
                    <span className="mr-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-cyan-500/20 text-xs font-bold text-cyan-200">
                      {number}
                    </span>
                  )}
                  {c.name}
                  <span className={`badge ml-2 ${rosterStatusBadge(status)}`}>
                    {rosterStatusLabel(status)}
                  </span>
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Provider: <span className="text-slate-200">{c.provider ?? "not reported"}</span>
                </p>
                {c.key_required ? (
                  <p className="mt-0.5 text-xs text-slate-400">
                    Key: <span className="font-mono text-slate-300">{c.key_required}</span> —{" "}
                    {c.key_present ? (
                      <span className="text-emerald-300">present in KeyForge</span>
                    ) : (
                      <span className="text-amber-300">missing — needs setup</span>
                    )}
                  </p>
                ) : (
                  <p className="mt-0.5 text-xs text-emerald-300">Zero-key subsystem</p>
                )}
                {!c.key_present && c.key_required && c.unlocks && (
                  <p className="mt-0.5 text-xs text-slate-500">Unlocks: {c.unlocks}</p>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <button type="button" className="btn-ghost btn-sm mt-4 min-h-[48px]" onClick={() => void load()}>
        ↻ Refresh motherboard
      </button>
    </Card>
  );
}

/**
 * Research stream — the streaming research feed that keeps the brain
 * the best AI technology and intelligence available. The Research Core
 * (#5) + R&D agents research new AI tech/intelligence online (new
 * models, free tiers, tools, techniques, benchmarks) and stream their
 * findings into the motherboard and cores.
 *
 * Data comes from GET /v1/brain/research-stream (the feed),
 * POST /v1/brain/research-stream/run (the on-demand "research now"
 * pass), and GET /v1/brain/research-stream/runs (the pass history) —
 * all through the owner-only /api/backend proxy. Until those endpoints
 * answer, the panel says "not reported yet" and shows no fake
 * findings, no fake run, no fake timestamps.
 *
 * HONEST LIMIT, stated plainly in the panel: this is a scheduled
 * research feed — one research pass each 2-hour cycle, plus on-demand
 * runs — not a literal second-by-second feed of the whole internet.
 * It does not cover everything, and it never claims to. New
 * technology that passes evaluation is wired into the motherboard only
 * through the normal proposal → test-gate → approval path — never
 * silently, never without a test.
 */
function ResearchStreamSection() {
  const [entries, setEntries] = useState<ResearchStreamEntry[] | null>(null);
  const [runs, setRuns] = useState<ResearchStreamRun[] | null>(null);
  const [live, setLive] = useState<boolean | null>(null);
  const [runsLive, setRunsLive] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [runsError, setRunsError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const pollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadEntries = useCallback(async () => {
    const r = await godGet<ResearchStreamList>("v1/brain/research-stream", true);
    setLive(r.live);
    if (r.live && r.data) {
      setEntries(r.data.entries ?? []);
      setError(null);
    } else {
      setError(r.error ?? "Backend unreachable");
    }
  }, []);

  const loadRuns = useCallback(async () => {
    const r = await godGet<ResearchStreamRunList>("v1/brain/research-stream/runs", true);
    setRunsLive(r.live);
    if (r.live && r.data) {
      setRuns(r.data.runs ?? []);
      setRunsError(null);
    } else {
      setRunsError(r.error ?? "Backend unreachable");
    }
    return r;
  }, []);

  const load = useCallback(() => {
    void loadEntries();
    void loadRuns();
  }, [loadEntries, loadRuns]);

  useEffect(() => {
    load();
    return () => {
      if (pollTimer.current) clearTimeout(pollTimer.current);
    };
  }, [load]);

  /** After an on-demand run starts, poll the runs list (and refresh
   *  the feed) until that run finishes — up to ~2 minutes — so new
   *  findings appear without the owner having to refresh by hand. */
  const pollUntilRunFinishes = useCallback(
    async (runId: string, attemptsLeft: number) => {
      if (attemptsLeft <= 0) return;
      const r = await loadRuns();
      const latest = r.live && r.data ? (r.data.runs ?? []).find((x) => x.run_id === runId) : null;
      const done = latest ? latest.finished_at !== null && latest.finished_at !== undefined : false;
      const status = (latest?.status ?? "").toLowerCase();
      if (done || ["completed", "failed", "cancelled", "canceled"].includes(status)) {
        void loadEntries();
        return;
      }
      pollTimer.current = setTimeout(() => void pollUntilRunFinishes(runId, attemptsLeft - 1), POLL_MS);
    },
    [loadEntries, loadRuns]
  );

  async function researchNow() {
    setRunning(true);
    setNotice(null);
    setRunError(null);
    const r = await godPost<ResearchStreamRunCreated>("v1/brain/research-stream/run", {}, true);
    setRunning(false);
    if (!r.live || !r.data) {
      setRunError(r.error ?? "The research pass could not start — backend unreachable.");
      return;
    }
    setNotice(
      `Research pass ${r.data.run_id} started${r.data.status ? ` — status ${r.data.status}` : ""}. Findings will appear in the feed below as the pass finishes; new technology is wired into the motherboard only through proposal → test-gate → approval, never silently.`
    );
    void loadRuns();
    void pollUntilRunFinishes(r.data.run_id, 40);
  }

  return (
    <Card className="!p-5 !border-violet-400/40">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-white">🔬 Research stream — what the brain is learning</p>
          <p className="mt-1 text-sm text-slate-400">
            The Research Core (#5) + R&amp;D agents research new AI technology and intelligence
            online — new models, free tiers, tools, techniques, benchmarks — and stream their
            findings into the motherboard and cores. Each entry shows the technology, where it
            was found, when it was found, what it does, and whether it was wired in, queued,
            or judged not applicable.
          </p>
          <p className="mt-2 rounded-lg border border-violet-400/30 bg-violet-400/10 px-3 py-2 text-xs text-violet-200">
            <b>Honest limit, stated plainly:</b> this is a scheduled research feed — one
            research pass each 2-hour cycle, plus on-demand runs — not a literal
            second-by-second feed of the whole internet. It does not cover everything, and it
            never claims to. New technology that passes evaluation is wired into the
            motherboard only through the normal proposal → test-gate → approval path — never
            silently, never without a test.
          </p>
        </div>
        <button
          type="button"
          className="btn-primary btn-sm min-h-[48px] shrink-0"
          onClick={() => void researchNow()}
          disabled={running}
        >
          {running ? "Researching…" : "🔬 Research now"}
        </button>
      </div>

      {notice && <p className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-2.5 text-sm text-emerald-200">{notice}</p>}
      {runError && <p className="mt-3 rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-2.5 text-sm text-red-200">{runError}</p>}

      {live === null ? (
        <p className="mt-3 text-sm text-slate-500">Checking the research stream…</p>
      ) : live === false ? (
        <p className="mt-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-sm text-amber-200">
          ⚠️ Research stream not reported yet{error ? ` — ${error}` : ""}. The backend has not
          answered GET /v1/brain/research-stream. No findings are shown until it does — nothing
          here is faked.
        </p>
      ) : entries === null || entries.length === 0 ? (
        <p className="mt-3 text-sm text-slate-400">
          No researched technologies yet — the stream is empty so far. The next research pass
          (each 2-hour cycle, or “Research now” above) will add findings here.
        </p>
      ) : (
        <ul className="mt-3 space-y-3">
          {entries.map((e) => (
            <li key={e.id} className="rounded-xl bg-black/30 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="font-medium text-white">
                  {e.title}
                  {e.technology && e.technology !== e.title ? (
                    <span className="block text-sm font-normal text-slate-400">{e.technology}</span>
                  ) : null}
                </p>
                <span className={`badge shrink-0 ${researchStreamStatusBadge(e.status)}`}>
                  {researchStreamStatusLabel(e.status)}
                </span>
              </div>
              <p className="mt-2 text-sm text-slate-300">{e.summary}</p>
              <p className="mt-2 text-xs text-slate-400">
                Source:{" "}
                {e.source_url ? (
                  <a className="text-fuchsia-300 underline" href={e.source_url} target="_blank" rel="noreferrer">
                    {e.source} ↗
                  </a>
                ) : (
                  <span className="text-slate-200">{e.source}</span>
                )}
                {e.found_at ? <> · found {fmtDate(e.found_at)}</> : null}
                {e.free_tier ? (
                  <span className="ml-2 rounded-full bg-emerald-400/15 px-2 py-0.5 text-emerald-300">
                    Free tier: {e.free_tier}
                  </span>
                ) : null}
              </p>
              {e.status === "wired_in" && (
                <p className="mt-1 text-xs text-emerald-300">
                  ✓ Wired into the motherboard through proposal → test-gate → approval.
                </p>
              )}
              {e.status === "queued" && (
                <p className="mt-1 text-xs text-amber-300">
                  Queued — staged as a proposal; it is wired in only after the test gate and
                  your approval.
                </p>
              )}
              {e.status === "not_applicable" && (
                <p className="mt-1 text-xs text-slate-400">
                  Evaluated and judged not applicable for the brain — kept here so the decision
                  is visible, not silently dropped.
                </p>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4">
        <h3 className="text-sm font-semibold text-white">Research passes</h3>
        {runsLive === null ? (
          <p className="mt-1 text-sm text-slate-500">Checking pass history…</p>
        ) : runsLive === false ? (
          <p className="mt-1 text-sm text-amber-300">
            ⚠️ Pass history not reported yet{runsError ? ` — ${runsError}` : ""}. The backend has
            not answered GET /v1/brain/research-stream/runs.
          </p>
        ) : !runs || runs.length === 0 ? (
          <p className="mt-1 text-sm text-slate-400">
            No research passes recorded yet — the first pass runs with the next 2-hour cycle,
            or start one now with “Research now”.
          </p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {runs.map((run) => (
              <li key={run.run_id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-black/30 px-3 py-2 text-sm">
                <span className="font-mono text-xs text-slate-300">{run.run_id}</span>
                <span className={`badge ${taskStatusBadge(run.status)}`}>{run.status}</span>
                {run.started_at ? <span className="text-xs text-slate-400">started {fmtDate(run.started_at)}</span> : null}
                {run.finished_at ? (
                  <span className="text-xs text-slate-400">finished {fmtDate(run.finished_at)}</span>
                ) : (
                  <span className="text-xs text-amber-300">still running</span>
                )}
                {run.entries_found !== undefined && run.entries_found !== null ? (
                  <span className="text-xs text-slate-400">
                    {run.entries_found} finding{run.entries_found === 1 ? "" : "s"}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>

      <button type="button" className="btn-ghost btn-sm mt-4 min-h-[48px]" onClick={() => load()}>
        ↻ Refresh research stream
      </button>
    </Card>
  );
}

/**
 * Brain Learning — memory banks (migration 0012). The brain learns from
 * the AIs it connects to and keeps what it learns in durable banks, so
 * it still has it if a provider expires (key expires, free tier ends,
 * account lapses) — plus a general learn-anything loop.
 *
 * Data comes from GET /v1/brain/learning/growth (counts + what was
 * learned lately), GET /v1/brain/learning/capabilities (the
 * expiry-insurance registry), and GET /v1/brain/learning/events (the
 * audit log) — all owner-only through the /api/backend proxy. The owner
 * can run a learn pass (POST /learn), check expiries (POST
 * /check-expiry), and consolidate older entries (POST /consolidate)
 * from here.
 *
 * HONEST LIMIT, stated plainly in the panel: a distilled skill is the
 * brain's own approximation — original wording and original code with
 * recorded sources — not the original provider's model, and it never
 * claims parity. Capabilities that still need a live provider are
 * labelled "still needs provider", never silently pretended to work
 * offline.
 */
function LearningSection() {
  const [growth, setGrowth] = useState<BrainLearningGrowth | null>(null);
  const [caps, setCaps] = useState<BrainLearningCapability[] | null>(null);
  const [events, setEvents] = useState<BrainLearningEvent[] | null>(null);
  const [live, setLive] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [provider, setProvider] = useState("openrouter");
  const [topic, setTopic] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const g = await godGet<BrainLearningGrowth>("v1/brain/learning/growth", true);
    setLive(g.live);
    if (g.live && g.data) setGrowth(g.data);
    const c = await godGet<BrainLearningList>("v1/brain/learning/capabilities", true);
    if (c.live && c.data) setCaps(c.data.capabilities);
    const e = await godGet<BrainLearningEventList>("v1/brain/learning/events?limit=10", true);
    if (e.live && e.data) setEvents(e.data.events);
    if (!g.live) setError(g.error ?? "Learning endpoints did not answer.");
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function runLearn() {
    if (!topic.trim()) return;
    setBusy(true);
    setNotice(null);
    setActionError(null);
    const r = await godPost<{ capability: BrainLearningCapability; fallback_status: string }>(
      "v1/brain/learning/learn", { provider, topic: topic.trim() }, true
    );
    setBusy(false);
    if (!r.live || !r.data) {
      setActionError(r.error ?? "Learn pass failed.");
      return;
    }
    setNotice(
      `Learned "${r.data.capability.name}" — ${r.data.fallback_status === "learned_locally" ? "works offline from the memory banks" : "still needs the provider for live generation"}.`
    );
    setTopic("");
    load();
  }

  async function runExpiryCheck() {
    setBusy(true);
    setNotice(null);
    setActionError(null);
    const r = await godPost<{ expired: string[]; expired_count: number }>(
      "v1/brain/learning/check-expiry", {}, true
    );
    setBusy(false);
    if (!r.live || !r.data) {
      setActionError(r.error ?? "Expiry check failed.");
      return;
    }
    setNotice(
      r.data.expired_count === 0
        ? "Expiry check done — no learned provider has expired. Distilled fallbacks are in place where they exist."
        : `Expiry check done — expired: ${r.data.expired.join(", ")}. The brain falls back to the distilled local versions where one exists.`
    );
    load();
  }

  async function runConsolidate() {
    setBusy(true);
    setNotice(null);
    setActionError(null);
    const r = await godPost<{ consolidated: number; summaries_created: number }>(
      "v1/brain/learning/consolidate", {}, true
    );
    setBusy(false);
    if (!r.live || !r.data) {
      setActionError(r.error ?? "Consolidation failed.");
      return;
    }
    setNotice(
      `Consolidated ${r.data.consolidated} older entries into ${r.data.summaries_created} durable summary entr${r.data.summaries_created === 1 ? "y" : "ies"} — sources kept, not deleted.`
    );
    load();
  }

  return (
    <Card title="Brain Learning — memory banks" className="!p-5 !border-violet-400/40">
      <p className="text-sm text-slate-400">
        The brain learns from the AIs it connects to and keeps what it learns in durable
        memory banks — knowledge, skills, and experience — so it still has it if a provider
        expires. New learning appends to what is already there; old knowledge is superseded
        explicitly, never silently overwritten. The assistant, workforce, router, and RAG
        all read the banks, so older learning improves later work.
      </p>
      <p className="mt-2 text-sm text-slate-400">
        Honest limit: a distilled skill is the brain&apos;s own approximation — original
        wording and original code with recorded sources — not the original provider&apos;s
        model. It never claims parity, and anything that still needs a live provider says so.
      </p>
      {live === false && (
        <p className="mt-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-sm text-amber-200">
          Learning endpoints did not answer{error ? ` — ${error}` : ""}. Nothing learned is shown until the backend answers.
        </p>
      )}
      {growth && (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
            <div className="text-xs text-slate-400">Knowledge bank</div>
            <div className="text-lg font-bold text-white">{growth.knowledge.total} <span className="text-sm font-normal text-slate-400">({growth.knowledge.active} active)</span></div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
            <div className="text-xs text-slate-400">Skills bank</div>
            <div className="text-lg font-bold text-white">{growth.skills.total} <span className="text-sm font-normal text-slate-400">({growth.skills.active} active)</span></div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
            <div className="text-xs text-slate-400">Experience bank</div>
            <div className="text-lg font-bold text-white">{growth.experience.total}</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
            <div className="text-xs text-slate-400">Learned capabilities</div>
            <div className="text-lg font-bold text-white">{growth.capabilities.total} <span className="text-sm font-normal text-slate-400">({growth.capabilities.learned_locally} offline)</span></div>
          </div>
        </div>
      )}
      {growth && (
        <p className="mt-3 text-sm text-slate-400">
          Learned in the last 7 days: <span className="font-semibold text-white">{growth.learned_last_7_days}</span>
          {" · "}Consolidations run: <span className="font-semibold text-white">{growth.consolidations}</span>
        </p>
      )}

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <select
          value={provider}
          onChange={(e) => setProvider(e.target.value)}
          className="min-h-[48px] rounded-xl border border-white/10 bg-white/5 px-3 text-sm text-white"
          aria-label="Provider to learn from"
        >
          <option value="openrouter">OpenRouter</option>
          <option value="gemini">Gemini</option>
          <option value="tavily">Tavily</option>
          <option value="pollinations">Pollinations</option>
          <option value="elevenlabs">ElevenLabs</option>
          <option value="cloudflare">Cloudflare</option>
          <option value="cohere">Cohere (cloud)</option>
          <option value="web">Web (general)</option>
        </select>
        <input
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="What should the brain learn? e.g. summarizing long stories"
          className="min-h-[48px] flex-1 rounded-xl border border-white/10 bg-white/5 px-3 text-sm text-white placeholder:text-slate-500"
          aria-label="Topic to learn"
        />
        <button type="button" className="btn-primary btn-sm min-h-[48px]" disabled={busy || !topic.trim()} onClick={runLearn}>
          {busy ? "Learning…" : "Learn now"}
        </button>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className="btn-ghost btn-sm min-h-[48px]" disabled={busy} onClick={runExpiryCheck}>
          Check provider expiry
        </button>
        <button type="button" className="btn-ghost btn-sm min-h-[48px]" disabled={busy} onClick={runConsolidate}>
          Consolidate older entries
        </button>
        <button type="button" className="btn-ghost btn-sm min-h-[48px]" onClick={load}>
          ↻ Refresh learning
        </button>
      </div>
      {notice && <p className="mt-3 text-sm text-emerald-300">{notice}</p>}
      {actionError && <p className="mt-3 text-sm text-amber-200">{actionError}</p>}

      {caps && caps.length > 0 && (
        <div className="mt-4">
          <h3 className="text-sm font-semibold text-white">Learned capabilities — expiry insurance</h3>
          <ul className="mt-2 space-y-2">
            {caps.map((c) => (
              <li key={c.id} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-white">{c.name}</span>
                  <span className={`badge ${learningFallbackBadge(c.fallback_status)}`}>
                    {c.fallback_status === "learned_locally" ? "Learned locally · works offline" : "Still needs provider"}
                  </span>
                  {c.provider_live === false && (
                    <span className="badge badge-amber">Provider expired — using distilled fallback</span>
                  )}
                  <span className="text-xs text-slate-400">v{c.version} · {c.source_provider}{c.learned_at ? ` · learned ${c.learned_at.slice(0, 10)}` : ""}</span>
                </div>
                <p className="mt-1 text-sm text-slate-400">{c.summary.slice(0, 240)}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
      {growth && growth.recent.length > 0 && (
        <div className="mt-4">
          <h3 className="text-sm font-semibold text-white">Learned lately</h3>
          <ul className="mt-2 space-y-1">
            {growth.recent.slice(0, 6).map((r, i) => (
              <li key={`${r.bank}-${r.title}-${i}`} className="text-sm text-slate-400">
                <span className="text-slate-200">{r.bank}</span> — {r.title}
                <span className="text-slate-500"> · {r.source}{r.date ? ` · ${r.date.slice(0, 10)}` : ""}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {events && events.length > 0 && (
        <div className="mt-4">
          <h3 className="text-sm font-semibold text-white">Learning log — what, when, from where</h3>
          <ul className="mt-2 space-y-1">
            {events.slice(0, 6).map((e) => (
              <li key={e.id} className="text-sm text-slate-400">
                <span className="text-slate-200">{e.kind}</span>
                {e.source ? ` · ${e.source}` : ""}
                {e.bank ? ` · ${e.bank} bank` : ""}
                {e.created_at ? ` · ${e.created_at.slice(0, 10)}` : ""}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

/**
 * Security + Copyright Core (#51) — the panel section for the core that
 * protects the AI Core and the brain so no one can copy them. Static
 * explainer only: there is no dedicated GET endpoint for this core in
 * the contract — per-task evidence (access/audit log entries, watermark
 * applied + text, license info, intrusion flags) is returned on the task
 * detail (`security_copyright`) and rendered by TaskCoreExtras in the
 * Live build card and in History. The honest limit is stated here in
 * full, and again on the #51 roster card and on every Security +
 * Copyright task: no system can make copying literally impossible.
 */
function SecurityCopyrightSection() {
  return (
    <Card className="mt-3 !border-amber-400/40">
      <p className="font-semibold text-white">🔒 Security + Copyright — core #51</p>
      <p className="mt-1 text-sm text-slate-400">
        Protects the AI Core and the brain so no one can copy them. Security: owner-only
        enforcement everywhere, audit logging of every access and change, secret protection,
        rate limiting, intrusion flags, health monitoring. Copyright: license headers and
        notices, watermarking on generated artifacts (images, audio, video, documents)
        identifying them as Magic of AI Multiverse outputs, license terms enforcement, and
        detection/logging of unauthorized copying attempts (bulk exports, unusual downloads).
      </p>
      <p className="mt-3 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
        <b>Honest limit, stated plainly:</b> no system can make copying literally impossible —
        anyone who already holds the files can copy them. What this core does is lock
        everything down as far as software can: only the owner reaches the code, the brain,
        and the controls; everything generated is watermarked and licensed; every access and
        export is logged; detectable attempts are flagged. Unbreakable protection is never
        claimed.
      </p>
      <p className="mt-3 text-sm text-slate-400">
        Per-task evidence — access-log entries, audit-log entries, watermark applied + text,
        license info, and intrusion flags — appears in the Live build card and in History
        whenever a Security + Copyright task returns it. Absent fields render nothing, never
        a fake value. To run one, pick the “Security + Copyright” kind in “Build me X” below.
      </p>
    </Card>
  );
}

/**
 * App Connector Core (#54) — the panel section for the core that
 * automatically connects and links apps to Magic of AI Multiverse. Static
 * explainer only: there is no dedicated GET endpoint for this core in
 * the contract — per-task evidence (discovered + proposed + linked +
 * needs_authorization lists) is returned on the task detail
 * (`app_connector`) and rendered by TaskCoreExtras in the Live build
 * card and in History. The linking bound is stated here in full, and
 * again on the #54 roster card and on every App Connector task:
 * linking always goes through each app's own authorization.
 */
function AppConnectorSection() {
  return (
    <Card className="mt-3 !border-cyan-400/40">
      <p className="font-semibold text-white">🔗 App Connector — core #54</p>
      <p className="mt-1 text-sm text-slate-400">
        Automatically connects and links apps to Magic of AI Multiverse. It discovers apps and services
        from the KeyForge catalog (20+ integrations) and the connected-services list, proposes
        connections, and links them. Where an authorized connection already exists it links
        automatically; for a new app it prepares everything and takes you through that app&apos;s
        own OAuth/consent in one tap. It keeps links healthy: it tests each linked app, reports
        broken links, and re-links expired tokens through the proper re-authorization flow.
      </p>
      <p className="mt-3 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
        <b>Linking bound, stated plainly:</b> linking always goes through each app&apos;s own
        authorization — nothing is connected without that account&apos;s own consent flow.
        &ldquo;Automatic&rdquo; means discovery, preparation, and one-tap linking, not bypassing
        security. This core never bypasses an app&apos;s authorization, never invents credentials,
        and never connects an account without consent.
      </p>
      <p className="mt-3 text-sm text-slate-400">
        Per-task evidence — the apps discovered, the connections proposed, the apps linked, and
        the apps still needing authorization — appears in the Live build card and in History
        whenever an App Connector task returns it. Absent fields render nothing, never a fake
        value. To run one, pick the “App Connector” kind in “Build me X” below.
      </p>
    </Card>
  );
}

/**
 * What the brain can do — derived from the roster's live key data.
 * Zero-key subsystems work with no key at all; each key row names what
 * it unlocks, whether KeyForge reports it present, and which subsystems
 * need it. A missing key is shown as needing setup, never as working.
 * When the backend is not connected, the documented key list is shown
 * labelled as unverified, never as live status.
 */
function CapabilitySummary({ roster, live }: { roster: RosterEntry[]; live: boolean }) {
  const reported = roster.filter((r) => r.reported);
  const zeroKey = reported.filter((r) => !r.key_required);
  const keyGroups = new Map<string, RosterEntry[]>();
  reported.forEach((r) => {
    if (r.key_required) {
      const list = keyGroups.get(r.key_required) ?? [];
      list.push(r);
      keyGroups.set(r.key_required, list);
    }
  });

  return (
    <Card className="mt-3">
      {!live && (
        <p className="text-xs text-amber-300">
          ⚠️ Backend not connected — the keys below are the documented list, not verified live status.
        </p>
      )}
      <div className="mt-1">
        <h3 className="text-sm font-semibold text-white">Works with zero keys</h3>
        {live && zeroKey.length === 0 ? (
          <p className="mt-1 text-sm text-slate-400">No subsystem currently reports working with zero keys.</p>
        ) : (
          <p className="mt-1 text-sm text-slate-300">
            {live
              ? zeroKey.map((r) => r.name).join(" · ")
              : "Template / Scaffold Synthesis — deterministic scaffold synthesis, no model call, no key."}
          </p>
        )}
      </div>
      <div className="mt-4">
        <h3 className="text-sm font-semibold text-white">What each key unlocks</h3>
        {live && keyGroups.size === 0 ? (
          <p className="mt-1 text-sm text-slate-400">No subsystem currently reports a required key.</p>
        ) : (
          <ul className="mt-2 space-y-3">
            {(live
              ? Array.from(keyGroups.entries()).map(([key, subs]) => ({ key, subs }))
              : KEY_CAPABILITIES.map((k) => ({ key: k.key, subs: null as RosterEntry[] | null }))
            ).map(({ key, subs }) => {
              const cap = keyCapability(key);
              const present = subs ? subs.some((s) => s.key_present) : null;
              return (
                <li key={key} className="rounded-lg bg-black/30 p-3 text-sm">
                  <p className="font-medium text-white">
                    <span className="font-mono text-slate-200">{key}</span>{" "}
                    {cap && (
                      <span className={`badge ml-2 ${cap.tier === "free" ? "badge-green" : cap.tier === "paid" ? "badge-amber" : ""}`}>
                        {cap.tier === "free" ? "Free tier" : cap.tier === "paid" ? "Paid" : "Unknown tier"}
                      </span>
                    )}
                    {live && present !== null && (
                      <span className={`badge ml-2 ${present ? "badge-green" : "badge-amber"}`}>
                        {present ? "Present in KeyForge" : "Missing — needs setup"}
                      </span>
                    )}
                  </p>
                  {cap && <p className="mt-1 text-slate-300">{cap.unlocks}</p>}
                  {subs && subs.length > 0 && (
                    <p className="mt-1 text-xs text-slate-500">
                      Needed by: {subs.map((s) => `${s.number}. ${s.name}`).join(" · ")}
                    </p>
                  )}
                  {live && present === false && (
                    <p className="mt-1 text-xs text-amber-300">
                      Needs setup — add {keyDisplayName(key)} in{" "}
                      <Link href="/owner/keyforge" className="text-fuchsia-300 underline">
                        KeyForge
                      </Link>
                      . Capabilities that need it are not working until then.
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div className="mt-4">
        <h3 className="text-sm font-semibold text-white">Free tiers — cores 22–30</h3>
        <p className="mt-1 text-xs text-slate-500">
          Each of the nine free-intelligence cores runs on a researched free tier. Limits are
          shown from live provider status when the backend reports them — free-tier limits
          change, so they are never presented as permanent.
        </p>
        <ul className="mt-2 space-y-3">
          {FREE_INTELLIGENCE_CORE_IDS.map((id) => {
            const entry = roster.find((r) => r.id === id);
            const liveTier = entry?.free_tier ?? null;
            const tier = liveTier ?? FREE_TIER_META[id];
            if (!tier) return null;
            return (
              <li key={id} className="rounded-lg bg-black/30 p-3 text-sm">
                <p className="font-medium text-white">
                  {entry ? `${entry.number}. ${entry.name}` : coreLabel(id)}{" "}
                  <span className="badge ml-2 badge-green">Free tier</span>{" "}
                  <span className={`badge ml-2 ${liveTier ? "badge-green" : "badge-amber"}`}>
                    {liveTier ? "Checked live" : "Documented — not yet reported live"}
                  </span>
                </p>
                <p className="mt-1 text-slate-300">
                  {tier.provider} — {tier.limit}
                </p>
                {tier.catch && <p className="mt-1 text-xs text-amber-300">Catch: {tier.catch}</p>}
                <p className="mt-1 text-xs text-slate-500">Limits change; checked live where the backend reports them.</p>
              </li>
            );
          })}
        </ul>
      </div>
    </Card>
  );
}

/** Render a flexible count/list value (a number, a string, or a list of
 *  names) — absent renders nothing, never a fake value. */
function renderCountList(v: number | string | string[] | null | undefined): React.ReactNode {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") return <span className="text-slate-200">{v}</span>;
  if (typeof v === "string") return <span className="text-slate-200">{v}</span>;
  if (v.length === 0) return <span className="text-slate-400">none reported</span>;
  return (
    <ul className="mt-1 list-disc space-y-0.5 pl-5">
      {v.map((x, i) => (
        <li key={i}>{x}</li>
      ))}
    </ul>
  );
}

/** Render a flexible record value (a string, or an object of fields) —
 *  absent renders nothing, never a fake value. */
function renderRecord(v: string | Record<string, unknown> | null | undefined): React.ReactNode {
  if (v === null || v === undefined) return null;
  if (typeof v === "string") return <span className="text-slate-200">{v}</span>;
  return (
    <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap rounded-lg bg-black/40 p-3 text-xs text-slate-300">
      {JSON.stringify(v, null, 2)}
    </pre>
  );
}

/** Render one App Connector app list (discovered / proposed / linked /
 *  needs_authorization). Entries are objects ({ app | name, status,
 *  health, url, detail }) or plain strings; absent or empty lists
 *  render nothing, never a fake value. A `url` is the app's own
 *  authorization URL for the one-tap consent step, shown only when the
 *  backend supplies it — never fabricated. */
function AppConnectorList({
  apps,
  emptyNote,
}: {
  apps: ({ app?: string | null; name?: string | null; status?: string | null; health?: string | null; url?: string | null; detail?: string | null } | string)[] | null | undefined;
  emptyNote: string;
}) {
  if (!apps || apps.length === 0) {
    return <p className="mt-1 text-sm text-slate-400">{emptyNote}</p>;
  }
  return (
    <ul className="mt-1 space-y-2">
      {apps.map((entry, i) => {
        if (typeof entry === "string") {
          return (
            <li key={i} className="rounded-lg bg-black/30 px-3 py-2 text-sm text-slate-200">
              {entry}
            </li>
          );
        }
        const label = entry.app ?? entry.name ?? `App ${i + 1}`;
        const broken = entry.status === "broken" || entry.health === "broken";
        const expired = entry.status === "expired" || entry.status === "needs_authorization" || entry.status === "needs_reauthorization";
        return (
          <li key={i} className="rounded-lg bg-black/30 px-3 py-2 text-sm">
            <p className="font-medium text-white">
              {label}
              {entry.status && (
                <span className={`badge ml-2 ${broken ? "badge-red" : expired ? "badge-amber" : taskStatusBadge(entry.status)}`}>
                  {entry.status}
                </span>
              )}
              {entry.health && (
                <span className={`badge ml-2 ${entry.health === "healthy" || entry.health === "ok" ? "badge-green" : entry.health === "broken" ? "badge-red" : "badge-amber"}`}>
                  health: {entry.health}
                </span>
              )}
            </p>
            {broken && (
              <p className="mt-1 text-xs text-red-300">
                ⚠️ This link is broken — it is reported here, not hidden. Re-link it through the app&apos;s own re-authorization flow.
              </p>
            )}
            {expired && (
              <p className="mt-1 text-xs text-amber-300">
                Needs re-authorization — the token expired. Re-link through the app&apos;s own authorization flow; nothing is connected without consent.
              </p>
            )}
            {entry.url && (
              <p className="mt-1 text-xs">
                <a className="text-fuchsia-300 underline" href={entry.url} target="_blank" rel="noreferrer">
                  Authorize in {label} →
                </a>
              </p>
            )}
            {entry.detail && <p className="mt-1 text-xs text-slate-400">{entry.detail}</p>}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Task detail extras for the five new cores (migration 0011 contract).
 * Rendered in the live build card and in history detail whenever the
 * backend returns the field — absent fields render nothing, never a
 * fake value. Hard rules, shown verbatim:
 *   Financial — money never moves without explicit owner approval:
 *     payout requests are "queued", never executed.
 *   Promoting — publishing is "blocked_pending_approval" until approved.
 *   Tax — everything is a "prepared_draft", not a filed return.
 *   Paperwork — signed documents carry an audit-log entry + document
 *     copy; payment authorizations come back queued-for-approval.
 *   Crypto — paper only, no live orders: prices with source (or the
 *     honest error when unreachable), paper trade results marked
 *     simulated with kill-switch state, pool/mining honest scaffolding
 *     labels, TOSHI tracking, research label "research — not financial
 *     advice". A paper trade is never presented as a real trade.
 *   Nine free-intelligence cores (migration 0011 contract):
 *   Speed — real latency + remaining daily quota, honestly.
 *   Long-Context — context tokens used vs the model limit + model.
 *   Local Models — Ollama status (says plainly when the server is not
 *     running) + models used.
 *   OpenRouter — free (:free) models used + free-tier usage (50/day).
 *   Voice — path used (Kokoro / faster-whisper / Edge TTS / Chatterbox)
 *     + cloning consent.
 *   Vision — analysis + model (Gemini free-tier or Ollama local).
 *   Image + Media — artifacts with source + license.
 *   Search + Knowledge — citations + staleness labels.
 *   Automation + Offline — zero-key results.
 *   Payment — checkout / trial / billing / receipts. Until Stripe +
 *     Stripe keys exist the core is an honest stub (`stub: true`):
 *     nothing is charged, no fake charge or receipt is ever shown.
 *   Withdrawal — the withdrawal request filed by the task. Status
 *     "queued" until approved AND until payout credentials exist;
 *     never automatic.
 *   Fifteen maker cores (migration 0011 contract):
 *   Speech-to-Speech — STT/TTS path + channel (/ws/assistant).
 *   AI Avatar Maker — avatar + appearance.
 *   Character Maker — character + sheet + effects.
 *   3D Model Maker — model + producer + export (labeled by producer).
 *   Cartoon Maker — frames + motion.
 *   Voice Maker — voice + path + consent (cloning never runs without it).
 *   App + Website Maker — scaffold + Phase 2 proof pipeline.
 *   TV Show + Movie Maker — project + stages.
 *   Episode Maker — episode + scenes.
 *   Audiobook Maker — chapters + audio.
 *   Comic Audiobook Maker — panels + audio.
 *   Moving Picture Book Maker — pages + motion + audio.
 *   Novel Builder — chapters + canon check + citations.
 *   API Maker — router + tests (run before anything is called working).
 *   UI Maker — page + theme (Galaxy).
 *   Companion Maker — companion + personality + voice + memory
 *     (cloned voice/likeness needs consent on file).
 *   Combiner — inputs + combined thing + end-to-end verification
 *     (conflicts handled the Integration Core way).
 *   World Building — world + geography + factions + timeline +
 *     canon consistency check.
 *   Security + Copyright — access/audit log entries, watermark applied +
 *     text, license info, intrusion flags. HONEST LIMIT, stated plainly:
 *     no system can make copying literally impossible — anyone who
 *     already holds the files can copy them. The core locks everything
 *     down as far as software can; the panel never claims unbreakable
 *     protection.
 *   Social Media (#52) — post + likes + shares + per-platform shares
 *     (platform, status, linked). An unlinked platform is never shown
 *     as shared: the panel says so plainly and offers the link step
 *     (KeyForge), never a faked share.
 *   Publishing (#53) — pipeline stage + version + published-to +
 *     approval (required / status) + the publish log (what, where,
 *     when, by whom, with a copy). PUBLISHING BOUND, stated wherever
 *     publishing is shown: your own creation to your own in-app page
 *     publishes directly; anything going public outside the app, or
 *     published by agents on your behalf, needs your explicit approval
 *     first. Nothing goes public outside the app without explicit
 *     approval. Every publish is logged and reversible where the
 *     platform allows.
 *   App Connector (#54) — discovered + proposed + linked +
 *     needs_authorization lists. LINKING BOUND, stated wherever App
 *     Connector work is shown: linking always goes through each app's
 *     own authorization — nothing is connected without that account's
 *     own consent flow. "Automatic" means discovery, preparation, and
 *     one-tap linking, not bypassing security: the core never bypasses
 *     an app's authorization, never invents credentials, never
 *     connects an account without consent. Linked apps are
 *     health-checked; broken links are reported and expired tokens are
 *     re-linked through the proper re-authorization flow. Absent
 *     fields render nothing, never a fake value.
 *   Generated artifacts show their provenance (provider, or honestly
 *   labeled template/local build) in the run views above.
 */
function TaskCoreExtras({ d }: { d: BrainTaskDetail }) {
  const hasFinancial = Boolean(d.financial);
  const hasPublishing = Boolean(d.publishing);
  const hasTax = Boolean(d.tax);
  const hasSignature = Boolean(d.signature);
  const hasCrypto = Boolean(d.crypto);
  const hasSpeed = Boolean(d.speed);
  const hasLongContext = Boolean(d.long_context);
  const hasLocalModels = Boolean(d.local_models);
  const hasOpenRouter = Boolean(d.openrouter);
  const hasVoice = Boolean(d.voice);
  const hasVision = Boolean(d.vision);
  const hasImageMedia = Boolean(d.image_media);
  const hasSearchKnowledge = Boolean(d.search_knowledge);
  const hasAutomationOffline = Boolean(d.automation_offline);
  const hasPayment = Boolean(d.payment);
  const hasWithdrawal = Boolean(d.withdrawal);
  const hasSpeechToSpeech = Boolean(d.speech_to_speech);
  const hasAvatarMaker = Boolean(d.avatar_maker);
  const hasCharacterMaker = Boolean(d.character_maker);
  const hasModel3dMaker = Boolean(d.model_3d_maker);
  const hasCartoonMaker = Boolean(d.cartoon_maker);
  const hasVoiceMaker = Boolean(d.voice_maker);
  const hasAppWebsiteMaker = Boolean(d.app_website_maker);
  const hasTvMovieMaker = Boolean(d.tv_movie_maker);
  const hasEpisodeMaker = Boolean(d.episode_maker);
  const hasAudiobookMaker = Boolean(d.audiobook_maker);
  const hasComicAudiobookMaker = Boolean(d.comic_audiobook_maker);
  const hasMovingPictureBookMaker = Boolean(d.moving_picture_book_maker);
  const hasNovelBuilder = Boolean(d.novel_builder);
  const hasApiMaker = Boolean(d.api_maker);
  const hasUiMaker = Boolean(d.ui_maker);
  const hasCompanionMaker = Boolean(d.companion_maker);
  const hasCombiner = Boolean(d.combiner);
  const hasWorldBuilding = Boolean(d.world_building);
  const hasSecurityCopyright = Boolean(d.security_copyright);
  const hasSocialMedia = Boolean(d.social_media);
  // Publishing Core (#53) extras live on `publishing_core` — the
  // `publishing` field is the Promoting Core's { status, channel,
  // detail }. Tolerate a backend that instead returns the pipeline
  // fields on `publishing` (stage / version / published_to / approval /
  // log) and read them from there — never a fake value either way.
  const publishingLegacy = (d.publishing ?? null) as unknown as Record<string, unknown> | null;
  const hasPublishingCore =
    Boolean(d.publishing_core) ||
    Boolean(
      publishingLegacy &&
        (publishingLegacy.stage !== undefined ||
          publishingLegacy.version !== undefined ||
          publishingLegacy.published_to !== undefined ||
          publishingLegacy.approval !== undefined ||
          publishingLegacy.log !== undefined)
    );
  const pubCore = d.publishing_core ?? (hasPublishingCore ? (publishingLegacy as unknown as NonNullable<typeof d.publishing_core>) : null);
  const hasAppConnector = Boolean(d.app_connector);
  if (
    !hasFinancial && !hasPublishing && !hasTax && !hasSignature && !hasCrypto &&
    !hasSpeed && !hasLongContext && !hasLocalModels && !hasOpenRouter && !hasVoice &&
    !hasVision && !hasImageMedia && !hasSearchKnowledge && !hasAutomationOffline &&
    !hasPayment && !hasWithdrawal &&
    !hasSpeechToSpeech && !hasAvatarMaker && !hasCharacterMaker && !hasModel3dMaker &&
    !hasCartoonMaker && !hasVoiceMaker && !hasAppWebsiteMaker && !hasTvMovieMaker &&
    !hasEpisodeMaker && !hasAudiobookMaker && !hasComicAudiobookMaker &&
    !hasMovingPictureBookMaker && !hasNovelBuilder && !hasApiMaker && !hasUiMaker &&
    !hasCompanionMaker && !hasCombiner && !hasWorldBuilding && !hasSecurityCopyright &&
    !hasSocialMedia && !hasPublishingCore && !hasAppConnector
  ) return null;
  return (
    <div className="space-y-5">
      {hasFinancial && d.financial && (
        <div>
          <h3 className="text-sm font-semibold text-white">Financial — reconciled summary</h3>
          <p className="mt-1 text-xs text-slate-500">
            Money never moves without your explicit approval — payout requests are
            prepared and queued, never executed.
          </p>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            {d.financial.summary && <p>{d.financial.summary}</p>}
            {d.financial.detail && <p className="mt-1 text-xs text-slate-400">{d.financial.detail}</p>}
            {(d.financial.revenue !== undefined && d.financial.revenue !== null) ||
            (d.financial.costs !== undefined && d.financial.costs !== null) ||
            (d.financial.balance !== undefined && d.financial.balance !== null) ? (
              <p className="mt-2 text-xs text-slate-400">
                {d.financial.revenue !== undefined && d.financial.revenue !== null ? <>Revenue: <span className="text-slate-200">{String(d.financial.revenue)}</span></> : null}
                {d.financial.costs !== undefined && d.financial.costs !== null ? <> · Costs: <span className="text-slate-200">{String(d.financial.costs)}</span></> : null}
                {d.financial.balance !== undefined && d.financial.balance !== null ? <> · Balance: <span className="text-slate-200">{String(d.financial.balance)}</span></> : null}
              </p>
            ) : null}
            {d.financial.payout_request && (
              <p className="mt-2 text-sm">
                Payout request:{" "}
                <span className="badge badge-amber">{d.financial.payout_request.status ?? "queued"}</span>
                {d.financial.payout_request.amount !== undefined && d.financial.payout_request.amount !== null ? (
                  <> · amount <span className="text-slate-200">{String(d.financial.payout_request.amount)}</span></>
                ) : null}
                {d.financial.payout_request.to ? <> · to <span className="text-slate-200">{d.financial.payout_request.to}</span></> : null}
                {d.financial.payout_request.detail ? (
                  <span className="block text-xs text-slate-400">{d.financial.payout_request.detail}</span>
                ) : null}
              </p>
            )}
            {!d.financial.summary && !d.financial.payout_request && (
              <p className="text-xs text-slate-400">Financial detail returned without a summary.</p>
            )}
          </div>
        </div>
      )}
      {hasPublishing && d.publishing && (
        <div>
          <h3 className="text-sm font-semibold text-white">Promoting — publishing status</h3>
          <p className="mt-1 text-xs text-slate-500">
            Nothing goes public without your explicit approval — publishing stays blocked until approved.
          </p>
          <p className="mt-2 text-sm text-slate-300">
            Publishing:{" "}
            <span className={`badge ${d.publishing.status === "blocked_pending_approval" ? "badge-amber" : taskStatusBadge(d.publishing.status ?? "")}`}>
              {d.publishing.status ?? "blocked_pending_approval"}
            </span>
            {d.publishing.channel ? <> · channel <span className="text-slate-200">{d.publishing.channel}</span></> : null}
            {d.publishing.detail ? <span className="block text-xs text-slate-400">{d.publishing.detail}</span> : null}
          </p>
        </div>
      )}
      {hasTax && d.tax && (
        <div>
          <h3 className="text-sm font-semibold text-white">Tax — prepared draft</h3>
          <p className="mt-1 text-xs text-slate-500">
            This is a PREPARED DRAFT, not a filed return. Filing or paying needs your explicit approval.
          </p>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            <p>
              Label: <span className="badge badge-amber">{d.tax.label ?? "prepared_draft"}</span>
              {d.tax.estimate !== undefined && d.tax.estimate !== null ? (
                <> · estimate <span className="text-slate-200">{String(d.tax.estimate)}</span></>
              ) : null}
            </p>
            {d.tax.summary && <p className="mt-2">{d.tax.summary}</p>}
            {d.tax.detail && <p className="mt-1 text-xs text-slate-400">{d.tax.detail}</p>}
          </div>
        </div>
      )}
      {hasSignature && d.signature && (
        <div>
          <h3 className="text-sm font-semibold text-white">Paperwork — signature status</h3>
          {d.signature.signed ? (
            <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
              <p>
                <span className="badge badge-green">Signed</span>
                {d.signature.audit_log_id ? (
                  <> · audit-log entry <span className="font-mono text-xs text-slate-200">{d.signature.audit_log_id}</span></>
                ) : null}
                {d.signature.document_ref ? (
                  <> · document <span className="font-mono text-xs text-slate-200">{d.signature.document_ref}</span></>
                ) : null}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                The full signed document copy is stored with the audit-log entry.
              </p>
              {d.signature.detail && <p className="mt-1 text-xs text-slate-400">{d.signature.detail}</p>}
            </div>
          ) : (
            <div className="mt-2 rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-200">
              <p>
                <span className="badge badge-amber">Not signed</span>
                {d.signature.queued_for_approval ? (
                  <> · queued for your approval</>
                ) : null}
              </p>
              {d.signature.reason && <p className="mt-1 text-xs">{d.signature.reason}</p>}
              {d.signature.detail && <p className="mt-1 text-xs text-amber-200/80">{d.signature.detail}</p>}
              <p className="mt-1 text-xs">
                Documents authorizing a payment or money commitment are never auto-signed — they go
                to the approval queue instead.
              </p>
            </div>
          )}
        </div>
      )}
      {hasCrypto && d.crypto && (
        <div>
          <h3 className="text-sm font-semibold text-white">Crypto — paper trading &amp; research</h3>
          <p className="mt-1 text-xs text-slate-500">
            Paper only — no live orders. Paper trades are simulated, never real trades. Investing
            research is research, never financial advice and never a profit guarantee.
          </p>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            <p>
              <span className="badge badge-violet">{d.crypto.research_label ?? "research — not financial advice"}</span>
              {d.crypto.paper_trade && (
                <span className="badge ml-2 badge-amber">
                  {d.crypto.paper_trade.simulated === false ? "Paper trade (simulated: false — check backend)" : "Paper trade — simulated"}
                </span>
              )}
            </p>
            {d.crypto.detail && <p className="mt-2">{d.crypto.detail}</p>}
            {d.crypto.error ? (
              <p className="mt-2 text-amber-300">
                ⚠️ Prices unavailable — {d.crypto.error}
                {d.crypto.note ? <span className="block text-xs text-slate-400">{d.crypto.note}</span> : null}
              </p>
            ) : Array.isArray(d.crypto.prices) && d.crypto.prices.length > 0 ? (
              <ul className="mt-2 space-y-1 text-sm">
                {d.crypto.prices.map((p, i) => (
                  <li key={i}>
                    <span className="font-medium text-white">{p.symbol ?? `Price ${i + 1}`}</span>
                    {p.price !== undefined && p.price !== null ? <>: <span className="text-slate-200">{String(p.price)}</span></> : null}
                    {p.source ? <span className="text-xs text-slate-500"> · source: {p.source}</span> : null}
                    {p.detail ? <span className="block text-xs text-slate-400">{p.detail}</span> : null}
                  </li>
                ))}
              </ul>
            ) : d.crypto.prices && typeof d.crypto.prices === "object" ? (
              <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-black/40 p-3 text-xs text-slate-300">
                {JSON.stringify(d.crypto.prices, null, 2)}
              </pre>
            ) : d.crypto.note ? (
              <p className="mt-2 text-xs text-slate-400">{d.crypto.note}</p>
            ) : null}
            {d.crypto.paper_trade && (
              <p className="mt-2 text-sm">
                Paper trade:{" "}
                <span className={`badge ${taskStatusBadge(d.crypto.paper_trade.status ?? "")}`}>
                  {d.crypto.paper_trade.status ?? "—"}
                </span>
                {d.crypto.paper_trade.kill_switch !== undefined && d.crypto.paper_trade.kill_switch !== null ? (
                  <> · kill switch: <span className="text-slate-200">{String(d.crypto.paper_trade.kill_switch)}</span></>
                ) : null}
                {d.crypto.paper_trade.detail ? (
                  <span className="block text-xs text-slate-400">{d.crypto.paper_trade.detail}</span>
                ) : null}
              </p>
            )}
            {d.crypto.pool && (
              <p className="mt-2 text-sm">
                Pool: <span className="badge">{d.crypto.pool.status ?? "scaffolding"}</span>
                {d.crypto.pool.detail ? <span className="block text-xs text-slate-400">{d.crypto.pool.detail}</span> : null}
                <span className="block text-xs text-slate-500">Scaffolding — registry + read-only stats, no real pool operation.</span>
              </p>
            )}
            {d.crypto.mining && (
              <p className="mt-2 text-sm">
                Cloud mining: <span className="badge">{d.crypto.mining.status ?? "scaffolding"}</span>
                {d.crypto.mining.detail ? <span className="block text-xs text-slate-400">{d.crypto.mining.detail}</span> : null}
                <span className="block text-xs text-slate-500">Honest scaffolding — no real mining or payouts.</span>
              </p>
            )}
            {d.crypto.toshi && (
              <p className="mt-2 text-sm">
                TOSHI tracking:
                {d.crypto.toshi.price !== undefined && d.crypto.toshi.price !== null ? (
                  <> price <span className="text-slate-200">{String(d.crypto.toshi.price)}</span></>
                ) : null}
                {d.crypto.toshi.market_data ? <> · market data: <span className="text-slate-200">{d.crypto.toshi.market_data}</span></> : null}
                {d.crypto.toshi.liquidity ? <> · liquidity: <span className="text-slate-200">{d.crypto.toshi.liquidity}</span></> : null}
                {d.crypto.toshi.holdings ? <> · holdings: <span className="text-slate-200">{d.crypto.toshi.holdings}</span></> : null}
                {d.crypto.toshi.detail ? <span className="block text-xs text-slate-400">{d.crypto.toshi.detail}</span> : null}
                <span className="block text-xs text-slate-500">Read-only price/market data; paper trading in TOSHI only.</span>
              </p>
            )}
          </div>
        </div>
      )}
      {hasSpeed && d.speed && (
        <div>
          <h3 className="text-sm font-semibold text-white">Speed — Gemini latency &amp; quota</h3>
          <p className="mt-1 text-xs text-slate-500">
            Real measured latency and remaining daily quota — never a fabricated number.
          </p>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            <p>
              {d.speed.latency_ms !== undefined && d.speed.latency_ms !== null ? (
                <>Latency: <span className="text-slate-200">{fmtDuration(d.speed.latency_ms)}</span></>
              ) : (
                <>Latency: <span className="text-slate-400">not reported</span></>
              )}
              {d.speed.quota_remaining !== undefined && d.speed.quota_remaining !== null ? (
                <> · quota remaining: <span className="text-slate-200">{String(d.speed.quota_remaining)}</span></>
              ) : null}
              {d.speed.quota_limit !== undefined && d.speed.quota_limit !== null ? (
                <> / <span className="text-slate-200">{String(d.speed.quota_limit)}</span></>
              ) : null}
              {d.speed.model ? <> · model: <span className="text-slate-200">{d.speed.model}</span></> : null}
            </p>
            {d.speed.quota_reset ? <p className="mt-1 text-xs text-slate-400">Quota resets: {d.speed.quota_reset}</p> : null}
            {d.speed.detail && <p className="mt-1 text-xs text-slate-400">{d.speed.detail}</p>}
          </div>
        </div>
      )}
      {hasLongContext && d.long_context && (
        <div>
          <h3 className="text-sm font-semibold text-white">Long-Context — Gemini context used</h3>
          <p className="mt-1 text-xs text-slate-500">
            Free-tier prompts may be used to improve Google products — that catch is stated, not hidden.
          </p>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            <p>
              {d.long_context.context_tokens !== undefined && d.long_context.context_tokens !== null ? (
                <>Context tokens: <span className="text-slate-200">{String(d.long_context.context_tokens)}</span></>
              ) : (
                <>Context tokens: <span className="text-slate-400">not reported</span></>
              )}
              {d.long_context.context_limit !== undefined && d.long_context.context_limit !== null ? (
                <> / <span className="text-slate-200">{String(d.long_context.context_limit)}</span></>
              ) : null}
              {d.long_context.model ? <> · model: <span className="text-slate-200">{d.long_context.model}</span></> : null}
            </p>
            {d.long_context.detail && <p className="mt-1 text-xs text-slate-400">{d.long_context.detail}</p>}
          </div>
        </div>
      )}
      {hasLocalModels && d.local_models && (
        <div>
          <h3 className="text-sm font-semibold text-white">Cloud Models — cloud network status</h3>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            <p>
              Cloud network:{" "}
              <span className={`badge ${d.local_models.cloud_status === "available" ? "badge-green" : "badge-amber"}`}>
                {d.local_models.cloud_status ?? d.local_models.status ?? "not reported"}
              </span>
              {d.local_models.cloud_status && d.local_models.cloud_status !== "available" && (
                <span className="block text-xs text-amber-300">
                  No cloud model provider is configured yet — connect a free cloud key. No device needs to be connected; nothing is faked here.
                </span>
              )}
            </p>
            {d.local_models.models && d.local_models.models.length > 0 && (
              <p className="mt-2 text-sm">Models: <span className="text-slate-200">{d.local_models.models.join(", ")}</span></p>
            )}
            {d.local_models.detail && <p className="mt-1 text-xs text-slate-400">{d.local_models.detail}</p>}
          </div>
        </div>
      )}
      {hasOpenRouter && d.openrouter && (
        <div>
          <h3 className="text-sm font-semibold text-white">OpenRouter — free models &amp; usage</h3>
          <p className="mt-1 text-xs text-slate-500">
            Free level is 50/day — 1,000/day needs a $10 top-up that is never spent.
          </p>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            {d.openrouter.free_models && d.openrouter.free_models.length > 0 ? (
              <p>Free models used: <span className="text-slate-200">{d.openrouter.free_models.join(", ")}</span></p>
            ) : (
              <p className="text-slate-400">No free models reported.</p>
            )}
            {d.openrouter.usage && (
              <p className="mt-1 text-sm">
                Usage today:{" "}
                <span className="text-slate-200">
                  {d.openrouter.usage.requests_today !== undefined && d.openrouter.usage.requests_today !== null
                    ? String(d.openrouter.usage.requests_today)
                    : "—"}
                </span>
                {d.openrouter.usage.daily_limit !== undefined && d.openrouter.usage.daily_limit !== null ? (
                  <> / {String(d.openrouter.usage.daily_limit)} free/day</>
                ) : null}
                {d.openrouter.usage.detail ? (
                  <span className="block text-xs text-slate-400">{d.openrouter.usage.detail}</span>
                ) : null}
              </p>
            )}
            {d.openrouter.detail && <p className="mt-1 text-xs text-slate-400">{d.openrouter.detail}</p>}
          </div>
        </div>
      )}
      {hasVoice && d.voice && (
        <div>
          <h3 className="text-sm font-semibold text-white">Voice — path used &amp; consent</h3>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            <p>
              Path: <span className="text-slate-200">{d.voice.path ?? "not reported"}</span>
            </p>
            <p className="mt-1">
              Cloning consent:{" "}
              {d.voice.consent === true ? (
                <span className="badge badge-green">On file</span>
              ) : d.voice.consent === false ? (
                <span className="badge badge-amber">Not on file — cloning did not run</span>
              ) : (
                <span className="text-slate-400">{typeof d.voice.consent === "string" ? d.voice.consent : "not reported"}</span>
              )}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Kokoro TTS + faster-whisper STT + Edge TTS are free with no key; Chatterbox cloning (MIT) needs consent.
            </p>
            {d.voice.detail && <p className="mt-1 text-xs text-slate-400">{d.voice.detail}</p>}
          </div>
        </div>
      )}
      {hasVision && d.vision && (
        <div>
          <h3 className="text-sm font-semibold text-white">Vision — analysis &amp; model</h3>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            {d.vision.model ? <p>Model: <span className="text-slate-200">{d.vision.model}</span></p> : null}
            {d.vision.analysis ? <p className="mt-1">{d.vision.analysis}</p> : <p className="text-slate-400">No analysis returned.</p>}
            {d.vision.detail && <p className="mt-1 text-xs text-slate-400">{d.vision.detail}</p>}
          </div>
        </div>
      )}
      {hasImageMedia && d.image_media && (
        <div>
          <h3 className="text-sm font-semibold text-white">Image + Media — artifacts with source &amp; license</h3>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            {d.image_media.artifacts && d.image_media.artifacts.length > 0 ? (
              <ul className="space-y-2">
                {d.image_media.artifacts.map((a, i) => (
                  <li key={i}>
                    {a.url ? (
                      <a className="text-fuchsia-300 underline" href={a.url} target="_blank" rel="noreferrer">
                        {a.path || a.url}
                      </a>
                    ) : (
                      <span className="font-mono text-slate-200">{a.path ?? `Artifact ${i + 1}`}</span>
                    )}
                    <span className="block text-xs text-slate-400">
                      Source: {a.source ?? "not reported"} · License: {a.license ?? "not reported"}
                    </span>
                    {a.detail ? <span className="block text-xs text-slate-400">{a.detail}</span> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-slate-400">No artifacts returned.</p>
            )}
            {d.image_media.detail && <p className="mt-2 text-xs text-slate-400">{d.image_media.detail}</p>}
          </div>
        </div>
      )}
      {hasSearchKnowledge && d.search_knowledge && (
        <div>
          <h3 className="text-sm font-semibold text-white">Search + Knowledge — citations &amp; staleness</h3>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            {d.search_knowledge.staleness && (
              <p className="text-xs text-amber-300">Staleness: {d.search_knowledge.staleness}</p>
            )}
            {d.search_knowledge.citations && d.search_knowledge.citations.length > 0 ? (
              <ul className="mt-2 space-y-1">
                {d.search_knowledge.citations.map((c, i) => (
                  <li key={i}>
                    {c.url ? (
                      <a className="text-fuchsia-300 underline" href={c.url} target="_blank" rel="noreferrer">
                        {c.title || c.url}
                      </a>
                    ) : (
                      <span className="text-slate-200">{c.title}</span>
                    )}
                    {(c.retrieved_at || c.staleness) && (
                      <span className="block text-xs text-slate-500">
                        {c.retrieved_at ? `retrieved ${fmtDate(c.retrieved_at)}` : ""}
                        {c.retrieved_at && c.staleness ? " · " : ""}
                        {c.staleness ? `staleness: ${c.staleness}` : ""}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-slate-400">No citations returned.</p>
            )}
            {d.search_knowledge.detail && <p className="mt-2 text-xs text-slate-400">{d.search_knowledge.detail}</p>}
          </div>
        </div>
      )}
      {hasAutomationOffline && d.automation_offline && (
        <div>
          <h3 className="text-sm font-semibold text-white">Automation + Offline — zero-key results</h3>
          <p className="mt-1 text-xs text-slate-500">
            Free non-AI intelligence — no keys, no connection, works offline.
          </p>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            {d.automation_offline.zero_key === true && (
              <p><span className="badge badge-green">Zero-key run</span></p>
            )}
            {d.automation_offline.results && d.automation_offline.results.length > 0 ? (
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {d.automation_offline.results.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-slate-400">No results returned.</p>
            )}
            {d.automation_offline.detail && <p className="mt-2 text-xs text-slate-400">{d.automation_offline.detail}</p>}
          </div>
        </div>
      )}
      {hasPayment && d.payment && (
        <div>
          <h3 className="text-sm font-semibold text-white">Payment — checkout, trial, billing &amp; receipts</h3>
          {d.payment.stub === true ? (
            <p className="mt-1 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
              Honest stub — Stripe keys are not connected, so nothing was charged and no
              receipt was issued. Add the keys in KeyForge to enable real checkout.
            </p>
          ) : (
            <p className="mt-1 text-xs text-slate-500">
              Stripe-only checkout — six tiers $5–$100 (Multiverse highest), 7-day free
              trial = Universe everything. Nothing here is a fake charge or receipt.
            </p>
          )}
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            {d.payment.checkout && (
              <p>
                Checkout:{" "}
                <span className={`badge ${taskStatusBadge(d.payment.checkout.status ?? "")}`}>
                  {d.payment.checkout.status ?? "—"}
                </span>
                {d.payment.checkout.plan ? <> · plan <span className="text-slate-200">{d.payment.checkout.plan}</span></> : null}
                {d.payment.checkout.amount_cents !== undefined && d.payment.checkout.amount_cents !== null ? (
                  <> · amount <span className="text-slate-200">{fmtMoney(d.payment.checkout.amount_cents)}</span></>
                ) : null}
                {d.payment.checkout.provider ? <> · provider <span className="text-slate-200">{d.payment.checkout.provider}</span></> : null}
                {d.payment.checkout.detail ? <span className="block text-xs text-slate-400">{d.payment.checkout.detail}</span> : null}
              </p>
            )}
            {d.payment.trial && (
              <p className="mt-2">
                Free trial:{" "}
                {d.payment.trial.active === true ? (
                  <span className="badge badge-green">Active — EVERYTHING (same as Universe $70)</span>
                ) : d.payment.trial.active === false ? (
                  <span className="badge">Not active</span>
                ) : (
                  <span className="text-slate-400">not reported</span>
                )}
                {typeof d.payment.trial.days_remaining === "number" ? (
                  <> · <span className="text-slate-200">{d.payment.trial.days_remaining} day{d.payment.trial.days_remaining === 1 ? "" : "s"}</span> remaining</>
                ) : null}
                {d.payment.trial.plan ? <> · plan <span className="text-slate-200">{d.payment.trial.plan}</span></> : null}
                {d.payment.trial.detail ? <span className="block text-xs text-slate-400">{d.payment.trial.detail}</span> : null}
              </p>
            )}
            {d.payment.billing && (
              <p className="mt-2">
                Billing: <span className="text-slate-200">{d.payment.billing.status ?? "—"}</span>
                {d.payment.billing.detail ? <span className="block text-xs text-slate-400">{d.payment.billing.detail}</span> : null}
              </p>
            )}
            {d.payment.receipts && d.payment.receipts.length > 0 ? (
              <ul className="mt-2 space-y-1">
                {d.payment.receipts.map((r, i) => (
                  <li key={String(r.id ?? i)}>
                    Receipt <span className="font-mono text-xs text-slate-200">{r.id ?? `receipt ${i + 1}`}</span>
                    {r.amount_cents !== undefined && r.amount_cents !== null ? <> — <span className="text-slate-200">{fmtMoney(r.amount_cents)}</span></> : null}
                    {r.status ? <span className={`badge ml-2 ${taskStatusBadge(r.status)}`}>{r.status}</span> : null}
                    {r.detail ? <span className="block text-xs text-slate-400">{r.detail}</span> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-slate-400">No receipts returned.</p>
            )}
            {d.payment.detail && <p className="mt-2 text-xs text-slate-400">{d.payment.detail}</p>}
          </div>
        </div>
      )}
      {hasWithdrawal && d.withdrawal && (
        <div>
          <h3 className="text-sm font-semibold text-white">Withdrawal — request status</h3>
          <p className="mt-1 text-xs text-slate-500">
            Every withdrawal is an explicit owner action for that withdrawal — never automatic.
            A request stays queued until approved AND until real payout credentials exist.
          </p>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            {d.withdrawal.request ? (
              <p>
                Request <span className="font-mono text-xs text-slate-200">{d.withdrawal.request.id ?? "—"}</span>:{" "}
                <span className="badge badge-amber">{d.withdrawal.request.status ?? "queued"}</span>
                {d.withdrawal.request.amount_cents !== undefined && d.withdrawal.request.amount_cents !== null ? (
                  <> · amount <span className="text-slate-200">{fmtMoney(d.withdrawal.request.amount_cents)}</span></>
                ) : null}
                {d.withdrawal.request.destination_type ? (
                  <> · destination <span className="text-slate-200">{destinationLabel(d.withdrawal.request.destination_type)}</span></>
                ) : null}
                {d.withdrawal.request.detail ? <span className="block text-xs text-slate-400">{d.withdrawal.request.detail}</span> : null}
              </p>
            ) : (
              <p className="text-slate-400">No withdrawal request returned.</p>
            )}
            {d.withdrawal.detail && <p className="mt-2 text-xs text-slate-400">{d.withdrawal.detail}</p>}
          </div>
        </div>
      )}
      {hasSpeechToSpeech && d.speech_to_speech && (
        <div>
          <h3 className="text-sm font-semibold text-white">Speech-to-Speech — live voice conversation</h3>
          <p className="mt-1 text-xs text-slate-500">
            Real-time voice conversation (STT → brain → TTS). faster-whisper STT + Kokoro/Edge TTS free;
            ElevenLabs cloning is paid-only and key-gated.
          </p>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            <p>
              STT: <span className="text-slate-200">{d.speech_to_speech.stt ?? "not reported"}</span>
              {d.speech_to_speech.tts ? <> · TTS: <span className="text-slate-200">{d.speech_to_speech.tts}</span></> : null}
              {d.speech_to_speech.path ? <> · path: <span className="text-slate-200">{d.speech_to_speech.path}</span></> : null}
              {d.speech_to_speech.channel ? <> · channel: <span className="font-mono text-xs text-slate-200">{d.speech_to_speech.channel}</span></> : null}
            </p>
            {d.speech_to_speech.detail && <p className="mt-1 text-xs text-slate-400">{d.speech_to_speech.detail}</p>}
          </div>
        </div>
      )}
      {hasAvatarMaker && d.avatar_maker && (
        <div>
          <h3 className="text-sm font-semibold text-white">AI Avatar Maker — avatar &amp; appearance</h3>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            {d.avatar_maker.avatar && (
              <p>Avatar: <span className="text-slate-200">{d.avatar_maker.avatar}</span></p>
            )}
            {d.avatar_maker.appearance !== undefined && d.avatar_maker.appearance !== null && (
              <div className="mt-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Appearance</p>
                {Array.isArray(d.avatar_maker.appearance) ? (
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">
                    {d.avatar_maker.appearance.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                ) : typeof d.avatar_maker.appearance === "string" ? (
                  <p className="mt-1">{d.avatar_maker.appearance}</p>
                ) : (
                  renderRecord(d.avatar_maker.appearance)
                )}
              </div>
            )}
            {!d.avatar_maker.avatar && d.avatar_maker.appearance === undefined && (
              <p className="text-slate-400">No avatar returned.</p>
            )}
            {d.avatar_maker.detail && <p className="mt-1 text-xs text-slate-400">{d.avatar_maker.detail}</p>}
            <p className="mt-1 text-xs text-slate-500">
              Images via Pollinations (free, no key) where a model key is absent — labeled with provenance.
            </p>
          </div>
        </div>
      )}
      {hasCharacterMaker && d.character_maker && (
        <div>
          <h3 className="text-sm font-semibold text-white">Character Maker — character &amp; sheet</h3>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            {d.character_maker.character && (
              <p>Character: <span className="text-slate-200">{d.character_maker.character}</span></p>
            )}
            {d.character_maker.sheet !== undefined && d.character_maker.sheet !== null && (
              <div className="mt-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Character sheet</p>
                {renderRecord(d.character_maker.sheet)}
                <p className="mt-1 text-xs text-slate-500">
                  360° turnaround, expressions, phonemes, poses, costume, gear, palette, tech specs.
                </p>
              </div>
            )}
            {d.character_maker.effects && d.character_maker.effects.length > 0 && (
              <p className="mt-2 text-sm">Effects: <span className="text-slate-200">{d.character_maker.effects.join(", ")}</span></p>
            )}
            {!d.character_maker.character && d.character_maker.sheet === undefined && (
              <p className="text-slate-400">No character returned.</p>
            )}
            {d.character_maker.detail && <p className="mt-1 text-xs text-slate-400">{d.character_maker.detail}</p>}
          </div>
        </div>
      )}
      {hasModel3dMaker && d.model_3d_maker && (
        <div>
          <h3 className="text-sm font-semibold text-white">3D Model Maker — model, producer &amp; export</h3>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            <p>
              {d.model_3d_maker.model ? <>Model: <span className="text-slate-200">{d.model_3d_maker.model}</span></> : <>Model: <span className="text-slate-400">not reported</span></>}
              {d.model_3d_maker.producer ? <> · producer: <span className="text-slate-200">{d.model_3d_maker.producer}</span></> : null}
            </p>
            {(d.model_3d_maker.export !== undefined && d.model_3d_maker.export !== null) ||
            (d.model_3d_maker.exports && d.model_3d_maker.exports.length > 0) ||
            d.model_3d_maker.export_format ? (
              <p className="mt-1">
                Export:{" "}
                {d.model_3d_maker.export !== undefined && d.model_3d_maker.export !== null
                  ? renderCountList(d.model_3d_maker.export)
                  : d.model_3d_maker.exports
                    ? renderCountList(d.model_3d_maker.exports)
                    : null}
                {d.model_3d_maker.export_format ? <span className="text-slate-200"> ({d.model_3d_maker.export_format})</span> : null}
              </p>
            ) : null}
            <p className="mt-1 text-xs text-slate-500">
              Procedural Three.js models need no key; fal.ai 3D is paid-only and key-gated. Exports are labeled by producer.
            </p>
            {d.model_3d_maker.detail && <p className="mt-1 text-xs text-slate-400">{d.model_3d_maker.detail}</p>}
          </div>
        </div>
      )}
      {hasCartoonMaker && d.cartoon_maker && (
        <div>
          <h3 className="text-sm font-semibold text-white">Cartoon Maker — frames &amp; motion</h3>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            <p>
              Frames: {renderCountList(d.cartoon_maker.frames)}
              {d.cartoon_maker.motion ? <> · motion: <span className="text-slate-200">{d.cartoon_maker.motion}</span></> : null}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Frames via Pollinations (free); animated Ken Burns motion renders in your browser on CPU (Canvas/WebM); voices via the Voice core.
            </p>
            {d.cartoon_maker.detail && <p className="mt-1 text-xs text-slate-400">{d.cartoon_maker.detail}</p>}
          </div>
        </div>
      )}
      {hasVoiceMaker && d.voice_maker && (
        <div>
          <h3 className="text-sm font-semibold text-white">Voice Maker — voice, path &amp; consent</h3>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            <p>
              Voice: <span className="text-slate-200">{d.voice_maker.voice ?? "not reported"}</span>
              {d.voice_maker.path ? <> · path: <span className="text-slate-200">{d.voice_maker.path}</span></> : null}
            </p>
            <p className="mt-1">
              Cloning consent:{" "}
              {d.voice_maker.consent === true ? (
                <span className="badge badge-green">On file</span>
              ) : d.voice_maker.consent === false ? (
                <span className="badge badge-amber">Not on file — cloning did not run</span>
              ) : (
                <span className="text-slate-400">{typeof d.voice_maker.consent === "string" ? d.voice_maker.consent : "not reported"}</span>
              )}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Kokoro TTS + Edge TTS (400+ voices) are free; Chatterbox cloning is MIT/free; ElevenLabs cloning is paid-only and key-gated.
            </p>
            {d.voice_maker.detail && <p className="mt-1 text-xs text-slate-400">{d.voice_maker.detail}</p>}
          </div>
        </div>
      )}
      {hasAppWebsiteMaker && d.app_website_maker && (
        <div>
          <h3 className="text-sm font-semibold text-white">App + Website Maker — scaffold &amp; proof pipeline</h3>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            <p>
              Scaffold: <span className="text-slate-200">{d.app_website_maker.scaffold ?? "not reported"}</span>
              {d.app_website_maker.proof_pipeline ? (
                <> · proof pipeline: <span className="text-slate-200">{d.app_website_maker.proof_pipeline}</span></>
              ) : null}
              {d.app_website_maker.verification ? (
                <> · <span className={`badge ml-2 ${verificationBadge(d.app_website_maker.verification)}`}>{verificationLabel(d.app_website_maker.verification)}</span></>
              ) : null}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Pages, API routes, DB models, auth, PWA — via Template Synthesis + Multi-Agent Pipeline. Nothing is called working without a passing verification run.
            </p>
            {d.app_website_maker.detail && <p className="mt-1 text-xs text-slate-400">{d.app_website_maker.detail}</p>}
          </div>
        </div>
      )}
      {hasTvMovieMaker && d.tv_movie_maker && (
        <div>
          <h3 className="text-sm font-semibold text-white">TV Show + Movie Maker — project &amp; stages</h3>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            <p>
              Project: <span className="text-slate-200">{d.tv_movie_maker.project ?? "not reported"}</span>
            </p>
            {d.tv_movie_maker.stages !== undefined && d.tv_movie_maker.stages !== null && (
              <div className="mt-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Stages (17-stage story pipeline)</p>
                {renderCountList(d.tv_movie_maker.stages)}
              </div>
            )}
            {d.tv_movie_maker.detail && <p className="mt-1 text-xs text-slate-400">{d.tv_movie_maker.detail}</p>}
          </div>
        </div>
      )}
      {hasEpisodeMaker && d.episode_maker && (
        <div>
          <h3 className="text-sm font-semibold text-white">Episode Maker — episode &amp; scenes</h3>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            <p>
              Episode: <span className="text-slate-200">{d.episode_maker.episode ?? "not reported"}</span>
            </p>
            {d.episode_maker.scenes !== undefined && d.episode_maker.scenes !== null && (
              <div className="mt-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Scenes</p>
                {renderCountList(d.episode_maker.scenes)}
              </div>
            )}
            <p className="mt-1 text-xs text-slate-500">Wired to the episodes/scenes tables.</p>
            {d.episode_maker.detail && <p className="mt-1 text-xs text-slate-400">{d.episode_maker.detail}</p>}
          </div>
        </div>
      )}
      {hasAudiobookMaker && d.audiobook_maker && (
        <div>
          <h3 className="text-sm font-semibold text-white">Audiobook Maker — chapters &amp; audio</h3>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            {d.audiobook_maker.chapters !== undefined && d.audiobook_maker.chapters !== null && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Chapters</p>
                {renderCountList(d.audiobook_maker.chapters)}
              </div>
            )}
            {d.audiobook_maker.audio && (
              <p className="mt-1">Audio: <span className="text-slate-200">{d.audiobook_maker.audio}</span></p>
            )}
            <p className="mt-1 text-xs text-slate-500">Narration via Kokoro/Edge TTS (free), with timing.</p>
            {d.audiobook_maker.detail && <p className="mt-1 text-xs text-slate-400">{d.audiobook_maker.detail}</p>}
          </div>
        </div>
      )}
      {hasComicAudiobookMaker && d.comic_audiobook_maker && (
        <div>
          <h3 className="text-sm font-semibold text-white">Comic Audiobook Maker — panels &amp; audio</h3>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            {d.comic_audiobook_maker.panels !== undefined && d.comic_audiobook_maker.panels !== null && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Panels</p>
                {renderCountList(d.comic_audiobook_maker.panels)}
              </div>
            )}
            {d.comic_audiobook_maker.audio && (
              <p className="mt-1">Audio: <span className="text-slate-200">{d.comic_audiobook_maker.audio}</span></p>
            )}
            <p className="mt-1 text-xs text-slate-500">Panels via Pollinations (free) + narration + sound — a playable audio comic.</p>
            {d.comic_audiobook_maker.detail && <p className="mt-1 text-xs text-slate-400">{d.comic_audiobook_maker.detail}</p>}
          </div>
        </div>
      )}
      {hasMovingPictureBookMaker && d.moving_picture_book_maker && (
        <div>
          <h3 className="text-sm font-semibold text-white">Moving Picture Book Maker — pages, motion &amp; audio</h3>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            {d.moving_picture_book_maker.pages !== undefined && d.moving_picture_book_maker.pages !== null && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Pages</p>
                {renderCountList(d.moving_picture_book_maker.pages)}
              </div>
            )}
            <p className="mt-1">
              {d.moving_picture_book_maker.motion ? <>Motion: <span className="text-slate-200">{d.moving_picture_book_maker.motion}</span></> : null}
              {d.moving_picture_book_maker.audio ? <> · audio: <span className="text-slate-200">{d.moving_picture_book_maker.audio}</span></> : null}
            </p>
            <p className="mt-1 text-xs text-slate-500">Ken Burns motion directions plus narration + music — render animated WebM in your browser on CPU (Starframe Cinema / CPU Studio).</p>
            {d.moving_picture_book_maker.detail && <p className="mt-1 text-xs text-slate-400">{d.moving_picture_book_maker.detail}</p>}
          </div>
        </div>
      )}
      {hasNovelBuilder && d.novel_builder && (
        <div>
          <h3 className="text-sm font-semibold text-white">Novel Builder — chapters, canon check &amp; citations</h3>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            {d.novel_builder.chapters !== undefined && d.novel_builder.chapters !== null && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Chapters</p>
                {renderCountList(d.novel_builder.chapters)}
              </div>
            )}
            {d.novel_builder.canon_check !== undefined && d.novel_builder.canon_check !== null && (
              <p className="mt-1">
                Canon check:{" "}
                {typeof d.novel_builder.canon_check === "boolean" ? (
                  <span className={`badge ${d.novel_builder.canon_check ? "badge-green" : "badge-amber"}`}>
                    {d.novel_builder.canon_check ? "Passed" : "Issues found — see detail"}
                  </span>
                ) : (
                  <span className="text-slate-200">{d.novel_builder.canon_check}</span>
                )}
              </p>
            )}
            {d.novel_builder.citations && d.novel_builder.citations.length > 0 && (
              <div className="mt-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Citations</p>
                <ul className="mt-1 space-y-1">
                  {d.novel_builder.citations.map((c, i) => (
                    <li key={i}>
                      {c.url ? (
                        <a className="text-fuchsia-300 underline" href={c.url} target="_blank" rel="noreferrer">
                          {c.title || c.url}
                        </a>
                      ) : (
                        <span className="text-slate-200">{c.title}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="mt-1 text-xs text-slate-500">Long-form writing on the Gemini free tier, grounded in RAG/canon/projects.</p>
            {d.novel_builder.detail && <p className="mt-1 text-xs text-slate-400">{d.novel_builder.detail}</p>}
          </div>
        </div>
      )}
      {hasApiMaker && d.api_maker && (
        <div>
          <h3 className="text-sm font-semibold text-white">API Maker — router &amp; tests</h3>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            <p>
              Router: <span className="font-mono text-xs text-slate-200">{d.api_maker.router ?? "not reported"}</span>
            </p>
            {d.api_maker.tests !== undefined && d.api_maker.tests !== null && (
              <div className="mt-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Tests</p>
                {typeof d.api_maker.tests === "number" ? (
                  <p className="mt-1 text-sm"><span className="text-slate-200">{d.api_maker.tests}</span> test{d.api_maker.tests === 1 ? "" : "s"} generated</p>
                ) : Array.isArray(d.api_maker.tests) && d.api_maker.tests.length > 0 && typeof d.api_maker.tests[0] === "object" ? (
                  <ul className="mt-1 space-y-1 text-sm">
                    {(d.api_maker.tests as { name?: string | null; passed?: boolean | null; detail?: string | null }[]).map((t, i) => (
                      <li key={i} className={t.passed === false ? "text-red-200" : "text-emerald-300"}>
                        {t.passed === false ? "✗ FAILED: " : "✓ "}{t.name ?? `Test ${i + 1}`}
                        {t.detail ? <span className="text-slate-400"> — {t.detail}</span> : ""}
                      </li>
                    ))}
                  </ul>
                ) : Array.isArray(d.api_maker.tests) ? (
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">
                    {(d.api_maker.tests as string[]).map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-slate-400">No tests reported.</p>
                )}
                <p className="mt-1 text-xs text-slate-500">Tests are generated alongside and run before anything is called working.</p>
              </div>
            )}
            {d.api_maker.detail && <p className="mt-1 text-xs text-slate-400">{d.api_maker.detail}</p>}
          </div>
        </div>
      )}
      {hasUiMaker && d.ui_maker && (
        <div>
          <h3 className="text-sm font-semibold text-white">UI Maker — page &amp; theme</h3>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            <p>
              Page: <span className="text-slate-200">{d.ui_maker.page ?? "not reported"}</span>
              {d.ui_maker.theme ? <> · theme: <span className="text-slate-200">{d.ui_maker.theme}</span></> : null}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Galaxy theme (Grok design-ui skills), 48px touch targets, reduced-motion support.
            </p>
            {d.ui_maker.detail && <p className="mt-1 text-xs text-slate-400">{d.ui_maker.detail}</p>}
          </div>
        </div>
      )}
      {hasCompanionMaker && d.companion_maker && (
        <div>
          <h3 className="text-sm font-semibold text-white">Companion Maker — companion, personality, voice &amp; memory</h3>
          <p className="mt-1 text-xs text-slate-500">
            User-scoped companion. Cloned voice or likeness needs consent on file — cloning
            without consent never runs.
          </p>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            {d.companion_maker.companion && (
              <p>Companion: <span className="text-slate-200">{d.companion_maker.companion}</span></p>
            )}
            {d.companion_maker.personality !== undefined && d.companion_maker.personality !== null && (
              <div className="mt-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Personality</p>
                {renderRecord(d.companion_maker.personality)}
              </div>
            )}
            {d.companion_maker.voice && (
              <p className="mt-1">Voice: <span className="text-slate-200">{d.companion_maker.voice}</span></p>
            )}
            {d.companion_maker.memory !== undefined && d.companion_maker.memory !== null && (
              <div className="mt-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Memory</p>
                {renderRecord(d.companion_maker.memory)}
              </div>
            )}
            <p className="mt-1">
              Cloning consent:{" "}
              {d.companion_maker.consent === true ? (
                <span className="badge badge-green">On file</span>
              ) : d.companion_maker.consent === false ? (
                <span className="badge badge-amber">Not on file — cloning did not run</span>
              ) : (
                <span className="text-slate-400">{typeof d.companion_maker.consent === "string" ? d.companion_maker.consent : "not reported"}</span>
              )}
            </p>
            {!d.companion_maker.companion && d.companion_maker.personality === undefined && (
              <p className="text-slate-400">No companion returned.</p>
            )}
            {d.companion_maker.detail && <p className="mt-1 text-xs text-slate-400">{d.companion_maker.detail}</p>}
          </div>
        </div>
      )}
      {hasCombiner && d.combiner && (
        <div>
          <h3 className="text-sm font-semibold text-white">Combiner — inputs, combined thing &amp; verification</h3>
          <p className="mt-1 text-xs text-slate-500">
            Anything + anything into one working thing, verified end to end. Conflicts between
            inputs are handled the Integration Core way.
          </p>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            {d.combiner.inputs && d.combiner.inputs.length > 0 ? (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Inputs combined</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5">
                  {d.combiner.inputs.map((x, i) => (
                    <li key={i}>{x}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="text-slate-400">No inputs reported.</p>
            )}
            {d.combiner.combined && (
              <p className="mt-2">Combined: <span className="text-slate-200">{d.combiner.combined}</span></p>
            )}
            {(d.combiner.verified !== undefined && d.combiner.verified !== null) || d.combiner.verification ? (
              <p className="mt-1">
                Verified end to end:{" "}
                {typeof d.combiner.verified === "boolean" ? (
                  <span className={`badge ${d.combiner.verified ? "badge-green" : "badge-amber"}`}>
                    {d.combiner.verified ? "Verified" : "Not verified — see detail"}
                  </span>
                ) : (
                  <span className="text-slate-200">{String(d.combiner.verified)}</span>
                )}
                {d.combiner.verification ? (
                  <> · <span className={`badge ml-2 ${verificationBadge(d.combiner.verification)}`}>{verificationLabel(d.combiner.verification)}</span></>
                ) : null}
              </p>
            ) : null}
            {d.combiner.conflicts && d.combiner.conflicts.length > 0 && (
              <div className="mt-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Conflicts</p>
                <ul className="mt-1 space-y-1 text-sm">
                  {d.combiner.conflicts.map((c, i) => (
                    <li key={i}>
                      {typeof c === "string" ? c : (
                        <>
                          {c.detail ?? `Conflict ${i + 1}`}
                          {c.resolved !== undefined && c.resolved !== null ? (
                            <> — <span className="text-slate-200">{String(c.resolved)}</span></>
                          ) : null}
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {d.combiner.detail && <p className="mt-1 text-xs text-slate-400">{d.combiner.detail}</p>}
          </div>
        </div>
      )}
      {hasWorldBuilding && d.world_building && (
        <div>
          <h3 className="text-sm font-semibold text-white">World Building — world, geography, factions, timeline &amp; canon check</h3>
          <p className="mt-1 text-xs text-slate-500">
            Built on the existing worlds backend (worlds, stories, episodes, scenes).
          </p>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            {d.world_building.world && (
              <p>World: <span className="text-slate-200">{d.world_building.world}</span></p>
            )}
            {d.world_building.geography !== undefined && d.world_building.geography !== null && (
              <div className="mt-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Geography</p>
                {renderRecord(d.world_building.geography)}
              </div>
            )}
            {d.world_building.factions !== undefined && d.world_building.factions !== null && (
              <div className="mt-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Factions</p>
                {Array.isArray(d.world_building.factions) ? (
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">
                    {d.world_building.factions.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                ) : (
                  renderRecord(d.world_building.factions)
                )}
              </div>
            )}
            {d.world_building.timeline !== undefined && d.world_building.timeline !== null && (
              <div className="mt-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Timeline</p>
                {Array.isArray(d.world_building.timeline) ? (
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">
                    {d.world_building.timeline.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                ) : (
                  renderRecord(d.world_building.timeline)
                )}
              </div>
            )}
            {d.world_building.canon_check !== undefined && d.world_building.canon_check !== null && (
              <p className="mt-1">
                Canon check:{" "}
                {typeof d.world_building.canon_check === "boolean" ? (
                  <span className={`badge ${d.world_building.canon_check ? "badge-green" : "badge-amber"}`}>
                    {d.world_building.canon_check ? "Passed" : "Issues found — see detail"}
                  </span>
                ) : (
                  <span className="text-slate-200">{d.world_building.canon_check}</span>
                )}
              </p>
            )}
            {!d.world_building.world && d.world_building.geography === undefined && (
              <p className="text-slate-400">No world returned.</p>
            )}
            {d.world_building.detail && <p className="mt-1 text-xs text-slate-400">{d.world_building.detail}</p>}
          </div>
        </div>
      )}
      {hasSecurityCopyright && d.security_copyright && (
        <div>
          <h3 className="text-sm font-semibold text-white">Security + Copyright — access log, watermark, license &amp; intrusion flags</h3>
          <p className="mt-1 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
            Honest limit, stated plainly: no system can make copying literally impossible — anyone
            who already holds the files can copy them. This core locks everything down as far as
            software can: only the owner reaches the code, the brain, and the controls; everything
            generated is watermarked and licensed; every access and export is logged; detectable
            attempts are flagged. Unbreakable protection is never claimed.
          </p>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            {d.security_copyright.watermark && (
              <p>
                Watermark:{" "}
                {d.security_copyright.watermark.applied === true ? (
                  <span className="badge badge-green">Applied</span>
                ) : d.security_copyright.watermark.applied === false ? (
                  <span className="badge badge-amber">Not applied</span>
                ) : (
                  <span className="text-slate-400">not reported</span>
                )}
                {d.security_copyright.watermark.text ? (
                  <> · <span className="font-mono text-xs text-slate-200">{d.security_copyright.watermark.text}</span></>
                ) : null}
                {d.security_copyright.watermark.detail ? (
                  <span className="block text-xs text-slate-400">{d.security_copyright.watermark.detail}</span>
                ) : null}
              </p>
            )}
            {d.security_copyright.license !== undefined && d.security_copyright.license !== null && (
              <div className="mt-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">License</p>
                {typeof d.security_copyright.license === "string" ? (
                  <p className="mt-1">{d.security_copyright.license}</p>
                ) : (
                  renderRecord(d.security_copyright.license)
                )}
              </div>
            )}
            {d.security_copyright.access_log && d.security_copyright.access_log.length > 0 && (
              <div className="mt-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Access log</p>
                <ul className="mt-1 space-y-1">
                  {d.security_copyright.access_log.map((entry, i) => (
                    <li key={i} className="text-xs text-slate-300">
                      {typeof entry === "string" ? (
                        entry
                      ) : (
                        <>
                          {entry.at ? <span className="text-slate-500">{fmtDate(entry.at)} · </span> : null}
                          {entry.actor ? <span className="text-slate-200">{entry.actor}</span> : null}
                          {entry.action ? <> — {entry.action}</> : null}
                          {entry.resource ? <> · <span className="font-mono text-slate-200">{entry.resource}</span></> : null}
                          {entry.detail ? <span className="block text-slate-400">{entry.detail}</span> : null}
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {d.security_copyright.audit && d.security_copyright.audit.length > 0 && (
              <div className="mt-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Audit log</p>
                <ul className="mt-1 space-y-1">
                  {d.security_copyright.audit.map((entry, i) => (
                    <li key={i} className="text-xs text-slate-300">
                      {typeof entry === "string" ? (
                        entry
                      ) : (
                        <>
                          {entry.id ? <span className="font-mono text-slate-200">{entry.id}</span> : null}
                          {entry.at ? <span className="text-slate-500"> · {fmtDate(entry.at)}</span> : null}
                          {entry.actor ? <> · <span className="text-slate-200">{entry.actor}</span></> : null}
                          {entry.action ? <> — {entry.action}</> : null}
                          {entry.detail ? <span className="block text-slate-400">{entry.detail}</span> : null}
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {d.security_copyright.intrusion_flags && d.security_copyright.intrusion_flags.length > 0 ? (
              <div className="mt-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Intrusion flags</p>
                <ul className="mt-1 space-y-1">
                  {d.security_copyright.intrusion_flags.map((flag, i) => (
                    <li key={i} className="rounded-lg border border-red-400/30 bg-red-400/10 px-2 py-1 text-xs text-red-200">
                      {typeof flag === "string" ? (
                        flag
                      ) : (
                        <>
                          <span className="font-medium">{flag.kind ?? flag.id ?? `Flag ${i + 1}`}</span>
                          {flag.severity && (
                            <span className={`badge ml-2 ${
                              flag.severity.toLowerCase() === "high" || flag.severity.toLowerCase() === "critical"
                                ? "badge-red"
                                : flag.severity.toLowerCase() === "medium"
                                  ? "badge-amber"
                                  : "badge-green"
                            }`}>
                              {flag.severity}
                            </span>
                          )}
                          {flag.at ? <span className="block text-red-300/80">{fmtDate(flag.at)}</span> : null}
                          {flag.detail ? <span className="block text-red-300/80">{flag.detail}</span> : null}
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-400">No intrusion flags reported for this task.</p>
            )}
            {!d.security_copyright.watermark && d.security_copyright.license === undefined && (
              <p className="mt-1 text-xs text-slate-400">
                No watermark, license, access-log, or audit entries returned for this task.
              </p>
            )}
            {d.security_copyright.detail && <p className="mt-2 text-xs text-slate-400">{d.security_copyright.detail}</p>}
          </div>
        </div>
      )}
      {hasSocialMedia && d.social_media && (
        <div>
          <h3 className="text-sm font-semibold text-white">Social Media — post, likes, shares &amp; platform shares</h3>
          <p className="mt-1 text-xs text-slate-500">
            Your own social page inside the app, plus sharing to linked external platforms
            (Instagram, Facebook, Threads, TikTok, X, YouTube) tracked through KeyForge.
          </p>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            {d.social_media.post !== undefined && d.social_media.post !== null && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Post</p>
                {typeof d.social_media.post === "string" ? (
                  <p className="mt-1">{d.social_media.post}</p>
                ) : (
                  <div className="mt-1">
                    {d.social_media.post.title && <p className="font-medium text-white">{d.social_media.post.title}</p>}
                    {d.social_media.post.content && <p className="mt-1">{d.social_media.post.content}</p>}
                    {d.social_media.post.url && (
                      <p className="mt-1 text-xs">
                        <a className="text-fuchsia-300 underline" href={d.social_media.post.url} target="_blank" rel="noreferrer">
                          {d.social_media.post.url}
                        </a>
                      </p>
                    )}
                    {d.social_media.post.detail && <p className="mt-1 text-xs text-slate-400">{d.social_media.post.detail}</p>}
                  </div>
                )}
              </div>
            )}
            {(d.social_media.likes !== undefined && d.social_media.likes !== null) ||
            (d.social_media.shares !== undefined && d.social_media.shares !== null) ? (
              <p className="mt-2 text-xs text-slate-400">
                {d.social_media.likes !== undefined && d.social_media.likes !== null ? (
                  <>Likes: <span className="text-slate-200">{d.social_media.likes}</span></>
                ) : null}
                {d.social_media.shares !== undefined && d.social_media.shares !== null ? (
                  <>{d.social_media.likes !== undefined && d.social_media.likes !== null ? " · " : ""}Shares: <span className="text-slate-200">{d.social_media.shares}</span></>
                ) : null}
              </p>
            ) : null}
            {d.social_media.platform_shares && d.social_media.platform_shares.length > 0 && (
              <div className="mt-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Platform shares</p>
                <ul className="mt-1 space-y-2">
                  {d.social_media.platform_shares.map((s, i) => (
                    <li key={i} className="rounded-lg bg-black/30 px-3 py-2 text-sm">
                      <p className="font-medium text-white">
                        {s.platform ?? `Platform ${i + 1}`}
                        {s.status && <span className={`badge ml-2 ${taskStatusBadge(s.status)}`}>{s.status}</span>}
                        {s.linked === true && <span className="badge badge-green ml-2">Linked</span>}
                        {s.linked === false && <span className="badge badge-amber ml-2">Not linked</span>}
                      </p>
                      {s.linked === false && (
                        <p className="mt-1 text-xs text-amber-300">
                          Not linked — this platform was not shared to. Link it in{" "}
                          <Link href="/owner/keyforge" className="text-fuchsia-300 underline">
                            KeyForge
                          </Link>{" "}
                          to share there.
                        </p>
                      )}
                      {s.detail && <p className="mt-1 text-xs text-slate-400">{s.detail}</p>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {!d.social_media.post && d.social_media.likes === undefined && (!d.social_media.platform_shares || d.social_media.platform_shares.length === 0) && (
              <p className="text-slate-400">No social post returned for this task.</p>
            )}
            {d.social_media.detail && <p className="mt-1 text-xs text-slate-400">{d.social_media.detail}</p>}
          </div>
        </div>
      )}
      {hasPublishingCore && pubCore && (
        <div>
          <h3 className="text-sm font-semibold text-white">Publishing — pipeline, approval &amp; log</h3>
          <p className="mt-1 text-xs text-slate-500">
            One pipeline for everything: draft → review → publish, with versioning and rollback.
          </p>
          <p className="mt-2 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
            Publishing bound: your own creation to your own in-app page publishes directly.
            Anything going public outside the app, or published by agents on your behalf,
            needs your explicit approval first — nothing goes public outside the app without
            explicit approval.
          </p>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            {(pubCore.stage || pubCore.version !== undefined && pubCore.version !== null) && (
              <p>
                {pubCore.stage ? (
                  <>Stage: <span className={`badge ${taskStatusBadge(pubCore.stage)}`}>{pubCore.stage}</span></>
                ) : null}
                {pubCore.version !== undefined && pubCore.version !== null ? (
                  <>{pubCore.stage ? " · " : ""}Version: <span className="text-slate-200">{String(pubCore.version)}</span></>
                ) : null}
              </p>
            )}
            {pubCore.published_to !== undefined && pubCore.published_to !== null && (
              <div className="mt-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Published to</p>
                {Array.isArray(pubCore.published_to) ? (
                  pubCore.published_to.length > 0 ? (
                    <ul className="mt-1 list-disc space-y-0.5 pl-5">
                      {pubCore.published_to.map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-slate-400">Not published anywhere yet.</p>
                  )
                ) : (
                  <p className="mt-1 text-slate-200">{pubCore.published_to}</p>
                )}
              </div>
            )}
            {pubCore.approval && (
              <div className="mt-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Approval</p>
                <p className="mt-1">
                  {pubCore.approval.required === true ? (
                    <span className="badge badge-amber">Approval required</span>
                  ) : pubCore.approval.required === false ? (
                    <span className="badge badge-green">Direct — no approval needed</span>
                  ) : null}
                  {pubCore.approval.status ? (
                    <span className={`badge ml-2 ${taskStatusBadge(pubCore.approval.status)}`}>{pubCore.approval.status}</span>
                  ) : null}
                  {pubCore.approval.detail ? (
                    <span className="block text-xs text-slate-400">{pubCore.approval.detail}</span>
                  ) : null}
                </p>
              </div>
            )}
            {pubCore.log && pubCore.log.length > 0 && (
              <div className="mt-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Publish log</p>
                <ul className="mt-1 space-y-1.5">
                  {pubCore.log.map((entry, i) => (
                    <li key={i} className="rounded-lg bg-black/30 px-3 py-2 text-sm">
                      {typeof entry === "string" ? (
                        entry
                      ) : (
                        <>
                          <p className="font-medium text-white">
                            {entry.what ?? `Publish ${i + 1}`}
                            {entry.where ? <> → <span className="text-slate-200">{entry.where}</span></> : null}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-400">
                            {entry.at ? `${fmtDate(entry.at)}` : ""}
                            {entry.by ? `${entry.at ? " · " : ""}by ${entry.by}` : ""}
                            {entry.copy ? `${entry.at || entry.by ? " · " : ""}copy: ${entry.copy}` : ""}
                          </p>
                          {entry.detail && <p className="mt-0.5 text-xs text-slate-400">{entry.detail}</p>}
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {!pubCore.stage && pubCore.version === undefined && pubCore.published_to === undefined && !pubCore.approval && (!pubCore.log || pubCore.log.length === 0) && (
              <p className="text-slate-400">No pipeline state returned for this task.</p>
            )}
            {pubCore.detail && <p className="mt-1 text-xs text-slate-400">{pubCore.detail}</p>}
          </div>
        </div>
      )}
      {hasAppConnector && d.app_connector && (
        <div>
          <h3 className="text-sm font-semibold text-white">App Connector — discovered, proposed, linked &amp; needing authorization</h3>
          <p className="mt-1 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
            Linking bound: linking always goes through each app&apos;s own authorization — nothing is
            connected without that account&apos;s own consent flow. &ldquo;Automatic&rdquo; means discovery,
            preparation, and one-tap linking, not bypassing security: this core never bypasses an
            app&apos;s authorization, never invents credentials, never connects an account without consent.
          </p>
          <div className="mt-2 rounded-lg bg-black/30 p-3 text-sm text-slate-300">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Discovered</p>
              <AppConnectorList apps={d.app_connector.discovered} emptyNote="No apps discovered for this task." />
            </div>
            <div className="mt-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Proposed connections</p>
              <AppConnectorList apps={d.app_connector.proposed} emptyNote="No connections proposed for this task." />
            </div>
            <div className="mt-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Linked</p>
              <AppConnectorList apps={d.app_connector.linked} emptyNote="No apps linked for this task." />
              <p className="mt-1 text-xs text-slate-500">
                Linked apps are health-checked; broken links are reported here and expired tokens are
                re-linked through the app&apos;s own re-authorization flow.
              </p>
            </div>
            <div className="mt-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Needs authorization</p>
              <AppConnectorList apps={d.app_connector.needs_authorization} emptyNote="No apps waiting on authorization for this task." />
              <p className="mt-1 text-xs text-slate-500">
                These apps are not connected — each needs its own OAuth/consent step first. Nothing
                here is connected without that consent.
              </p>
            </div>
            {d.app_connector.detail && <p className="mt-2 text-xs text-slate-400">{d.app_connector.detail}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Paperwork + Documents Core — auto-sign toggle (owner-only).
 * GET/POST /v1/brain/paperwork/settings via the /api/backend proxy.
 * On by default. Routine paperwork only: anything authorizing a payment
 * or money commitment always needs owner approval, toggle or not.
 */
function PaperworkSettingsPanel() {
  const [settings, setSettings] = useState<PaperworkSettings | null>(null);
  const [live, setLive] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await godGet<PaperworkSettings>("v1/brain/paperwork/settings", true);
    setLive(r.live);
    if (r.live && r.data && typeof r.data.auto_sign === "boolean") {
      setSettings(r.data);
      setError(null);
    } else if (!r.live) {
      setError(r.error ?? "Backend unreachable");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function setAutoSign(next: boolean) {
    setSaving(true);
    setError(null);
    setNotice(null);
    const r = await godPost<PaperworkSettings>("v1/brain/paperwork/settings", { auto_sign: next }, true);
    setSaving(false);
    if (!r.live || !r.data || typeof r.data.auto_sign !== "boolean") {
      setError(r.error ?? "The setting could not be saved — backend unreachable.");
      return;
    }
    setSettings(r.data);
    setNotice(
      r.data.auto_sign
        ? "Auto-sign is on — routine paperwork will be signed automatically."
        : "Auto-sign is off — routine paperwork will be queued for your approval instead."
    );
  }

  return (
    <Card className="mt-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-white">📄 Paperwork + Documents — auto-sign</p>
          <p className="mt-1 text-sm text-slate-400">
            The Paperwork + Documents Core generates, fills, and signs routine paperwork
            automatically. Every signature has a full audit-log entry — what was signed, when,
            which core signed it, and a complete copy of the signed document.
          </p>
          <p className="mt-2 text-sm font-medium text-amber-300">
            Routine paperwork only — anything authorizing a payment or money commitment is never
            auto-signed and always goes to the approval queue for your explicit approval.
          </p>
        </div>
        {live === false && <span className="badge badge-amber shrink-0">Not connected</span>}
      </div>

      {live === false ? (
        <p className="mt-3 text-sm text-slate-400">
          Auto-sign setting unavailable — the backend is not connected. Nothing is signed until it answers.
        </p>
      ) : settings === null ? (
        <p className="mt-3 text-sm text-slate-400">Loading auto-sign setting…</p>
      ) : (
        <label className="mt-4 flex min-h-[48px] cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            role="switch"
            aria-checked={settings.auto_sign}
            aria-label="Auto-sign routine paperwork"
            className="h-6 w-6 shrink-0 accent-fuchsia-500"
            checked={settings.auto_sign}
            disabled={saving}
            onChange={(e) => void setAutoSign(e.target.checked)}
          />
          <span className="text-sm text-slate-200">
            <b>Auto-sign routine paperwork</b>
            <span className="block text-xs text-slate-400">
              {settings.auto_sign
                ? "On — routine sheets are signed automatically and audit-logged."
                : "Off — routine sheets are queued for your approval instead of being signed."}
              {saving ? " Saving…" : ""}
            </span>
          </span>
        </label>
      )}

      {notice && <p className="mt-3 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-200">{notice}</p>}
      {error && <p className="mt-3 rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm text-red-200">{error}</p>}
      <button type="button" className="btn-ghost btn-sm mt-3 min-h-[48px]" onClick={() => void load()}>
        ↻ Refresh setting
      </button>
    </Card>
  );
}

function fmtMoney(amountCents: number | null | undefined): string {
  if (amountCents === null || amountCents === undefined) return "—";
  return `$${(amountCents / 100).toFixed(2)}`;
}

function destinationLabel(destinationType: string | null | undefined): string {
  switch (destinationType) {
    case "stripe_business":
      return "Stripe business account";
    case "bank":
      return "Bank account (historical)";
    case "debit_card":
      return "Debit card";
    default:
      return destinationType ?? "—";
  }
}

/**
 * Withdrawal Core (#32) — request + approve + audit log (owner-only).
 * POST /v1/brain/withdrawals { amount_cents, destination_type } →
 * { id, status: "queued" }; GET /v1/brain/withdrawals → the queued
 * requests with their audit trail (amount, destination type, status,
 * created/approved/completed); POST /v1/brain/withdrawals/{id}/approve
 * executes only with payout credentials, else returns
 * { status: "queued", reason: "no_payout_credentials" }.
 *
 * HARD RULES, stated verbatim in the UI: every withdrawal is an
 * explicit owner action for THAT withdrawal — never automatic; a
 * request stays queued until approved AND until real payout
 * credentials exist. Payout methods are owner-only, never exposed.
 */
function WithdrawalSection() {
  const [withdrawals, setWithdrawals] = useState<BrainWithdrawal[] | null>(null);
  const [live, setLive] = useState<boolean | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [destination, setDestination] = useState<WithdrawalDestinationType>("stripe_business");
  const [submitting, setSubmitting] = useState(false);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await godGet<BrainWithdrawalList>("v1/brain/withdrawals", true);
    setLive(r.live);
    if (r.live && r.data) {
      setWithdrawals(Array.isArray(r.data.withdrawals) ? r.data.withdrawals : []);
      setLoadError(null);
    } else {
      setLoadError(r.error ?? "Backend unreachable");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function submit() {
    setError(null);
    setNotice(null);
    const dollars = parseFloat(amount);
    if (!dollars || dollars <= 0) {
      setError("Enter an amount greater than $0.");
      return;
    }
    const amountCents = Math.round(dollars * 100);
    setSubmitting(true);
    const r = await godPost<BrainWithdrawalCreated>(
      "v1/brain/withdrawals",
      { amount_cents: amountCents, destination_type: destination },
      true
    );
    setSubmitting(false);
    if (!r.live || !r.data?.id) {
      setError(r.error ?? "The withdrawal request could not be filed — backend unreachable or the endpoint returned an error.");
      return;
    }
    setNotice(
      `Withdrawal request ${r.data.id} filed — status ${r.data.status ?? "queued"}. It stays queued until you approve it below AND until real payout credentials exist. Nothing moves automatically.`
    );
    setAmount("");
    load();
  }

  async function approve(id: string) {
    setApprovingId(id);
    setError(null);
    setNotice(null);
    const r = await godPost<BrainWithdrawalCreated>(`v1/brain/withdrawals/${encodeURIComponent(id)}/approve`, {}, true);
    setApprovingId(null);
    if (!r.live || !r.data) {
      setError(r.error ?? "The approval could not run — backend unreachable.");
      return;
    }
    if (r.data.status === "queued" && r.data.reason === "no_payout_credentials") {
      setNotice(
        `Withdrawal ${r.data.id} is still queued — no payout credentials exist yet, so nothing was sent. Add payout credentials in KeyForge, then approve again.`
      );
    } else {
      setNotice(`Withdrawal ${r.data.id}: status is now ${r.data.status}.`);
    }
    load();
  }

  return (
    <Card className="mt-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-white">🏦 Withdrawals — request &amp; approve</p>
          <p className="mt-1 text-sm text-slate-400">
            Withdraw earnings via the Stripe business account or business debit card. Every withdrawal is an explicit
            owner action for that withdrawal — never automatic.
          </p>
          <p className="mt-2 text-sm font-medium text-amber-300">
            A request stays queued until you approve it here AND until real payout credentials
            exist. Payout methods are owner-only and never exposed.
          </p>
        </div>
        {live === false && <span className="badge badge-amber shrink-0">Not connected</span>}
      </div>

      {live === false ? (
        <p className="mt-3 text-sm text-slate-400">
          Withdrawals unavailable — the backend is not connected. No request can be filed until it answers.
          {loadError ? ` (${loadError})` : ""}
        </p>
      ) : (
        <>
          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div>
              <label htmlFor="withdrawal-amount" className="text-sm font-medium text-slate-200">
                Amount (USD)
              </label>
              <input
                id="withdrawal-amount"
                type="number"
                min="0.01"
                step="0.01"
                inputMode="decimal"
                className="input mt-2 min-h-[48px] w-full"
                placeholder="500.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="withdrawal-destination" className="text-sm font-medium text-slate-200">
                Destination
              </label>
              <select
                id="withdrawal-destination"
                className="input mt-2 min-h-[48px] w-full"
                value={destination}
                onChange={(e) => setDestination(e.target.value as WithdrawalDestinationType)}
              >
                <option value="stripe_business">Stripe business account</option>
                <option value="debit_card">Business debit card (Stripe Instant Payout)</option>
              </select>
            </div>
            <button
              type="button"
              className="btn-primary min-h-[48px]"
              disabled={submitting || !parseFloat(amount)}
              onClick={() => void submit()}
            >
              {submitting ? "Filing…" : "Request withdrawal"}
            </button>
          </div>

          {notice && <p className="mt-3 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-200">{notice}</p>}
          {error && <p className="mt-3 rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm text-red-200">{error}</p>}

          <div className="mt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">Queued requests &amp; audit log</h3>
              <button type="button" className="btn-ghost btn-sm min-h-[48px]" onClick={() => void load()}>
                ↻ Refresh
              </button>
            </div>
            {withdrawals === null ? (
              <p className="mt-2 text-sm text-slate-400">Loading withdrawal requests…</p>
            ) : withdrawals.length === 0 ? (
              <p className="mt-2 text-sm text-slate-400">
                No withdrawal requests yet — file one above. Every request is queued until approved.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {withdrawals.map((w) => (
                  <li key={w.id} className="rounded-lg bg-black/30 p-3 text-sm">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="font-medium text-white">
                        {fmtMoney(w.amount_cents)} → {destinationLabel(w.destination_type)}
                        <span className={`badge ml-2 ${w.status === "completed" ? "badge-green" : w.status === "approved" ? "badge-violet" : "badge-amber"}`}>
                          {w.status}
                        </span>
                      </p>
                      {w.status === "queued" && (
                        <button
                          type="button"
                          className="btn-primary btn-sm min-h-[48px]"
                          disabled={approvingId !== null}
                          onClick={() => void approve(w.id)}
                        >
                          {approvingId === w.id ? "Approving…" : "✓ Approve"}
                        </button>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      request <span className="font-mono text-slate-300">{w.id}</span>
                      {w.created_at ? ` · created ${fmtDate(w.created_at)}` : ""}
                      {w.approved_at ? ` · approved ${fmtDate(w.approved_at)}` : ""}
                      {w.completed_at ? ` · completed ${fmtDate(w.completed_at)}` : ""}
                    </p>
                    {w.status === "queued" && (
                      <p className="mt-1 text-xs text-amber-300">
                        Queued — waiting for your approval and for payout credentials to exist. Nothing moves automatically.
                      </p>
                    )}
                    {w.reason ? <p className="mt-1 text-xs text-slate-400">{w.reason}</p> : null}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-slate-500">
              Full audit log: every request, approval, and completion is recorded with amount,
              destination type, status, and timestamps. Also see{" "}
              <Link href="/owner/withdrawals" className="text-fuchsia-300 underline">
                Withdrawals
              </Link>{" "}
              in the Control Center.
            </p>
          </div>
        </>
      )}
    </Card>
  );
}

function fmtDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return "—";
  if (ms >= 1000) return `${(ms / 1000).toFixed(ms >= 10000 ? 0 : 1)}s`;
  return `${Math.round(ms)} ms`;
}

/**
 * 2-hour core update cycle — every 2 hours while the app is running,
 * the CORE updates and the CORES upgrade themselves: detect → propose →
 * verify → apply-or-queue. Auto-apply only inside the pre-approval
 * window and hard bounds. Honest limit, stated plainly: it can't run
 * while the app is off (the app is local, not deployed).
 */
function SelfUpdateCycle() {
  const [cycle, setCycle] = useState<BrainCycle | null>(null);
  const [live, setLive] = useState<boolean | null>(null);
  const [dryRun, setDryRun] = useState(false);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await godGet<BrainCycle>("v1/brain/cycle", true);
    setLive(r.live);
    if (r.live && r.data) setCycle(r.data);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function runNow() {
    setRunning(true);
    setNotice(null);
    setError(null);
    const r = await godPost<{ cycle_id?: string; status?: string; started_at?: string }>(
      "v1/brain/cycle/run",
      { dry_run: dryRun },
      true
    );
    setRunning(false);
    if (!r.live || !r.data) {
      setError(r.error ?? "The cycle could not start — backend unreachable.");
      return;
    }
    setNotice(
      `Cycle ${r.data.cycle_id ?? ""} started${r.data.status ? ` — status ${r.data.status}` : ""}${dryRun ? " (dry run — nothing applied)." : "."}`
    );
    load();
  }

  const last = cycle?.last_run ?? null;

  return (
    <Card className="mt-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-white">🔄 2-hour core update cycle</p>
          <p className="mt-1 text-sm text-slate-400">
            Every 2 hours while the app is running, the CORE updates and the CORES upgrade
            themselves — detect → propose → verify → apply-or-queue — covering all fifty-four
            subsystems, including the Financial, Business,
            Promoting, Tax, and Paperwork + Documents cores, the Crypto Core, the nine
            free-intelligence cores, the Payment and Withdrawal cores, the eighteen
            maker cores (Speech-to-Speech, Avatar, Character, 3D Model, Cartoon, Voice,
            App + Website, TV + Movie, Episode, Audiobook, Comic Audiobook, Moving Picture
            Book, Novel, API, UI, Companion Maker, Combiner, and World Building), and the
            Security + Copyright Core, the Social Media Core, the Publishing Core, and the
            App Connector Core.
            Auto-apply only inside the
            pre-approval window and hard bounds — spending, credentials,
            auth/billing/security/financial code, data deletion, and public
            publishing still need your explicit approval each time.
          </p>
          <p className="mt-2 text-xs font-medium text-amber-300">
            Runs every 2 hours while the app is running. It can&apos;t run while the app is off
            (the app is local, not deployed).
          </p>
        </div>
        <span className={`badge shrink-0 ${live === false ? "badge-amber" : cycle?.enabled ? "badge-green" : "badge-red"}`}>
          {live === null ? "Checking…" : live === false ? "Not connected" : cycle?.enabled ? "Enabled" : "Disabled"}
        </span>
      </div>

      {live === false ? (
        <p className="mt-3 text-sm text-slate-400">
          Cycle status unavailable — the backend is not connected. The cycle cannot run until it answers.
        </p>
      ) : cycle ? (
        <div className="mt-3 space-y-3 text-sm">
          <p className="text-slate-300">
            Interval: <b className="text-white">every {cycle.interval_hours || 2} hours</b>
            {cycle.next_run_at ? (
              <> · next run: <span className="text-slate-200">{fmtDate(cycle.next_run_at)}</span></>
            ) : (
              " · next run: not scheduled"
            )}
          </p>
          {last ? (
            <div className="rounded-lg bg-black/30 p-3">
              <p className="font-medium text-white">
                Last run {last.cycle_id ?? last.id ?? ""}
                {last.status && <span className={`badge ml-2 ${taskStatusBadge(last.status)}`}>{last.status}</span>}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {last.started_at ? `started ${fmtDate(last.started_at)}` : ""}
                {last.finished_at ? ` · finished ${fmtDate(last.finished_at)}` : ""}
              </p>
              <p className="mt-1 text-slate-300">
                {typeof last.findings === "number" ? `${last.findings} finding${last.findings === 1 ? "" : "s"}` : "findings: —"}
                {typeof last.proposals === "number" ? ` · ${last.proposals} proposal${last.proposals === 1 ? "" : "s"}` : ""}
                {typeof last.applied === "number" ? ` · ${last.applied} applied` : ""}
                {typeof last.queued === "number" ? ` · ${last.queued} queued` : ""}
              </p>
              {last.summary && <p className="mt-1 text-xs text-slate-400">{last.summary}</p>}
            </div>
          ) : (
            <p className="text-slate-400">No cycle run recorded yet.</p>
          )}
          {(cycle.runs ?? []).length > 1 && (
            <ul className="space-y-1 text-xs text-slate-400">
              {(cycle.runs ?? []).slice(0, 5).map((run, i) => (
                <li key={String(run.cycle_id ?? run.id ?? i)}>
                  {run.cycle_id ?? run.id ?? `run ${i + 1}`} · {run.status ?? "—"}
                  {run.started_at ? ` · ${fmtDate(run.started_at)}` : ""}
                  {typeof run.findings === "number" ? ` · ${run.findings} findings` : ""}
                  {typeof run.applied === "number" ? ` · ${run.applied} applied` : ""}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <p className="mt-3 text-sm text-slate-400">Loading cycle status…</p>
      )}

      {notice && <p className="mt-3 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-200">{notice}</p>}
      {error && <p className="mt-3 rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm text-red-200">{error}</p>}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn-primary btn-sm min-h-[48px]"
          disabled={running || live === false}
          onClick={() => void runNow()}
        >
          {running ? "Starting cycle…" : "▶ Run cycle now"}
        </button>
        <label className="flex min-h-[48px] cursor-pointer items-center gap-2 text-sm text-slate-300">
          <input
            type="checkbox"
            className="h-5 w-5 accent-fuchsia-500"
            checked={dryRun}
            onChange={(e) => setDryRun(e.target.checked)}
          />
          Dry run — detect and report only, apply nothing
        </label>
        <button type="button" className="btn-ghost btn-sm min-h-[48px]" onClick={() => void load()}>
          ↻ Refresh
        </button>
      </div>
    </Card>
  );
}

/** Render one feature/skill upgrade list from a cycle run. Upgrades
 *  arrive as objects ({ title | name, kind, status, detail }), plain
 *  strings, or a bare count when the backend reports only a number.
 *  Absent renders "not reported", never a fake value. */
function UpgradeList({
  upgrades,
  emptyNote,
}: {
  upgrades: (BrainAppUpgrade | string)[] | number | null | undefined;
  emptyNote: string;
}) {
  if (upgrades === null || upgrades === undefined) {
    return <p className="mt-1 text-sm text-slate-400">Not reported for this run.</p>;
  }
  if (typeof upgrades === "number") {
    return (
      <p className="mt-1 text-sm text-slate-300">
        <span className="text-slate-200">{upgrades}</span> upgrade{upgrades === 1 ? "" : "s"} reported (no item list returned).
      </p>
    );
  }
  if (upgrades.length === 0) {
    return <p className="mt-1 text-sm text-slate-400">{emptyNote}</p>;
  }
  return (
    <ul className="mt-1 space-y-1.5">
      {upgrades.map((u, i) => {
        if (typeof u === "string") {
          return (
            <li key={i} className="rounded-lg bg-black/30 px-3 py-2 text-sm text-slate-200">
              {u}
            </li>
          );
        }
        const label = u.title ?? u.name ?? `Upgrade ${i + 1}`;
        return (
          <li key={String(u.id ?? i)} className="rounded-lg bg-black/30 px-3 py-2 text-sm">
            <p className="font-medium text-white">
              {label}
              {u.status && <span className={`badge ml-2 ${taskStatusBadge(u.status)}`}>{u.status}</span>}
              {u.kind && <span className="badge ml-2">{u.kind}</span>}
            </p>
            {u.detail && <p className="mt-1 text-xs text-slate-400">{u.detail}</p>}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * 24-hour app upgrade cycle — every 24 hours while the app is running,
 * verified self-upgrades from the cores are turned into new/improved
 * features and skills for the app itself: FEATURE upgrades (new/improved
 * app capabilities) and SKILL upgrades (new/improved entries in the
 * brain's skill library — prompts, tools, routines, capabilities). Each
 * cycle: gather → evals + smoke tests → apply per approval rules → log
 * with rollback. Only ships if tests pass. Approval rules apply
 * (pre-approval window to Mar 7, 2027 with hard bounds; after the
 * window the gate returns). Honest limit, stated plainly: it can't run
 * while the app is off (the app is local, not deployed).
 */
function AppUpgradeCycle() {
  const [cycle, setCycle] = useState<BrainAppUpgradeCycle | null>(null);
  const [live, setLive] = useState<boolean | null>(null);
  const [dryRun, setDryRun] = useState(false);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await godGet<BrainAppUpgradeCycle>("v1/brain/cycle/app-upgrade", true);
    setLive(r.live);
    if (r.live && r.data) setCycle(r.data);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function runNow() {
    setRunning(true);
    setNotice(null);
    setError(null);
    const r = await godPost<{ cycle_id?: string; status?: string; started_at?: string }>(
      "v1/brain/cycle/app-upgrade/run",
      { dry_run: dryRun },
      true
    );
    setRunning(false);
    if (!r.live || !r.data) {
      setError(r.error ?? "The cycle could not start — backend unreachable.");
      return;
    }
    setNotice(
      `App upgrade cycle ${r.data.cycle_id ?? ""} started${r.data.status ? ` — status ${r.data.status}` : ""}${dryRun ? " (dry run — nothing applied)." : "."}`
    );
    load();
  }

  const last: BrainAppUpgradeCycleRun | null = cycle?.last_run ?? null;

  return (
    <Card className="mt-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-white">🕐 24-hour app upgrade cycle</p>
          <p className="mt-1 text-sm text-slate-400">
            Every 24 hours while the app is running, verified self-upgrades from the cores are
            turned into new upgrades for the app itself: <b className="text-slate-200">feature
            upgrades</b> (new or improved app capabilities) and <b className="text-slate-200">skill
            upgrades</b> (new or improved entries in the brain&apos;s skill library — prompts, tools,
            routines, capabilities). Each cycle runs gather → evals + smoke tests → apply per
            approval rules → log with rollback. Only ships if tests pass.
          </p>
          <p className="mt-2 text-sm text-slate-400">
            Approval rules apply: auto-apply only inside the pre-approval window (to Mar 7, 2027)
            and hard bounds — spending, credentials, auth/billing/security/financial code, data
            deletion, and public publishing still need your explicit approval each time. After the
            window the approval gate returns.
          </p>
          <p className="mt-2 text-xs font-medium text-amber-300">
            Runs every 24 hours while the app is running. It can&apos;t run while the app is off
            (the app is local, not deployed).
          </p>
        </div>
        <span className={`badge shrink-0 ${live === false ? "badge-amber" : cycle?.enabled ? "badge-green" : "badge-red"}`}>
          {live === null ? "Checking…" : live === false ? "Not connected" : cycle?.enabled ? "Enabled" : "Disabled"}
        </span>
      </div>

      {live === false ? (
        <p className="mt-3 text-sm text-slate-400">
          Cycle status unavailable — the backend is not connected. The cycle cannot run until it answers.
        </p>
      ) : cycle ? (
        <div className="mt-3 space-y-3 text-sm">
          <p className="text-slate-300">
            Interval: <b className="text-white">every {cycle.interval_hours || 24} hours</b>
            {cycle.next_run_at ? (
              <> · next run: <span className="text-slate-200">{fmtDate(cycle.next_run_at)}</span></>
            ) : (
              " · next run: not scheduled"
            )}
          </p>
          {last ? (
            <div className="rounded-lg bg-black/30 p-3">
              <p className="font-medium text-white">
                Last run {last.cycle_id ?? last.id ?? ""}
                {last.status && <span className={`badge ml-2 ${taskStatusBadge(last.status)}`}>{last.status}</span>}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {last.started_at ? `started ${fmtDate(last.started_at)}` : ""}
                {last.finished_at ? ` · finished ${fmtDate(last.finished_at)}` : ""}
              </p>
              <p className="mt-1 text-slate-300">
                {typeof last.applied === "number" ? `${last.applied} applied` : "applied: —"}
                {typeof last.queued === "number" ? ` · ${last.queued} queued` : ""}
              </p>
              {last.summary && <p className="mt-1 text-xs text-slate-400">{last.summary}</p>}
              {last.detail && <p className="mt-1 text-xs text-slate-400">{last.detail}</p>}
              <div className="mt-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Feature upgrades</p>
                <UpgradeList upgrades={last.feature_upgrades} emptyNote="No feature upgrades in this run." />
              </div>
              <div className="mt-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Skill upgrades</p>
                <UpgradeList upgrades={last.skill_upgrades} emptyNote="No skill upgrades in this run." />
              </div>
            </div>
          ) : (
            <p className="text-slate-400">No cycle run recorded yet.</p>
          )}
          {(cycle.runs ?? []).length > 1 && (
            <ul className="space-y-1 text-xs text-slate-400">
              {(cycle.runs ?? []).slice(0, 5).map((run, i) => (
                <li key={String(run.cycle_id ?? run.id ?? i)}>
                  {run.cycle_id ?? run.id ?? `run ${i + 1}`} · {run.status ?? "—"}
                  {run.started_at ? ` · ${fmtDate(run.started_at)}` : ""}
                  {typeof run.applied === "number" ? ` · ${run.applied} applied` : ""}
                  {typeof run.queued === "number" ? ` · ${run.queued} queued` : ""}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <p className="mt-3 text-sm text-slate-400">Loading cycle status…</p>
      )}

      {notice && <p className="mt-3 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-200">{notice}</p>}
      {error && <p className="mt-3 rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm text-red-200">{error}</p>}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn-primary btn-sm min-h-[48px]"
          disabled={running || live === false}
          onClick={() => void runNow()}
        >
          {running ? "Starting cycle…" : "▶ Run cycle now"}
        </button>
        <label className="flex min-h-[48px] cursor-pointer items-center gap-2 text-sm text-slate-300">
          <input
            type="checkbox"
            className="h-5 w-5 accent-fuchsia-500"
            checked={dryRun}
            onChange={(e) => setDryRun(e.target.checked)}
          />
          Dry run — gather, eval, and report only, apply nothing
        </label>
        <button type="button" className="btn-ghost btn-sm min-h-[48px]" onClick={() => void load()}>
          ↻ Refresh
        </button>
      </div>
    </Card>
  );
}

/**
 * Combined cycles view — GET /v1/brain/cycles: the 2-hour core update
 * cycle and the 24-hour app upgrade cycle in one list, each with
 * enabled state, last run, and next run. Until the endpoint lands this
 * says so plainly and the two cycle cards below still show their own
 * live status — nothing is faked from one endpoint to fill the other.
 */
function CyclesOverview() {
  const [cycles, setCycles] = useState<BrainCyclesList | null>(null);
  const [live, setLive] = useState<boolean | null>(null);

  const load = useCallback(async () => {
    const r = await godGet<BrainCyclesList>("v1/brain/cycles", true);
    setLive(r.live);
    if (r.live && r.data) setCycles(r.data);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (live === null) {
    return <p className="mt-3 text-xs text-slate-500">Checking the combined cycles view…</p>;
  }
  if (live === false || !cycles || !Array.isArray(cycles.cycles) || cycles.cycles.length === 0) {
    return (
      <p className="mt-3 text-xs text-slate-500">
        Combined cycles view (GET /v1/brain/cycles) not reported yet — the two cycle cards below
        still show their own live status.
      </p>
    );
  }
  const labelFor = (id: string) =>
    id === "core_update" ? "2-hour core update cycle" : id === "app_upgrade" ? "24-hour app upgrade cycle" : id;
  return (
    <ul className="mt-3 space-y-2">
      {cycles.cycles.map((c) => (
        <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-black/30 px-3 py-2 text-sm">
          <span className="font-medium text-white">
            {labelFor(c.id)}
            <span className={`badge ml-2 ${c.enabled ? "badge-green" : "badge-red"}`}>
              {c.enabled ? "Enabled" : "Disabled"}
            </span>
          </span>
          <span className="text-xs text-slate-400">
            every {c.interval_hours} hour{c.interval_hours === 1 ? "" : "s"}
            {c.next_run_at ? ` · next run: ${fmtDate(c.next_run_at)}` : " · next run: not scheduled"}
            {c.last_run?.status ? ` · last run: ${c.last_run.status}` : ""}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function BrainCoreClient() {
  const [engines, setEngines] = useState<BrainEngine[] | null>(null);
  const [enginesLive, setEnginesLive] = useState<boolean | null>(null);
  const [enginesError, setEnginesError] = useState<string | null>(null);
  const [cores, setCores] = useState<BrainCore[] | null>(null);
  const [coresLive, setCoresLive] = useState<boolean | null>(null);
  const [overview, setOverview] = useState<BrainOverview | null>(null);
  const [overviewLive, setOverviewLive] = useState<boolean | null>(null);
  const [tasks, setTasks] = useState<BrainTaskSummary[] | null>(null);
  const [tasksLive, setTasksLive] = useState<boolean | null>(null);

  const [prompt, setPrompt] = useState("");
  const [kind, setKind] = useState<TaskKind>("code");
  const [engine, setEngine] = useState<EngineChoice>("auto");
  const [scope, setScope] = useState<TaskScope>("project");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeTask, setActiveTask] = useState<BrainTaskDetail | null>(null);
  const [pollNote, setPollNote] = useState<string | null>(null);
  const pollCount = useRef(0);

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [details, setDetails] = useState<Record<string, BrainTaskDetail>>({});
  const [detailLoading, setDetailLoading] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadEngines = useCallback(async () => {
    const r = await godGet<{ engines: BrainEngine[] }>("v1/brain/engines", true);
    setEnginesLive(r.live);
    if (r.live && r.data) {
      setEngines(Array.isArray(r.data.engines) ? r.data.engines : []);
      setEnginesError(null);
    } else {
      setEnginesError(r.error ?? "Backend unreachable");
    }
  }, []);

  const loadCores = useCallback(async () => {
    const r = await godGet<{ cores: BrainCore[] }>("v1/brain/cores", true);
    setCoresLive(r.live);
    if (r.live && r.data) {
      setCores(Array.isArray(r.data.cores) ? r.data.cores : []);
    }
  }, []);

  /** Single source: GET /v1/brain/overview (brain #1 + engines #2–4 +
   *  cores #5–54). If it has not landed yet, fall back to the separate
   *  engines/cores endpoints and assemble the same roster. */
  const loadOverview = useCallback(async () => {
    const r = await godGet<BrainOverview>("v1/brain/overview", true);
    setOverviewLive(r.live);
    if (r.live && r.data) {
      setOverview(r.data);
      if (r.data.engines) {
        setEngines(r.data.engines as unknown as BrainEngine[]);
        setEnginesLive(true);
      }
      if (r.data.cores) {
        setCores(r.data.cores as unknown as BrainCore[]);
        setCoresLive(true);
      }
    } else {
      await Promise.all([loadEngines(), loadCores()]);
    }
  }, [loadEngines, loadCores]);

  const loadTasks = useCallback(async () => {
    const r = await godGet<{ tasks: BrainTaskSummary[] }>("v1/brain/tasks", true);
    setTasksLive(r.live);
    if (r.live && r.data) setTasks(Array.isArray(r.data.tasks) ? r.data.tasks : []);
  }, []);

  useEffect(() => {
    loadOverview();
    loadTasks();
  }, [loadOverview, loadTasks]);

  // The unified roster, 1–54, always complete: backend rows merged onto
  // the canonical list, missing rows shown as "not reported", never dropped.
  const roster: RosterEntry[] = buildRoster(overview, engines, cores);
  const brainEntry = roster.find((r) => r.number === 1);
  const restOfRoster = roster.filter((r) => r.number !== 1);

  const loadDetail = useCallback(async (id: string) => {
    setDetailLoading(id);
    const r = await godGet<BrainTaskDetail>(`v1/brain/tasks/${encodeURIComponent(id)}`, true);
    setDetailLoading(null);
    if (r.live && r.data) {
      setDetails((d) => ({ ...d, [id]: r.data as BrainTaskDetail }));
      return r.data;
    }
    return null;
  }, []);

  // Live progress: poll the active task until it reaches a terminal state.
  useEffect(() => {
    if (!activeId) return;
    pollCount.current = 0;
    setPollNote(null);
    const tick = async () => {
      pollCount.current += 1;
      if (pollCount.current > MAX_POLLS) {
        setPollNote("Still running after ~6 minutes — polling stopped. The task keeps running server-side; check History below.");
        return;
      }
      const d = await loadDetail(activeId);
      if (d) {
        setActiveTask(d);
        if (!isTaskRunning(d.status)) {
          setActiveId(null);
          loadTasks();
        }
      }
    };
    void tick();
    const timer = setInterval(() => void tick(), POLL_MS);
    return () => clearInterval(timer);
  }, [activeId, loadDetail, loadTasks]);

  const selectedEngine = engine === "auto" ? null : engines?.find((e) => e.id === engine);
  const selectedNeedsSetup = kind === "code" && selectedEngine?.status === "needs_setup";

  async function submit() {
    setSubmitError(null);
    setNotice(null);
    if (!prompt.trim()) {
      setSubmitError("Describe what you want built first.");
      return;
    }
    if (selectedNeedsSetup && selectedEngine) {
      setSubmitError(
        `The ${engineLabel(selectedEngine.id)} engine needs setup — add ${keyDisplayName(selectedEngine.key_required)} in KeyForge before using it, or pick Auto / Template.`
      );
      return;
    }
    setSubmitting(true);
    // A pinned coding engine has its own build endpoint; everything else
    // (Auto, and the Research / Integration / Upgrade / agent / help kinds)
    // goes through POST /v1/brain/tasks with the kind field.
    const body = { prompt: prompt.trim(), scope };
    const r =
      kind === "code" && engine !== "auto"
        ? await godPost<BrainTaskCreated>(`v1/brain/engines/${encodeURIComponent(engine)}/build`, body, true)
        : await godPost<BrainTaskCreated>("v1/brain/tasks", { ...body, kind, engine: kind === "code" ? engine : "auto" }, true);
    setSubmitting(false);
    if (!r.live || !r.data?.id) {
      setSubmitError(r.error ?? "The build could not start — backend unreachable or the endpoint returned an error.");
      return;
    }
    setNotice(`Build started — task ${r.data.id}.`);
    setActiveId(r.data.id);
    setActiveTask({
      id: r.data.id,
      prompt: prompt.trim(),
      kind: r.data.kind ?? kind,
      engine: r.data.engine,
      status: r.data.status,
      verification: r.data.verification ?? "unverified",
      plan_id: r.data.plan_id ?? null,
      nexus_job_id: r.data.nexus_job_id ?? null,
      engine_runs: [],
      core_runs: [],
    });
    setPrompt("");
    loadTasks();
  }

  async function taskAction(id: string, action: "approve" | "cancel") {
    setActionBusy(`${action}:${id}`);
    setNotice(null);
    const r = await godPost<{ id: string; status: string }>(`v1/brain/tasks/${encodeURIComponent(id)}/${action}`, {}, true);
    setActionBusy(null);
    if (!r.live || !r.data) {
      setNotice(`"${action}" could not run — ${r.error ?? "backend unreachable"}.`);
      return;
    }
    setNotice(`Task ${r.data.id}: ${action} accepted — status is now ${r.data.status}.`);
    if (action === "cancel") setActiveId((cur) => (cur === id ? null : cur));
    loadTasks();
    loadDetail(id);
  }

  function toggleExpand(id: string) {
    if (expandedId === id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(id);
    if (!details[id]) void loadDetail(id);
  }

  const backendDown = overviewLive === false && enginesLive === false && tasksLive === false && coresLive === false;

  return (
    <div className="space-y-6">
      {/* Header — the wizard is the face of the Brain Core */}
      <div className="flex flex-wrap items-start gap-4">
        <Logo variant="lockup" size="lg" animated />
        <div className="min-w-0 flex-1">
          <h1 className="page-title">🧠 Brain Core</h1>
          <p className="page-sub">
            The brain of Magic of AI Multiverse — three coding engines and fifty cores working together as
            one entire brain, producing working code with agents and AI assistance through it.
            Owner-only, enforced server-side.
          </p>
          <p className="mt-2 text-xs text-slate-500">
            No engine may claim code &ldquo;works&rdquo; without a passing verification run. Free build
            only — no spending, no invented credentials.
          </p>
        </div>
      </div>

      {notice && <p className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-2.5 text-sm text-emerald-200">{notice}</p>}

      {backendDown && (
        <NotConnected
          endpoint="GET /v1/brain/engines"
          what="The Brain Core panel"
        />
      )}
      {enginesLive === false && !backendDown && (
        <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-sm text-amber-200">
          ⚠️ Brain Core backend unreachable{enginesError ? ` — ${enginesError}` : ""}. Engines and history below
          are not live data until the backend answers.
        </p>
      )}

      {/* THE BIG AI MOTHERBOARD — the board everything plugs into */}
      <section>
        <h2 className="text-lg font-bold text-white">AI Motherboard</h2>
        <div className="mt-3">
          <MotherboardSection roster={roster} live={overviewLive !== false || enginesLive !== false || coresLive !== false} />
        </div>
        {/* RESEARCH STREAM — feeds the motherboard; same section, one brain */}
        <div className="mt-4">
          <ResearchStreamSection />
        </div>
        {/* BRAIN LEARNING — memory banks; same section, one brain */}
        <div className="mt-4">
          <LearningSection />
        </div>
      </section>

      {/* ONE BIG AI BRAIN — the complete numbered roster */}
      <section>
        <h2 className="text-lg font-bold text-white">One big AI brain — all {roster.length} subsystems</h2>
        <p className="mt-1 text-sm text-slate-400">
          One entry point, one shared state, one verification rule. #1 is the Brain Core front
          door (above), #2–4 are the coding engines, #5–10 are the cores — including #7, the
          Upgrade Core — #11–15 are the detection cores, #16–20 are the Financial,
          Business, Promoting, Tax, and Paperwork + Documents cores, #21 is the Crypto Core,
          #22–30 are the free-intelligence cores: Speed, Long-Context, Cloud Models,
          OpenRouter, Voice, Vision, Image + Media, Search + Knowledge, and Automation +
          Offline, #31 is the Payment Core (Stripe-only checkout — honest stub until
          keys exist), and #32 is the Withdrawal Core (owner payouts, queued until approved
          and until payout credentials exist, never automatic), #33–47 are the
          creative/studio maker cores: Speech-to-Speech, AI Avatar Maker, Character Maker,
          3D Model Maker, Cartoon Maker, Voice Maker, App + Website Maker, TV Show + Movie
          Maker, Episode Maker, Audiobook Maker, Comic Audiobook Maker, Moving Picture Book
          Maker, Novel Builder, API Maker, and UI Maker, #48–50 are the newest maker cores:
          Companion Maker (AI companions with personality, memory, voice, appearance),
          Combiner (anything + anything into one working thing, verified end to end), and
          World Building (worlds with canon consistency checks, on the existing worlds
          backend), and #51 is the Security + Copyright Core (owner-only enforcement, audit
          logging, secret protection, rate limiting, intrusion flags, license headers,
          watermarking on generated artifacts, license enforcement, copy-attempt detection —
          with the honest limit stated plainly in its card below), #52 is the Social Media
          Core (your own social page inside the app — post, like, share, follow, comment —
          plus sharing to linked external platforms tracked through KeyForge; an unlinked
          platform says so and offers the link step, never a faked share), and #53 is the
          Publishing Core (one draft → review → publish pipeline for everything, with
          versioning and rollback — your own creation to your own in-app page publishes
          directly; anything going public outside the app, or published by agents on your
          behalf, needs your explicit approval first; every publish is logged and
          reversible where the platform allows), and #54 is the App Connector Core
          (discovers apps/services from the KeyForge catalog — 20+ integrations — and the
          connected-services list, proposes connections, and links them: auto-links where
          an authorized connection already exists, and for a new app prepares everything
          and takes the user through that app&apos;s own OAuth/consent in one tap — linking
          always goes through each app&apos;s own authorization, nothing is connected without
          consent, no credentials invented or bypassed; keeps links healthy by testing
          each linked app, reporting broken links, and re-linking expired tokens through
          the proper re-authorization flow) — all plugged into the AI
          Motherboard above. Every slot always renders;
          a subsystem the backend has not reported yet shows as &ldquo;Not reported&rdquo;, never as
          missing.
        </p>
        {overviewLive === false && enginesLive === false && coresLive === false ? (
          <p className="mt-3 text-sm text-amber-300">
            ⚠️ Subsystem data unavailable — backend not connected. The roster below is the
            documented list, not live status.
          </p>
        ) : null}

        {/* #1 — Brain Core front door */}
        {brainEntry && (
          <div className="mt-4">
            <Card className="!p-5 !border-fuchsia-400/40">
              <div className="flex flex-wrap items-start gap-4">
                <Logo variant="mark" size="lg" animated withWordmark={false} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="font-semibold text-white">
                      <span
                        aria-label={`Subsystem 1 of ${roster.length}`}
                        className="mr-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-fuchsia-500/20 text-sm font-bold text-fuchsia-200"
                      >
                        1
                      </span>
                      Brain Core — front door + router
                    </p>
                    <span className={`badge shrink-0 ${rosterStatusBadge(brainEntry.status)}`}>
                      {rosterStatusLabel(brainEntry.status)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-300">{brainEntry.method}</p>
                  <p className="mt-2 text-xs text-slate-400">
                    Last verification:{" "}
                    {brainEntry.last_verification ? (
                      <>
                        <span className="text-slate-200">{brainEntry.last_verification.result}</span>
                        {brainEntry.last_verification.at ? ` · ${fmtDate(brainEntry.last_verification.at)}` : ""}
                      </>
                    ) : (
                      "never verified"
                    )}
                    {!brainEntry.reported && (
                      <span className="text-amber-300"> — not reported by the backend yet.</span>
                    )}
                  </p>
                </div>
              </div>
            </Card>
          </div>
        )}

        {/* #2–56 — engines then cores, one unified list */}
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          {restOfRoster.map((entry) => (
            <SubsystemCard
              key={entry.id}
              number={entry.number}
              name={entry.name}
              method={entry.method}
              status={entry.status}
              keyRequired={entry.key_required}
              keyPresent={entry.key_present}
              lastVerification={entry.last_verification}
              reported={entry.reported}
              freeTier={entry.free_tier ?? null}
            />
          ))}
        </div>
      </section>

      {/* Security + Copyright — core #51, with the honest limit stated plainly */}
      <section>
        <h2 className="text-lg font-bold text-white">Security + Copyright</h2>
        <SecurityCopyrightSection />
      </section>

      {/* App Connector — core #54, with the linking bound stated plainly */}
      <section>
        <h2 className="text-lg font-bold text-white">App Connector</h2>
        <AppConnectorSection />
      </section>

      {/* What the brain can do — capability summary from live key data */}
      <section>
        <h2 className="text-lg font-bold text-white">What the brain can do</h2>
        <CapabilitySummary roster={roster} live={overviewLive !== false || enginesLive !== false || coresLive !== false} />
      </section>

      {/* 2-hour core update cycle + 24-hour app upgrade cycle */}
      <section>
        <h2 className="text-lg font-bold text-white">Self-update cycles</h2>
        <p className="mt-1 text-sm text-slate-400">
          Two cycles keep the brain and the app improving while the app is running: the 2-hour
          core update cycle below — the CORE updates and the CORES upgrade themselves (detect →
          propose → verify → apply-or-queue) — and the 24-hour app upgrade cycle, which turns
          verified self-upgrades from the cores into new/improved features and skills for the
          app itself. Each cycle gathers, runs evals + smoke tests, applies per the approval
          rules, and logs with rollback — and only ships if tests pass.
        </p>
        <p className="mt-2 text-sm font-medium text-amber-300">
          Both cycles run while the app is running. They can&apos;t run while the app is off.
        </p>
        <CyclesOverview />
        <SelfUpdateCycle />
        <AppUpgradeCycle />
      </section>

      {/* Paperwork + Documents — auto-sign toggle */}
      <section>
        <h2 className="text-lg font-bold text-white">Paperwork + Documents</h2>
        <PaperworkSettingsPanel />
      </section>

      {/* Withdrawals — Withdrawal Core (#32) */}
      <section>
        <h2 className="text-lg font-bold text-white">Withdrawals</h2>
        <WithdrawalSection />
      </section>

      {/* BUILD ME X */}
      <section>
        <h2 className="text-lg font-bold text-white">Build me X</h2>
        <Card className="mt-3">
          <label htmlFor="brain-prompt" className="text-sm font-medium text-slate-200">
            What should the Brain Core build?
          </label>
          <textarea
            id="brain-prompt"
            className="input mt-2 min-h-24 w-full"
            placeholder="e.g. Add a leaderboard page that ranks creators by weekly likes, with a server-side endpoint and tests…"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={3}
          />
          <div className="mt-4">
            <label htmlFor="brain-kind" className="text-sm font-medium text-slate-200">
              Kind
            </label>
            <select
              id="brain-kind"
              className="input mt-2 w-full min-h-[48px]"
              value={kind}
              onChange={(e) => setKind(e.target.value as TaskKind)}
            >
              {KIND_CHOICES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs text-slate-500">
              {KIND_CHOICES.find((c) => c.value === kind)?.hint}
            </p>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="brain-engine" className="text-sm font-medium text-slate-200">
                Engine
              </label>
              <select
                id="brain-engine"
                className="input mt-2 w-full min-h-[48px]"
                value={engine}
                disabled={kind !== "code"}
                onChange={(e) => setEngine(e.target.value as EngineChoice)}
              >
                {ENGINE_CHOICES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
              {kind !== "code" ? (
                <p className="mt-2 text-xs text-slate-500">
                  {kindLabel(kind)} tasks are routed by the matching core — no engine pinning.
                </p>
              ) : selectedNeedsSetup && selectedEngine ? (
                <p className="mt-2 text-xs text-amber-300">
                  ⚠️ {engineLabel(selectedEngine.id)} needs setup — add {keyDisplayName(selectedEngine.key_required)}{" "}
                  in <Link href="/owner/keyforge" className="underline">KeyForge</Link> before using it.
                </p>
              ) : null}
            </div>
            <fieldset>
              <legend className="text-sm font-medium text-slate-200">Scope</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {(
                  [
                    ["project", "My project"],
                    ["app", "The app itself"],
                  ] as [TaskScope, string][]
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={scope === value}
                    onClick={() => setScope(value)}
                    className={`min-h-[48px] rounded-lg border px-4 text-sm font-medium ${
                      scope === value
                        ? "border-fuchsia-400/50 bg-fuchsia-500/20 text-fuchsia-100"
                        : "border-white/15 bg-white/5 text-slate-300 hover:bg-white/10"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {scope === "app" && (
                <p className="mt-2 text-xs text-slate-500">
                  Builds against the app itself are staged as proposals and need your approval before
                  anything goes live.
                </p>
              )}
            </fieldset>
          </div>
          {submitError && (
            <p className="mt-3 rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm text-red-200">
              {submitError}
            </p>
          )}
          <button
            type="button"
            className="btn-primary mt-4 min-h-[48px]"
            disabled={submitting || backendDown}
            onClick={() => void submit()}
          >
            {submitting ? "Starting build…" : "✨ Start build"}
          </button>
          {backendDown && (
            <p className="mt-2 text-xs text-slate-500">Builds are disabled until the Brain Core backend answers.</p>
          )}
        </Card>
      </section>

      {/* Live progress */}
      {activeTask && (
        <section aria-live="polite">
          <h2 className="text-lg font-bold text-white">Live build</h2>
          <Card className="mt-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-white">
                  {activeTask.prompt}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  task {activeTask.id} · {kindLabel(activeTask.kind)} · engine {engineLabel(activeTask.engine)} · plan {activeTask.plan_id ?? "—"} ·
                  NEXUS job {activeTask.nexus_job_id ?? "—"}
                </p>
              </div>
              <span className={`badge shrink-0 ${taskStatusBadge(activeTask.status)}`}>{activeTask.status}</span>
            </div>
            <ol className="mt-4 flex flex-wrap items-center gap-2 text-sm">
              {progressSteps(activeTask).map((s, i) => (
                <li key={s.label} className="flex items-center gap-2">
                  {i > 0 && <span className="text-slate-600" aria-hidden="true">→</span>}
                  <span
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                      s.done
                        ? "bg-emerald-400/15 text-emerald-300"
                        : s.active
                          ? "bg-fuchsia-500/20 text-fuchsia-200"
                          : "bg-white/5 text-slate-400"
                    }`}
                  >
                    {s.done ? "✓ " : s.active ? "… " : ""}
                    {s.label}
                  </span>
                </li>
              ))}
              <li>
                <span className={`badge ${verificationBadge(activeTask.verification)}`}>
                  {verificationLabel(activeTask.verification)}
                </span>
              </li>
            </ol>
            {pollNote && <p className="mt-3 text-xs text-amber-300">{pollNote}</p>}
            <div className="mt-4">
              <TaskCoreExtras d={activeTask} />
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {(activeTask.status.toLowerCase().includes("approval") ||
                activeTask.status.toLowerCase() === "pending") && (
                <button
                  className="btn-primary btn-sm min-h-[48px]"
                  disabled={actionBusy !== null}
                  onClick={() => void taskAction(activeTask.id, "approve")}
                >
                  ✓ Approve
                </button>
              )}
              {isTaskRunning(activeTask.status) && (
                <button
                  className="btn-ghost btn-sm min-h-[48px]"
                  disabled={actionBusy !== null}
                  onClick={() => void taskAction(activeTask.id, "cancel")}
                >
                  ✕ Cancel build
                </button>
              )}
              <button
                className="btn-ghost btn-sm min-h-[48px]"
                onClick={() => {
                  setExpandedId(activeTask.id);
                  if (!details[activeTask.id]) void loadDetail(activeTask.id);
                }}
              >
                View detail ↓
              </button>
            </div>
          </Card>
        </section>
      )}

      {/* History */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-white">History</h2>
          <button
            type="button"
            className="btn-ghost btn-sm min-h-[48px]"
            onClick={() => {
              loadTasks();
              loadOverview();
            }}
          >
            ↻ Refresh
          </button>
        </div>
        {tasks === null ? (
          <p className="mt-2 text-sm text-slate-400">
            {tasksLive === false ? "History unavailable — backend not connected." : "Loading history…"}
          </p>
        ) : tasks.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">
            No Brain Core builds yet — use “Build me X” above to start one.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            {tasks.map((t) => {
              const expanded = expandedId === t.id;
              const d = details[t.id];
              return (
                <Card key={t.id} className="!p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <button
                      type="button"
                      className="min-w-0 flex-1 text-left"
                      aria-expanded={expanded}
                      onClick={() => toggleExpand(t.id)}
                    >
                      <p className="text-sm font-medium text-white">
                        {expanded ? "▾ " : "▸ "}
                        {t.prompt}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {t.created_at ? `${fmtDate(t.created_at)} · ` : ""}
                        {t.kind ? `${kindLabel(t.kind)} · ` : ""}engine {engineLabel(t.engine)} · task {t.id}
                      </p>
                    </button>
                    <span className="flex flex-wrap gap-1.5">
                      <span className={`badge ${taskStatusBadge(t.status)}`}>{t.status}</span>
                      <span className={`badge ${verificationBadge(t.verification)}`}>
                        {verificationLabel(t.verification)}
                      </span>
                    </span>
                  </div>

                  {expanded && (
                    <div className="mt-4 space-y-5 border-t divider pt-4">
                      {detailLoading === t.id && !d && <p className="text-sm text-slate-400">Loading detail…</p>}
                      {d && (
                        <>
                          <div>
                            <h3 className="text-sm font-semibold text-white">Plan</h3>
                            <div className="mt-2">
                              <PlanView plan={d.plan} />
                            </div>
                            {d.plan_id && <p className="mt-1 text-xs text-slate-500">plan {d.plan_id}</p>}
                          </div>

                          <div>
                            <h3 className="text-sm font-semibold text-white">NEXUS jobs</h3>
                            <div className="mt-2">
                              <JobsView jobs={d.jobs} nexusJobId={d.nexus_job_id} />
                            </div>
                          </div>

                          <div>
                            <h3 className="text-sm font-semibold text-white">Brain flow</h3>
                            <p className="mt-1 text-xs text-slate-500">
                              Chained core + engine runs in the order the task flowed through them
                              (e.g. Research → Generation → coding engine → Integration → Upgrade
                              proposal). Order is the backend&apos;s sequence field when present,
                              else run start time, else backend-reported order.
                            </p>
                            {(() => {
                              const flow = orderedFlow(d);
                              if (flow.length === 0) {
                                return <p className="mt-2 text-sm text-slate-400">No runs recorded yet.</p>;
                              }
                              return (
                                <ol className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                                  {flow.map((f) => (
                                    <li key={f.step} className="flex items-center gap-2">
                                      {f.step > 1 && <span className="text-slate-600" aria-hidden="true">→</span>}
                                      <span className="rounded-full bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200">
                                        {f.step}. {f.source === "core" ? coreLabel(f.run.engine) : engineLabel(f.run.engine)}
                                        {f.run.verification && (
                                          <span className={`badge ml-2 ${verificationBadge(f.run.verification)}`}>
                                            {verificationLabel(f.run.verification)}
                                          </span>
                                        )}
                                      </span>
                                    </li>
                                  ))}
                                </ol>
                              );
                            })()}
                          </div>

                          <div>
                            <h3 className="text-sm font-semibold text-white">Engine runs</h3>
                            <RunsView
                              runs={d.engine_runs}
                              emptyNote="No engine runs recorded yet."
                              labelFor={engineLabel}
                            />
                          </div>

                          <div>
                            <h3 className="text-sm font-semibold text-white">Core runs</h3>
                            <p className="mt-1 text-xs text-slate-500">
                              Research runs show the researched brief with sources; Integration runs
                              show coordination; Upgrade and Self-Improvement runs show the scan +
                              proposals they came from; Self-Healing runs show issues + repairs;
                              Generation runs show artifacts with provenance.
                            </p>
                            <RunsView
                              runs={d.core_runs}
                              emptyNote="No core runs recorded yet."
                              labelFor={(id) => coreLabel(id)}
                            />
                          </div>

                          {(d.scan_results || (d.proposals && d.proposals.length > 0)) && (
                            <div>
                              <h3 className="text-sm font-semibold text-white">Upgrade scan &amp; staged proposals</h3>
                              {d.scan_results?.summary && (
                                <p className="mt-2 text-sm text-slate-300">{d.scan_results.summary}</p>
                              )}
                              {d.scan_results?.findings && d.scan_results.findings.length > 0 && (
                                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">
                                  {d.scan_results.findings.map((f, i) => (
                                    <li key={i}>{f}</li>
                                  ))}
                                </ul>
                              )}
                              {(d.proposals ?? []).length > 0 && (
                                <ul className="mt-2 space-y-2">
                                  {(d.proposals ?? []).map((p, i) => (
                                    <li key={String(p.id ?? i)} className="rounded-lg bg-black/30 p-3 text-sm">
                                      <span className="font-medium text-white">{p.title ?? p.id ?? `Proposal ${i + 1}`}</span>
                                      {p.status && <span className={`badge ml-2 ${taskStatusBadge(p.status)}`}>{p.status}</span>}
                                      {p.test_gate && (
                                        <span className="ml-2 text-xs text-slate-400">test gate: {p.test_gate}</span>
                                      )}
                                      <p className="mt-1 text-xs text-slate-500">
                                        {p.applied === true
                                          ? "Applied — under the approval rules (pre-approval window or explicit approval)."
                                          : "Not applied — staged, awaiting owner approval."}
                                      </p>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          )}

                          {((d.issues && d.issues.length > 0) || (d.repairs && d.repairs.length > 0)) && (
                            <div>
                              <h3 className="text-sm font-semibold text-white">Detected issues &amp; repairs</h3>
                              <p className="mt-1 text-xs text-slate-500">
                                Self-Evolving + Self-Healing Core: High/Critical items are escalated
                                for your approval, never auto-applied.
                              </p>
                              {(d.issues ?? []).length > 0 && (
                                <ul className="mt-2 space-y-2">
                                  {(d.issues ?? []).map((issue, i) => (
                                    <li key={String(issue.id ?? i)} className="rounded-lg bg-black/30 p-3 text-sm">
                                      <span className="font-medium text-white">{issue.title}</span>
                                      {issue.severity && (
                                        <span className={`badge ml-2 ${
                                          issue.severity.toLowerCase() === "high" || issue.severity.toLowerCase() === "critical"
                                            ? "badge-red"
                                            : issue.severity.toLowerCase() === "medium"
                                              ? "badge-amber"
                                              : "badge-green"
                                        }`}>
                                          {issue.severity}
                                        </span>
                                      )}
                                      {issue.status && <span className={`badge ml-2 ${taskStatusBadge(issue.status)}`}>{issue.status}</span>}
                                      {issue.detail && <p className="mt-1 text-xs text-slate-400">{issue.detail}</p>}
                                    </li>
                                  ))}
                                </ul>
                              )}
                              {(d.repairs ?? []).length > 0 && (
                                <ul className="mt-2 space-y-2">
                                  {(d.repairs ?? []).map((rep, i) => (
                                    <li key={String(rep.id ?? i)} className="rounded-lg bg-black/30 p-3 text-sm">
                                      <span className="font-medium text-white">🛠 {rep.title}</span>
                                      {rep.status && <span className={`badge ml-2 ${taskStatusBadge(rep.status)}`}>{rep.status}</span>}
                                      {(rep.before || rep.after) && (
                                        <p className="mt-1 text-xs text-slate-400">
                                          {rep.before ? <>Before: <span className="text-slate-200">{rep.before}</span></> : null}
                                          {rep.before && rep.after ? " → " : ""}
                                          {rep.after ? <>After: <span className="text-emerald-300">{rep.after}</span></> : null}
                                        </p>
                                      )}
                                      {rep.detail && <p className="mt-1 text-xs text-slate-400">{rep.detail}</p>}
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          )}

                          {(d.findings && d.findings.length > 0) && (
                            <div>
                              <h3 className="text-sm font-semibold text-white">Detection findings</h3>
                              <p className="mt-1 text-xs text-slate-500">
                                Each finding carries its evidence — file, line, failing test, severity.
                              </p>
                              <ul className="mt-2 space-y-2">
                                {d.findings.map((f, i) => (
                                  <li key={String(f.id ?? i)} className="rounded-lg bg-black/30 p-3 text-sm">
                                    <span className="font-medium text-white">{f.title}</span>
                                    {f.severity && (
                                      <span className={`badge ml-2 ${
                                        f.severity.toLowerCase() === "high" || f.severity.toLowerCase() === "critical"
                                          ? "badge-red"
                                          : f.severity.toLowerCase() === "medium"
                                            ? "badge-amber"
                                            : "badge-green"
                                      }`}>
                                        {f.severity}
                                      </span>
                                    )}
                                    {f.status && <span className={`badge ml-2 ${taskStatusBadge(f.status)}`}>{f.status}</span>}
                                    {typeof f.evidence === "string" ? (
                                      <p className="mt-1 text-xs text-slate-400">Evidence: {f.evidence}</p>
                                    ) : f.evidence ? (
                                      <p className="mt-1 text-xs text-slate-400">
                                        Evidence:
                                        {f.evidence.file ? <> <span className="font-mono text-slate-200">{f.evidence.file}</span></> : null}
                                        {typeof f.evidence.line === "number" ? <>:{f.evidence.line}</> : null}
                                        {f.evidence.test ? <> · failing test: <span className="font-mono text-slate-200">{f.evidence.test}</span></> : null}
                                        {f.evidence.detail ? <> — {f.evidence.detail}</> : null}
                                      </p>
                                    ) : null}
                                    {f.detail && <p className="mt-1 text-xs text-slate-400">{f.detail}</p>}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {((d.events && d.events.length > 0) || (d.timings && d.timings.length > 0)) && (
                            <div>
                              <h3 className="text-sm font-semibold text-white">Progress events &amp; timings</h3>
                              <p className="mt-1 text-xs text-slate-500">
                                Honest timings: local paths are fast; provider paths depend on the
                                provider and the keys.
                              </p>
                              {(d.events ?? []).length > 0 && (
                                <ul className="mt-2 space-y-1 text-sm text-slate-300">
                                  {(d.events ?? []).map((ev, i) => (
                                    <li key={i}>
                                      {ev.at ? <span className="text-xs text-slate-500">{fmtDate(ev.at)} · </span> : null}
                                      {ev.label}
                                      {ev.detail ? <span className="text-slate-400"> — {ev.detail}</span> : null}
                                    </li>
                                  ))}
                                </ul>
                              )}
                              {(d.timings ?? []).length > 0 && (
                                <ul className="mt-2 space-y-1 text-sm text-slate-300">
                                  {(d.timings ?? []).map((tm, i) => (
                                    <li key={i} className="flex flex-wrap justify-between gap-2">
                                      <span>{tm.label}</span>
                                      <span className="font-mono text-xs text-slate-200">
                                        {fmtDuration(tm.duration_ms)}
                                        {tm.note ? <span className="text-slate-500"> · {tm.note}</span> : ""}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          )}

                          <TaskCoreExtras d={d} />

                          <div>
                            <h3 className="text-sm font-semibold text-white">Report</h3>
                            {d.report ? (
                              <div className="mt-2 space-y-2 text-sm text-slate-300">
                                {d.report.summary && <p>{d.report.summary}</p>}
                                {d.report.done && d.report.done.length > 0 && (
                                  <div>
                                    <p className="font-medium text-emerald-300">Done</p>
                                    <ul className="mt-1 list-disc pl-5">
                                      {d.report.done.map((x, i) => (
                                        <li key={i}>{x}</li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                                {d.report.missing && d.report.missing.length > 0 && (
                                  <div>
                                    <p className="font-medium text-amber-300">Still missing</p>
                                    <ul className="mt-1 list-disc pl-5">
                                      {d.report.missing.map((x, i) => (
                                        <li key={i}>{x}</li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <p className="mt-2 text-sm text-slate-400">No report yet — the task has not finished.</p>
                            )}
                          </div>

                          <div className="flex flex-wrap gap-2">
                            {(d.status.toLowerCase().includes("approval") || d.status.toLowerCase() === "pending") && (
                              <button
                                className="btn-primary btn-sm min-h-[48px]"
                                disabled={actionBusy !== null}
                                onClick={() => void taskAction(d.id, "approve")}
                              >
                                ✓ Approve
                              </button>
                            )}
                            {isTaskRunning(d.status) && (
                              <button
                                className="btn-ghost btn-sm min-h-[48px]"
                                disabled={actionBusy !== null}
                                onClick={() => void taskAction(d.id, "cancel")}
                              >
                                ✕ Cancel
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

/**
 * Compact Brain Core summary for the Owner Control Panel — engine
 * statuses at a glance + a link to the full panel. Shows an honest
 * "not connected" line when the backend does not answer.
 */
export function BrainCoreSummary() {
  const [roster, setRoster] = useState<RosterEntry[] | null>(null);
  const [live, setLive] = useState<boolean | null>(null);

  useEffect(() => {
    godGet<BrainOverview>("v1/brain/overview", true).then((o) => {
      if (o.live && o.data) {
        setLive(true);
        setRoster(buildRoster(o.data, null, null));
        return;
      }
      // Fallback: separate engines/cores endpoints, same roster.
      Promise.all([
        godGet<{ engines: BrainEngine[] }>("v1/brain/engines", true),
        godGet<{ cores: BrainCore[] }>("v1/brain/cores", true),
      ]).then(([e, c]) => {
        setLive(e.live || c.live);
        setRoster(
          buildRoster(
            null,
            e.live && e.data ? e.data.engines : null,
            c.live && c.data ? c.data.cores : null
          )
        );
      });
    });
  }, []);

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-white">🧠 Brain Core — one big AI brain</p>
          <p className="mt-1 text-sm text-slate-400">
            Seventy-two subsystems (Brain Core front door, 3 coding engines, 68 cores #5-72) working together
            as one brain — nothing is called &ldquo;working&rdquo; without a passing verification run.
          </p>
          {live === null ? (
            <p className="mt-2 text-xs text-slate-500">Checking Brain Core subsystems…</p>
          ) : live === false ? (
            <p className="mt-2 text-xs text-amber-300">
              Brain Core backend not connected — subsystems unavailable until the backend answers.
            </p>
          ) : (
            <p className="mt-2 flex flex-wrap gap-1.5">
              {(roster ?? []).map((r) => (
                <span key={r.id} className={`badge ${rosterStatusBadge(r.status)}`}>
                  {r.number}. {r.name}: {rosterStatusLabel(r.status)}
                </span>
              ))}
            </p>
          )}
        </div>
        <Link
          href="/owner/brain-core"
          className="btn-primary btn-sm min-h-[48px] shrink-0"
        >
          Open Brain Core →
        </Link>
      </div>
    </Card>
  );
}
