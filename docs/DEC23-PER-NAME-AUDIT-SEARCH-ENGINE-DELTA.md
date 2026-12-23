# Dec 23, 2026 — Per-name lookup audit (8:08 AM) + real search engine (8:10 AM)

James: "searching up all the names and tools I listed and putting them
into the app and website not unless you have to pay for them" +
"Make sure there's a real search engine to be able to search anything
on the internet on my app and website with all my AI connected to it."

Every Dec 23 name was looked up on the web (official/pricing/model
pages and current reporting, Dec 23, 2026). Catalog math, honest:
**428 − 27 audit removals = 401 free catalog entries** (provider
universe public 329 + sweep base 72; waves 56/114/28/75/56; Wave 5
statuses: 33 catalog-only-no-API, 17 model-catalog, 5 open-source,
1 owner-skipped, **0 unverified**). Count surfaces updated everywhere
(home/features/FAQ/manifest/Free Tools/owner audit/eval). Never padded.

## Removed by the audit (27) — paid / gated / dead / license-barred / unidentifiable

Wave 5 (23): Seedream 4.0 (paid per-image API), Nano Banana Gemini
(image API has no free tier), Genie 3 (research preview; Project
Genie needs Google AI Ultra), Opal Google (retired Nov 17, 2026),
Orchids AI (conflicting reports incl. sunset Jul 2026, no confirmed
free plan), Seedance 1.0 (paid token API), Aristotle X1 Verify (free
only for verified US researchers), FastVLM Apple (non-commercial
research license), ThinkSound (research/education only), Tencent
Song Generation (non-commercial license), Memories.ai (pay-as-you-go,
100 trial credits then recharge), MiniMax AI Agent + MiniMax M1 (paid
hosted route; M1 weights 456B, no free hosted route), Sparc3D
(one-time starter credits then paid packs; repo ships no checkpoints),
Mirage 2 + Mirage Dynamics Lab (duplicate; demo offline Dec 2026, no
weights/license), TAR ByteDance, BlackRock AI Labs, NerdyTips, Huhu
AI, Yan AI, Things AI, Hatch (could not be identified as a real free
tool after searching; Hatch is ambiguous incl. a rumored paid Meta
agent). Earlier waves, same standard (4): Genie 4, Project Genie
(AI Ultra gated), Seedance 1.5 Pro, Seedream 4.5 (paid APIs).
Removed ids refuse honestly via the internal registry (`paid_removed`
state) and appear on no user surface. Functions stay covered by
generic Magic of AI makers/studios/Real Tools — never under the paid
name.

## Corrected / verified-free (kept, honest labels)

- GLM-4.5 base API is paid → entry replaced with **GLM-4.5-Flash
  (Z.ai)**, $0 on the Z.ai API; key verified via secure entry but not
  yet pasted into Vercel = key-pending-free, not claimed live.
- Decopy AI was mislabeled image/watermark: it is a freemium
  writing/detector/humanizer/summarizer (Free $0 quotas, paid
  $9.99/mo+). Category fixed to writing; summarizer + grammar checker
  are built in Real Tools; detector evasion never promised.
- Verified freemium with a real $0 route, no public API → catalog-only
  with the in-app equivalent named: lipsync.video (free daily
  credits), Refont AI (Free 15 credits/day; font/tattoo lettering),
  Tat Ink (free daily limits), EZRemove AI (Free 10 credits/day),
  PixNova AI (free tools + daily credits), Remaker (free plan),
  Talkit (free basic), Exists AI (free open beta), WizGenerator
  (all generators free, no signup), Arting video face swap (free
  basic, consent-only; face-swap itself not built in-app), Producer.ai
  (now Google Flow Music, Free daily credits), Kiro AI (Free
  50 credits/mo), Tidio Copilot (Free plan + free extension),
  Genspark (Free 100 credits/day to a lifetime cap), Cluely (free
  Starter; paid screen-share hiding never offered; consent-only
  meeting help in-app).
