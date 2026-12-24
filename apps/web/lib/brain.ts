/**
 * Brain Core — types + display helpers for the /v1/brain/* contract.
 *
 * Contract (backend worker, Dec 8, 2026):
 *   GET  /v1/brain/overview                → { brain, engines, cores } (numbered 1–54)
 *   GET  /v1/brain/engines                → { engines: BrainEngine[] }
 *   GET  /v1/brain/cores                  → { cores: BrainCore[] } (fifty cores, ids 5–54,
 *                                              plus a `free_tier` field per core where it applies:
 *                                              { provider, limit, catch? })
 *   GET  /v1/brain/motherboard            → { plugged_in: 54, live, cores: [{id, number, name,
 *                                              status, provider, key_required, key_present,
 *                                              unlocks}], providers: [{name, status}],
 *                                              missing_keys: [{key, unlocks}],
 *                                              technologies: [{name, source, license}] }
 *                                              (the big AI Motherboard — the central substrate
 *                                              all 54 subsystems plug into: model gateway +
 *                                              smart routing, RAG + canon graph, memory, NEXUS
 *                                              jobs, KeyForge, cost ledger, rules engine, and
 *                                              the 2-hour cycle. Until it lands, the panel
 *                                              derives the same view from the overview data and
 *                                              labels the unreported parts "not reported" —
 *                                              never a faked plugged-in count.)
 *   POST /v1/brain/tasks                  → 201 BrainTaskCreated
 *                                              (kinds add "security_copyright" — core #51,
 *                                              "social_media" — core #52, "publishing" —
 *                                              core #53, "app_connector" — core #54; task
 *                                              detail extras add
 *                                              security_copyright →
 *                                              { access_log, audit, watermark: { applied, text },
 *                                                license, intrusion_flags },
 *                                              social_media →
 *                                              { post, likes, shares, platform_shares:
 *                                                [{ platform, status, linked }] },
 *                                              publishing_core →
 *                                              { stage, version, published_to,
 *                                                approval: { required, status },
 *                                                log: [{ at, what, where, by, copy }] },
 *                                              app_connector →
 *                                              { discovered: [{ app, status, detail }],
 *                                                proposed: [{ app, status, detail }],
 *                                                linked: [{ app, status, health, detail }],
 *                                                needs_authorization:
 *                                                  [{ app, status, detail }] })
 *   GET  /v1/brain/tasks                  → { tasks: BrainTaskSummary[] }
 *   GET  /v1/brain/tasks/{id}            → BrainTaskDetail
 *   POST /v1/brain/tasks/{id}/approve     → { id, status }
 *   POST /v1/brain/tasks/{id}/cancel      → { id, status }
 *   POST /v1/brain/engines/{engine}/build → 201 BrainTaskCreated
 *   POST /v1/brain/withdrawals           → { id, status: "queued" } (body { amount_cents, destination_type })
 *   GET  /v1/brain/withdrawals           → { withdrawals: BrainWithdrawal[] }
 *   POST /v1/brain/withdrawals/{id}/approve → executes only with payout credentials,
 *                                              else { status: "queued", reason: "no_payout_credentials" }
 *   GET  /v1/brain/paperwork/settings     → { auto_sign: bool }
 *   POST /v1/brain/paperwork/settings     → { auto_sign: bool } (body { auto_sign: bool })
 *   GET  /v1/brain/cycle                  → BrainCycle (2-hour core update cycle:
 *                                              core updates + core upgrades, detect → propose →
 *                                              verify → apply-or-queue)
 *   POST /v1/brain/cycle/run              → { cycle_id, status, started_at } (body { dry_run?: bool })
 *   GET  /v1/brain/cycle/app-upgrade      → BrainAppUpgradeCycle (24-hour app upgrade
 *                                              cycle: interval_hours: 24; last_run carries
 *                                              feature_upgrades + skill_upgrades + applied + queued)
 *   POST /v1/brain/cycle/app-upgrade/run  → { cycle_id, status, started_at } (body { dry_run?: bool })
 *   GET  /v1/brain/cycles                 → { cycles: [{ id: "core_update", interval_hours: 2,
 *                                              enabled, last_run, next_run_at },
 *                                              { id: "app_upgrade", interval_hours: 24,
 *                                              enabled, last_run, next_run_at }] } (combined view;
 *                                              the two cycle endpoints do not change shape)
 *   GET  /v1/brain/research-stream         → { entries: ResearchStreamEntry[] }
 *   POST /v1/brain/research-stream/run     → { run_id, status, started_at } (on-demand
 *                                              research pass — same Research Core + R&D agents
 *                                              pass the 2-hour cycle runs)
 *   GET  /v1/brain/research-stream/runs    → { runs: ResearchStreamRun[] }
 *   The research stream is a SCHEDULED feed (one research pass each
 *   2-hour cycle, plus on-demand runs) — not a literal second-by-second
 *   feed of the whole internet. New technology that passes evaluation
 *   is wired into the motherboard only through the normal proposal →
 *   test-gate → approval path — never silently, never without a test.
 * All owner-only (403 for non-owners); the web reaches them only
 * through the /api/backend proxy (godGet/godPost with viaProxy=true).
 *
 * Honesty rule: an engine is "available" only when the backend says
 * so; "needs_setup" means a key is missing and the UI must say which
 * key and where to add it (KeyForge) — never a fake success. No engine
 * may claim code "works" without a passing verification run.
 */

export type EngineStatus = "available" | "needs_setup" | "degraded";
export type EngineChoice = "auto" | "template" | "multiagent" | "tdd_repair";
export type TaskScope = "app" | "project";
export type VerificationLabel = "verified-green" | "unverified" | "failed-with-details" | "needs_setup";

/** Free-tier info for a core, as reported by GET /v1/brain/cores.
 *  `limit` is the provider's published limit as reported live — limits
 *  change, so the panel always labels them as live-checked, never
 *  permanent. `catch` names the honest catch (data use, server needed,
 *  daily cap) when one applies. */
export interface FreeTierInfo {
  provider: string;
  limit: string;
  catch?: string | null;
}

export interface BrainEngine {
  id: string;
  name: string;
  method: string;
  status: EngineStatus;
  key_required: string | null;
  key_present: boolean;
  last_verification: { result: string; at: string } | null;
  free_tier?: FreeTierInfo | null;
}

/** A Brain Core subsystem core — same shape as an engine (GET /v1/brain/cores). */
export type BrainCore = BrainEngine;

export type TaskKind = "code" | "research" | "integration" | "upgrade" | "self_improvement" | "self_healing" | "generation" | "key_detector" | "code_gap_detector" | "dependency_detector" | "performance_detector" | "security_health_detector" | "financial" | "business" | "promoting" | "tax" | "paperwork" | "crypto" | "agent" | "help" | "speed" | "long_context" | "local_models" | "openrouter" | "voice" | "vision" | "image_media" | "search_knowledge" | "automation_offline" | "payment" | "withdrawal" | "speech_to_speech" | "avatar_maker" | "character_maker" | "model_3d_maker" | "cartoon_maker" | "voice_maker" | "app_website_maker" | "tv_movie_maker" | "episode_maker" | "audiobook_maker" | "comic_audiobook_maker" | "moving_picture_book_maker" | "novel_builder" | "api_maker" | "ui_maker" | "companion_maker" | "combiner" | "world_building" | "security_copyright" | "social_media" | "publishing" | "app_connector";

/** Kind selector for "Build me X": code uses the three coding engines;
 *  research / integration / upgrade / self_improvement / self_healing /
 *  generation / the five detectors / financial / business / promoting /
 *  tax / paperwork / crypto / the nine free-intelligence cores
 *  (speed / long_context / local_models / openrouter / voice / vision /
 *  image_media / search_knowledge / automation_offline) / the fifteen
 *  maker cores (speech_to_speech / avatar_maker / character_maker /
 *  model_3d_maker / cartoon_maker / voice_maker / app_website_maker /
 *  tv_movie_maker / episode_maker / audiobook_maker /
 *  comic_audiobook_maker / moving_picture_book_maker / novel_builder /
 *  api_maker / ui_maker) / the three newest maker cores
 *  (companion_maker / combiner / world_building) / the Security +
 *  Copyright Core (security_copyright) / the Social Media Core
 *  (social_media) / the Publishing Core (publishing) / the App Connector
 *  Core (app_connector) route to the matching
 *  core. "agent" (build an agent via the Agent Factory) and
 *  "help" (ask the Brain Core) are sent as kind values "agent" / "help"
 *  — the backend routes them; if it rejects them it says so and the
 *  panel shows the verbatim error. */
