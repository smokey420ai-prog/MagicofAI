# Dec 19, 2026 — AI 3D Companions + Talk-to-Talk + TV/Movie Makers

Owner direction: "You're missing AI 3D companions and talk to talk on
everything", then "TV show making with AI and movie making with AI",
then "put them things on the $50/month too".

## AI 3D Companions
- API `apps/api/routers/companions.py`: `GET /v1/companions/catalog`
  (8 presets, forms/voices/personalities/effects), `GET/POST
  /v1/companions`, `GET /v1/companions/{id}`, `POST
  /v1/companions/{id}/chat`. Saved as real Character rows (Character
  Forge + Universe Library), per-companion memory on sheet JSON
  (last 40 turns), chat via model gateway (1 credit), personality in
  prompt, never claims human.
- Web `/companions-3d`: gallery, creator (name/form/personality/
  voice/effect/colors), live 3D preview, chat, Talk button per
  companion. `Companion3D.tsx`: three.js stylized companion (wizard/
  guardian/explorer/sprite/scholar/dragon-rider variants), idle
  bob/blink, speaking mouth/arm, effect aura particles/rings, drag
  orbit + wheel/button zoom, reduced-motion + WebGL fallback.
  Honest: stylized real-time 3D, not rigged photoreal.
- Nav: sidebar "AI 3D Companions", Create hub, Makers card,
  Companions page cross-link.
- Tier: `ai_3d_companions` Creator+/Pro/Studio/trial, owner unlimited.

## Talk-to-talk on everything
- API `POST /voice/talk`: audio -> AssemblyAI cloud STT (or text) ->
  Gody/companion reply (gateway/companion memory, 1 credit, no TTS
  double-charge) -> ElevenLabs MP3. Honest errors, never faked.
- Web `TalkToTalk.tsx` mounted in user + owner layouts (every page:
  home, makers, companions, TV/movie, owner): floating Talk button,
  mic recording, browser speech-recognition fallback, ElevenLabs
  audio with browser TTS fallback, hands-free loop, typed fallback,
  mic-permission errors, `magic:talk` event for per-companion/agent
  voice. Tier: `speech_to_speech` Starter+ (incl. Studio), owner
  unlimited.

## TV Show Maker + Movie Maker
- API `apps/api/routers/tv_movie.py`: `POST /v1/tv-movie/generate`
  (kind tv|movie, idea/genre/tone/episodes) -> title, logline, cast,
  season/episodes or acts, scenes, script, storyboard images
  (Pollinations URLs, AI Horde fallback noted), trailer package;
  saved as Project rows (Universe). `GET projects`, `GET project`,
  `GET export` (JSON package), `POST voiceover` (trailer/dialogue/
  script via ElevenLabs).
- Web `/tv` (TV Show Maker) + `/movies` (Movie Maker), shared
  `TvMovieClient`: generate, storyboard grid, cast, structure,
  script, trailer/dialogue voiceover audio, export download, saved
  projects, Talk button voice control. Nav/create/makers entries.
- Honest limit everywhere: script+storyboard+audio production
  package; persistent full video rendering labeled, never claimed.
- Tier: `tv_movie_studio` Creator+/Pro/Studio/trial, owner unlimited.

## Studio $50/month
All four explicitly listed on Studio card (pricing page via
`lib/tiers.ts`), plans endpoint features (`core/plans.py` PLANS
studio), and `FEATURE_GATING_MATRIX`. Studio inherits Creator
features + highest caps; trial keeps full Creator access; owner
unlimited. Pricing/trial/credits/no-refund/auth unchanged.

## Verification
- Targeted API tests (throwaway SQLite, fresh trial user): catalog
  unlocked, create companion, chat+memory, Universe contains it,
  talk reply, companion talk; TV + movie generate (cast/structure/
  script/storyboard/trailer), export, voiceover endpoint, Universe
  projects. All pass.
- `tsc --noEmit` clean; production build clean (`/companions-3d`,
  `/tv`, `/movies`).
- Live verification after deploy: fresh trial user on live API +
  pricing page Studio features (see report).

Studio $50 = everything included (219 features; only owner-only rules_engine + analytics_platform excluded), 10,000 credits/mo, highest caps. Pricing copy says so.
