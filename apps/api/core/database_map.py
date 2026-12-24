"""Multi-database architecture map (Dec 23, 2026 7:03 PM EST, James:
"Make multiple databases to hold the app and website so it runs
perfectly").

Honest physical-vs-logical map on free/cloud constraints: one Neon
Postgres (free tier) holds durable tenant/money state in logical
schemas by workload; the 1,000,153-planet catalog lives in sharded
datasets + deterministic generators + in-process index + CDN/SW
cache; media object storage (R2/B2) is code-ready pending James key
paste. No paid databases/servers purchased; paid scale path only
with James explicit approval (owner-spend gate). "Perfectly" =
engineered targets + tests + degraded fallbacks labelled, never an
absolute guarantee.
"""
from __future__ import annotations

STORES = [
    {"id": "identity_billing", "name": "Identity & Billing DB",
     "physical": "Neon Postgres (logical schema)",
     "holds": "users/auth, subscriptions/trial/lock, credits ledger, "
              "packs, Stripe webhook state, planet allowance explored "
              "ledger",
     "consistency": "strong; idempotency keys on grants/charges/"
                    "webhooks; money never client-authoritative",
     "status": "live"},
    {"id": "planet_registry", "name": "Planet Registry DB + Sharded Catalog",
     "physical": "sharded JSON datasets (5 directory shards) + "
                 "deterministic generators + in-process search index "
                 "+ CDN/SW cache; registry meta/audit row in Neon",
     "holds": "1,000,153 planets by class/ID (250,153 app/tool = "
              "49,725 directory + 428 in-app + 200,000 generated AI app "
              "worlds; 250,000 movie + 250,000 game + 250,000 TV incl. "
              "80,000 TV Cartoon Planets), fingerprints, "
              "features/skills/theme/population, featured records, "
              "search index, detail seeds",
     "consistency": "immutable catalog version; exact counts audited; "
                    "detail regenerates from seed",
     "status": "live"},
    {"id": "citizen_brain", "name": "Character/Citizen Brain DB",
     "physical": "seed-generated profiles + Neon delta rows "
                 "(user_sync_state: friendship_journal, brain_memory)",
     "holds": "featured cast, citizen state deltas, friendship/"
              "reputation/journal/brain memory, relationships",
     "consistency": "profile deterministic; deltas versioned sync, "
                    "conflict = 409 merge prompt, never silent overwrite",
     "status": "live (sync API); per-citizen rows only for met/"
               "befriended citizens"},
    {"id": "quest_game", "name": "Quest/Game DB",
     "physical": "Neon sync blobs (quest_progress, royale_stats) + "
                 "seeded quest/mini-game generators",
     "holds": "quest progress/chapters, citizen mini-quests, "
              "mini-game bests/leaderboards, Royale, Three Stars "
              "state, rewards anti-farm caps",
     "consistency": "rewards server-capped; progress versioned sync",
     "status": "live (sync API); leaderboards opt-in real users only"},
    {"id": "home_galaxy", "name": "Home Galaxy DB",
     "physical": "Neon sync blob (home_galaxy) + tenant rows; "
                 "invite/permission enforcement server-side",
     "holds": "galaxies/invites/permissions/planets (15/3/2)/quests/"
              "custom local features-skills/guests",
     "consistency": "tenant isolation; invite-only, undiscoverable; "
                    "marketplace listing grants no access",
     "status": "live (sync API + builder); invite rows hardening queued"},
    {"id": "social_presence", "name": "Social/Presence DB",
     "physical": "Neon durable social graph (follows/blocks/reports) + "
                 "ephemeral presence cache separate from durable graph",
     "holds": "friends/guilds/parties, personal block invisibility, "
              "report/moderation, chat, presence instances",
     "consistency": "block/report strong; feed/presence eventual; "
                    "presence ghost-labelled until live slice verified",
     "status": "durable live; realtime presence roadmap (labelled)"},
    {"id": "marketplace_creator", "name": "Marketplace/Creator DB",
     "physical": "Neon Postgres transactions",
     "holds": "one-of-one unique items/provenance/listings, credit "
              "transfers, app/website 90/10 commission, creator "
              "ledger/payout payables",
     "consistency": "atomic transfer + ledger; self-buy/sold/locked/"
                    "insufficient rejected uncharged; Stripe Connect "
                    "payouts pending James enable step",
     "status": "live (credit marketplace); cash payouts payable-recorded"},
    {"id": "media_objects", "name": "Media/Object Storage",
     "physical": "R2/B2 when James pastes keys; until then existing "
                 "storage/browser fallback",
     "holds": "creations/uploads/exports/ship/avatar designs",
     "consistency": "object keys + DB metadata; never source of truth "
                    "for money/ownership",
     "status": "pending keys — NOT claimed connected"},
    {"id": "network_events", "name": "Network/Events DB",
     "physical": "deterministic graph edges from planet IDs + Neon "
                 "proposals/additions/notifications + Starwire index",
     "holds": "Multiverse Network graph/routes/recommendations, "
              "published index, events/seasons, notifications/"
              "watchlists, creation proposals, James additions",
     "consistency": "edges addressable without stored billions; "
                    "published additions versioned/rollback",
     "status": "live"},
    {"id": "ops_audit_provider", "name": "Ops/Audit/Provider DB",
     "physical": "Neon Postgres (audit_logs, approvals, provider "
                 "health/usage, jobs) + Vercel Cron",
     "holds": "owner audit, Sovereign scope, approvals, provider "
              "health/quota/circuit breakers, jobs/queues, aggregate "
              "analytics owner-only, backup/migration state",
     "consistency": "append-only audit; finance/users/revenue/"
                    "withdrawals Sovereign-scope only",
     "status": "live"},
    {"id": "brain_memory_rag", "name": "Brain Memory / RAG / Canon DB",
     "physical": "Neon logical schema (memory/canon rows) + seeded "
                 "distilled knowledge; embeddings only via free lanes",
     "holds": "owner brain memory, canon graph, distilled skills, "
              "eval sets, recommendation signals (privacy-safe: owner "
              "in full, users anonymous aggregate/consented only)",
     "consistency": "owner-only brain/motherboard; user brains "
                    "tenant-isolated, no owner-data path; learning "
                    "opt-out/export/delete",
     "status": "live (logical); vector scale queued on free lanes"},
    {"id": "search_index_shards", "name": "Search Index Shards",
     "physical": "formula-addressable generated ranges + residue-class "
                 "candidate pruning + bounded in-process match cache + "
                 "CDN 300s; stored rows only for 50,153 directory/in-app",
     "holds": "planet search/genre/skill/region/cartoon indexes as "
              "formulas, not 950,000 stored haystacks",
     "consistency": "deterministic from registry version; cache "
                    "memory-bounded (<=300k matches/entry, 64 entries)",
     "status": "live (v27 million-planet search boost)"},
    {"id": "credit_store_economy", "name": "Credit Store & Economy DB",
     "physical": "Neon Postgres transactions + Stripe webhook state",
     "holds": "10 credit packs on every planet/world, balances, "
              "allowance ledger, insufficient-credit shortfall events, "
              "return-to-planet checkout state",
     "consistency": "grant only on verified webhook; packs never "
                    "raise allowance; no refunds; owner charged 0",
     "status": "live"},
    {"id": "moderation_trust", "name": "Moderation & Trust DB",
     "physical": "Neon logical schema (reports/blocks/audit)",
     "holds": "reports, personal block invisibility, content "
              "moderation queue, family-safe defaults, cartoon "
              "rating labels",
     "consistency": "block = mutual invisibility only, never a ban; "
                    "report review separate from block",
     "status": "live"},
    {"id": "client_cache", "name": "Client DB/Cache",
     "physical": "browser localStorage + service-worker cache "
                 "(IndexedDB-ready keys)",
     "holds": "offline shell, last planets, favorites/history mirror, "
              "drafts, quest/friendship on-device fallback",
     "consistency": "server sync wins on version; conflict surfaced; "
                    "never source of truth for money/ownership",
     "status": "live (SW v27 shell + sync API)"},
]


