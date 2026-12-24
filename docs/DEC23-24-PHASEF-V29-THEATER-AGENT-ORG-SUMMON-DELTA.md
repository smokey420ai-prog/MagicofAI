# v29 Phase F + Magic Theater Planet + Agent Organization + Voice Summoning — Delta

Date: Dec 23–24, 2026. Status: **LOCAL ONLY — not pushed/deployed/live.**
Live remains v28 Detail+Graphics, exactly **1,000,153 base planets +
James-published additions**. Deploy needs James's exact approval
("Approve GitHub push and deploy v29"). No spending, test charges,
keys, or HQ sync in this wave.

## James directives folded in
- Dec 23 11:53 PM keep working/building/upgrading everything (Phase F sweep)
- 11:56 PM avatar human movement voice/touch/controller, companion commands,
  whole-app voice, install + saved sign-in, fine detail everywhere
- 11:58 PM living faces: expressions/personality/feelings, talking lip-sync,
  blink/breathe idle for avatar + every character/citizen
- 11:59 PM epic fine detail + depth everywhere incl. spaceships
- Dec 24 12:01 AM Magic Theater Planet: legally-free movies/TV list, 4K where
  true, own movies/TV saved + downloadable to phone
- 12:03 AM user-published movies/TV auto-go to Theater for everyone
- 12:04 AM Magic Originals + agents automatically make movies/TV, HD CGI,
  free internet movies/TV
- 12:06 AM Theater teammate agents; 5,000 agents run whole app, build more
  agents as needed; personal agents for James for anything in the app
- 12:07 AM Theater agents auto-make + auto-publish WITHOUT per-title
  approval, very detailed AI+CGI, 4K definition target
- 12:10–12:11 AM voice summoning, THREE equal phrases:
  "I summon Magic of AI" · "Magic of AI, I summon you" · "Magic of AI summon"
  + make sure all users know + Summon Manual/rules/details manual

## Phase F defects fixed (money/credits first)
1. Workbench Inkstar local grammar/summarize free → 1 credit receipt.
2. CPU Studio edit/render free → 1 credit on success, cancelled uncharged.
3. Starcut photo/snapshot/clip downloads free → 1 credit success-only.
4. Orbit Life explain/family generators free → 1 credit.
5. Shared `lib/localToolCharge.ts` server receipt (idempotent, 402 opens
   current-world Credit Pack Store, locked blocked, owner 0).
6. Brain summary count truth (250,153 app/tool, 200,614 runs-inside, 80 skills).
7. Living-face sentiment substring bug ("crystal"→"cry").
8. Stale test assertions updated to current truth only (80 skills,
   1,000,153, SW version match) — no security/money assertion weakened.

## Movement + voice + living faces + epic detail
- `lib/avatarMovement.ts` engine (walk/run/stride/collision/targets,
  companion follow/stay/come/fetch/scout/guard), `AvatarMovementStage`
  (tap/joystick/WASD/gamepad/voice/typed, pickup/carry/drop/talk,
  quest collect + talk 1 credit, movement free, reduced-motion teleport).
- `lib/voiceCommands.ts` parser + `VoiceCommandBar` global opt-in voice
  (navigate/search/store-open/movement/companion/help/mute; voice never
  buys/pays/withdraws/deletes). Manifest shortcuts; saved sign-in is the
  existing 7-day HttpOnly session (password never stored; no passkey/
  biometric claimed). PWA cannot wake from locked/background — said plainly.
- `lib/livingFace.ts` + `LivingFace.tsx`: 16 expressions, distinct seeded
  features, blink/breath/gaze idle, viseme lip-sync, sentiment/personality,
  LOD full/simple/silhouette, reduced-motion, no camera/biometric inference.
  Wired: movement figures + epic showcase + Theater cast + agent org faces.
  Rollout to every portrait/chat surface still queued (honest).
- `lib/epicDetail.ts` + `EpicDetailShowcase`: deterministic planet/
  character/spaceship fine detail (layers, panels/rivets/windows/interiors,
  registry, fingerprints). Generator+showcase wired; per-surface rollout queued.

## Magic Theater Planet (`/magic-theater-planet`)
Count decision: flagship transformation of an existing movie-class slot —
base stays exactly 1,000,153, no silent inflation.
- Legal catalog: 10 rights-audited titles streamed from Internet Archive
  embeds with license/rights basis/attribution/resolution per title:
  CC-BY open movies Big Buck Bunny, Sintel (**only true-4K-at-source**),
  Tears of Steel, Elephants Dream (downloadable per CC-BY); public-domain
  Nosferatu, Caligari, Phantom of the Opera, Hands of Orlac, Carnival of
  Souls, Night of the Living Dead (stream + source link, no in-app
  download claim). No piracy/stream-index/unauthorized/DRM bypass.
  Legal TV seasons join only after per-episode rights audit (honest queue).
- Magic Originals slate: 8 originals, 4 playable CPU animated shorts now
  (canvas, living-face cast, captions/transcript, 720p labelled), 4 in
  pipeline with stage shown — never fake-playable.
- Agent auto-production (`core/theater_production.py`,
  `POST /v1/theater/agent-studio/auto-produce`, owner/Sovereign-triggered
  or workforce schedule): generates original title/scenes/dialogue/
  captions/detail+CGI spec, runs mandatory gates (originality/IP, rights,
  moderation/rating, story, visual consistency, living faces/lip-sync,
  captions, audio, resolution truth). Pass = **auto-premiere without
  per-title approval** (standing authorization); fail = held draft with
  reason. 2160p master target + adaptive renditions; **4K badge only after
  verified 2160p render** — HD playable now, 4K render queued, native vs
  AI-enhanced vs HD labelled. Agent originals James-owned.
