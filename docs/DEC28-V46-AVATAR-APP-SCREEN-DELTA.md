# v46 Avatar App Screen + One VR Game — Dec 28, 2026

James approved Dec 28, 2026 4:00 AM EST. Built on live v45 final a3aa53e.

- Avatar app screen: tell avatar/companion voice/text what app to launch or what you are trying to do; confirm; avatar auto-launches on translucent bluish VR mini screen (same style as video screen). Inside tools run inside (same-origin frame, shell chrome hidden inside frame); launch-only labelled official handoff via launcher, never faked. Cost shown inside, success-only, James 0. Companion assist/idle animations/block invisibility unchanged.
- Controls: analog stick = mouse cursor, bottom CLICK button = clicker, hold+stick drag, scroll toggle, mini on-screen keyboard (phone), computer mouse + keyboard parity, gamepad left-stick/A/B/Y, arrow-key cursor + Enter click, Esc close, aria dialog/slider/labels, reduced-motion no pop.
- One VR game: portal transition + loading-scene flash between areas, HUD/Menu/Phone persist, desktop/phone parity, reduced-motion/data-saver instant, signed-out/pricing/legal readable gates.
- Security: frame-ancestors 'none' -> 'self', X-Frame-Options DENY -> SAMEORIGIN (own pages only; third-party framing still blocked).
- Kept: Magic of AI Multiverse name, orb-galaxy emblem, no Gody UI, exact 1,000,153, pricing/no-refunds, owner no subscribe/pay, free/cloud/CPU/keyless. Manual v14, SW v46.
- Honest limits: browser CPU VR-feeling, not headset VR/Unreal/film CGI; signed-in phone eyeball is real check; Starstream/Rewind key-pending.

- Content budget (James Dec 28 4:05 AM): per-planet streamed/generated content budget up to 1-2 GB over visits via lazy on-demand chunks, LRU runtime-cache eviction, user-visible cache cap (250MB-1GB, default 750MB) + clear-cache + storage used in Menu, data-saver visit cap 25MB (250MB normal). NOT a 1-2GB initial JS bundle/download: PWA install shell target <10MB, initial planet JS lean (separate streamed-content budget). lib/contentBudget.ts + StorageBudgetPanel.

- Cloud multi-server (James Dec 28 4:08 AM): logical data-shard architecture labels/health pointers in owner Menu (15 stores + CDN/cache/service-worker + Neon/Vercel serverless), game streams from cloud, phone installs small PWA shell only, NO required third-party cloud app download; optional user-chosen Drive/Dropbox export links in Menu storage panel, nothing auto-uploads. No paid servers/spending. Manual explains cloud gigabytes vs phone shell+cache cap.
- Payload: planet 173.5 -> 149 kB (PlanetSceneStage lazy wrapper keeps species data out of first load); shared 88.8 kB (0.2 over 88.6, framework chunk-map; reported honestly).

- Cloud capacity (James Dec 28 4:12 AM): ~2TB logical cloud content capacity target across shards/object storage/CDN/generated-on-demand (seeded generation = addressable without storing TB), phone shell+cache cap light install, full VR features per spec, owner Menu capacity/health labels, Manual plain. Honest free ceilings today: Vercel/Neon free quotas, R2/B2 key-pending; no paid storage/spending; target vs current quota labelled, generated/streamed not stored terabyte.

- Cloud budget raised (James Dec 28 4:15 AM): TWO terabyte logical cloud content target across shards/object/CDN/generated-on-demand; install stays light phone shell+cache cap, everything cloud; honest current free quota vs target, R2/B2 key-pending, no paid storage/spending.

- Best VR experience (James Dec 28 4:24 AM): Menu VR quality Auto/HD/4K-where-measured + comfort toggles (vignette/snap/teleport/seated/reduced-motion) device-saved; presence/embodied/environmental/comfort research implemented original (WebXR-detect/stereo/gyro/gaze/spatial/haptics/grab-climb-steer/cinematic lighting-depth-crowds-weather/social presence/wrist inventory from v45, surfaced in Menu); adaptive HD/4K honest labels, FPS/LOD, no copied VR IP, CPU phone VR-feeling, no spending.

- Owner privacy shield (James Dec 28 4:29 AM): owner wrist/first-person menu screen pops in front of James eyes only; all other users see BLACKED OUT screen, no owner content/title leak, block invisibility; ordinary users translucent video-style menu screen others can kind of see per privacy labels. Trial/subscriptions/packs/pricing/no-refunds unchanged; earnings to James business account, withdrawal Sovereign explicit approval+passkey, no auto scheduler, owner-only (unchanged, verified denials). Manual public-safe generic black shield, no owner internals.

- Auth backgrounds + login/install kept (James Dec 28 4:30-4:31 AM): sign-in/register rotating original cinematic gameplay scene montage (hub/planets/Royale/Theater/avatar-companion/studios) CPU canvas lazy, contrast overlay, reduced-motion/data-saver stills, no autoplay audio/IP; own email/password only no Google sign-in, PWA install, /update rescue, owner session/accounts/creations/credits preserved — verified live gates.
