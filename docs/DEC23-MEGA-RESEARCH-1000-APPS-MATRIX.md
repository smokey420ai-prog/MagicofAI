# DEC23 Mega Research — AI Apps Matrix (deep tier + catalog tier)

Date: 2026-12-23. Research doc only. Competitor names appear **only here**,
for pattern research; no competitor name, branding, UI, copy, asset, prompt
library, or template is proposed for Magic of AI's visible UI. Every Magic
equivalent below is an original/generic name or an existing Magic world.
Patterns are *similar-not-exact* functional workflows (e.g. "editable memory
ledger", "storyboard timeline"), never copied expression.

## 0. Honest counts — read this first

The filename says "1000-APPS" because that is the cycle name. It is **not**
a claim of 1,000 deep reviews. The real tiers in this doc:

| Tier | Count | Method | What it proves |
|---|---:|---|---|
| **Deep-listed** | **142 apps** in §2, numbered D1–D142 | Author knowledge of leading apps + 3 web searches on 2026-12-23 (companion/avatar features, AI tutor / life-OS features, image/video/music workflow features). Feature patterns are summarized at workflow level; **not** each app re-verified live, no prices/dates asserted. | Which feature/skill *patterns* leaders converge on, per category. |
| **Catalog-mined** | **22,659 entries, all of them** | Python parse of `apps/api/data/free_ai_directory.json` (built 2026-12-23, batch 3): counted every entry by its stored `category`, `source`, `free_basis`, `equivalent` fields, plus regex keyword clusters over `name + keywords`. No sampling, no dump. | Shape/skew of the directory Magic already ships — where it is deep, where it is thin, and how coarse its routing is. |
| In-app / runs-inside (context, from `apps/api/data/integration_tiers.json`) | 23,068 grand = 409 ours (A) + 186 verified embeds (B) + 22,473 external-only (E); **595 run inside** | Existing integration-tier audit, quoted, not re-run here. The 9,704 open-source-port candidates (C) are a *subset* of the external pool — never add C on top of E. | Catalog size ≠ working-in-app count. Most of the 22,659 are launch-out entries until embedded/ported/keyed. |

Distinctness check on the catalog: 22,659 distinct lower-cased names and
22,659 distinct URLs, but only 888 distinct domains (hosting domains like
Hugging Face/GitHub dominate — domain count is **not** a company count).
Entry shape: 8 positional fields per `meta.fields`
(`name, url, category, free_basis, source, signal, equivalent, keywords`).

Caveats that apply to everything below:

- `signal` is **not comparable across sources** (npm/PyPI downloads vs
  GitHub stars vs HF likes vs 0 for directory-verified rows; 885 entries
  have signal 0). Never rank the whole catalog by signal.
- Keyword clusters overlap by design (one entry can hit several) and match
  name+keywords text only — they are *skill-ish tags*, not verified features.
- "Free" in the catalog means the stored `free_basis` claim at build time
  (hosted-free / open-source / freemium-free-route / fully-free). Terms
  change; embed/launch labels must be re-checked per entry before promotion.
- Deep-tier apps change features/pricing often. Treat §2 as pattern
  evidence, not a spec sheet, and re-verify before building anything that
  depends on a competitor detail. Nothing here needs a competitor detail
  to build — patterns are generic.

## 1. Catalog tier — all 22,659 entries mined

### 1.1 By category (stored field)

| Category | Entries | Share | Reading |
|---|---:|---:|---|
| utility | 4,419 | 19.5% | Biggest bucket, vaguest label — discovery risk. |
| image | 4,360 | 19.2% | Deep bench for Nebula Canvas launchers/embeds. |
| coding | 3,549 | 15.7% | Inflated by 1,356 VS Code extensions (see §1.2). |
| chat_llm | 3,323 | 14.7% | Many wrappers/agents, few true companions (see §1.4). |
| voice_audio | 2,190 | 9.7% | Solid for Echo Orbit; music/podcast subsets are thin. |
| data_ml | 1,646 | 7.3% | Research/model demos, not consumer data apps. |
| video | 1,362 | 6.0% | Mostly OSS/HF demos; photoreal lanes stay key-pending. |
| writing | 795 | 3.5% | No dedicated equivalent route (folded into /makers). |
| learning | 366 | 1.6% | **Thin** vs deep-tier tutor demand. |
| 3d | 213 | 0.9% | **Thin**; routed to /characters, which mislabels it. |
| business | 206 | 0.9% | **Thinnest real category**; mostly directory-verified sites. |
| design | 167 | 0.7% | **Thin** vs Canva-class demand. |
| games | 63 | 0.3% | **Thinnest overall.** |
| **Total** | **22,659** | 100% | Top 4 (utility+image+coding+chat) = 15,651 = 69.1%. Bottom 5 (learning+3d+business+design+games) = 1,015 = 4.5%. |

### 1.2 By source and free basis

| Source | Entries | | Free basis | Entries |
|---|---:|---|---|---:|
| huggingface_spaces | 10,266 | | fully_free_hosted | 10,266 (= HF count exactly) |
| github_oss | 9,662 | | open_source | 9,705 |
| vscode_extension | 1,376 | | freemium_free_route | 1,346 |
| directory_verified | 520 | | fully_free | 1,342 |
| firefox_addon | 428 | | **Total** | **22,659** |
| aixploria_verified | 365 | | | |
| gitlab_oss / pypi_tool / npm_tool | 17 / 16 / 9 | | | |

Reading: 88% of the catalog is HF Spaces + GitHub OSS. That is a
*builder/demo* catalog, not a consumer-app catalog — great for
embed-launch and port candidates, weak evidence for consumer workflows
(companions, wellness, shopping, local). Category×source confirms it:
business is the only category led by directory/aixploria-verified sites
(81+58 of 206); games/design/3d/learning have almost no verified
consumer sites behind them.

### 1.3 By stored Magic equivalent route

| Equivalent | Entries | Made of |
|---|---:|---|
| /makers | 8,763 | utility 4,419 + coding 3,549 + writing 795 — one route absorbs 38.7% of the catalog |
| /images | 4,360 | image |
| /assistant | 3,323 | chat_llm |
| /voice | 2,190 | voice_audio |
| /search | 1,646 | data_ml (label mismatch: ML demos ≠ search apps) |
| /videos | 1,362 | video |
| /learning | 366 | learning |
| /characters | 213 | 3d (label mismatch: 3D tools ≠ characters/companions) |
| /business | 206 | business |
| /studios | 167 | design |
| /games | 63 | games |

Gap this exposes: routing is category→one-route, so writing, companions,
music, podcasts, marketing, wellness, finance, travel, accessibility have
**no first-class catalog home** even where entries exist inside bigger
buckets. Fix is taxonomy (sub-tags + world mapping), not more entries.

### 1.4 Skill-ish keyword clusters (regex over name+keywords; overlaps allowed)

| Cluster | Entries matching | Note |
|---|---:|---|
| agents / automation / MCP | 4,391 | The catalog's center of gravity: `ai-agents` 912, `mcp-server` 831, `agent-skills` 344 tokens. |
| code / devtools | 2,650 | `claude-code` 963, `codex` 527 tokens — wrapper-heavy. |
| data / ML / vision | 2,431 | `computer-vision` 611, `ocr` 171. |
| chat / assistant / companion (broad) | 2,012 | Broad words; strict companion/roleplay = **60**. |
| voice / TTS / STT / music (broad) | 1,722 | Strict music = 382; podcast/audiobook = **46**. |
| image-gen / edit | 1,477 | `stable-diffusion` 349, `comfyui` 254, `flux` 168. |
| RAG / search / retrieval | 1,004 | `rag` token 199. |
| writing / docs | 874 | |
| 3d / game | 562 | Mostly "3d" in vision contexts; games category is 63. |
| video-gen / edit | 498 | Avatar/talking-head/lip-sync strict = **65**. |
| business / marketing / finance (broad) | 437 | Marketing/SEO/ads strict 165; finance strict 201. |
| translation / accessibility | 412 | Mostly translation; accessibility proper is a sliver. |
| design / UI | 356 | |
| education / tutor (excl. machine-learning) | 306 | Naive "learning" matching gives 2,133 — that number is ML noise; 306 is the honest one. |
| security / privacy | 233 | |
| health / wellness / life (broad) | 126 | Strict wellness (meditation/fitness/nutrition/sleep/habit…) = **13**. |
| shopping / travel / local | 48 | Effectively absent. |

Top raw keyword tokens: `gradio` 6,350, `static` 1,887, `coding` 1,473,
`docker` 1,470, `vscode-extension` 1,380, `llm` 1,206, `streamlit` 877 —
i.e. the catalog describes *how things were built* more than *what a user
can do with them*. User-facing skill tags need a translation layer (§4).

**Catalog verdict:** depth is real in image/code/chat/voice/agents;
consumer-life categories (companion memory, wellness, shopping/travel/
local, finance-education, design, games, business) are thin or absent and
cannot be fixed by mining more of the same sources. Those gaps must be
*built* (own functions) or *curated* (verified embeds), not bulk-imported.

## 2. Deep tier — 142 leading apps, feature/skill patterns (similar-not-exact)

How to read: "Pattern" = the transferable workflow, in generic words.
Convergence notes after each table are the actual research output.
2026 checks used: companion comparisons (memory layering/editability,
voice/video calls, 3D/AR avatar, character libraries, group chats),
tutor/life-OS listings (exam-date plans, active recall, voice recall,
photo homework, morning briefing, goal staircases, habit heat-maps),
creator-tool roundups (consistency, reference control, iterative
image→video→voice→music chains, storyboard/timeline, export fit).

### 2.1 Companions / avatars (D1–D8)

| # | App | Pattern |
|---|---|---|
| D1 | Character.AI | Huge user-made character library; create-a-character form (greeting, definition, voice); group rooms; voice calls. |
| D2 | Replika | One persistent companion; 3D avatar + AR; relationship levels; diary/memory of people/plans/goals; voice/video calls. |
| D3 | Nomi | Layered short/medium/long memory with editable "mind map"; multiple companions; group chat; selfies/video of companion; voice calls. |
| D4 | Kindroid | User-written backstory + pinned key memories; several editable memory systems; real-time voice + live avatar video calls; selfies. |
| D5 | Chai | Feed of many community bots; swipe/discover; low-friction quick chat over depth. |
| D6 | Talkie | Voiced community characters; card-based discovery; roleplay scenes. |
| D7 | HeyGen | Talking avatar from photo/video; script→presenter video; translation with lip-sync; avatar library + custom avatar with consent. |
| D8 | D-ID | Photo→talking head; API-first avatar agents; embeddable talking presenter. |

Convergence: memory you can **see and edit** is the differentiator;
presence escalates text→voice note→voice call→live avatar video→3D/AR;
creation splits into library-browsing vs write-your-own-backstory.
Safety pattern: age gates, content controls, "not a person" honesty,
export-your-chats. Adult/explicit lanes exist in this market — Magic
keeps companions non-explicit and age-appropriate by design (gap accepted
on purpose, not a miss).

### 2.2 Chat / general assistants (D9–D14)

| # | App | Pattern |
|---|---|---|
| D9 | ChatGPT | Multimodal chat; projects/canvas-style side docs; memory; voice mode; image gen/edit; custom assistants; search with citations. |
| D10 | Claude | Long-context document work; artifacts (live side-panel outputs); projects with knowledge; careful writing/coding tone. |
| D11 | Gemini | Multimodal + Google-ecosystem context; Deep Research reports; image editing; live voice/video conversation. |
| D12 | Microsoft Copilot | Office/Windows-embedded assistant; web-grounded answers; image creation; voice. |
| D13 | Meta AI | Social-embedded assistant; image animation/editing; voice; discovery feed of creations. |
| D14 | DeepSeek | Open-weight models; strong reasoning/coding at low cost; transparent "thinking" traces. |

Convergence: chat is becoming an OS surface — memory, files/projects,
voice, search, media gen, and shareable artifacts in one thread; model
pickers and reasoning-depth controls for power users.

### 2.3 Image (D15–D22)

| # | App | Pattern |
|---|---|---|
| D15 | Midjourney | Aesthetic style exploration; style/character references; variations/upscale grid; moodboards; parameter control. |
| D16 | OpenAI image (DALL·E lineage) | Conversational generation + iterative editing in chat; text rendering; inpainting by instruction. |
| D17 | Adobe Firefly | Generative fill/expand inside pro editor; commercially-safe positioning; structure/style reference; text effects. |
| D18 | Leonardo AI | Repeatable characters/styles; canvas editor; image guidance; asset pipeline for games/marketing. |
| D19 | Ideogram | Typography/poster text accuracy; logo/poster templates; remix. |
| D20 | FLUX (Black Forest Labs) | Open-weight family; editing (inpaint/outpaint/restyle); API + local ecosystem. |
| D21 | Stable Diffusion ecosystem | Local/open models; ControlNet pose/depth; LoRA fine-tunes; ComfyUI node workflows. |
| D22 | Recraft | Vector/logo/icon generation; brand style sets; SVG export. |

Convergence: references + consistency + layered editing beat one-shot
generation; text-in-image and vector export are distinct skill lanes;
node/canvas workflows for repeatability.

### 2.4 Video (D23–D30)

| # | App | Pattern |
|---|---|---|
| D23 | Runway | Text/image-to-video beside a real editor; camera/motion control; character references; VFX tools (masking, relight). |
| D24 | Kling AI | High-fidelity motion; image-to-video; longer clips; element consistency. |
| D25 | Luma Dream Machine | Cinematic camera moves; keyframes start/end; concept boards; modify/restyle existing video. |
| D26 | Pika | Social-native effects/transformations; ingredient-based scene building; fast fun clips. |
| D27 | Hailuo (MiniMax) | Prompt-following motion; subject reference; value pricing lane. |
| D28 | Google Veo | Native synchronized dialogue/SFX/music; ingredient-to-video; strong physics/prompt adherence. |
| D29 | CapCut | Template-first short-form editing; auto-captions; effects library; one-tap publish formats. |
| D30 | Higgsfield | Directed camera motion presets; reference-led image-to-video for social ads. |

Convergence: storyboard/keyframe control, character+scene consistency,
native audio, camera language, and a timeline editor — generation alone
is table stakes. Honest Magic lane stays animated-storyboard render +
embed-launch for GPU motion until a free/keyed lane is real.

### 2.5 Music / audio / voice (D31–D38)

| # | App | Pattern |
|---|---|---|
| D31 | Suno | Prompt-or-lyrics→full song with vocals; style tags; extend/remix/cover; personas; stems on higher tiers. |
| D32 | Udio | Song generation with section inpainting/extend; lyric control; audio upload remix. |
| D33 | ElevenLabs | Voice design/clone (consent); expressive TTS; dubbing; sound effects; conversational voice agents. |
| D34 | Stable Audio | Text-to-audio/music beds; precise duration/structure; sample generation for producers. |
| D35 | AIVA | Composition assistant (MIDI-level control); genre templates; soundtrack scoring. |
| D36 | Soundraw | Royalty-free track builder; mood/genre/length controls; per-section energy editing. |
| D37 | LANDR | AI mastering; distribution; sample library; loudness/genre targets. |
| D38 | Adobe Podcast | One-click speech cleanup/enhance; mic check; transcript editing. |

Convergence: lyrics≠style fields, section-level editing, stems, voice
identity with consent, and cleanup/mastering as one-click skills.
Singing-voice generation is the key-pending lane; composition/structure/
mixer skills are buildable free now (already partly in Nebula Songforge).

### 2.6 Audiobooks / podcasts (D39–D43)

| # | App | Pattern |
|---|---|---|
| D39 | Speechify | Any text/PDF/web→listening; many voices; speed; highlighting; scanning. |
| D40 | Audible | Catalog + virtual-voice narration program; chapters/bookmarks; sleep timer; Whispersync-style read-along. |
| D41 | Riverside | Remote recording with local tracks; transcript editor; clips; show notes. |
| D42 | Otter.ai | Meeting/lecture transcription; speaker labels; summaries; action items. |
| D43 | Descript | Edit audio/video by editing text; filler removal; voice clone overdub; captions/clips. |

Convergence: import-anything→chapters→cast voices→word-highlight player
→export package; transcript-as-timeline editing; clips/show-notes as
by-products. (Personalized chapter-choice stories — the Okudu-style
pattern already researched Dec 23 — sit in Lunachapter Tales.)

### 2.7 Writing (D44–D49)

| # | App | Pattern |
|---|---|---|
| D44 | NovelAI | Long-form story co-writing; lorebook/world info; memory/context controls; image gen for scenes. |
| D45 | Sudowrite | Novel drafting tools: describe, expand, rewrite, brainstorm; story bible; character sheets. |
| D46 | Jasper | Marketing copy templates; brand voice; campaign workflows; SEO mode. |
| D47 | Grammarly | Inline correction/tone; clarity rewrites; plagiarism/AI-detection adjacent; everywhere-extension. |
| D48 | QuillBot | Paraphrase modes; summarizer; citation generator; grammar. |
| D49 | Notion AI | Writing inside docs/wiki; Q&A over workspace; autofill database properties; meeting notes. |

Convergence: story bible/lorebook continuity, scene-level operations
(expand/compress/describe), brand-voice profiles, cite-your-sources.

### 2.8 Code / app / game building (D50–D58)

| # | App | Pattern |
|---|---|---|
| D50 | Cursor | AI-first IDE; codebase-aware chat; multi-file edits; tab prediction; rules files. |
| D51 | GitHub Copilot | Inline completion; agent mode; PR summaries/reviews; issue→PR coding agent. |
| D52 | Windsurf | Agentic IDE flows; cascade multi-step edits; memories. |
| D53 | Replit | Prompt→full app with hosting; agent builds/runs/fixes; instant deploy + database. |
| D54 | v0 (Vercel) | Prompt→UI components/pages; design-system aware; code export; iterate by chat. |
| D55 | Lovable | Prompt→full-stack web app; visual edit; GitHub sync; publish. |
| D56 | Bolt | Prompt→app in browser dev environment; install/run/preview loop. |
| D57 | Unity Muse / AI tools | In-engine assistant; texture/sprite/animation generation; behavior scripting help. |
| D58 | Rosebud AI | Prompt→playable browser game; remix others' games; asset generation. |

Convergence: prompt→running thing→chat-iterate→publish, with the agent
running/fixing its own output; rules/memory files; one-click deploy.
Magic equivalent must stay honest about what actually runs in-browser
vs generated code packs vs embed-launch builders.

### 2.9 3D (D59–D63)

| # | App | Pattern |
|---|---|---|
| D59 | Meshy | Text/image→3D model; PBR textures; rigging/animation; game-engine export. |
| D60 | Tripo | Fast text/image→3D; stylized models; API. |
| D61 | Spline AI | 3D design in browser; AI generation + material/scene editing; web embed. |
| D62 | Kaedim | 2D art→game-ready 3D with human QA; production pipeline positioning. |
| D63 | Masterpiece X | Text→3D components; creator marketplace angle. |

Convergence: image→mesh→texture→rig→export is the pipeline; preview/
turntable + format export (GLB/FBX) matter more than raw generation.
Rigging/retopo quality is the hard, queued part.

### 2.10 Marketing (D64–D69)

| # | App | Pattern |
|---|---|---|
| D64 | Canva Magic Studio | Templates + AI image/copy/resize; brand kit; bulk create; social scheduling. |
| D65 | AdCreative.ai | Ad creative generation; performance scoring; competitor insights. |
| D66 | Predis.ai | Social post/carousel/video generation; captions+hashtags; scheduling. |
| D67 | Copy.ai | GTM workflows; sales/marketing copy automation; brand voice. |
| D68 | HubSpot AI (Breeze) | CRM-embedded agents; content, prospecting, customer agents; data unification. |
| D69 | Buffer AI Assistant | Post ideas/repurposing; channel-tailored variants; scheduling queue. |

Convergence: brand kit once → every format; bulk/variant generation;
score-before-spend; calendar/scheduling loop. Magic must not fake
posting/analytics to unlinked accounts (drafts + approval, per standing
rules).

### 2.11 Business / docs (D70–D75)

| # | App | Pattern |
|---|---|---|
| D70 | Microsoft 365 Copilot | Draft/summarize across docs/mail/meetings; Excel analysis; agents in Teams. |
| D71 | Google Workspace (Gemini) | Docs/Sheets/Slides assistance; meeting notes; side-panel Q&A over files. |
| D72 | Gamma | Prompt→presentation/doc/site; card-based editing; themes; analytics. |
| D73 | Beautiful.ai | Smart slide templates that auto-layout; brand controls; team library. |
| D74 | Fireflies | Meeting recording/transcription; summaries; CRM sync; topic search across calls. |
| D75 | Fathom | Free meeting recorder; instant summaries; clips/highlights; CRM notes. |

Convergence: meeting→notes→tasks→CRM is one pipeline; prompt→deck with
editable cards; Q&A grounded in the user's own files with citations.

### 2.12 Education (D76–D81)

| # | App | Pattern |
|---|---|---|
| D76 | Khanmigo | Socratic tutor (hints, not answers); teacher tools; mastery paths. |
| D77 | Duolingo Max | Roleplay conversations; explain-my-answer; adaptive practice; streaks/leagues. |
| D78 | Quizlet (Q-Chat etc.) | Flashcards→adaptive quizzes; AI tutor over own sets; practice tests. |
| D79 | Socratic (Google) | Photo-of-homework→step explanations; subject resources. |
| D80 | Knowunity | Exam-date plan; notes/flashcards/quizzes/mock exams; voice recall; photo homework; leagues/XP. |
| D81 | Photomath | Scan math→step-by-step methods; graph/calculator; multiple solution paths. |

Convergence: **one plan surface** (goal+date→daily loop) beats feature
piles; active recall + spaced repetition; wrong answers become cards;
voice recall; photo→steps; mastery/readiness score; streaks with care.

### 2.13 Wellness (D82–D86)

| # | App | Pattern |
|---|---|---|
| D82 | Woebot | CBT-style structured check-ins; mood tracking; clinician-built guardrails. |
| D83 | Wysa | Chat + exercises; sleep/anxiety programs; human-coach upsell. |
| D84 | Headspace (Ebb) | AI companion for reflection inside meditation library; empathetic check-ins. |
| D85 | Calm | Sleep stories/music; breathing; daily calm; celebrity narration catalog. |
| D86 | Finch | Self-care pet; gentle goals; mood journal; streaks without guilt. |

Convergence: gentle daily loop, mood journal→pattern reflection,
structured exercises, crisis-safety routing. Magic lane: non-medical
wellness/journaling/habits only; no diagnosis/therapy claims; crisis
resources surfaced, never improvised counseling.

### 2.14 Finance-education (D87–D91)

| # | App | Pattern |
|---|---|---|
| D87 | Cleo | Chat-based money coach; spending roasts/insights; budget/savings automation. |
| D88 | Rocket Money | Subscription finder/canceller; bill negotiation; spending alerts. |
| D89 | Copilot Money | Beautiful budgeting; categorization; net-worth tracking; insights. |
| D90 | Magnifi | Investing Q&A/education; portfolio comparison; plain-language explanations. |
| D91 | AlphaSense | Financial document search; earnings-call intelligence; citations. |

Convergence: explain-my-money in plain words, subscription/bill audit,
simulators over advice. Magic lane: education + calculators +
simulations only; no personalized investment advice, no account
aggregation claims without a real, consented connector.

### 2.15 Productivity / agents (D92–D98)

| # | App | Pattern |
|---|---|---|
| D92 | Motion | Auto-scheduling tasks+calendar; deadline-aware replanning; project plans. |
| D93 | Reclaim.ai | Habit/focus/task time-blocking that defends itself; smart meetings. |
| D94 | Todoist AI | Natural-language tasks; task breakdown; filters/labels; karma/streaks. |
| D95 | Zapier Agents | No-code agents over thousands of app actions; triggers; human approval steps. |
| D96 | Lindy | Personal/work agents (inbox, meetings, research) with app integrations. |
| D97 | Manus | General autonomous agent: browse, code, produce deliverables end-to-end. |
| D98 | Genspark | Agent pages/slides/sheets from one prompt; multi-model routing; research reports. |

Convergence: capture→plan→act with approvals; agents that *finish*
deliverables; integration breadth is the moat. Magic: Dreamweave Router
+ approval buttons already match the shape; breadth comes from
embed-launch + MCP catalog, honestly labeled.

### 2.16 Search / research (D99–D104)

| # | App | Pattern |
|---|---|---|
| D99 | Perplexity | Answer engine with citations; follow-ups; collections; deep-research reports; shopping/research modes. |
| D100 | Elicit | Literature review tables; extract data from papers; systematic-review workflow. |
| D101 | Consensus | Evidence answers from research papers; study snapshots; meters of agreement. |
| D102 | Semantic Scholar | Paper discovery; TLDR summaries; citation graphs; alerts. |
| D103 | You.com | Search + chat modes; cited answers; research agents. |
| D104 | Brave Leo | In-browser assistant; summarize/translate page; privacy positioning; BYO model. |

Convergence: citations or it didn't happen; research = structured table/
report, not a paragraph; save-to-collection; source quality signals.

### 2.17 Data / science (D105–D109)

| # | App | Pattern |
|---|---|---|
| D105 | Julius AI | Chat with spreadsheets/data; charts; statistical tests; notebook-style outputs. |
| D106 | Wolfram Alpha | Computable knowledge; step-by-step math/science; units/plots. |
| D107 | Hex | Collaborative notebooks; SQL+Python+AI; publish data apps. |
| D108 | Polymer | Spreadsheet→searchable/filterable mini-database; auto insights. |
| D109 | Rows AI | Spreadsheet with AI functions; import from sources; summarize/classify columns. |

Convergence: upload→ask→chart→explain; formulas shown, not hidden;
publishable data story. In-browser CSV analysis is buildable free.

### 2.18 Translation / accessibility (D110–D114)

| # | App | Pattern |
|---|---|---|
| D110 | DeepL | High-quality translation; glossaries; document translation; writing polish. |
| D111 | Google Translate | 100+ languages; camera/conversation modes; offline packs. |
| D112 | Microsoft Translator | Conversation multi-device; speech translation; enterprise API. |
| D113 | Be My Eyes | Blind/low-vision help: AI image description + volunteer video. |
| D114 | Seeing AI | Scene/text/currency/person description by camera; accessibility-first design. |

Convergence: camera/conversation modes, glossaries, describe-my-world,
plain-language + caption-everything. Accessibility is a *skill layer*
across all Magic worlds, not one tool.

### 2.19 Personal / life (D115–D119)

| # | App | Pattern |
|---|---|---|
| D115 | Rosebud (journal) | AI journaling prompts; pattern insights over entries; goals. |
| D116 | Mindsera | Journaling + mental models; thought analysis; reframes. |
| D117 | Reflection.app | Guided journaling templates; mood/energy tracking; reviews. |
| D118 | Habitica | RPG gamification of habits/tasks; party accountability; rewards. |
| D119 | Fabulous | Behavior-change journeys; morning routines; coaching nudges. |

Convergence (with §2.12/2.15): morning briefing, goal staircase,
habit heat-map, weekly review, journal→insight, gentle streaks.
This is the "life OS" cluster — catalog-thin (§1.4: wellness strict 13),
so it must be built as own functions in My Realm, not imported.

### 2.20 Creator economy (D120–D125)

| # | App | Pattern |
|---|---|---|
| D120 | Opus Clip | Long video→viral shorts; virality score; auto captions/reframe. |
| D121 | Captions | Talking-video editor; AI captions/eye-contact; dubbing; scripts. |
| D122 | Submagic | Animated captions; B-roll/emoji insertion; shorts polish. |
| D123 | vidIQ | YouTube keyword/title/thumbnail coaching; competitor tracking; ideas. |
| D124 | Streamlabs AI | Stream highlights/clips; alerts; multistream tools. |
| D125 | Podcastle | Podcast recording/editing; AI cleanup; text-to-speech; video podcast. |

Convergence: one recording→clips/captions/titles/descriptions/posting
kit; score + hook analysis; repurposing pipeline. Magic's 90/10 publish
+ Media Editor is the home; clip-finding from transcripts is buildable.

### 2.21 Shopping / travel / local (D126–D131)

| # | App | Pattern |
|---|---|---|
| D126 | Amazon Rufus | In-store shopping assistant; compare/summarize reviews; Q&A on products. |
| D127 | Google Maps (Ask Maps / AI) | Place Q&A; itinerary-ish suggestions; review summaries; immersive previews. |
| D128 | Expedia Romie | Trip planning chat; price tracking; itinerary in app. |
| D129 | Booking.com AI Trip Planner | Conversational stays search; itinerary building. |
| D130 | Instacart (Ask Instacart) | Meal→cart; product Q&A; reorder prediction. |
| D131 | Yelp AI | Local business Q&A; review synthesis; call/booking assistants. |

Convergence: compare-with-reasons, review synthesis, plan→book handoff,
price watch. Magic lane: research/compare/plan + launch-out to book;
no fake inventory, prices, or checkout. Catalog has 48 matching
entries — build the planner, curate launchers.

### 2.22 Security / privacy (D132–D136)

| # | App | Pattern |
|---|---|---|
| D132 | Microsoft Security Copilot | Incident summarization; threat hunting in natural language; guided response. |
| D133 | CrowdStrike Charlotte AI | SOC analyst assistant; detections triage; workflow automation. |
| D134 | Darktrace | Self-learning anomaly detection; autonomous response positioning. |
| D135 | 1Password (AI features) | Credential health; phishing-resistant filling; passkeys. |
| D136 | Duck.ai | Private AI chat; anonymous access to models; no training on chats positioning. |

Convergence: explain-this-alert, privacy posture as a feature, passkeys.
Magic lane (user-facing): privacy/permission scanner for own creations,
scam/phishing spotter education, data export/delete clarity. SOC-grade
tooling is owner/infra territory, not a user world.

### 2.23 Dev infra / model platforms (D137–D142)

| # | App | Pattern |
|---|---|---|
| D137 | Replicate | Hosted model APIs; version pinning; playground→API in one step; fine-tuning. |
| D138 | Hugging Face | Models/datasets/Spaces hub; inference providers; community evals/leaderboards. |
| D139 | LangSmith | LLM tracing/evals; prompt versioning; dataset regression tests. |
| D140 | Pinecone | Managed vector search; RAG infrastructure; hybrid search. |
| D141 | Modal | Serverless GPU functions; scale-to-zero; batch inference jobs. |
| D142 | Together AI | Open-model inference/fine-tuning APIs; cost positioning. |

Convergence: playground→API→evals→observability; version pinning;
cost/latency routing. Magic: Dreamweave Router + provider fabric is the
equivalent; user-facing version = "which lane ran this, what did it
cost in credits, can I rerun it" transparency.

**Deep-tier total: D1–D142 = 142 apps, 23 categories.** Cross-category
convergences (the patterns that repeat everywhere): editable memory,
references/consistency bibles, storyboard/timeline control, citations/
source trails, one-plan daily loops, transcript-as-editor, brand/style
kits, approval-gated agents, export/publish kits, and honest lane
labeling (free / key-pending / external).

## 3. Coverage matrix — cluster → Magic equivalent → gap → disposition

Dispositions: **Build now** = own function, free/no-key or already-wired
lane, original code. **Embed-launch** = verified embed (B) or honest
external launcher (E) from the 22,659 catalog; never described as
in-app. **Queued** = needs key/GPU/consent/regulatory care or is
deliberately out. Existing Magic surface assumed: Nebula Songforge
(music), Starframe Cinema (video), Lunachapter Tales (audiobooks/
stories), Echo Orbit (voice/audio), Nebula Canvas (image), Galaxy
Workbench tabs, My Realm, Maker Constellation (154 makers), Wonder
Tools, Dreamweave Router, Multiverse, companions/avatar/characters,
learning, business, app-builder/games, search, tools 23,068 / 49 skills.

| Cluster (deep refs) | Magic equivalent today | Gap | Disposition |
|---|---|---|---|
| Companion memory + presence (D1–D6) | Companions/avatar/characters; Gody | Editable layered memory ledger; group rooms; voice-call presence; export chats | **Build now:** memory ledger + group room + export. **Queued:** live avatar video call (duplex/GPU). Catalog strict-companion = 60, so don't import depth — build it. |
| Talking avatar / presenter (D7–D8) | Characters + Echo Orbit + Starframe Cinema | Photo→talking presenter with consent; lip-sync lane | **Embed-launch** avatar entries (65 strict) + **queued** key-pending lip-sync; consent ledger first (§4). |
| General chat OS (D9–D14) | Assistant + Dreamweave Router + Multiverse | Projects/files memory, artifacts side-panel, reasoning-depth control, lane transparency | **Build now** (router already exists; surface it). |
| Image consistency/editing (D15–D22) | Nebula Canvas; catalog image 4,360 | Character/style reference bible; layered edit history; text-in-image lane; vector/logo export | **Build now:** reference bible + edit history. **Embed-launch:** deep catalog bench. Vector export **queued** (embed first). |
| Video direction (D23–D30) | Starframe Cinema (animated storyboard render, honestly labeled) | Photoreal motion, native dialogue/SFX, character consistency across shots | **Build now:** shot/consistency bible + camera-language presets. **Embed-launch:** GPU tools (video 1,362). **Queued:** photoreal/native-audio until free/keyed lane is real. Never relabel storyboard render as photoreal. |
| Music creation (D31–D32, D34–D36) | Nebula Songforge | Singing vocals; section inpaint; stems | **Build now:** section edit/energy map (partly done). **Queued/key-pending:** neural singing + true stems; embed-launch meanwhile (music strict 382). |
| Voice design/clone/dub (D33) | Echo Orbit | Expressive voice design; consented clone; dubbing pipeline | **Build now:** dubbing chain (STT→translate→re-voice) on wired lanes. **Key-pending:** clone/expressive TTS; consent + own-voice only, never faked. |
| Audio cleanup/master (D37–D38) | Echo Orbit / Audio Suite DSP | Genre mastering targets; loudness presets | **Build now** (DSP presets); embed-launch for pro mastering. |
| Audiobook/story listening (D39–D40) | Lunachapter Tales | Import-anything library; read-along sync; series shelf | **Build now:** import + shelf + bookmarks/sleep (partly done). |
| Podcast/meeting pipeline (D41–D43, D74–D75) | Echo Orbit; business | Transcript-as-editor; clips; show notes; meeting→tasks | **Build now:** edit-by-text + filler removal + chapters/clips from transcript. Catalog podcast/audiobook = 46 — build, don't import. |
| Long-form writing (D44–D45) | Lunachapter Tales; Maker Constellation writing makers | Story bible/lorebook shared across book/audiobook/video; scene operations | **Build now:** one continuity bible reused by Tales/Cinema/Canvas (highest-leverage build in this doc). |
| Copy/grammar/brand voice (D46–D49) | Business; Wonder Tools | Brand-voice profile reused everywhere; inline polish | **Build now:** brand kit object (§4). |
| Code/app building (D50–D56) | App-builder; Galaxy Workbench; catalog coding 3,549 | Agent runs/fixes own output; publish loop; rules/memory file | **Build now:** run-preview-fix loop for in-browser apps + code-pack export. **Embed-launch:** IDE/builder catalog. Honest label per output type. |
| Game building (D57–D58) | Games; Maker Constellation | Prompt→playable→remix loop | **Build now:** small in-browser game templates + remix. Catalog games = 63 (thinnest) — templates beat imports. |
| 3D pipeline (D59–D63) | Characters (catalog 3d 213 routed there) | Image→mesh→texture→rig→GLB export; proper 3D home (not /characters) | **Embed-launch** now; **queued:** rigging/retopo quality. **Build now:** taxonomy fix + turntable viewer for user GLBs. |
| Marketing engine (D64–D69) | Business; Nebula Canvas; publish 90/10 | Brand kit→bulk variants→calendar; score-before-spend | **Build now:** variant/bulk generator + draft calendar. Posting only to linked accounts with approval; else ready-to-upload drafts. |
| Business/docs/meetings (D70–D73) | Business; Galaxy Workbench tabs | Prompt→deck editable cards; Q&A over own files w/ citations; meeting→CRM-style notes | **Build now:** deck cards + file Q&A + meeting notes. Catalog business = 206 — build core, embed the rest. |
| Tutor / exam plan (D76–D81) | Learning (catalog 366) | Goal+date daily loop; active recall; voice recall; photo→steps; readiness score | **Build now:** mastery loop (§4) — top consumer gap. Photo→steps on wired vision lane, honest fallback. |
| Wellness (D82–D86) | My Realm (partial) | Mood journal→reflection; gentle habits; crisis routing | **Build now:** non-medical journal/habit/reflection + crisis resources. **Queued/out:** therapy/diagnosis claims. Catalog strict wellness = 13. |
| Finance-education (D87–D91) | Business (partial) | Plain-language money school; subscription audit checklist; simulators | **Build now:** education + calculators/simulators. **Out/queued:** personalized advice, account aggregation without consented connector. |
| Life OS / productivity agents (D92–D98, D115–D119) | My Realm; Dreamweave Router; approvals | Morning briefing; goal staircase; habit heat-map; weekly review; capture→plan→approve→act | **Build now:** Day Weaver loop in My Realm (§4). Integration breadth via embed-launch/MCP catalog, labeled. |
| Search/research (D99–D104) | Search; catalog RAG cluster 1,004 | Citations everywhere; research tables/reports; collections; source-quality labels | **Build now:** source trail + research table (§4) on wired search lanes; key-pending lanes labeled. |
| Data/science (D105–D109) | Galaxy Workbench; Wonder Tools | Upload CSV→ask→chart→explain; formula transparency | **Build now:** in-browser data storyteller (free, no key). Catalog data_ml 1,646 is demos, not this. |
| Translation/accessibility (D110–D114) | Wonder Tools; Echo Orbit captions | Camera/conversation modes; glossary; describe-my-world; plain-language layer | **Build now:** captions/plain-language/glossary layer across worlds. **Embed-launch:** camera translation. Sign-language generation **queued** (quality/consent). |
| Creator repurposing (D120–D125) | Media Editor; Starframe Cinema; publish 90/10 | Long→clips finder; animated captions; title/hook kit | **Build now:** transcript clip-finder + caption styles + release kit (§4). |
| Shopping/travel/local (D126–D131) | Search (partial); catalog 48 | Compare-with-reasons; review synthesis; itinerary planner; price-watch honesty | **Build now:** planner/compare/research. **Embed-launch/launch-out:** booking/checkout. Never fake prices/inventory. |
| Security/privacy (D132–D136) | Owner controls (owner-only); user privacy settings | User-facing privacy scanner; scam-spotter education; export/delete clarity | **Build now:** user privacy center. SOC tooling stays owner/infra, not a user world. |
| Dev infra transparency (D137–D142) | Dreamweave Router; provider fabric | "Which lane ran this / credit cost / rerun" per generation; evals | **Build now:** run receipt (§4). Evals/observability owner-side. |
| Catalog discovery itself (§1) | Wonder Tools; tools 23,068/49 skills | /makers absorbs 38.7%; writing/companion/music/wellness/etc. have no catalog home; keyword tags describe build tech, not user skills | **Build now:** sub-tag taxonomy + world mapping + skill-tag translation layer; embed health re-checks before any B promotion. |

## 4. Recommended new skill clusters (genuinely new, original generic names)

Proposed names only — dedupe against the existing 49 skills and 154
makers before building; if a maker already does it, upgrade that maker
instead of adding a duplicate. All are functional patterns, original
names, no competitor naming.

| Proposed cluster | What it does | Home | Lane |
|---|---|---|---|
| **Memory Mirror** | Companion memory you can view/edit/pin/forget (facts, people, plans, preferences), with export/delete. | Companions / My Realm | Build now, free (own DB) |
| **Continuity Bible** | One character/world/style/brand bible reused by Tales, Cinema, Canvas, Songforge, companions — names, looks, voices, rules, references. | Multiverse-wide | Build now, free |
| **Consent & Rights Ledger** | Own-likeness/own-voice consent records, license notes per asset, publish rights checklist. Gates avatar/clone/cameo features. | My Realm / publish | Build now, free |
| **Source Trail** | Every research/answer claim carries citations, source type, date checked; research tables + collections. | Search / Learning / Business | Build now on wired search; some lanes key-pending |
| **Mastery Loop** | Goal+exam-date→daily plan, active recall, spaced repetition, wrong-answer→cards, voice recall, readiness score. | Learning | Build now, free (voice via Echo Orbit) |
| **Day Weaver** | Morning briefing, goal staircase, habit heat-map, weekly review, capture→plan→approve. Gentle streaks, no guilt mechanics. | My Realm | Build now, free |
| **Release Kit** | One creation→clips, captions, titles, descriptions, hashtags, thumbnail frames, posting drafts per platform. | Media Editor / publish 90/10 | Build now; posting approval-gated |
| **Transcript Studio** | Edit audio/video by editing text; filler removal; chapters; clip finder; show notes. | Echo Orbit | Build now (STT lane wired/key-pending per provider) |
| **Data Storyteller** | CSV/sheet→questions→charts→plain explanation, formulas shown, exportable story. | Galaxy Workbench | Build now, in-browser, free |
| **Money School** | Finance education: budget simulator, subscription-audit checklist, compound/debt visualizers, scam-spotter. No personalized advice. | Business / Learning | Build now, free |
| **Access Bridge** | Captions everywhere, plain-language rewrite, reading ruler/highlight, describe-this-image, glossary translation. | All worlds (layer) | Build now; camera/sign modes queued |
| **Local Scout** | Compare places/products/trips with reasons, review synthesis, itinerary builder, launch-out to book/buy. No fake prices. | Search / My Realm | Build now (research); transactions launch-out |
| **Privacy Sentinel** | User privacy center: what companions/apps remember, permissions, export/delete, phishing/scam education checks. | My Realm | Build now, free |
| **Take Comparator** | Side-by-side takes (song/video/image/text) with diff notes, pick/merge, version tree. | Songforge / Cinema / Canvas | Build now, free |
| **Scene Ledger** | Shot list with character/location/camera/continuity checks before rendering; catches bible violations. | Starframe Cinema | Build now, free |
| **Run Receipt** | Per generation: lane/provider, credits, time, seed/settings, rerun/remix button. Trust + reproducibility. | Dreamweave Router surface | Build now, free |
| **Embed Health Watch** | Scheduled re-check of B embeds + top E launchers (alive, framing, free-route still true); auto-demote broken ones. | Wonder Tools (owner-visible ops) | Build now; respect robots/ToS, low rate |
| **Voice Bridge Live** | Real-time translated conversation + companion voice calls with captions. | Echo Orbit / companions | Queued/key-pending (duplex lane) |

Deliberately **not** recommended: explicit companion lanes, therapy/
diagnosis, personalized investment advice, fake local inventory/prices,
auto-posting to unlinked accounts, SOC-grade security theater for
consumers, and any "1000 apps inside" claim — the honest claim is
595 run inside today (409 ours + 186 verified embeds) growing by
build/embed waves below.

## 5. Roadmap waves (sequenced, honest lanes)

**Wave 0 — Truth & taxonomy (build now, free).** Sub-tag the 22,659
(writing/companion/music/podcast/marketing/wellness/finance/travel/
accessibility homes), fix 3d→/characters and data_ml→/search labeling,
skill-tag translation layer, Embed Health Watch, Run Receipt. Exit
check: every catalog entry reachable from a user-meaningful world;
no B embed broken; counts in UI match 409/186/22,473 arithmetic.

**Wave 1 — Continuity + memory core (build now, free).** Continuity
Bible, Memory Mirror, Consent & Rights Ledger, Take Comparator, Scene
Ledger. This is the multiplier: one bible feeds Tales/Cinema/Canvas/
Songforge/companions. Exit check: same character stays consistent
across a story chapter, a storyboard, and a companion chat.

**Wave 2 — Daily-life loops (build now, free/wired lanes).** Mastery
Loop, Day Weaver, Money School, Privacy Sentinel, Access Bridge layer,
Data Storyteller, Source Trail. These fill the catalog-thinnest
consumer categories (learning 366, wellness strict 13, shopping/travel
48) with own functions instead of imports. Exit check: a user can run
a full day — briefing, study loop, creation, release kit — without
leaving Magic, with citations/receipts visible.

**Wave 3 — Creator pipeline (build now + embed-launch).** Transcript
Studio, Release Kit, brand-kit bulk variants, deck cards, meeting→
notes/tasks, game templates + remix, 3D turntable + embed-launch
pipeline. Curate B embeds per thin category (design 167, games 63,
business 206, 3d 213) instead of bulk-adding E entries. Exit check:
one recording → clips/captions/titles/drafts; every embed verified
framing + free-route at promotion time.

**Wave 4 — Key-pending presence/media lanes (queued on keys, no
spending).** Expressive TTS/consented voice clone, neural singing,
true stems, lip-sync presenter, photoreal video/native audio, Voice
Bridge Live. Each ships only when its free/keyed lane actually returns
results end-to-end, labeled with lane + credit cost; until then
embed-launch + honest in-app fallbacks (composition WAV, storyboard
render, browser voice) stay labeled as what they are.

**Wave 5 — Heavy/regulated (queued, explicit approval each).** Live
avatar video calls, 3D rigging/retopo quality, sign-language
generation, local transactions/booking inside Magic, any health or
finance feature beyond education. Needs GPU/duplex/consent/regulatory
review; hard bounds (spending, credentials, auth/billing/security,
publishing) unchanged.

Sequencing logic: taxonomy before imports (else new entries land in
/makers), bible/memory before presence (else companions/video drift),
daily loops before creator breadth (retention), embeds curated by gap
(not by signal — signal isn't comparable, §0), key-pending last and
never faked.

## 6. Top gaps, in one list

1. **Editable companion memory + group presence** — deep-tier
   differentiator; catalog strict-companion only 60. Build Memory Mirror.
2. **Continuity across worlds** — character/style/brand bible shared by
   story, video, image, music, companion. Highest leverage, free.
3. **Tutor daily loop + life-OS loop** — exam-date plan/active recall
   and morning-briefing/goal-staircase; catalog learning 366, wellness
   strict 13. Build Mastery Loop + Day Weaver.
4. **Catalog taxonomy** — /makers = 8,763 (38.7%); eight consumer
   clusters have no catalog home; tags describe build tech (gradio
   6,350) not user skills. Fix before importing anything else.
5. **Creator repurposing** — transcript→clips/captions/release kit;
   podcast/audiobook catalog only 46. Build Transcript Studio + Release Kit.
6. **Thin-category depth** — games 63, design 167, business 206, 3d 213:
   curate verified embeds + own templates; bulk E imports won't fix these.
7. **Presence/media quality lanes** — singing, clone, lip-sync,
   photoreal video, live avatar calls: key-pending/queued, embed-launch
   meanwhile, never relabel fallbacks.
8. **Trust surfaces** — Source Trail citations, Run Receipt lane/credit
   transparency, Consent & Rights Ledger, Privacy Sentinel: cheap,
   free, and exactly where leaders are weakest.

## 7. Method & sources note

Catalog: local Python parse of `apps/api/data/free_ai_directory.json`
(22,659 entries, all counted; fields per `meta.fields`) and quoted
tier arithmetic from `apps/api/data/integration_tiers.json`
(409 + 186 + 22,473 = 23,068; 595 run inside). Deep tier: author
knowledge summarized as generic workflow patterns + three web searches
2026-12-23 (companion/avatar feature comparisons; AI tutor/life-OS
listings; image/video/music creator-tool roundups). Search-result
claims about individual companies' finances/pricing were **not** relied
on and are not repeated here. No competitor UI, copy, assets, prompts,
or code were copied; competitor names appear only in §2 of this
research doc and must not migrate into visible UI, maker names, or
marketing claims.
