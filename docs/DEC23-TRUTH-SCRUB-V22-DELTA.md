# v22 Truth Scrub + Flagship Citizen Polish — Dec 23, 2026 (local, awaiting approval)

Built while v21 Provider Health push/deploy runs in parallel. No v21 file
touched (providerHealth.ts, ProviderHealthPanel.tsx, search/page.tsx,
version.ts, sw.js, v21 delta). Version/SW bump to v22 happens only after
v21 is live, as part of the approved v22 push. Live at build time: v20
flagship depth, exactly 200,153 base planets + James-published additions.

## Evidence behind the scrub

- Server FFmpeg was only ever a `shutil.which("ffmpeg")` probe in
  `brain_image_media.py` / cartoon / moving-picture-book cores — it never
  assembled video, and no binary is bundled for Vercel serverless. Copy
  claiming "FFmpeg video assembly / FFmpeg Ken Burns" was unproven.
- Real animated motion today: browser CPU Canvas captureStream +
  MediaRecorder WebM (Starframe Cinema, CPU Studio Panel), labelled
  animated, no GPU required. FFmpeg.wasm/ONNX remain queued, not bundled.
- Freesound (owner-skipped Dec 19, 2026) was still listed as an audio
  source in web copy and API artifacts; nothing was ever fetched from it.
- An "NVIDIA NIM" option was still offered in the BrainCoreClient
  learn-from provider dropdown (owner skipped NVIDIA; never push it).
  Backend adapter remains dormant/unrouted for users; UI offer removed.
- Fine-tune recipe copy said "Training runs on a free cloud GPU
  (Colab/Kaggle)"; truth: recipe generation only, training is optional
  external work the user runs; nothing trains inside the app, no GPU
  required to use Magic of AI Multiverse.
- Stale planet counts (150,153 / 23,068 / 10,246 / 9,897 / 5,872): none
  found in user-facing web. Groq/SambaNova/Pexels/DeepL: no user-facing
  offers found (only exclusion notes in API comments/registries).
- Photoreal/singing/lip-sync/multiplayer claims audited: already
  honestly labelled (animated storyboard, no singing claimed, bots
  labelled, roadmap wording).

## Changes (10 files + version/sw at push time)

Web:
- `apps/web/lib/brain.ts` — image_media / cartoon_maker /
  moving_picture_book_maker hints, blurbs, provider label: browser CPU
  Canvas/WebM motion, ccMixter/Openverse CC audio, Freesound removed.
- `apps/web/components/BrainCoreClient.tsx` — same copy scrub in comments
  + visible strings; NVIDIA NIM dropdown option removed.
- `apps/web/components/LinkedInToolsClient.tsx` — fine-tune copy truth.
- `apps/web/components/FlagshipDepthPanel.tsx` — citizen cards now show
  personality, mood, hobby; all 8 citizens reachable (4 + native
  expandable "Meet the other 4 citizens", 44px summary, focus ring).

API:
- `apps/api/core/brain_image_media.py` — Freesound removed from licenses
  and artifact list; video branch reports browser-CPU WebM truth, no
  server path leak, `motion: browser_cpu_canvas_webm`.
- `apps/api/core/brain_cores/cartoon_maker.py`,
  `moving_picture_book_maker.py` — META/method/free-tier/motion/missing
  scrubbed; unused FFmpeg probe removed; motion no longer reported
  "missing" when frames/pages succeed.
- `apps/api/core/brain_cores/image_media.py`, `apps/api/core/brain.py` —
  registry copy scrubbed.
- `apps/api/core/motherboard.py` — FFmpeg substrate entry replaced with
  Browser CPU Canvas/WebM motion entry (FFmpeg.wasm queued honesty).

## Verification

- Web typecheck passed; production build passed (shared first-load
  87.7 kB). Note: local tree already contains v21 files; build covers
  v21+v22 together, deploy order still v21 first.
- Python compile clean on all touched API files.
- Direct core exercise: `brain_image_media.run("make a video with
  music")` → artifacts [browser_cpu_canvas_webm, ccmixter, openverse,
  ai_horde], no Freesound anywhere, honest done/missing. Cartoon and
  moving-picture-book META contain no FFmpeg claim.
- Grep: user-facing web FFmpeg/Freesound mentions now only the honest
  CpuStudioPanel "FFmpeg.wasm queued, not claimed bundled" comment.
- Live spot-checks during build: counts exact 200,153, API /docs 404,
  /owner/revenue 401 unauthenticated, live SW still v20 (v21 deploying).

## Honest limits / next queue

- Signed-in visual pass still James's eyeball after deploy.
- Backend NVIDIA NIM adapter + KeyForge slot remain dormant code
  (owner-skipped, unrouted); removing them entirely is a later cleanup
  if James wants zero trace. Nemotron via OpenRouter free router is a
  served model, not a pushed NVIDIA provider — unchanged.
- Royale human lobby / party voice / FFmpeg.wasm / ONNX: still queued
  only if free/safe/size/licence/performance prove out; bots/ghost/CPU
  paths labelled.
- Approval needed: "Approve GitHub push and deploy v22" — push the 10
  files above + this delta + version.ts/sw.js bumped to
  v22-2026-12-23-truth-scrub AFTER v21 live proof; verify Vercel READY,
  /update + SW v22, counts exact, flagship panel citizens expand,
  brain copy scrubbed, pricing/legal, docs 404, Sovereign denials.