- User publish (`POST /v1/theater/publish`): attestation + streaming-license
  consent, moderation/franchise-piracy scan, 1 credit on success (owner 0),
  auto-lists Theater + Starwire index; no playable media = pending, never
  public/charged. Ticket watch 90% creator / 10% James, idempotent,
  paid stream withheld until ticket succeeds, creator/owner free,
  unpublish, free report (3 reports auto-hold), one-of-one sale only if
  creator lists for sale (90/10, transfer rules unchanged). No refunds.
- Own media: private screening room, files in phone IndexedDB (cloud
  upload NOT claimed), resume/speed/captions .vtt/PiP/fullscreen/download
  back/delete, lawful-link import with attestation, 2 GB safety limit.
- Watch party host 1 credit + invite code/link; cast living faces,
  districts, quests, Three Hidden Moons clue, Credit Pack Store.
- Credits: browsing/previews free; watch session 1 credit (legal/originals)
  or creator ticket; download/party 1 credit where permitted; owner free.

## Agent organization (owner-only, Sovereign command center)
- 12 Theater teammate agents (showrunner, writers, director, storyboard,
  casting, CGI/animation, voice, music, editor, captions/accessibility,
  rights/QA, premiere) — named, personalities, expressions, voice profiles.
- 8 personal agents for James (Sovereign chief of staff, research, builder,
  upgrader, theater, money reporter Sovereign-only, reminders, projects).
- 4 agent architects: spawn specialists (`/owner-assistant/org/spawn`)
  sandbox → eval gates → activate standby; pause/kill/retire; dedupe;
  least-privilege, James-only memory scope, audit log; hard-bound tasks
  refused. Roster expands beyond 5,000 roles.
- Whole-app coverage map: 25 areas → existing 5,000-roster divisions +
  commanders (operations, planet/feature/skill builders, QA/fix/security,
  brain/RAG, search/media, economy support, moderation, presence, home/
  ship/avatar, studios, Theater, Starwire/promo drafts, provider health,
  DB/sync, support, analytics owner-only…).
- Talk to any named/spawned agent speech-to-speech (browser STT/TTS +
  captions + living face); hard-bound requests refused to James-explicit
  panels. Governance: low-risk auto-run logged/rollback; spending/
  credentials/auth-billing-security-financial/pricing/deletion/
  withdrawals+passkey/main publish/public posting always James explicit.
  Honest concurrency: standby roster, active pools within free quotas/CPU.
  Public copy never advertises the workforce; require_owner server-side.

## Voice summoning + Summon Manual
- Three equal phrases in parser (`SUMMON_PHRASES`, `detectSummon`):
  "I summon Magic of AI" · "Magic of AI, I summon you" · "Magic of AI summon"
  (+ Multiverse alias, ASR variants "magic of a i", punctuation/case).
  False-trigger guard: phrase must start the utterance with both
  "summon" + "magic of ai"; remainder command executes
  ("Magic of AI summon, open planets").
- Gody summoning: living-face glow/pulse, spoken greeting, captions,
  listening starts; onboarding card first visit (practice/skip/manual,
  shown once), phrases taught prominently in voice panel, nav label,
  manual header + Summon Test (voice/typed, all three try-buttons).
- `/manual` Summon Manual + Rules/Regulations + Details Manual:
  searchable, read-aloud per chapter, 9 chapters (summoning, planets,
  Theater, avatar/companion/faces/movement, quests, credits/tiers/trial/
  allowances/packs, rules incl. no-refunds/one-of-one/90-10/home 15-3-2/
  safety, accessibility, support/troubleshooting), legal links, version/
  date, public-safe (no owner internals). Voice: "open manual" / "rules".
- Honest OS limit everywhere: summoning works app-open + mic enabled;
  no locked/background wake-word claim; install + OS shortcut guidance.

## Verification (local)
- Backend: `test_dec24_theater_agent_org.py` 8 passed (rights/resolution
  truth, originals honesty, publish→Theater+Starwire, ticket 90/10 +
  replay + withheld stream, gates/pending/moderation/consent, report-hold,
  org counts, owner-only + spawn lifecycle + talk refusal, auto-produce
  pass-premiere/fail-held). Phase F v29 suite passed with it (13 total).
- Fixed suites rerun: completeness v26, mega studios, mega research,
  owner assistant — pass after stale-assertion updates (80 skills).
  Credits-everywhere passes per-file (11); combined-process run shows the
  known shared-temp-DB isolation failure (owner email unique) — suite
  isolation still queued, not a product defect.
- Summon parser Node QA: 7 summon variants pass, 6 false triggers rejected,
  remainder + manual route verified.
- Web `tsc --noEmit` clean; production `npm run build` passes
  (/manual + /magic-theater-planet routes present).
- Earlier Phase F: movement/voice/living-face/epic Node asserts
  (2,000/2,000 fingerprints), live v28 smoke (counts/samples/404/docs/
  Sovereign denials) — see summary; v29 itself NOT live.

## Honest limits / queued
Movement plaza slice (planet-scene rollout queued); LivingFace/epic-detail
per-surface rollout queued; legal catalog 10 titles (expand only with
per-title rights audit; legal TV per-episode audit queued); originals
720p canvas, 4K renders queued not verified; own-media on-device only
(R2/B2 keys pending James); watch-party synced chat via presence rollout;
agent talk role-aware labelled (real work via Sovereign dispatch/approvals);
backend suite isolation; first real Stripe charge still unproven.
James steps: approve deploy; eyeball v29 after deploy; Use AI other
Google account; paste provider keys in Vercel; Stripe Connect; HQ sync.