def database_map() -> dict:
    return {
        "architecture": "Multiple logical databases by workload; "
                        "physical where free tier allows (Neon "
                        "Postgres + sharded catalog datasets + CDN/SW "
                        "cache), logical schemas/shards otherwise. "
                        "No paid DB/server purchases without James "
                        "explicit approval.",
        "stores": STORES,
        "engineering": {
            "pooling": "serverless-safe small pool (2+2), pool_pre_ping, "
                       "recycle 300s; Neon pooled connection in prod",
            "cache_layers": "HTTP s-maxage + stale-while-revalidate on "
                            "public registry/network reads, gzip JSON, "
                            "in-process catalog index, SW shell cache; "
                            "authenticated/personal data never cached",
            "sharding_pagination": "directory 5 shards; registry "
                                   "browse page/cursor; search index "
                                   "in-process; sitemap shard map",
            "consistency": "money/ownership/allowance strong + "
                           "idempotent; social/feed/presence eventual; "
                           "sync blobs optimistic version + 409",
            "backups": "Alembic migrations at API build (fail-loud); "
                       "local DB backup cron + restore docs; registry "
                       "rebuildable from datasets + generators; "
                       "export/delete own data paths preserved",
            "health": "public minimal status (counts/network layers); "
                      "detailed health/finance/users only via "
                      "Sovereign owner scope",
            "degraded_modes": "provider fallback lanes, deterministic "
                              "in-character fallback labelled, ghost "
                              "presence labelled, on-device sync "
                              "fallback labelled, /update PWA rescue",
            "free_tier_ceilings": "Neon/Vercel free storage, function "
                                  "duration/concurrency, provider free "
                                  "quotas; storage/row budgets "
                                  "monitored; catalog avoids 1M-row "
                                  "and billion-citizen storage by "
                                  "seed generation",
            "paid_scale_path": "only with James approval: Neon paid "
                               "compute/storage + read replica, "
                               "dedicated search (Meilisearch/"
                               "Typesense), Redis presence/queues, "
                               "R2/B2 media, realtime websockets, "
                               "Vercel Pro — each quoted first, "
                               "owner-spend gate",
            "logical_services": "catalog, search, planet detail, "
                                "character/citizen brain, quest/mini-"
                                "game, economy/credits, presence, "
                                "media/studio, moderation/safety, "
                                "notification/Starwire index, provider "
                                "router/health/circuit-breakers, "
                                "background jobs/cron, cache layers, "
                                "observability — logical services on "
                                "free Vercel serverless + Neon + CDN, "
                                "no physical/paid servers, CPU-first, "
                                "no GPU requirement",
            "brain_upgrade": "72 cores incl. CPU Compute Core; routing "
                             "free lanes first with health/circuit-"
                             "breaker fallback to in-app equivalent; "
                             "memory/RAG/canon/recommendations/"
                             "planning/evals owner-only; user brains "
                             "isolated seeded profiles + persisted "
                             "deltas, deterministic fallback labelled",
            "perfectly_boundary": "Engineered + tested targets "
                                  "(counts/search/detail/journey/"
                                  "isolation), honest degraded labels; "
                                  "no absolute guarantee on free tiers",
        },
        "performance_targets": {
            "registry_counts": "cached, <50ms warm",
            "browse_mixed_page": "arithmetic slice, <100ms warm",
            "planet_detail": "seed resolution, <100ms warm",
            "search_first": "index build once per process (seconds cold), "
                            "then in-memory scan",
            "payload": "24-planet pages, gzip; never render 1,000,153 nodes",
        },
    }