export const KIND_CHOICES: { value: TaskKind; label: string; hint: string }[] = [
  { value: "code", label: "Code", hint: "Build code with the three coding engines." },
  { value: "research", label: "Research", hint: "Research first, then code from what was learned." },
  { value: "integration", label: "Integration", hint: "Wire features together; coordinate the other cores." },
  { value: "upgrade", label: "Upgrade", hint: "Scan for staleness and propose upgrades — staged, owner-approved." },
  { value: "self_improvement", label: "Self-Improvement", hint: "Improve prompts, routing, evals, and code via staged, test-gated proposals with rollback." },
  { value: "self_healing", label: "Self-Healing / Evolution", hint: "Detect breakage and degradation, diagnose, repair — or escalate High/Critical items for owner approval." },
  { value: "generation", label: "Generation", hint: "Generate anything — text, code, images, video, music, voice, stories, games, worlds — via the gateway." },
  { value: "key_detector", label: "Key Detector", hint: "Find which API keys/integrations are needed, missing, or unhealthy — detection/reporting only, never invents keys." },
  { value: "code_gap_detector", label: "Code Gap Detector", hint: "Find missing/broken/incomplete code, each finding filed with evidence." },
  { value: "dependency_detector", label: "Dependency Detector", hint: "Find outdated dependencies — what each update changes, what breaks, what is safe." },
  { value: "performance_detector", label: "Performance Detector", hint: "Find slow routes, jobs, and generation — with real measurements, not guesses." },
  { value: "security_health_detector", label: "Security + Health Detector", hint: "Find auth holes, leaking surfaces, secrets in logs, failing health checks — High/Critical need your explicit approval." },
  { value: "financial", label: "Financial", hint: "Revenue, ledger, costs, budgets, payouts, reconciliation, reports. Money never moves without your explicit approval — payouts are prepared and queued, never executed. No refunds: all sales are final." },
  { value: "business", label: "Business", hint: "Business services, customers, orders, fulfillment tracking. Payment is verified server-side before any fulfillment." },
  { value: "promoting", label: "Promoting", hint: "Promotion drafts, campaigns, calendar, social content, performance. Nothing goes public without your explicit approval — publishing is blocked until approved." },
  { value: "tax", label: "Tax", hint: "Tax summaries, estimates, deductions, documents, prepared filings. Everything is a PREPARED DRAFT, not a filed return — filing or paying needs your explicit approval." },
  { value: "paperwork", label: "Paperwork", hint: "Generate, fill, and sign routine paperwork automatically. Every signature is audit-logged with a full document copy. Anything authorizing a payment or money commitment goes to the approval queue instead — never auto-signed." },
  { value: "crypto", label: "Crypto", hint: "Paper trading and trading research (kill switch on, signals labeled research), cloud mining and pool scaffolding (honest — no real mining/payouts), price tracking (CoinGecko read-only), TOSHI tracking, investing research. Paper only — no live orders. Research, never financial advice." },
  { value: "speed", label: "Speed", hint: "Fastest free inference via Gemini Flash — reports real latency and remaining daily quota honestly. Free tier, no card; limits per project in AI Studio." },
  { value: "long_context", label: "Long-Context", hint: "Long-context work via Gemini Flash / Flash-Lite, up to 1M tokens. Catch: free-tier prompts may be used to improve Google products." },
  { value: "local_models", label: "Local Models", hint: "Free local open models via Ollama — no key, no limits, private. Says clearly when the Ollama server is not running." },
  { value: "openrouter", label: "OpenRouter", hint: "Free-model variety via OpenRouter :free models — 20/min, 50/day free. (1,000/day needs a $10 top-up — not spent.)" },
  { value: "voice", label: "Voice", hint: "Free voice, local-first: Kokoro TTS + faster-whisper STT + Edge TTS (free, no key) + Chatterbox cloning (MIT). Cloning needs consent." },
  { value: "vision", label: "Vision", hint: "Free vision: Gemini free-tier vision + Ollama local vision models." },
  { value: "image_media", label: "Image + Media", hint: "Free media: Pollinations (free, no key) + AI Horde (free, anonymous) images; animated motion renders in your browser on CPU (Canvas/WebM — no server video assembly is bundled); ccMixter / Openverse CC audio sources listed with licenses. Every artifact is labeled with its source and license." },
  { value: "search_knowledge", label: "Search + Knowledge", hint: "Free research: Tavily free credits + local search + local RAG / canon graph, with citations and staleness labels." },
  { value: "automation_offline", label: "Automation + Offline", hint: "Free non-AI intelligence, zero keys, no connection: rules, planning, calculators, converters, local RAG, offline PWA." },
  { value: "payment", label: "Payment", hint: "Subscription checkout ($5 Starter / $10 Creator / $20 Pro / $50 Studio / $70 Universe (all features) / $100 Multiverse (all features + most credits/lowest costs/highest caps), 7-day free trial with EVERYTHING (same as Universe $70)), billing, receipts, failed-payment retries, proration, cancellation. Stripe-only, credential-gated — until keys exist it is an honest stub: nothing is charged, no fake charge or receipt." },
  { value: "withdrawal", label: "Withdrawal", hint: "Withdraw earnings via the Stripe business account or business debit card. Every withdrawal is an explicit owner action for that withdrawal — never automatic; requests stay queued until approved AND until real payout credentials exist." },
  { value: "speech_to_speech", label: "Speech-to-Speech", hint: "Real-time voice conversation (STT → brain → TTS) over /ws/assistant. faster-whisper STT + Kokoro/Edge TTS free; ElevenLabs cloning is paid-only and key-gated." },
  { value: "avatar_maker", label: "AI Avatar Maker", hint: "Full avatars — face, body, skin, hair, outfits, shoes, colors, accessories, voice presets. Images via Pollinations (free, no key) where a model key is absent." },
  { value: "character_maker", label: "Character Maker", hint: "Characters with full sheets — 360° turnaround, expressions, phonemes, poses, costume, gear, palette, tech specs — plus the 14-effect library." },
  { value: "model_3d_maker", label: "3D Model Maker", hint: "Procedural Three.js models (zero keys) + fal.ai 3D (paid-only, key-gated). Exports are labeled by producer." },
  { value: "cartoon_maker", label: "Cartoon Maker", hint: "Script → storyboard → frames (Pollinations free) → animated Ken Burns motion rendered in your browser on CPU (Canvas/WebM) → voices via the Voice core." },
  { value: "voice_maker", label: "Voice Maker", hint: "Narration and character/cartoon voices — Kokoro TTS, Edge TTS (400+ voices, free), Chatterbox cloning (MIT, free). ElevenLabs cloning is paid-only and key-gated; cloning needs the voice-consent gate." },
  { value: "app_website_maker", label: "App + Website Maker", hint: "Full scaffolds — pages, API routes, DB models, auth, PWA — via Template Synthesis + Multi-Agent Pipeline, with the Phase 2 proof pipeline where it applies." },
  { value: "tv_movie_maker", label: "TV Show + Movie Maker", hint: "17-stage story pipeline — scenes, episodes, /tv surfaces." },
  { value: "episode_maker", label: "Episode Maker", hint: "Individual episodes — script, scenes, dialogue, audio, assembly — wired to the episodes/scenes tables." },
  { value: "audiobook_maker", label: "Audiobook Maker", hint: "Text → narration (Kokoro/Edge TTS free) → chapters → finished audio with timing." },
  { value: "comic_audiobook_maker", label: "Comic Audiobook Maker", hint: "Comic panels (Pollinations free) + narration + sound — a playable audio comic." },
  { value: "moving_picture_book_maker", label: "Moving Picture Book Maker", hint: "Illustrated pages with Ken Burns motion directions (render animated WebM in your browser on CPU) + narration + music." },
  { value: "novel_builder", label: "Novel Builder", hint: "Long-form writing on the Gemini free tier, grounded in RAG/canon/projects with citations, chapter + canon consistency checks." },
  { value: "api_maker", label: "API Maker", hint: "API routers, schemas, and docs from a plain-language spec, following the existing 287-path patterns. Tests are generated alongside and run before anything is called working." },
  { value: "ui_maker", label: "UI Maker", hint: "Pages, components, and layouts in the Galaxy theme (Grok design-ui skills), 48px touch targets, reduced-motion support." },
  { value: "companion_maker", label: "Companion Maker", hint: "AI companions — friends, assistants, characters to talk to — with personality, memory, voice, and appearance. User-scoped; cloned voice/likeness needs consent on file." },
  { value: "combiner", label: "Combiner", hint: "Combine anything with anything — character + voice, story + game, song + video, API + UI, world + companion — into one working thing, verified end to end. Reuses the Integration Core's conflict handling." },
  { value: "world_building", label: "World Building", hint: "Worlds — geography, factions, timelines, history, cultures, rules, canon — with canon consistency checks, built on the existing worlds backend." },
  { value: "security_copyright", label: "Security + Copyright", hint: "Protect the AI Core and the brain — owner-only enforcement, audit logging, secret protection, rate limiting, intrusion flags, license headers, watermarking on generated artifacts, license enforcement, copy-attempt detection. Honest limit: no system can make copying literally impossible — this locks everything down as far as software can." },
  { value: "social_media", label: "Social Media", hint: "Your own social page inside the app — post what you made, like, share, follow, comment — plus sharing to linked external platforms (Instagram, Facebook, Threads, TikTok, X, YouTube) via KeyForge. An unlinked platform says so clearly and offers the link step — a share is never faked." },
  { value: "publishing", label: "Publishing", hint: "One pipeline for everything — draft → review → publish, with versioning and rollback. Your own creation to your own in-app page publishes directly; anything going public outside the app, or published by agents on your behalf, needs your explicit approval first. Every publish is logged and reversible where the platform allows." },
  { value: "app_connector", label: "App Connector", hint: "Connect and link apps to Magic of AI Multiverse — discovers apps from the KeyForge catalog (20+ integrations) and your connected services, proposes connections, and links them. Already-authorized connections link automatically; a new app goes through that app's own OAuth/consent in one tap. Linking always goes through each app's own authorization — nothing is connected without consent, no credentials are ever invented or bypassed. Linked apps are health-checked; broken or expired links are reported and re-linked through the proper re-authorization flow." },
  { value: "agent", label: "Build agent", hint: "Build a new agent via the Agent Factory." },
  { value: "help", label: "Help", hint: "Ask the Brain Core for help or an explanation." },
];

export function kindLabel(kind: string | null | undefined): string {
  const hit = KIND_CHOICES.find((k) => k.value === kind);
  return hit ? hit.label : (kind ?? "Code");
}

export interface BrainTaskSummary {
  id: string;
  prompt: string;
  kind?: string | null;
  engine: string;
  status: string;
  verification: string;
  created_at?: string | null;
  plan_id?: string | null;
  nexus_job_id?: string | null;
}

export interface BrainTaskCreated {
  id: string;
  kind?: string | null;
  engine: string;
  status: string;
  plan_id?: string | null;
  nexus_job_id?: string | null;
  verification?: string | null;
}

export interface BrainTest {
  name: string;
  passed: boolean;
  detail?: string | null;
}

export interface BrainEngineRun {
  engine: string;
  method?: string | null;
  iterations?: number | null;
  tests: BrainTest[];
  verification?: string | null;
  artifacts?: { path: string; language?: string | null; verification?: string | null; provider?: string | null; model?: string | null; provenance?: string | null }[];
  /** Research Core runs may carry the researched brief + sources. */
  brief?: string | null;
  sources?: { title?: string | null; url?: string | null }[] | null;
}

