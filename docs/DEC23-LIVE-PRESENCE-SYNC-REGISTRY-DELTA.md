# Dec 23, 2026 — Live Presence + Sync + Registry Merge Delta

Wave after verified-live commit `318521b` / SW v17. This wave is
**v18 `v18-2026-12-23-live-presence-sync`** once deployed and verified.
Do not describe it as live until the deployment checks in the final
report pass.

## 1. James-published additions merge everywhere

- Only `main_multiverse_additions.status='published'` rows extend
  public surfaces. Drafts, proposals, rolled-back and test records
  never inflate counts.
- Dynamic public total = **200,153 base + James-published planet
  additions only**. `by_class`, `classes[]` (including non-featured
  classes), skills total, browse/search, detail, taxonomy/learning
  paths, Multiverse Network graph/neighbors/journey/recommendations/
  events, Starwire additions + universal index, Surprise Jump,
  database map registry block, and sitemap shards all read the same
  merged registry.
- Browse computes addition summaries once per request.
- Counts/Starwire-additions/taxonomy/sitemap-shards use a 30-second
  fresh cache so publish/rollback shows quickly; other registry reads
  keep the longer public cache.
- Sitemap XML is served on the **web domain**:
  `/planets/sitemap.xml` index + `/planets/sitemap/{shard}.xml`
  shards (5,000 public preview URLs each; `james-published-1` only
  when additions exist). Robots lists both sitemaps and disallows
  signed-in/owner/update routes. Planet detail pages server-fetch
  name/description and emit canonical + OpenGraph/Twitter metadata.
- Starwire reports now **persist**: `POST /marketplace/starwire/reports`
  validates/moderates first, writes the report row and the 1-credit
  publish charge together (owner 0), is idempotent per key, appears
  in the universal index as `status=published`, and cannot be bought.
  Blocked/locked/insufficient attempts roll back uncharged. Starwire
  UI merges marketplace + James additions + dynamic counts, maps all
  index categories, and renders published items as portals/reports,
  never as buyable copies or sold items.

## 2. Frontend server sync

- `apps/web/lib/userSync.ts` curates the exact local keys that may
  sync; nothing else leaves the device. Groups: home galaxy
  (planets/invites/quests), quest progress + citizen mini-quests +
  stars, friendship/journal, brain memory, ship garage/fleet/crew/
  hologram, avatar/companion looks, Royale stats, settings,
  network prefs, Starquest save, Open Universe, companion world,
  studio projects/handoffs, Oracle Lantern history/collections.
- `ServerSyncBridge` (root layout) loads one sync-export when signed
  in, hydrates account copy (first-sync local backup kept), seeds
  empty server groups from device, observes curated local writes,
  debounces versioned uploads, queues offline/unreachable changes in
  localStorage, retries on reconnect, and surfaces 409 conflicts as
  **Keep mine / Use server copy** — never a silent overwrite.
- Signed-out/unreachable state is labelled on-device only. Healthy
  sync is quiet; queued/conflict/hydrated states show a dismissible
  status (hydrated offers Reload for already-open screens).
- Shared-browser account guard: if the device last synced a
  different account, its local copy is backed up and never uploaded
  into the new account; the new account's server copy wins.
- Uploads always send `base_version` (0 on first create), payloads
  over a 150k safety cap stay on-device with a trim note, and
  deleting a server copy sets an opt-out so the next load does not
  resurrect it (a later explicit change resumes sync).
- Synced progress/cosmetics are convenience copies only; credits,
  purchases and ownership are verified by server records, never by
  user-writable sync blobs.
- Settings adds account-sync status, export synced state JSON, and
  per-group **Delete server copy** (on-device fallback untouched).
  Favorites/history keep their existing server state; block lists
  remain server-enforced via the block API.
- Tenant isolation is server-side by authenticated user; the client
  never sends a user id as authority.

## 3. Live multiplayer presence slice

- Planet detail pages include `PlanetPresencePanel`: presence is
  explicit opt-in (Join/Leave buttons; public preview never
  auto-heartbeats), heartbeat every 15s while joined and visible, 45s TTL, 50 real explorers per instance, 20
  named shards + overflow, leave on unmount, appear-offline toggle,
  emotes, party code, guild name, party-voice opt-in preference
  (stranger voice off; no voice transport claimed until verified).
- Real users are badged 👤; AI citizens 🤖 and never counted as real
  users. Ghost fallback is labelled when no other real explorers are
  present. Signed-out preview explains sign-in and shows no fake users.
- Nameplates use the account display name (client-supplied names are
  ignored, anti-impersonation). Party codes are join secrets:
  redacted for non-party peers, who only see "in a party". Chat that
  creates a presence row respects the appear-offline choice.
- Moderated proximity/party/guild text chat: links, emails, phone
  numbers, password/key/card sharing, self-harm encouragement, spam
  and duplicates blocked; 12 messages/minute rate limit; report per
  message; block from nameplate.
- Personal block remains mutual invisibility/silence only across
  peers and chat; third users still see both people; nobody is
  kicked, banned, or notified.
- Presence/chat/emotes/block/report are included safety/social
  features. Planet entry, actions, quests and travel still follow
  allowance + credits shown first, success-only, owner free.
- Magic Royale opponents remain labelled AI bots; this wave does not
  claim real-time human Royale matches. Planet presence is the live
  human slice.

## 4. Counts, copy, version

- Stale `150,153` surfaces fixed to the 200,153 base universe.
- Static surfaces now say **200,153 base + James-published additions**
  where the exact total can grow; dynamic surfaces fetch counts.
- SW/version bumped together to v18; `/update` rescue kept and its
  metadata refreshed; `/planets` + `/network` added to SW shell
  precache (public previews only; API/auth never cached).

## 5. Verification (local, pre-deploy)

- Backend: `test_dec23_next_wave_registry_sync_presence.py` — 5 passed
  (publish/rollback merge everywhere, sync export/delete, presence/
  chat/block/report/leave, Starwire report persist/idempotent/not
  buyable, classes/surprise/databases dynamic totals).
- Regressions: registry/network/creation, unique marketplace/
  Starwire, credits-everything/owner-only-free, personal block,
  subscription lapse/lockout, owner gateway/home galaxy, pricing/
  skills/credits, public docs exposure — 37 passed, 1 stale
  expectation updated (`ghost_labelled` →
  `live_heartbeat_ghost_fallback`) and re-passed.
- Web: `npm run typecheck` passed; `npm run build` passed
  (154 static pages; `/planets/sitemap.xml` and
  `/planets/sitemap/[shard]` routes present).
- Trademark/stale-count grep on new surfaces: clean.

## 6. Honest limits / next queue

- Presence is heartbeat polling on free/serverless CPU, not a
  persistent socket world; capacity/sharding/TTL are labelled.
- Party voice is opt-in preference only until a free, verified voice
  transport is wired; text chat is live.
- FFmpeg.wasm/ONNX WASM remain queued unless size/licence/performance
  prove out; CPU Studio presets/render proof remain the shipped path.
- Provider lanes that need keys in Vercel stay labelled key-pending;
  no keys in chat, no top-ups, skipped providers not pushed.
- HQ public-only update is prepared in
  `docs/HQ-PUBLIC-ONLY-UPDATE-DEC23-LIVE-PRESENCE-SYNC.md` for James
  to review; James taps Share → Sync. Nothing private is in it.