- Open/free knowledge catalog (not run in the cloud app, never claimed
  integrated; function via generic makers/free lanes): Perch 2.0
  (Apache-2.0 bioacoustics weights), Waver 1.0, Hermes 4,
  HunyuanVideo-Foley, DeepSeek V3.1, Qwen Image/Edit, Qwen3-Coder,
  Hunyuan GameCraft/World 1.0/A13B, StableAvatar, Matrix-Game 2.0,
  OpenAI open models, Wan 2.2, Gemma 3n (model-catalog: served only
  if a wired free lane actually offers the exact model); Genkit,
  Gemini CLI, Open Lovable, VibeVoice 1.5B, KittenTTS (open-source
  catalog, license/host check before any use). Canary-1B-v2 stays
  owner-skipped (NVIDIA). Already-present merges unchanged: CapCut,
  Kimi K2 (slot-only, never routed), Qwen-TTS, ClickUp AI Calendar,
  Notion Business, n8n image generator.
- Generic capabilities are real built tools, not cards: Real Tools
  now has **11** working browser tools (summarizer, subtitles,
  grammar, prompt optimizer, background remover, study flashcards,
  calendar .ics, storyboard, song/tattoo briefs, PDF reader, and new
  **Styled Text & Tattoo Lettering** PNG renderer — the Refont/Tat
  Ink function with system fonts only). AI chatting = Gody; AI video
  generator = storyboard + Video Studio (persistent rendering labeled
  gap); video background remover = image remover + Media Editor
  (video version not faked); AI hairstyle = avatar/styling makers
  (not faked as photo hairstyle swap); proactive AI = planning/agent
  skills with approval gates.

## Real search engine (8:10 AM instruction)

One service (`core/search_engine.py`) every AI surface shares:
`/search` UI + home search bar, Gody/brain research chain,
brain-runtime `search` capability (user Agent/Assistant Maker agents
and makers route through it), owner workforce research, research
page. Same tier/credit rules: 1 credit only on real results, owner
free, trial = Universe, locked blocked (`credits.precheck` intact —
search is not a quota bypass).

- Fan-out cheapest-first with automatic fallback + degraded labeling:
  Tavily → Jina → Serper (earlier free lanes, env-configured) →
  TinyFish → Exa → Linkup → Brave → You.com (verified free Dec 20–21,
  **key-pending until James pastes into Vercel**; activate env-only,
  no code change; Brave prepay stays $0/auto-reload off) → keyless
  Wikipedia/DuckDuckGo (web) + Hacker News (news). Dedupe + rank +
  cited synthesis via the existing research distill pipeline; top
  pages read for real content when a free reader is configured
  (Jina reader / TinyFish / Diffbot extract), public pages only, no
  paywall/login bypass; snippet-only is labeled (`read: false`).
- Modes: **web + news always real**; **images/videos only when a
  configured free provider (Serper/Brave) really serves them** —
  `/search/web/modes` reports real modes + per-provider status
  (presence only, never key values); UI tabs render only real modes.
  No fake tabs, no fabricated results, no charge on empty.
- Follow-up questions keep topic context (history folded into the
  query). Owner tool-wiring audit now includes search provider
  status + `degraded_keyless_only` label.
- Provider truth at build time: local env has no search keys, so
  local = keyless degraded mode (labeled in UI). Live Vercel status
  is whatever env keys are present there; the 16 verified keys
  (incl. Exa/Brave/Linkup/You.com/TinyFish/Diffbot) are NOT pasted
  yet and are never claimed live. Real-query evidence locally
  (Dec 23): Wikipedia "Galaxy" → 3 real results; Hacker News news
  "AI December 2026" → current Dec 2026 stories; engine news mode
  "artificial intelligence news" → 9 deduped real sources;
  DuckDuckGo returned empty for one query and was reported empty.

## Hard bounds unchanged

No spending, no paid search/tool plans, no keys in chat or pasted by
Muse, pricing $5/$10/$20/$50/$70 + credits + 7 packs + earnings/
payouts/no-refunds untouched, two queued billing-core fixes still
awaiting James's explicit approval, Groq out, Kimi K2 unrouted,
public docs 404, public pricing never mentions workforce, owner-only
systems invisible server-side.