export interface BrainTaskDetail extends BrainTaskSummary {
  plan?: Record<string, unknown> | null;
  jobs?: Record<string, unknown>[];
  engine_runs: BrainEngineRun[];
  /** Same shape as engine_runs (contract addition, migration 0011). */
  core_runs?: BrainEngineRun[];
  report?: { summary?: string | null; done?: string[]; missing?: string[] } | null;
  /** Upgrade Core / Self-Improvement Core tasks may carry scan results + staged proposals. */
  scan_results?: { summary?: string | null; findings?: string[] } | null;
  proposals?: { id?: string | null; title?: string | null; status?: string | null; test_gate?: string | null; applied?: boolean | null }[] | null;
  /** Self-Evolving + Self-Healing Core tasks may carry detected issues + repairs. */
  issues?: { id?: string | null; title: string; severity?: string | null; status?: string | null; detail?: string | null }[] | null;
  repairs?: { id?: string | null; title: string; status?: string | null; before?: string | null; after?: string | null; detail?: string | null }[] | null;
  /** Detection-core tasks carry findings with evidence, plus progress
   *  events and honest timings (local paths fast; provider paths depend
   *  on the provider/keys). */
  findings?: {
    id?: string | null;
    title: string;
    severity?: string | null;
    status?: string | null;
    evidence?: { file?: string | null; line?: number | null; test?: string | null; detail?: string | null } | string | null;
    detail?: string | null;
  }[] | null;
  events?: { at?: string | null; label: string; detail?: string | null }[] | null;
  timings?: { label: string; duration_ms?: number | null; note?: string | null }[] | null;
  /** Financial Core tasks: reconciled summary + payout request.
   *  HARD RULE: money never moves without explicit owner approval —
   *  a payout request's status is "queued", never executed. */
  financial?: {
    summary?: string | null;
    revenue?: string | number | null;
    costs?: string | number | null;
    balance?: string | number | null;
    payout_request?: { status?: string | null; amount?: string | number | null; to?: string | null; detail?: string | null } | null;
    detail?: string | null;
  } | null;
  /** Promoting Core tasks: publishing is blocked until the owner
   *  approves — status "blocked_pending_approval" until then. */
  publishing?: {
    status?: string | null;
    channel?: string | null;
    detail?: string | null;
  } | null;
  /** Tax Core tasks: everything is a prepared draft, not a filed
   *  return, until the owner approves. */
  tax?: {
    label?: string | null;
    summary?: string | null;
    estimate?: string | number | null;
    detail?: string | null;
  } | null;
  /** Paperwork + Documents Core tasks: signature status. Signed
   *  documents carry an audit-log entry id and a document reference
   *  (full copy in the audit log). Payment authorizations are never
   *  auto-signed — they come back signed: false, queued_for_approval
   *  with a reason. */
  signature?: {
    signed: boolean;
    audit_log_id?: string | null;
    document_ref?: string | null;
    queued_for_approval?: boolean | null;
    reason?: string | null;
    detail?: string | null;
  } | null;
  /** Crypto Core tasks. Paper only — no live orders by design.
   *  Prices are CoinGecko read-only with source; when unreachable the
   *  backend returns an honest error + note, never a fabricated quote.
   *  Paper trades are simulated with the kill-switch state shown.
   *  Pool/mining are honest scaffolding (registry + read-only stats,
   *  reward accounting structure — no real mining/payouts/pool).
   *  Investing research is labeled "research — not financial advice". */
  crypto?: {
    prices?: { symbol?: string | null; price?: string | number | null; source?: string | null; detail?: string | null }[] | Record<string, unknown> | null;
    error?: string | null;
    note?: string | null;
    paper_trade?: { status?: string | null; simulated?: boolean | null; kill_switch?: string | boolean | null; detail?: string | null } | null;
    pool?: { status?: string | null; detail?: string | null } | null;
    mining?: { status?: string | null; detail?: string | null } | null;
    toshi?: { price?: string | number | null; market_data?: string | null; liquidity?: string | null; holdings?: string | null; detail?: string | null } | null;
    research_label?: string | null;
    detail?: string | null;
  } | null;
  /** Speed Core (Gemini) tasks: real measured latency + remaining daily
   *  quota, honestly — never a fabricated number. */
  speed?: {
    latency_ms?: number | null;
    quota_remaining?: number | string | null;
    quota_limit?: number | string | null;
    quota_reset?: string | null;
    model?: string | null;
    detail?: string | null;
  } | null;
  /** Long-Context Core (Gemini) tasks: context used vs the model limit
   *  (up to 1M tokens) + which model ran. */
  long_context?: {
    context_tokens?: number | string | null;
    context_limit?: number | string | null;
    model?: string | null;
    detail?: string | null;
  } | null;
  /** Local Models Core (Ollama) tasks: whether the Ollama server is
   *  running and which local models were used. When the server is not
   *  running the backend says so plainly — never a fake model run. */
  local_models?: {
    cloud_status?: string | null;
    status?: string | null;
    provider?: string | null;
    model?: string | null;
    models?: string[] | null;
    detail?: string | null;
  } | null;
  /** OpenRouter Core tasks: which free (:free) models were used and
   *  free-tier usage. Free level is 50/day — 1,000/day needs a $10
   *  top-up that is never spent. */
  openrouter?: {
    free_models?: string[] | null;
    usage?: { requests_today?: number | string | null; daily_limit?: number | string | null; detail?: string | null } | null;
    detail?: string | null;
  } | null;
  /** Voice Core tasks: which voice path was used (Kokoro TTS /
   *  faster-whisper STT / Edge TTS / Chatterbox cloning) and whether
   *  cloning consent was on file. Cloning without consent never runs. */
  voice?: {
    path?: string | null;
    consent?: boolean | string | null;
    detail?: string | null;
  } | null;
  /** Vision Core tasks: the analysis result + which vision model ran
   *  (Gemini free-tier vision or an Ollama local vision model). */
  vision?: {
    analysis?: string | null;
    model?: string | null;
    detail?: string | null;
  } | null;
  /** Image + Media Core tasks: artifacts with their source + license
   *  (Pollinations free/no-key, AI Horde free/anonymous, browser
   *  CPU Canvas/WebM motion, ccMixter / Openverse CC audio). */
  image_media?: {
    artifacts?: { path?: string | null; url?: string | null; source?: string | null; license?: string | null; detail?: string | null }[] | null;
    detail?: string | null;
  } | null;
  /** Search + Knowledge Core tasks: citations with staleness labels
   *  (Tavily free credits + local search + local RAG / canon graph). */
  search_knowledge?: {
    citations?: { title?: string | null; url?: string | null; retrieved_at?: string | null; staleness?: string | null }[] | null;
    staleness?: string | null;
    detail?: string | null;
  } | null;
  /** Automation + Offline Core tasks: zero-key, no-connection results
   *  (rules, planning, calculators, converters, local RAG, offline PWA). */
  automation_offline?: {
    results?: string[] | null;
    zero_key?: boolean | null;
    detail?: string | null;
  } | null;
  /** Payment Core tasks: subscription checkout ($5 Starter / $10 Creator / $20 Pro / $50 Studio / $70 Universe (all features) / $100 Multiverse (all features + most credits/lowest costs/highest caps),
   *  7-day free trial with EVERYTHING (same as Universe $70)), billing,
   *  receipts, failed-payment retries, proration, cancellation.
   *  Stripe-only, credential-gated. Until keys exist the
   *  core is an HONEST STUB (`stub: true`): nothing is charged, no
   *  fake charge or receipt is ever shown — the panel says so. */
  payment?: {
    stub?: boolean | null;
    checkout?: { status?: string | null; plan?: string | null; amount_cents?: number | null; provider?: string | null; detail?: string | null } | null;
    trial?: { active?: boolean | null; days_remaining?: number | null; plan?: string | null; detail?: string | null } | null;
    billing?: { status?: string | null; detail?: string | null } | null;
    receipts?: { id?: string | null; amount_cents?: number | null; status?: string | null; detail?: string | null }[] | null;
    detail?: string | null;
  } | null;
  /** Withdrawal Core tasks: a withdrawal request the owner filed.
   *  HARD RULE: every withdrawal is an explicit owner action for THAT
   *  withdrawal — never automatic. A request's status is "queued"
   *  until approved AND until real payout credentials exist. */
  withdrawal?: {
    request?: { id?: string | null; amount_cents?: number | null; destination_type?: string | null; status?: string | null; detail?: string | null } | null;
    detail?: string | null;
  } | null;
  /** Speech-to-Speech Core (#33) tasks: real-time voice conversation
   *  (STT → brain → TTS) over /ws/assistant. STT is faster-whisper (local),
   *  TTS is Kokoro/Edge TTS free; ElevenLabs cloning is paid-only and
   *  key-gated. `channel` names the live channel (e.g. /ws/assistant). */
  speech_to_speech?: {
    stt?: string | null;
    tts?: string | null;
    path?: string | null;
    channel?: string | null;
    detail?: string | null;
  } | null;
  /** AI Avatar Maker Core (#34) tasks: the avatar built + its
   *  appearance (face, body, skin, hair, outfits, shoes, colors,
   *  accessories, voice preset). Images are Pollinations (free, no
   *  key) where a model key is absent — labeled as such. */
  avatar_maker?: {
    avatar?: string | null;
    appearance?: string | string[] | Record<string, unknown> | null;
    detail?: string | null;
  } | null;
  /** Character Maker Core (#35) tasks: the character + its full sheet
   *  (360° turnaround, expressions, phonemes, poses, costume, gear,
   *  palette, tech specs) + effects from the 14-effect library. */
  character_maker?: {
    character?: string | null;
    sheet?: string | Record<string, unknown> | null;
    effects?: string[] | null;
    detail?: string | null;
  } | null;
  /** 3D Model Maker Core (#36) tasks: the model + which producer made
   *  it (procedural Three.js, zero keys — or fal.ai 3D, paid-only,
   *  key-gated) + the export(s). Exports are labeled by producer. */
  model_3d_maker?: {
    model?: string | null;
    producer?: string | null;
    export?: string | string[] | null;
    exports?: string[] | null;
    export_format?: string | null;
    detail?: string | null;
  } | null;
  /** Cartoon Maker Core (#37) tasks: frames produced + the motion
   *  applied as browser CPU Canvas/WebM motion (no server assembly bundled), voices via the Voice core. Frames
   *  are Pollinations (free) — labeled with provenance. */
  cartoon_maker?: {
    frames?: number | string | string[] | null;
    motion?: string | null;
    detail?: string | null;
  } | null;
  /** Voice Maker Core (#38) tasks: the voice built + which path ran
   *  (Kokoro TTS / Edge TTS free / Chatterbox cloning MIT free /
   *  ElevenLabs cloning paid-only, key-gated) + cloning consent.
   *  Cloning without consent never runs. */
  voice_maker?: {
    voice?: string | null;
    path?: string | null;
    consent?: boolean | string | null;
    detail?: string | null;
  } | null;
  /** App + Website Maker Core (#39) tasks: the scaffold built (pages,
   *  API routes, DB models, auth, PWA) + the Phase 2 proof pipeline
   *  result where it applies. Nothing is called working without a
   *  passing verification run. */
  app_website_maker?: {
    scaffold?: string | null;
    proof_pipeline?: string | null;
    verification?: string | null;
    detail?: string | null;
  } | null;
  /** TV Show + Movie Maker Core (#40) tasks: the project + the
   *  17-stage story pipeline stages reached, scenes/episodes, /tv
   *  surfaces. */
  tv_movie_maker?: {
    project?: string | null;
    stages?: number | string | string[] | null;
    detail?: string | null;
  } | null;
  /** Episode Maker Core (#41) tasks: the episode + its scenes
   *  (script, dialogue, audio, assembly), wired to the
   *  episodes/scenes tables. */
  episode_maker?: {
    episode?: string | null;
    scenes?: number | string | string[] | null;
    detail?: string | null;
  } | null;
  /** Audiobook Maker Core (#42) tasks: chapters + the finished audio
   *  (narration via Kokoro/Edge TTS free) with timing. */
  audiobook_maker?: {
    chapters?: number | string | string[] | null;
    audio?: string | null;
    detail?: string | null;
  } | null;
  /** Comic Audiobook Maker Core (#43) tasks: panels (Pollinations
   *  free) + narration + sound — the playable audio comic. */
  comic_audiobook_maker?: {
    panels?: number | string | string[] | null;
    audio?: string | null;
    detail?: string | null;
  } | null;
  /** Moving Picture Book Maker Core (#44) tasks: illustrated pages +
   *  Ken Burns motion directions + narration + music; animated WebM renders in-browser on CPU. */
  moving_picture_book_maker?: {
    pages?: number | string | string[] | null;
    motion?: string | null;
    audio?: string | null;
    detail?: string | null;
  } | null;
  /** Novel Builder Core (#45) tasks: chapters + the canon consistency
   *  check + citations. Long-form writing on the Gemini free tier,
   *  grounded in RAG/canon/projects. */
  novel_builder?: {
    chapters?: number | string | string[] | null;
    canon_check?: string | boolean | null;
    citations?: { title?: string | null; url?: string | null }[] | null;
    detail?: string | null;
  } | null;
  /** API Maker Core (#46) tasks: the router built + the tests
   *  generated alongside it and run before anything is called
   *  working. Routers follow the existing 287-path patterns. */
  api_maker?: {
    router?: string | null;
    tests?: { name?: string | null; passed?: boolean | null; detail?: string | null }[] | string[] | number | null;
    detail?: string | null;
  } | null;
  /** UI Maker Core (#47) tasks: the page/component built + the theme
   *  (Galaxy theme, Grok design-ui skills). 48px touch targets,
   *  reduced-motion support. */
  ui_maker?: {
    page?: string | null;
    theme?: string | null;
    detail?: string | null;
  } | null;
  /** Companion Maker Core (#48) tasks: the companion built + its
   *  personality + voice + memory. User-scoped; consent rules apply
   *  to cloned voice/likeness — cloning without consent never runs. */
  companion_maker?: {
    companion?: string | null;
    personality?: string | Record<string, unknown> | null;
    voice?: string | null;
    memory?: string | Record<string, unknown> | null;
    consent?: boolean | string | null;
    detail?: string | null;
  } | null;
  /** Combiner Core (#49) tasks: the inputs combined + the combined
   *  thing + the end-to-end verification. Reuses the Integration Core's
   *  conflict handling when two inputs touch the same code. */
  combiner?: {
    inputs?: string[] | null;
    combined?: string | null;
    verified?: boolean | string | null;
    verification?: string | null;
    conflicts?: { detail?: string | null; resolved?: boolean | string | null }[] | string[] | null;
    detail?: string | null;
  } | null;
  /** World Building Core (#50) tasks: the world + its geography +
   *  factions + timeline + the canon consistency check. Built on the
   *  existing worlds backend. */
  world_building?: {
    world?: string | null;
    geography?: string | Record<string, unknown> | null;
    factions?: string[] | Record<string, unknown> | null;
    timeline?: string | string[] | Record<string, unknown> | null;
    canon_check?: string | boolean | null;
    detail?: string | null;
  } | null;
  /** Security + Copyright Core (#51) tasks: access/audit log entries,
   *  watermark applied + text, license info, intrusion flags.
   *  HONEST LIMIT, stated plainly in the panel: no system can make
   *  copying literally impossible — anyone who already holds the files
   *  can copy them. The core locks everything down as far as software
   *  can: owner-only access, every access/export logged, every
   *  generated artifact watermarked and licensed, detectable copy
   *  attempts flagged. Never claim unbreakable protection. */
  security_copyright?: {
    access_log?: { at?: string | null; actor?: string | null; action?: string | null; resource?: string | null; detail?: string | null }[] | string[] | null;
    audit?: { id?: string | null; at?: string | null; actor?: string | null; action?: string | null; detail?: string | null }[] | string[] | null;
    watermark?: { applied?: boolean | null; text?: string | null; detail?: string | null } | null;
    license?: string | { name?: string | null; text?: string | null; detail?: string | null } | null;
    intrusion_flags?: { id?: string | null; at?: string | null; kind?: string | null; severity?: string | null; detail?: string | null }[] | string[] | null;
    detail?: string | null;
  } | null;
  /** Social Media Core (#52) tasks: the post + likes + shares +
   *  per-platform shares. `linked` says whether the platform is
   *  linked via KeyForge — an unlinked platform is never shown as
   *  shared; the panel says so and offers the link step. Absent
   *  fields render nothing, never a fake value. */
  social_media?: {
    post?: { id?: string | null; title?: string | null; content?: string | null; url?: string | null; detail?: string | null } | string | null;
    likes?: number | null;
    shares?: number | null;
    platform_shares?: { platform?: string | null; status?: string | null; linked?: boolean | null; detail?: string | null }[] | null;
    detail?: string | null;
  } | null;
  /** Publishing Core (#53) tasks: the pipeline stage + version +
   *  where it was published to + approval + the publish log.
   *  PUBLISHING BOUND, stated in the panel wherever publishing is
   *  shown: a user publishing their OWN creation to their OWN in-app
   *  page is direct; anything going public outside the app, or
   *  published by agents on someone's behalf, goes through the
   *  approval queue and needs explicit approval first. Nothing goes
   *  public outside the app without explicit approval. Every publish
   *  is logged (what, where, when, by whom, with a copy) and is
   *  reversible where the platform allows.
   *  NOTE: the field is `publishing_core`, not `publishing` — the
   *  `publishing` field is already the Promoting Core's
   *  { status, channel, detail }. */
  publishing_core?: {
    stage?: string | null;
    version?: string | number | null;
    published_to?: string | string[] | null;
    approval?: { required?: boolean | null; status?: string | null; detail?: string | null } | null;
    log?: { at?: string | null; what?: string | null; where?: string | null; by?: string | null; copy?: string | null; detail?: string | null }[] | string[] | null;
    detail?: string | null;
  } | null;
  /** App Connector Core (#54) tasks: the apps discovered from the
   *  KeyForge catalog (20+ integrations) and the connected-services
   *  list + the connections proposed + the apps linked + the apps
   *  that still need authorization. LINKING BOUND, stated in the panel
   *  wherever App Connector work is shown: linking always goes through
   *  each app's own authorization — nothing is connected without that
   *  account's own consent flow. "Automatic" means discovery,
   *  preparation, and one-tap linking, not bypassing security: the
   *  core never bypasses an app's authorization, never invents
   *  credentials, never connects an account without consent. Already-
   *  authorized connections auto-link; a new app is prepared and the
   *  user is taken through that app's own OAuth/consent in one tap.
   *  Linked apps are health-checked: a broken link is reported, and
   *  an expired token is re-linked through the proper re-authorization
   *  flow. Absent lists render nothing, never a fake value. */
  app_connector?: {
    discovered?: AppConnectorApp[] | string[] | null;
    proposed?: AppConnectorApp[] | string[] | null;
    linked?: AppConnectorApp[] | string[] | null;
    needs_authorization?: AppConnectorApp[] | string[] | null;
    detail?: string | null;
  } | null;
}

/** One app in an App Connector Core (#54) task result — discovered,
 *  proposed, linked, or needing authorization. `app` is the app /
 *  service name as the backend reports it (`name` tolerated as an
 *  alias); `status` is the link state as reported (e.g. "linked",
 *  "proposed", "needs_authorization", "expired", "broken"); `health`
 *  is the link health check result for linked apps; `url` is the
 *  app's own authorization URL for the one-tap consent step when the
 *  backend supplies one — never a fabricated link. */
export interface AppConnectorApp {
  app?: string | null;
  name?: string | null;
  status?: string | null;
  health?: string | null;
  url?: string | null;
  detail?: string | null;
}

/** Paperwork + Documents Core auto-sign setting
 *  (GET/POST /v1/brain/paperwork/settings). On by default; routine
 *  paperwork only — payment authorizations always need owner approval. */
export interface PaperworkSettings {
  auto_sign: boolean;
}

/** Withdrawal Core (core #32) — payout destination types. */
export type WithdrawalDestinationType = "stripe_business" | "debit_card";

/** One withdrawal request (GET /v1/brain/withdrawals). Status is
 *  "queued" until the owner approves it AND real payout credentials
 *  exist — manual withdrawals are never automatic, never executed
 *  without both. (The Mon/Fri auto-payout schedule the owner first
 *  asked for Dec 10, 2026 was reversed by him the same evening and
 *  fully removed — there is no scheduled route anymore.)
 *  Debit card: approval executes a real Stripe Instant Payout; the lifecycle is
 *  queued → approved → submitted → paid | failed, with the Stripe
 *  payout id, fee and failure reason recorded (last 4 only — never a
 *  full card number). */
export interface BrainWithdrawal {
  id: string;
  amount_cents: number;
  destination_type: WithdrawalDestinationType | string;
  destination_label?: string | null;
  /** Which route moved (or would move) this money:
   *  "instant_payout_manual" or "stripe_business_settlement"
   *  (daily settlement into the Stripe business account; the
   *  business debit card spends from it). */
  route?: string | null;
  method?: string | null;
  status: string;
  stripe_payout_id?: string | null;
  fee_cents?: number | null;
  failure_reason?: string | null;
  created_at?: string | null;
  approved_at?: string | null;
  completed_at?: string | null;
  reason?: string | null;
}

/** One debit card on file in Stripe (GET /v1/brain/withdrawals/debit-card).
 *  Brand + last 4 only — a full card number is never stored or returned. */
export interface DebitCardOnFile {
  id: string;
  brand?: string | null;
  last4?: string | null;
  instant_eligible: boolean;
  status?: string | null;
}

/** Debit-card withdrawal readiness (GET /v1/brain/withdrawals/debit-card).
 *  `blockers` is empty only when a payout can actually execute. */
export interface DebitCardStatus {
  stripe_configured: boolean;
  mode: "live" | "test" | "unconfigured" | string;
  local_available_cents: number;
  local_available?: string | null;
  stripe_available_cents?: number | null;
  stripe_instant_available_cents?: number | null;
  payouts_enabled?: boolean | null;
  cards: DebitCardOnFile[];
  blockers: string[];
  fee_note?: string | null;
  eligibility_note?: string | null;
  stripe_error?: string | null;
  setup?: {
    add_card_url?: string | null;
    add_card_steps?: string | null;
    live_keys_note?: string | null;
  } | null;
}

export interface BrainWithdrawalCreated {
  id: string;
  status: string;
  reason?: string | null;
}

export interface BrainWithdrawalList {
  withdrawals: BrainWithdrawal[];
}

/** 2-hour core update cycle (GET /v1/brain/cycle, POST /v1/brain/cycle/run).
 *  Every 2 hours while the app is running: updates on the CORE and
 *  upgrades on the CORES — detect → propose → verify → apply-or-queue. */
export interface BrainCycleRun {
  id?: string | null;
  cycle_id?: string | null;
  status?: string | null;
  started_at?: string | null;
  finished_at?: string | null;
  findings?: number | null;
  proposals?: number | null;
  applied?: number | null;
  queued?: number | null;
  summary?: string | null;
}

export interface BrainCycle {
  enabled: boolean;
  interval_hours: number;
  last_run?: BrainCycleRun | null;
  next_run_at?: string | null;
  runs?: BrainCycleRun[];
}

/** One feature or skill upgrade produced by the 24-hour app upgrade
 *  cycle. `title`/`name` is the upgrade as the backend reports it
 *  (a new/improved feature capability or a skill-library entry —
 *  prompt, tool, routine, capability); `kind` says which ("feature" |
 *  "skill" or the backend's own label); `status` is the upgrade state
 *  as reported (e.g. "applied", "queued", "failed"); `detail` is the
 *  backend's note. A plain string is tolerated — the panel renders
 *  the string as the title. */
export interface BrainAppUpgrade {
  id?: string | null;
  title?: string | null;
  name?: string | null;
  kind?: string | null;
  status?: string | null;
  detail?: string | null;
}

/** One run of the 24-hour app upgrade cycle. `feature_upgrades` /
 *  `skill_upgrades` are the upgrades the run produced — each an
 *  object or a plain string, or a count when the backend reports only
 *  a number. `applied` / `queued` are counts; `status` is the run
 *  state as reported. Only ships if tests pass — the run reports its
 *  eval + smoke-test gate through `status`/`summary`/`detail`. */
export interface BrainAppUpgradeCycleRun {
  id?: string | null;
  cycle_id?: string | null;
  status?: string | null;
  started_at?: string | null;
  finished_at?: string | null;
  feature_upgrades?: (BrainAppUpgrade | string)[] | number | null;
  skill_upgrades?: (BrainAppUpgrade | string)[] | number | null;
  applied?: number | null;
  queued?: number | null;
  summary?: string | null;
  detail?: string | null;
}

/** 24-hour app upgrade cycle (GET /v1/brain/cycle/app-upgrade,
 *  POST /v1/brain/cycle/app-upgrade/run). Every 24 hours while the app
 *  is running, verified self-upgrades from the cores are turned into
 *  new/improved features and skills for the app itself — FEATURE
 *  upgrades (new/improved app capabilities) and SKILL upgrades
 *  (new/improved entries in the brain's skill library — prompts,
 *  tools, routines, capabilities). Each cycle: gather → evals + smoke
 *  tests → apply per approval rules → log with rollback. Only ships
 *  if tests pass. Approval rules apply (pre-approval window to Mar 7,
 *  2027 with hard bounds; after the window the gate returns). */
export interface BrainAppUpgradeCycle {
  enabled: boolean;
  interval_hours: number;
  last_run?: BrainAppUpgradeCycleRun | null;
  next_run_at?: string | null;
  runs?: BrainAppUpgradeCycleRun[];
}

/** Combined cycles view (GET /v1/brain/cycles): the 2-hour core update
 *  cycle (`id: "core_update"`, interval_hours: 2) and the 24-hour app
 *  upgrade cycle (`id: "app_upgrade"`, interval_hours: 24).
 *  `last_run` is the cycle's last run in that cycle's own shape. */
export interface BrainCyclesListItem {
  id: string;
  interval_hours: number;
  enabled: boolean;
  last_run?: BrainCycleRun | BrainAppUpgradeCycleRun | null;
  next_run_at?: string | null;
}

export interface BrainCyclesList {
  cycles: BrainCyclesListItem[];
}

/* ---------- streaming research feed (GET /v1/brain/research-stream) ---------- */

/** Status of one researched technology in the stream: "wired_in" means
 *  it passed evaluation and was wired into the motherboard through the
 *  proposal → test-gate → approval path; "queued" means it is waiting
 *  in that path (proposal staged, not yet applied); "not_applicable"
 *  means it was evaluated and does not belong in the brain (wrong fit,
 *  superseded, paid-only with no free path, license problem, or
 *  otherwise rejected — the entry stays visible so the decision is
 *  auditable, never silently dropped). */
export type ResearchStreamStatus = "wired_in" | "queued" | "not_applicable";

/** One researched technology in the stream, as reported by
 *  GET /v1/brain/research-stream. `title` is the finding's headline;
 *  `technology` names the tech (model, tool, library, technique,
 *  benchmark); `source` names where it was found and `source_url` is
 *  the link to it (shown only when the backend supplies one — never
 *  fabricated); `found_at` is when the Research Core + R&D agents
 *  found it; `summary` says what it does and why it matters to the
 *  brain; `free_tier` names the free tier when one applies. */
export interface ResearchStreamEntry {
  id: string;
  title: string;
  technology: string;
  source: string;
  source_url?: string | null;
  found_at?: string | null;
  summary: string;
  status: ResearchStreamStatus;
  free_tier?: string | null;
}

export interface ResearchStreamList {
  entries: ResearchStreamEntry[];
}

/** Result of POST /v1/brain/research-stream/run — the on-demand
 *  research pass the owner triggers from the panel. */
export interface ResearchStreamRunCreated {
  run_id: string;
  status: string;
  started_at?: string | null;
}

/** One research pass (scheduled 2-hour cycle pass or on-demand run),
 *  as reported by GET /v1/brain/research-stream/runs. `entries_found`
 *  is how many findings the pass produced; `finished_at` is null while
 *  the pass is still running. */
export interface ResearchStreamRun {
  run_id: string;
  started_at?: string | null;
  finished_at?: string | null;
  entries_found?: number | null;
  status: string;
}

export interface ResearchStreamRunList {
  runs: ResearchStreamRun[];
}

/** Brain Learning — memory banks (migration 0012). One learned
 *  capability in the expiry-insurance registry: what the brain learned
 *  from a provider, when, and whether the distilled form works offline
 *  (`learned_locally`) or still needs the live provider
 *  (`needs_provider`). `provider_live` is null until the first expiry
 *  check runs. */
export interface BrainLearningCapability {
  id: string;
  slug: string;
  name: string;
  source_provider: string;
  source_detail?: string | null;
  summary: string;
  fallback_status: "learned_locally" | "needs_provider";
  provider_live?: boolean | null;
  last_provider_check_at?: string | null;
  version: number;
  learned_at?: string | null;
  last_verified_at?: string | null;
  provenance?: Record<string, unknown>;
}

export interface BrainLearningList {
  capabilities: BrainLearningCapability[];
}

/** Growth view for the owner panel: counts per bank, what was learned
 *  lately, and how many consolidations have run. */
export interface BrainLearningGrowth {
  knowledge: { total: number; active: number };
  skills: { total: number; active: number };
  experience: { total: number };
  capabilities: { total: number; learned_locally: number };
  consolidations: number;
  learned_last_7_days: number;
  recent: { bank: string; title: string; source: string; date?: string | null }[];
}

export interface BrainLearningEvent {
  id: string;
  capability_id?: string | null;
  bank?: string | null;
  kind: string;
  source?: string | null;
  detail?: Record<string, unknown>;
  created_at?: string | null;
}

export interface BrainLearningEventList {
  events: BrainLearningEvent[];
}

export function learningFallbackBadge(status: string): string {
  return status === "learned_locally" ? "badge-green" : "badge-amber";
}

export function researchStreamStatusBadge(status: ResearchStreamStatus | string): string {
  switch (status) {
    case "wired_in":
      return "badge-green";
    case "queued":
      return "badge-amber";
    case "not_applicable":
      return "";
    default:
      return "";
  }
}

export function researchStreamStatusLabel(status: ResearchStreamStatus | string): string {
  switch (status) {
    case "wired_in":
      return "Wired in";
    case "queued":
      return "Queued";
    case "not_applicable":
      return "Not applicable";
    default:
      return status;
  }
}

/** The three engines, in contract order. The backend supplies name/method;
 *  these are fallbacks for display when a row is sparse. */
export const ENGINE_META: Record<string, { label: string; blurb: string }> = {
  template: {
    label: "Template / Scaffold Synthesis",
    blurb: "Deterministic scaffold synthesis — zero-key, no model call needed. Builds from templates and the existing codebase.",
  },
  multiagent: {
    label: "Multi-Agent Coding Pipeline",
    blurb: "Planner → writer → critic → editor → finalize through the model gateway. Needs a model key (Gemini free tier first).",
  },
  tdd_repair: {
    label: "Test-Driven Self-Repair",
    blurb: "Generate → test → diagnose → patch → re-test until green. Nothing is called “working” without a passing verification run.",
  },
};

export const ENGINE_CHOICES: { value: EngineChoice; label: string }[] = [
  { value: "auto", label: "Auto — pick the best engine" },
  { value: "template", label: "Template / Scaffold Synthesis" },
  { value: "multiagent", label: "Multi-Agent Coding Pipeline" },
  { value: "tdd_repair", label: "Test-Driven Self-Repair" },
];

/** The fifty cores (migration 0011) — same status/key/verification model as engines. */
export const CORE_META: Record<string, { label: string; blurb: string }> = {
  research: {
    label: "Research Core",
    blurb: "Researches first, then codes from what it learned — web research, codebase research via RAG, library/API research via KeyForge. Each task shows its researched brief with sources + the verified code built from it.",
  },
  integration: {
    label: "Integration Core",
    blurb: "The conductor — wires the app's features together and coordinates the other cores, routing work between engines and cores and resolving conflicts when two cores touch the same code. Cross-core tasks show coordination and ownership in the job log.",
  },
  upgrade: {
    label: "Upgrade Core",
    blurb: "Keeps the app current — scans for outdated dependencies, stale prompts, weak evals, underperforming sections; proposes upgrades through the staged-proposal + owner-approval path. A proposal is never shown as applied unless actually applied under the approval rules.",
  },
  self_improvement: {
    label: "Self-Improvement Core",
    blurb: "Continuously improves itself, the other cores, and the app — better prompts, routing, evals, code — via staged, test-gated proposals with rollback. Shows its staged proposals and their gate results.",
  },
  self_evolving_healing: {
    label: "Self-Evolving + Self-Healing Core",
    blurb: "Watches for failing jobs, broken routes, stale data, degraded evals; diagnoses and repairs — or honestly escalates High/Critical items for owner approval. Shows detected issues, repairs applied, and before/after improvement measurements.",
  },
  universal_generation: {
    label: "Universal Generation Core",
    blurb: "The generation face of the whole brain — text, code, images, video, music, voice, stories, episodes, games, characters, worlds — routed through the gateway. Shows generated artifacts with provenance and honest key-gating: a missing-key capability says so and offers the next setup step, never a fake artifact.",
  },
  key_detector: {
    label: "Key Detector",
    blurb: "Finds which API keys/integrations are needed, missing, or unhealthy (via KeyForge); reports what each key unlocks and where the owner adds it. Detection/reporting only — it never invents a key.",
  },
  code_gap_detector: {
    label: "Code Gap Detector",
    blurb: "Finds missing/broken/incomplete code — dead routes, stubs, failing tests, empty handlers, blueprint promises not delivered — each finding filed with evidence.",
  },
  dependency_detector: {
    label: "Dependency Detector",
    blurb: "Finds outdated dependencies, libraries, and frameworks — what each update changes, what breaks, what is safe.",
  },
  performance_detector: {
    label: "Performance Detector",
    blurb: "Finds slow routes, jobs, and generation — with real measurements, not guesses.",
  },
  security_health_detector: {
    label: "Security + Health Detector",
    blurb: "Finds auth holes, owner-only surfaces leaking, secrets in logs/responses, and failing health checks, with severity. High/Critical items need explicit owner approval.",
  },
  financial: {
    label: "Financial Core",
    blurb: "Revenue, ledger, costs, budgets, payouts, reconciliation, financial Q&A, reports. Money never moves without your explicit owner approval — payout requests are prepared and queued, never executed. No refunds: all sales are final.",
  },
  business: {
    label: "Business Core",
    blurb: "Business services, customers, orders, fulfillment tracking. Payment is verified server-side before any fulfillment.",
  },
  promoting: {
    label: "Promoting Core",
    blurb: "Promotion drafts, campaigns, calendar, social content, performance. Nothing goes public without your explicit owner approval — publishing is blocked until approved.",
  },
  tax: {
    label: "Tax Core",
    blurb: "Tax summaries, estimates, deductions, documents, prepared filings. Everything is labeled PREPARED DRAFT, not a filed return, until you approve; filing or paying needs your explicit approval.",
  },
  paperwork_documents: {
    label: "Paperwork + Documents Core",
    blurb: "Generates, fills, and signs routine paperwork automatically. Every signature has a full audit-log entry (what, when, which core, complete copy of the signed document). It never auto-signs anything authorizing a payment or money commitment — those go to the approval queue instead. Auto-sign can be switched off from this panel.",
  },
  crypto: {
    label: "Crypto Core",
    blurb: "Paper trading and trading research (kill switch on by default, trade journal, signals labeled research), cloud mining scaffolding (honest — no real mining or payouts), crypto pool scaffolding (registry, read-only stats, reward accounting structure), price tracking (CoinGecko read-only — honest empty quotes when unreachable, never fabricated), TOSHI token tracking (price, market data, liquidity read-only; paper trading in TOSHI; portfolio tracking for TOSHI holdings), and investing research (market analysis, token research, signals, portfolio suggestions — labeled RESEARCH, never financial advice, never a profit guarantee). Paper only — no live orders by design.",
  },
  speed: {
    label: "Speed Core",
    blurb: "Fastest free inference — Gemini free tier (Flash), no card. Reports real latency and remaining daily quota honestly.",
  },
  long_context: {
    label: "Long-Context Core",
    blurb: "Long-context work via Gemini Flash / Flash-Lite, up to 1M-token context. Honest catch: free-tier prompts may be used to improve Google products.",
  },
  local_models: {
    label: "Local Models Core",
    blurb: "Free local open models via Ollama — no key, no limits, private. Says clearly when the Ollama server is not running, never a fake model run.",
  },
  openrouter: {
    label: "OpenRouter Core",
    blurb: "Free-model variety via OpenRouter :free models — 20 req/min, 50/day free. 1,000/day needs a $10 top-up that is never spent; the free level is 50/day.",
  },
  voice: {
    label: "Voice Core",
    blurb: "Free voice, local-first: Kokoro TTS + faster-whisper STT + Edge TTS (free, no key) + Chatterbox cloning (MIT). Cloning needs consent on file.",
  },
  vision: {
    label: "Vision Core",
    blurb: "Free vision: Gemini free-tier vision + Ollama local vision models.",
  },
  image_media: {
    label: "Image + Media Core",
    blurb: "Free media: Pollinations (free, no key) + AI Horde (free, anonymous) images; animated motion renders in your browser on CPU (Canvas/WebM — no server video assembly is bundled); ccMixter / Openverse CC audio sources listed with licenses. Every artifact is labeled with its source and license.",
  },
  search_knowledge: {
    label: "Search + Knowledge Core",
    blurb: "Free research: Tavily free credits + local search + local RAG / canon graph, with citations and staleness labels.",
  },
  automation_offline: {
    label: "Automation + Offline Core",
    blurb: "Free non-AI intelligence, zero keys, no connection: rules, planning, calculators, converters, local RAG, offline PWA — works even with no internet.",
  },
  payment: {
    label: "Payment Core",
    blurb: "Subscription checkout ($5 Starter / $10 Creator / $20 Pro / $50 Studio / $70 Universe (all features) / $100 Multiverse (all features + most credits/lowest costs/highest caps), 7-day free trial with EVERYTHING (same as Universe $70)), billing, receipts, failed-payment retries, proration, cancellation. Stripe-only, credential-gated — until keys exist it is an honest stub: nothing is charged, no fake charge or receipt is ever shown.",
  },
  withdrawal: {
    label: "Withdrawal Core",
    blurb: "The owner withdraws earnings via the Stripe business account or business debit card. Every withdrawal is an explicit owner action for that withdrawal — never automatic; requests stay queued until approved AND until real payout credentials exist. Full audit log; payout methods are owner-only, never exposed.",
  },
  speech_to_speech: {
    label: "Speech-to-Speech Core",
    blurb: "Real-time voice conversation (STT → brain → TTS) over /ws/assistant. faster-whisper STT + Kokoro/Edge TTS voice. ElevenLabs cloning is paid-only and key-gated.",
  },
  avatar_maker: {
    label: "AI Avatar Maker Core",
    blurb: "Full avatars — face, body, skin, hair, outfits, shoes, colors, accessories, voice presets. Images via Pollinations (free, no key) where a model key is absent, labeled with provenance.",
  },
  character_maker: {
    label: "Character Maker Core",
    blurb: "Characters with full sheets — 360° turnaround, expressions, phonemes, poses, costume, gear, palette, tech specs — plus the 14-effect library (fire, ice, lightning, nature, shadow, gold, water, earth, cosmic, and more).",
  },
  model_3d_maker: {
    label: "3D Model Maker Core",
    blurb: "Procedural Three.js models (zero keys) + fal.ai 3D (paid-only, key-gated). Every export is labeled by its producer.",
  },
  cartoon_maker: {
    label: "Cartoon Maker Core",
    blurb: "Script → storyboard → frames (Pollinations free) → animated Ken Burns motion rendered in your browser on CPU (Canvas/WebM) → voices via the Voice core.",
  },
  voice_maker: {
    label: "Voice Maker Core",
    blurb: "Narration and character/cartoon voices — Kokoro TTS, Edge TTS (400+ voices, free), Chatterbox cloning (MIT, free). ElevenLabs cloning is paid-only and key-gated; cloning needs the voice-consent gate.",
  },
  app_website_maker: {
    label: "App + Website Maker Core",
    blurb: "Full scaffolds — pages, API routes, DB models, auth, PWA — via Template Synthesis + Multi-Agent Pipeline engines, with the Phase 2 proof pipeline where it applies. Nothing is called working without a passing verification run.",
  },
  tv_movie_maker: {
    label: "TV Show + Movie Maker Core",
    blurb: "17-stage story pipeline — scenes, episodes, /tv surfaces.",
  },
  episode_maker: {
    label: "Episode Maker Core",
    blurb: "Individual episodes — script, scenes, dialogue, audio, assembly — wired to the episodes/scenes tables.",
  },
  audiobook_maker: {
    label: "Audiobook Maker Core",
    blurb: "Text → narration (Kokoro/Edge TTS free) → chapters → finished audio with timing.",
  },
  comic_audiobook_maker: {
    label: "Comic Audiobook Maker Core",
    blurb: "Comic panels (Pollinations free) + narration + sound — a playable audio comic.",
  },
  moving_picture_book_maker: {
    label: "Moving Picture Book Maker Core",
    blurb: "Illustrated pages with Ken Burns motion directions (render animated WebM in your browser on CPU) + narration + music.",
  },
  novel_builder: {
    label: "Novel Builder Core",
    blurb: "Long-form writing on the Gemini free tier, grounded in RAG/canon/projects with citations, chapter + canon consistency checks.",
  },
  api_maker: {
    label: "API Maker Core",
    blurb: "API routers, schemas, and docs from a plain-language spec, following the existing 287-path patterns. Tests are generated alongside and run before anything is called working.",
  },
  ui_maker: {
    label: "UI Maker Core",
    blurb: "Pages, components, and layouts in the Galaxy theme (Grok design-ui skills), 48px touch targets, reduced-motion support.",
  },
  companion_maker: {
    label: "Companion Maker Core",
    blurb: "Builds AI companions — friends, assistants, characters to talk to — with personality, memory, voice, and appearance. User-scoped; consent rules apply to cloned voice/likeness — cloning without consent never runs.",
  },
  combiner: {
    label: "Combiner Core",
    blurb: "Combines anything with anything — character + voice, story + game, song + video, API + UI, world + companion — into one working thing, verified end to end. Reuses the Integration Core's conflict handling when two inputs touch the same code.",
  },
  world_building: {
    label: "World Building Core",
    blurb: "Builds worlds — geography, factions, timelines, history, cultures, rules, canon — with canon consistency checks, built on the existing worlds backend (worlds, stories, episodes, scenes).",
  },
  security_copyright: {
    label: "Security + Copyright Core",
    blurb: "Protects the AI Core and the brain so no one can copy them — owner-only enforcement everywhere, audit logging of every access and change, secret protection, rate limiting, intrusion flags, health monitoring, license headers and notices, watermarking on generated artifacts (images, audio, video, documents) identifying them as Magic of AI Multiverse outputs, license terms enforcement, and detection/logging of unauthorized copying attempts (bulk exports, unusual downloads). Honest limit, stated plainly: no system can make copying literally impossible — anyone who already holds the files can copy them. What this core does is lock everything down as far as software can: only the owner reaches the code, the brain, and the controls; everything generated is watermarked and licensed; every access and export is logged; detectable attempts are flagged. It never claims unbreakable protection.",
  },
  social_media: {
    label: "Social Media Core",
    blurb: "Your own social page inside the app — post what you made, like, share, follow, and comment, built on the existing social feed — plus sharing to linked external platforms (Instagram, Facebook, Threads, TikTok, X, YouTube) tracked through KeyForge. An unlinked platform says so clearly and offers the link step — a share to a platform that is not linked is never faked.",
  },
  publishing: {
    label: "Publishing Core",
    blurb: "One pipeline for everything — stories, episodes, videos, movies, comics, audiobooks, picture books, novels, songs, characters, avatars, games, apps, websites, APIs: draft → review → publish, with versioning and rollback. Publishing bound, stated plainly wherever publishing is shown: your own creation to your own in-app page publishes directly; anything going public outside the app, or published by agents on your behalf, goes through the approval queue and needs your explicit approval first. Nothing goes public outside the app without explicit approval. Every publish is logged — what, where, when, by whom, with a copy — and is reversible where the platform allows.",
  },
  app_connector: {
    label: "App Connector Core",
    blurb: "Automatically connects and links apps to Magic of AI Multiverse — discovers apps and services from the KeyForge catalog (20+ integrations) and the connected-services list, proposes connections, and links them. Auto-links where an authorized connection already exists; for a new app it prepares everything and takes the user through that app's own OAuth/consent in one tap. Linking bound, stated plainly wherever App Connector work is shown: linking always goes through each app's own authorization — nothing is connected without that account's own consent flow. The core never bypasses an app's authorization, never invents credentials, never connects an account without consent. Keeps links healthy: tests each linked app, reports broken links, and re-links expired tokens through the proper re-authorization flow.",
  },
};

/** Documented free tiers for cores 22–30 (docs/INTELLIGENCE-SOURCES.md,
 *  researched Dec 8, 2026). These are the FALLBACK values the panel shows
 *  only until the backend reports live `free_tier` data for a core — live
 *  values always win, and every limit is labeled as live-checked because
 *  free-tier limits change. */
export const FREE_TIER_META: Record<string, FreeTierInfo> = {
  speed: { provider: "Gemini free tier (Flash)", limit: "Fast · no card · limits per project in AI Studio" },
  long_context: { provider: "Gemini free tier (Flash / Flash-Lite)", limit: "Up to 1M-token context · per-model quotas per project", catch: "Free-tier prompts may be used to improve Google products." },
  local_models: { provider: "Ollama (local)", limit: "No key · no limits · private", catch: "Needs a running Ollama server on the machine." },
  openrouter: { provider: "OpenRouter :free models", limit: "20 req/min · 50/day free", catch: "1,000/day needs a $10 top-up — not spent; free level is 50/day." },
  voice: { provider: "Kokoro TTS + faster-whisper + Edge TTS + Chatterbox", limit: "Free, local-first · Edge TTS no key · Chatterbox MIT", catch: "Cloning needs consent on file." },
  vision: { provider: "Gemini free-tier vision + Ollama local vision", limit: "Gemini free-tier quotas · Ollama no key", catch: "Gemini free-tier prompts may be used to improve Google products." },
  image_media: { provider: "Pollinations + AI Horde + browser CPU Canvas/WebM", limit: "Pollinations free, no key · AI Horde free, anonymous", catch: "Every artifact labeled with source + license." },
  search_knowledge: { provider: "Tavily free credits + local RAG", limit: "Tavily 1,000 free credits/mo · local search unlimited", catch: "Tavily credits reset monthly; local search needs the local index." },
  automation_offline: { provider: "Zero-key, no connection", limit: "No provider · no limits · works offline", catch: "Non-AI only — no model calls." },
};

/** Core ids for the nine free-intelligence cores (#22–30), in roster order. */
export const FREE_INTELLIGENCE_CORE_IDS = [
  "speed",
  "long_context",
  "local_models",
  "openrouter",
  "voice",
  "vision",
  "image_media",
  "search_knowledge",
  "automation_offline",
] as const;

export function coreLabel(id: string): string {
  return CORE_META[id]?.label ?? id;
}

export function coreBlurb(id: string, method?: string | null): string {
  if (method) return method;
  return CORE_META[id]?.blurb ?? "";
}

/* ---------- one brain: the complete numbered roster (1–54) ---------- */

export interface BrainOverviewItem {
  id: string;
  number?: number | null;
  name: string;
  method: string;
  status: EngineStatus;
  key_required: string | null;
  key_present: boolean;
  last_verification: { result: string; at: string } | null;
  free_tier?: FreeTierInfo | null;
}

export interface BrainOverview {
  brain: BrainOverviewItem;
  engines: BrainOverviewItem[];
  cores: BrainOverviewItem[];
}

/** The complete numbered roster, 1–54, in canonical order. The panel
 *  merges live backend data onto this roster so no subsystem can ever
 *  silently disappear from the UI — a missing backend row renders as
 *  "not reported", never as absent. #7 is the Upgrade Core; #11–15 are
 *  the detection cores; #16–20 are Financial, Business, Promoting, Tax,
 *  and Paperwork + Documents; #21 is the Crypto Core; #22–30 are the
 *  free-intelligence cores: Speed (Gemini), Long-Context (Gemini),
 *  Local Models (Ollama), OpenRouter, Voice, Vision, Image + Media,
 *  Search + Knowledge, and Automation + Offline; #31 is the Payment
 *  Core (Stripe-only checkout, honest stub until keys exist) and
 *  #32 is the Withdrawal Core (owner payouts, queued until approved
 *  and until payout credentials exist, never automatic); #33–47 are the
 *  creative/studio maker cores: Speech-to-Speech, AI Avatar Maker,
 *  Character Maker, 3D Model Maker, Cartoon Maker, Voice Maker, App +
 *  Website Maker, TV Show + Movie Maker, Episode Maker, Audiobook
 *  Maker, Comic Audiobook Maker, Moving Picture Book Maker, Novel
 *  Builder, API Maker, and UI Maker; #48–50 are the newest maker cores:
 *  Companion Maker (AI companions with personality, memory, voice,
 *  appearance), Combiner (anything + anything into one working thing,
 *  verified end to end), and World Building (worlds with canon
 *  consistency checks, on the existing worlds backend); #51 is the
 *  Security + Copyright Core (owner-only enforcement, audit logging,
 *  secret protection, rate limiting, intrusion flags, license headers,
 *  watermarking on generated artifacts, license enforcement, copy-
 *  attempt detection — with the honest limit stated plainly: no system
 *  can make copying literally impossible; the core locks everything
 *  down as far as software can); #52 is the Social Media Core (the
 *  user's own social page inside the app — post, like, share, follow,
 *  comment — plus sharing to linked external platforms tracked through
 *  KeyForge; unlinked platforms say so and offer the link step, never
 *  a faked share); #53 is the Publishing Core (one draft → review →
 *  publish pipeline for everything, with versioning and rollback —
 *  own creation to your own in-app page is direct; anything going
 *  public outside the app, or published by agents on your behalf,
 *  needs explicit approval first; every publish is logged and
 *  reversible where the platform allows); #54 is the App Connector
 *  Core (discovers apps/services from the KeyForge catalog — 20+
 *  integrations — and the connected-services list, proposes
 *  connections, and links them: auto-links where an authorized
 *  connection already exists, and for a new app prepares everything
 *  and takes the user through that app's own OAuth/consent in one
 *  tap — linking always goes through each app's own authorization,
 *  nothing is connected without consent, no credentials invented or
 *  bypassed; keeps links healthy by testing each linked app, reporting
 *  broken links, and re-linking expired tokens through the proper
 *  re-authorization flow). */
export const BRAIN_ROSTER: { id: string; number: number; kind: "brain" | "engine" | "core"; label: string; blurb: string }[] = [
  { id: "brain", number: 1, kind: "brain", label: "Brain Core", blurb: "Front door + router — one entry point, one shared state, one verification rule for the whole brain." },
  { id: "template", number: 2, kind: "engine", label: "Template / Scaffold Synthesis Engine", blurb: ENGINE_META.template.blurb },
  { id: "multiagent", number: 3, kind: "engine", label: "Multi-Agent Coding Pipeline Engine", blurb: ENGINE_META.multiagent.blurb },
  { id: "tdd_repair", number: 4, kind: "engine", label: "Test-Driven Self-Repair Loop Engine", blurb: ENGINE_META.tdd_repair.blurb },
  { id: "research", number: 5, kind: "core", label: "Research Core", blurb: CORE_META.research.blurb },
  { id: "integration", number: 6, kind: "core", label: "Integration Core", blurb: CORE_META.integration.blurb },
  { id: "upgrade", number: 7, kind: "core", label: "Upgrade Core", blurb: CORE_META.upgrade.blurb },
  { id: "self_improvement", number: 8, kind: "core", label: "Self-Improvement Core", blurb: CORE_META.self_improvement.blurb },
  { id: "self_evolving_healing", number: 9, kind: "core", label: "Self-Evolving + Self-Healing Core", blurb: CORE_META.self_evolving_healing.blurb },
  { id: "universal_generation", number: 10, kind: "core", label: "Universal Generation Core", blurb: CORE_META.universal_generation.blurb },
  { id: "key_detector", number: 11, kind: "core", label: "Key Detector", blurb: CORE_META.key_detector.blurb },
  { id: "code_gap_detector", number: 12, kind: "core", label: "Code Gap Detector", blurb: CORE_META.code_gap_detector.blurb },
  { id: "dependency_detector", number: 13, kind: "core", label: "Dependency Detector", blurb: CORE_META.dependency_detector.blurb },
  { id: "performance_detector", number: 14, kind: "core", label: "Performance Detector", blurb: CORE_META.performance_detector.blurb },
  { id: "security_health_detector", number: 15, kind: "core", label: "Security + Health Detector", blurb: CORE_META.security_health_detector.blurb },
  { id: "financial", number: 16, kind: "core", label: "Financial Core", blurb: CORE_META.financial.blurb },
  { id: "business", number: 17, kind: "core", label: "Business Core", blurb: CORE_META.business.blurb },
  { id: "promoting", number: 18, kind: "core", label: "Promoting Core", blurb: CORE_META.promoting.blurb },
  { id: "tax", number: 19, kind: "core", label: "Tax Core", blurb: CORE_META.tax.blurb },
  { id: "paperwork_documents", number: 20, kind: "core", label: "Paperwork + Documents Core", blurb: CORE_META.paperwork_documents.blurb },
  { id: "crypto", number: 21, kind: "core", label: "Crypto Core", blurb: CORE_META.crypto.blurb },
  { id: "speed", number: 22, kind: "core", label: "Speed Core", blurb: CORE_META.speed.blurb },
  { id: "long_context", number: 23, kind: "core", label: "Long-Context Core", blurb: CORE_META.long_context.blurb },
  { id: "local_models", number: 24, kind: "core", label: "Local Models Core", blurb: CORE_META.local_models.blurb },
  { id: "openrouter", number: 25, kind: "core", label: "OpenRouter Core", blurb: CORE_META.openrouter.blurb },
  { id: "voice", number: 26, kind: "core", label: "Voice Core", blurb: CORE_META.voice.blurb },
  { id: "vision", number: 27, kind: "core", label: "Vision Core", blurb: CORE_META.vision.blurb },
  { id: "image_media", number: 28, kind: "core", label: "Image + Media Core", blurb: CORE_META.image_media.blurb },
  { id: "search_knowledge", number: 29, kind: "core", label: "Search + Knowledge Core", blurb: CORE_META.search_knowledge.blurb },
  { id: "automation_offline", number: 30, kind: "core", label: "Automation + Offline Core", blurb: CORE_META.automation_offline.blurb },
  { id: "payment", number: 31, kind: "core", label: "Payment Core", blurb: CORE_META.payment.blurb },
  { id: "withdrawal", number: 32, kind: "core", label: "Withdrawal Core", blurb: CORE_META.withdrawal.blurb },
  { id: "speech_to_speech", number: 33, kind: "core", label: "Speech-to-Speech Core", blurb: CORE_META.speech_to_speech.blurb },
  { id: "avatar_maker", number: 34, kind: "core", label: "AI Avatar Maker Core", blurb: CORE_META.avatar_maker.blurb },
  { id: "character_maker", number: 35, kind: "core", label: "Character Maker Core", blurb: CORE_META.character_maker.blurb },
  { id: "model_3d_maker", number: 36, kind: "core", label: "3D Model Maker Core", blurb: CORE_META.model_3d_maker.blurb },
  { id: "cartoon_maker", number: 37, kind: "core", label: "Cartoon Maker Core", blurb: CORE_META.cartoon_maker.blurb },
  { id: "voice_maker", number: 38, kind: "core", label: "Voice Maker Core", blurb: CORE_META.voice_maker.blurb },
  { id: "app_website_maker", number: 39, kind: "core", label: "App + Website Maker Core", blurb: CORE_META.app_website_maker.blurb },
  { id: "tv_movie_maker", number: 40, kind: "core", label: "TV Show + Movie Maker Core", blurb: CORE_META.tv_movie_maker.blurb },
  { id: "episode_maker", number: 41, kind: "core", label: "Episode Maker Core", blurb: CORE_META.episode_maker.blurb },
  { id: "audiobook_maker", number: 42, kind: "core", label: "Audiobook Maker Core", blurb: CORE_META.audiobook_maker.blurb },
  { id: "comic_audiobook_maker", number: 43, kind: "core", label: "Comic Audiobook Maker Core", blurb: CORE_META.comic_audiobook_maker.blurb },
  { id: "moving_picture_book_maker", number: 44, kind: "core", label: "Moving Picture Book Maker Core", blurb: CORE_META.moving_picture_book_maker.blurb },
  { id: "novel_builder", number: 45, kind: "core", label: "Novel Builder Core", blurb: CORE_META.novel_builder.blurb },
  { id: "api_maker", number: 46, kind: "core", label: "API Maker Core", blurb: CORE_META.api_maker.blurb },
  { id: "ui_maker", number: 47, kind: "core", label: "UI Maker Core", blurb: CORE_META.ui_maker.blurb },
  { id: "companion_maker", number: 48, kind: "core", label: "Companion Maker Core", blurb: CORE_META.companion_maker.blurb },
  { id: "combiner", number: 49, kind: "core", label: "Combiner Core", blurb: CORE_META.combiner.blurb },
  { id: "world_building", number: 50, kind: "core", label: "World Building Core", blurb: CORE_META.world_building.blurb },
  { id: "security_copyright", number: 51, kind: "core", label: "Security + Copyright Core", blurb: CORE_META.security_copyright.blurb },
  { id: "social_media", number: 52, kind: "core", label: "Social Media Core", blurb: CORE_META.social_media.blurb },
  { id: "publishing", number: 53, kind: "core", label: "Publishing Core", blurb: CORE_META.publishing.blurb },
  { id: "app_connector", number: 54, kind: "core", label: "App Connector Core", blurb: CORE_META.app_connector.blurb },
];

export interface RosterEntry {
  number: number;
  kind: "brain" | "engine" | "core";
  id: string;
  name: string;
  method: string;
  status: EngineStatus | "not_reported";
  key_required: string | null;
  key_present: boolean;
  last_verification: { result: string; at: string } | null;
  reported: boolean;
  /** Live free-tier info from the backend (GET /v1/brain/cores), when
   *  the backend reports it. Null means "not reported live" — the panel
   *  falls back to the documented FREE_TIER_META and says so. */
  free_tier?: FreeTierInfo | null;
}

/** Merge live backend data (overview first, engines/cores as fallback)
 *  onto the canonical roster. Every slot 1–54 always renders. */
export function buildRoster(
  overview: BrainOverview | null,
  engines: BrainEngine[] | null,
  cores: BrainCore[] | null
): RosterEntry[] {
  const byId = new Map<string, BrainOverviewItem>();
  if (overview) {
    if (overview.brain) byId.set(overview.brain.id, overview.brain);
    (overview.engines ?? []).forEach((e) => byId.set(e.id, e));
    (overview.cores ?? []).forEach((c) => byId.set(c.id, c));
  }
  (engines ?? []).forEach((e) => {
    if (!byId.has(e.id)) byId.set(e.id, e as BrainOverviewItem);
  });
  (cores ?? []).forEach((c) => {
    if (!byId.has(c.id)) byId.set(c.id, c as BrainOverviewItem);
  });
  return BRAIN_ROSTER.map((slot) => {
    const hit = byId.get(slot.id);
    if (!hit) {
      return {
        number: slot.number, kind: slot.kind, id: slot.id, name: slot.label, method: slot.blurb,
        status: "not_reported" as const, key_required: null, key_present: false,
        last_verification: null, reported: false, free_tier: null,
      };
    }
    return {
      number: hit.number ?? slot.number, kind: slot.kind, id: slot.id,
      name: hit.name || slot.label, method: hit.method || slot.blurb,
      status: hit.status, key_required: hit.key_required, key_present: hit.key_present,
      last_verification: hit.last_verification, reported: true,
      free_tier: hit.free_tier ?? null,
    };
  }).sort((a, b) => a.number - b.number);
}

export function rosterStatusBadge(status: RosterEntry["status"]): string {
  if (status === "not_reported") return "";
  return ENGINE_STATUS_BADGE[status] ?? "";
}

export function rosterStatusLabel(status: RosterEntry["status"]): string {
  if (status === "not_reported") return "Not reported";
  return ENGINE_STATUS_LABEL[status] ?? status;
}

/* ---------- the big AI Motherboard (GET /v1/brain/motherboard) ---------- */

/** One plugged-in subsystem on the Motherboard, as reported by
 *  GET /v1/brain/motherboard. `provider` names the provider this core
 *  runs on ("zero-key" / "local" for keyless cores); `unlocks` names
 *  what the missing key would unlock when `key_present` is false. */
export interface BrainMotherboardCore {
  id: string;
  number?: number | null;
  name: string;
  status: EngineStatus | "not_reported";
  provider: string | null;
  key_required: string | null;
  key_present: boolean;
  unlocks?: string | null;
}

export interface BrainMotherboardProvider {
  name: string;
  status: string;
}

export interface BrainMotherboardMissingKey {
  key: string;
  unlocks: string;
}

export interface BrainMotherboardTechnology {
  name: string;
  source: string;
  license: string;
}

/** The big AI Motherboard — the central substrate all 54 subsystems
 *  plug into: model gateway + smart routing, RAG + canon graph, memory,
 *  NEXUS jobs, KeyForge, cost ledger, rules engine, and the 2-hour
 *  cycle. `plugged_in` is the count the backend reports plugged in —
 *  the panel never invents it: until the endpoint lands, the panel
 *  derives this view from the overview/roster and labels the
 *  unreported parts "not reported". */
export interface BrainMotherboard {
  plugged_in: number;
  live: number;
  cores: BrainMotherboardCore[];
  providers: BrainMotherboardProvider[];
  missing_keys: BrainMotherboardMissingKey[];
  technologies: BrainMotherboardTechnology[];
}

/** The technologies on the board (docs/INTELLIGENCE-SOURCES.md,
 *  researched Dec 8, 2026). These are the DOCUMENTED values the panel
 *  shows only until the backend reports live `technologies` data for
 *  the motherboard — live values always win, and the panel labels this
 *  list as documented, never as live-reported. Sources + licenses are
 *  quoted from the same doc. */
export const MOTHERBOARD_TECHNOLOGIES: BrainMotherboardTechnology[] = [
  { name: "Gemini", source: "Google AI Studio docs (free tier)", license: "Google API terms — free-tier prompts may be used to improve Google products" },
  { name: "OpenRouter", source: "OpenRouter docs (:free models)", license: "Proprietary API terms — 20 req/min, 50/day free" },
  { name: "Ollama", source: "Ollama repo on GitHub", license: "MIT" },
  { name: "Pollinations", source: "Pollinations site", license: "Free service, no key, no account — see Pollinations terms" },
  { name: "Kokoro TTS", source: "Kokoro-82M on Hugging Face", license: "Apache 2.0" },
  { name: "faster-whisper", source: "Whisper repo on GitHub (CTranslate2 port)", license: "MIT" },
  { name: "Edge TTS", source: "Microsoft Edge TTS service", license: "Free, no key, 400+ neural voices — non-commercial use per service terms" },
  { name: "Chatterbox", source: "Chatterbox repo on GitHub", license: "MIT (code + weights)" },
  { name: "Tavily", source: "Tavily site", license: "Proprietary API terms — 1,000 free credits/mo" },
  { name: "Cloudflare Workers AI", source: "Cloudflare Workers AI docs", license: "Proprietary API terms — 10,000 Neurons/day free; candidate, not wired as a default" },
];

/** Derive a Motherboard view from the merged roster when the
 *  GET /v1/brain/motherboard endpoint has not landed yet. Honest by
 *  construction: `plugged_in` counts only subsystems the backend has
 *  actually reported (never the full roster size), `live` counts
 *  only reported subsystems with status "available", providers are
 *  grouped from the roster's live key data, missing keys come from the
 *  roster with their documented unlocks, and technologies fall back to
 *  the documented MOTHERBOARD_TECHNOLOGIES list. The panel labels
 *  this whole view "derived from overview — motherboard endpoint not
 *  reported" so nothing is ever presented as a live motherboard read. */
export function motherboardFromRoster(roster: RosterEntry[]): BrainMotherboard {
  const reported = roster.filter((r) => r.reported);
  const live = reported.filter((r) => r.status === "available").length;
  const cores: BrainMotherboardCore[] = roster.map((r) => ({
    id: r.id,
    number: r.number,
    name: r.name,
    status: r.reported ? r.status : "not_reported",
    provider: r.key_required ? keyDisplayName(r.key_required) : "zero-key / local",
    key_required: r.key_required,
    key_present: r.key_present,
    unlocks: r.key_required && !r.key_present ? keyCapability(r.key_required)?.unlocks ?? null : null,
  }));
  const providerNames = new Map<string, string>();
  reported.forEach((r) => {
    const name = r.key_required ? keyDisplayName(r.key_required) : "zero-key / local";
    if (!providerNames.has(name)) {
      providerNames.set(name, r.status === "available" ? "live" : r.status === "needs_setup" ? "needs setup" : r.status);
    }
  });
  const providers: BrainMotherboardProvider[] = Array.from(providerNames.entries()).map(([name, status]) => ({ name, status }));
  const seenKeys = new Set<string>();
  const missing_keys: BrainMotherboardMissingKey[] = [];
  reported.forEach((r) => {
    if (r.key_required && !r.key_present && !seenKeys.has(r.key_required)) {
      seenKeys.add(r.key_required);
      missing_keys.push({
        key: r.key_required,
        unlocks: keyCapability(r.key_required)?.unlocks ?? `Unlocks the capabilities that need ${r.key_required}`,
      });
    }
  });
  return {
    plugged_in: reported.length,
    live,
    cores,
    providers,
    missing_keys,
    technologies: MOTHERBOARD_TECHNOLOGIES,
  };
}

/* ---------- capability summary: what each key unlocks ---------- */

export const KEY_CAPABILITIES: { key: string; match: RegExp; unlocks: string; tier: "free" | "paid" }[] = [
  { key: "GEMINI_API_KEY", match: /GEMINI|GOOGLE_AI|GOOGLE_GENAI/i, unlocks: "Gemini free tier — real text generation (multi-agent pipeline, research, generation), the Speed Core (Flash), vision (Vision Core) and long context up to 1M tokens (Long-Context Core). Catch: free-tier prompts may be used to improve Google products.", tier: "free" },
  { key: "TAVILY_API_KEY", match: /TAVILY/i, unlocks: "Tavily — live web research (1,000 free credits/mo) for the Search + Knowledge Core", tier: "free" },
  { key: "OPENROUTER_API_KEY", match: /OPENROUTER/i, unlocks: "OpenRouter — :free models for the OpenRouter Core (20 req/min, 50/day free; 1,000/day needs a $10 top-up — not spent)", tier: "free" },
  { key: "FAL_API_KEY", match: /FAL/i, unlocks: "fal.ai — media generation (images, video) and fal.ai 3D for the 3D Model Maker Core (paid-only, key-gated; procedural Three.js models need no key)", tier: "paid" },
  { key: "ELEVENLABS_API_KEY", match: /ELEVENLABS/i, unlocks: "ElevenLabs — voice generation and cloning for the Voice Maker Core and the Speech-to-Speech Core (paid-only, key-gated; Kokoro/Edge TTS and Chatterbox cloning are the free paths)", tier: "paid" },
  { key: "OPENAI_API_KEY", match: /OPENAI/i, unlocks: "OpenAI — text, vision, and audio models", tier: "paid" },
  { key: "STRIPE_API_KEY", match: /STRIPE/i, unlocks: "Stripe — real subscription checkout for the Payment Core ($5 Starter / $10 Creator / $20 Pro / $50 Studio / $70 Universe (all features) / $100 Multiverse (all features + most credits/lowest costs/highest caps), 7-day free trial with EVERYTHING (same as Universe $70)). Until the key exists the Payment Core is an honest stub: nothing is charged, no fake charge or receipt.", tier: "paid" },
];

export function keyCapability(keyRequired: string | null): { unlocks: string; tier: "free" | "paid" | "unknown" } | null {
  if (!keyRequired) return null;
  const hit = KEY_CAPABILITIES.find((k) => k.match.test(keyRequired));
  return hit ? { unlocks: hit.unlocks, tier: hit.tier } : { unlocks: `Unlocks the capabilities that need ${keyRequired}`, tier: "unknown" };
}

/* ---------- multi-core flow: chained runs in order ---------- */

export interface FlowRun {
  source: "engine" | "core";
  run: BrainEngineRun;
  step: number;
}

/** Merge engine_runs + core_runs into one ordered flow (e.g. Research →
 *  Generation → coding engine → Integration → Upgrade proposal). Runs
 *  are ordered by an explicit sequence/order/step field when the backend
 *  sends one, else by started_at, else in backend-reported array order. */
export function orderedFlow(detail: BrainTaskDetail): FlowRun[] {
  const tagged: { source: "engine" | "core"; run: BrainEngineRun; idx: number }[] = [
    ...(detail.core_runs ?? []).map((run, idx) => ({ source: "core" as const, run, idx })),
    ...(detail.engine_runs ?? []).map((run, idx) => ({ source: "engine" as const, run, idx })),
  ];
  const seqOf = (r: BrainEngineRun): number | null => {
    const rec = r as unknown as Record<string, unknown>;
    const v = rec.sequence ?? rec.order ?? rec.step ?? rec.position;
    return typeof v === "number" ? v : null;
  };
  const timeOf = (r: BrainEngineRun): number | null => {
    const rec = r as unknown as Record<string, unknown>;
    const v = rec.started_at ?? rec.created_at;
    if (typeof v === "string") {
      const t = Date.parse(v);
      return Number.isNaN(t) ? null : t;
    }
    return null;
  };
  const hasSeq = tagged.some((t) => seqOf(t.run) !== null);
  const hasTime = tagged.some((t) => timeOf(t.run) !== null);
  const sorted = [...tagged].sort((a, b) => {
    if (hasSeq) {
      const sa = seqOf(a.run);
      const sb = seqOf(b.run);
      if (sa !== null && sb !== null && sa !== sb) return sa - sb;
      if (sa !== null && sb === null) return -1;
      if (sa === null && sb !== null) return 1;
    }
    if (hasTime) {
      const ta = timeOf(a.run);
      const tb = timeOf(b.run);
      if (ta !== null && tb !== null && ta !== tb) return ta - tb;
    }
    return a.idx - b.idx;
  });
  return sorted.map((t, i) => ({ source: t.source, run: t.run, step: i + 1 }));
}

export function engineLabel(id: string): string {
  return ENGINE_META[id]?.label ?? id;
}

export function engineBlurb(id: string, method?: string | null): string {
  if (method) return method;
  return ENGINE_META[id]?.blurb ?? "";
}

/** Friendly key name for the "needs setup" message. */
export function keyDisplayName(keyRequired: string | null): string {
  if (!keyRequired) return "a model key";
  const k = keyRequired.toUpperCase();
  if (k.includes("GEMINI") || k.includes("GOOGLE")) return "the Gemini key";
  if (k.includes("TAVILY")) return "the Tavily key";
  if (k.includes("OPENROUTER")) return "the OpenRouter key";
  if (k.includes("OPENAI")) return "the OpenAI key";
  if (k.includes("STRIPE")) return "the Stripe key";
  return `the ${keyRequired} key`;
}

export const ENGINE_STATUS_BADGE: Record<EngineStatus, string> = {
  available: "badge-green",
  needs_setup: "badge-amber",
  degraded: "badge-amber",
};

export const ENGINE_STATUS_LABEL: Record<EngineStatus, string> = {
  available: "Available",
  needs_setup: "Needs setup",
  degraded: "Degraded",
};

export function verificationBadge(v: string | null | undefined): string {
  switch (v) {
    case "verified-green":
      return "badge-green";
    case "failed-with-details":
      return "badge-red";
    case "needs_setup":
    case "unverified":
      return "badge-amber";
    default:
      return "";
  }
}

export function verificationLabel(v: string | null | undefined): string {
  switch (v) {
    case "verified-green":
      return "Verified green";
    case "failed-with-details":
      return "Failed — see details";
    case "needs_setup":
      return "Needs setup";
    case "unverified":
      return "Unverified";
    default:
      return v ?? "Unknown";
  }
}

/** Task statuses that mean the run is still going — keep polling. */
const RUNNING_STATUSES = new Set([
  "queued",
  "pending",
  "planning",
  "running",
  "executing",
  "verifying",
  "in_progress",
  "in-progress",
  "awaiting_approval",
  "needs_approval",
  "pending_approval",
]);

export function isTaskRunning(status: string): boolean {
  return RUNNING_STATUSES.has(status.toLowerCase());
}

export function isTaskTerminal(status: string): boolean {
  return ["completed", "failed", "cancelled", "canceled", "verified", "approved", "rejected"].includes(
    status.toLowerCase()
  );
}

export function taskStatusBadge(status: string): string {
  const s = status.toLowerCase();
  if (s === "completed" || s === "verified" || s === "approved") return "badge-green";
  if (s === "failed" || s === "cancelled" || s === "canceled" || s === "rejected") return "badge-red";
  if (s.includes("approval") || s.includes("needs")) return "badge-amber";
  return "badge-violet";
}

/** Progress steps shown while a build runs: plan → jobs → verification. */
export function progressSteps(task: BrainTaskSummary | BrainTaskDetail): { label: string; done: boolean; active: boolean }[] {
  const status = task.status.toLowerCase();
  const hasPlan = Boolean(task.plan_id) || Boolean((task as BrainTaskDetail).plan);
  const hasJobs = Boolean(task.nexus_job_id) || Boolean((task as BrainTaskDetail).jobs?.length);
  const runs = (task as BrainTaskDetail).engine_runs ?? [];
  const hasVerification = Boolean(task.verification && task.verification !== "unverified") || runs.length > 0;
  const terminal = isTaskTerminal(status);
  return [
    { label: "Plan", done: hasPlan || hasJobs || hasVerification || terminal, active: !hasPlan && !terminal },
    { label: "Jobs (NEXUS)", done: hasJobs || hasVerification || terminal, active: hasPlan && !hasJobs && !terminal },
    { label: "Verification", done: hasVerification || terminal, active: hasJobs && !hasVerification && !terminal },
  ];
}
