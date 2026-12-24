"""Credits — monthly subscription allowances + purchasable packs.

Owner direction Dec 19-21, 2026: each subscription comes with free
credits every month; the 7-day free trial is EVERYTHING (same as
Universe $70) with 15,000 credits, then the account locks until a
subscription ($5-$100) is paid; users can buy more credits in the menu.

Allowances (per month while subscribed):
  Starter $5 -> 500 · Creator $10 -> 1,500 · Pro $20 -> 4,000 ·
  Studio $50 -> 10,000 · Universe $70 -> 15,000 (all features) ·
  Multiverse $100 -> 30,000 (all features, most credits, lowest costs, Dec 23, 2026) ·
  7-day trial -> 15,000 (same as Universe $70, for the 7 days) ·
  Owner -> unlimited (free forever, no credit constraint).

Mechanics (real, ledger-backed — no fake counter):
- Every grant and spend is a ``credit_ledger`` row; balance is the sum.
- Monthly grants are idempotent per (user, period, tier); the trial
  grant is idempotent per user. Grants are ensured lazily on balance
  reads, entitlements, and spends, so a new month grants automatically.
- Spends: AI maker generations (image 5 credits, text 1) and gateway
  jobs (1 credit), integrated with the existing daily-cap checks.
  Insufficient balance raises an honest 402 naming the balance, the
  cost, and the Buy Credits path. Daily caps still apply on top.
- Purchased packs are granted ONLY by the verified Stripe webhook
  (checkout.session.completed, metadata kind=credit_pack), idempotent
  per Stripe session. No-refund policy covers credit purchases.
"""
from __future__ import annotations

import datetime as dt
import threading

from fastapi import HTTPException, status
from sqlalchemy import event, func, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

import db_models as m

from . import plans

#: Monthly credit allowance per tier. Trial = Universe amount (Dec 21).
MONTHLY_CREDITS: dict[str, int] = {
    "free": 0,
    "starter": 500,
    "creator": 1500,
    "pro": 4000,
    "studio": 10000,
    "universe": 15000,
    "multiverse": 30000,
    "trial": 15000,
}

#: Purchasable packs: credits -> price cents (Stripe one-time Prices
#: created Dec 19, 2026; env STRIPE_PRICE_CREDITS_<credits>).
CREDIT_PACKS: dict[int, int] = {500: 300, 1000: 500, 3000: 1000, 5000: 1500, 10000: 2500, 25000: 5000, 50000: 9000, 75000: 12500, 100000: 16000, 200000: 30000}  # ten packs (Dec 23, 2026), bigger = better value; earnings settle to owner pile, withdrawal owner-approved

#: Credit cost per action (Dec 21, 2026 upgrade): EVERYTHING that
#: generates/runs costs a set amount of credits for non-owners.
#: Basics stay cheap; heavy media/agent work costs more. Owner = 0.
CREDIT_COSTS = {
    "chat": 1, "maker_text": 1, "search": 1, "gateway_job": 2,
    "voice": 2, "learning": 2, "maker_image": 5, "wallpaper": 5,
    "character": 5, "avatar": 5, "companion_chat": 2, "companion_art": 5,
    "research": 5, "agent_run": 5, "crypto_agent_run": 5,
    "agent_create": 10, "assistant_create": 10, "assistant_chat": 2,
    "music": 10, "comic": 10, "world": 10, "code": 10,
    "audiobook": 20, "cgi_3d": 20, "video": 25,
    "tv_movie": 50, "game": 50, "app_build": 50,
    "studio_job": 10,
    # Dec 23, 2026: everything inside Magic of AI costs credits.
    # Launcher credit pays for the Magic of AI launcher/inside
    # experience only; the external tool is free at its official
    # site and users may go there directly (disclosed in UI).
    "tool_open_inside": 1, "tool_launch": 1, "tool_download": 1,
    "real_tool": 1, "creator_tool": 1, "workflow_plan": 2, "launch_kit": 5,
    "publish_creation": 1,
    # Fifty Ships fleet (Dec 23, 2026): prebuilt ships by class;
    # build-your-own shipyard unlock is LOWER than cheapest prebuilt.
    # Owner 0 / all ships free. Cosmetics only, no pay-to-win.
    "ship_scout": 25, "ship_cruiser": 50, "ship_royal": 100,
    "ship_legend": 175, "ship_mythic": 250, "ship_build_own": 10,
    # Home galaxy + quest builder + customization (Dec 23, 2026
    # 5:56-5:58 PM EST): EVERYTHING user actions do costs credits,
    # including making planets. Owner James always 0 — the only
    # everything-free account. Charge on success only, idempotent.
    "home_planet_create": 25, "home_planet_contribute": 25,
    "planet_customize": 5, "planet_generate_ai": 10,
    "quest_create": 10, "minigame_create": 10,
    "character_create": 5, "villain_create": 5,
    "hologram_redesign": 5, "robot_agent_create": 10,
    "ship_travel": 1, "surprise_jump": 1, "planet_enter": 1,
    "quest_play": 1, "minigame_play": 1, "boss_fight": 2,
    "character_brain_chat": 1,  # per-message personal-brain activation (owner 0)
    "party_host": 2, "marketplace_list": 1, "proposal_submit": 1,
    # v23 credits-everywhere (Dec 23, 2026): memory/knowledge ingest
    # was ungated; every user action costs credits (owner 0).
    "memory_ingest": 1,
    # v24 full test/fix (Dec 23, 2026): remaining ungated creation/
    # tool surfaces. Own-data edits/deletes, settings, sync,
    # favorites, safety (kill switch/risk policy), lesson progress
    # and plan/task updates stay free exceptions; creating new
    # sub-entities and running tools/jobs costs credits. Owner 0.
    "story_create": 2, "episode_create": 1, "scene_create": 1,
    "story_link": 1, "canon_check": 1,
    "watchlist_create": 1, "paper_order": 1,
    "nexus_job_create": 2, "nexus_job_run": 5,
    "service_revision": 1,
    # v38 Starphone/map/flight/co-op (Dec 24, 2026): teleport only
    # to unlocked planets; new planets are flown to. Call charge is
    # caller-only on callee accept, per accepted call block shown
    # first (up to 10 minutes; no silent per-minute meter). Owner 0.
    "planet_teleport": 1, "planet_scan": 1,
    "starphone_call": 1, "starphone_group_call": 2,
    "invite_boost": 1, "hd_4k_export": 1,
    # v40 Magic Royale human lobby: 1 credit at drop (shown first,
    # success-only, idempotent per user+match; queue/ready/leave
    # before drop are free; owner James 0).
    "royale_drop": 1,
}
#: Higher tiers pay fewer credits per action (more money, more you get):
#: fraction of base cost charged. Trial = Universe rate. Owner = 0.
TIER_CREDIT_RATE = {"free": 1.0, "locked": 1.0, "starter": 1.0, "trial": 0.25,
                    "creator": 0.9, "pro": 0.75, "studio": 0.5,
                    "universe": 0.25, "multiverse": 0.15, "owner": 0.0}
#: What credits are worth: pack value + subscription value per dollar.
CREDIT_VALUE = {
    "packs_credits_per_dollar": {str(c): round(c / (p / 100)) for c, p in CREDIT_PACKS.items()},
    "note": ("Ten packs: 500/$3, 1,000/$5, 3,000/$10, 5,000/$15, "
             "10,000/$25, 25,000/$50, 50,000/$90, 75,000/$125, "
             "100,000/$160, 200,000/$300 — bigger packs, better value. "
             "Pack earnings settle to the owner earnings pile; withdrawals "
             "need owner approval. "
             "Subscriptions grant 500-30,000 credits monthly and higher "
             "tiers also pay fewer credits per action (Universe pays "
             "25% of base cost, Multiverse 15%, minimum 1 credit on "
             "1-credit actions). Owner: unlimited, free forever."),
}


#: v23 credits-everywhere registry (Dec 23, 2026): every chargeable
#: user action with its surface. Mirrors apps/web/lib/creditPolicy.ts
#: CREDIT_ACTION_REGISTRY; server CREDIT_COSTS is enforcement truth.
CREDIT_ACTION_SURFACES: dict[str, str] = {
    "planet_enter": "Every planet/world", "ship_travel": "Spaceship / network",
    "surprise_jump": "Planet browser", "tool_open_inside": "Directory planets",
    "tool_launch": "Directory planets", "tool_download": "Directory planets",
    "search": "Oracle Lantern / search / memory", "chat": "Gody / companions",
    "character_brain_chat": "Every planet cast + citizens",
    "quest_play": "Every planet", "minigame_play": "Every planet",
    "boss_fight": "Flagships + planets", "party_host": "Planets, flagships, Theater",
    "voice": "Voice studio / talk", "companion_chat": "Companions / Haven",
    "assistant_chat": "Hologram assistant", "workflow_plan": "Pathweaver / planning",
    "learning": "Learning studio", "gateway_job": "Brain-routed generation",
    "maker_text": "Maker Constellation", "real_tool": "Real tools",
    "creator_tool": "Creator tools", "memory_ingest": "Memory / RAG",
    "publish_creation": "Starwire / feed / marketplace",
    "marketplace_list": "Marketplace",
    "proposal_submit": "Creation proposals",
    "maker_image": "Nebula Canvas / makers", "wallpaper": "Wallpaper maker",
    "character": "Character Forge", "character_create": "Home galaxy / forge",
    "villain_create": "Quest builder", "avatar": "Avatar creator",
    "companion_art": "Companions", "hologram_redesign": "Ship AI",
    "planet_customize": "Home galaxy", "research": "Research",
    "agent_run": "Familiar Forge agents",
    "crypto_agent_run": "Crypto agents (paper only)",
    "launch_kit": "Launch tools", "agent_create": "Familiar Forge",
    "assistant_create": "Companion Forge",
    "robot_agent_create": "Ship AI crew", "music": "Nebula Songforge",
    "comic": "Comic studio", "world": "World Maker",
    "code": "Spellcode Playground", "studio_job": "Studios",
    "planet_generate_ai": "Home galaxy", "quest_create": "Quest builder",
    "minigame_create": "Quest builder", "ship_build_own": "Shipyard",
    "audiobook": "Lunachapter Tales", "cgi_3d": "CGI studio",
    "video": "Starframe Cinema", "home_planet_create": "Home galaxy",
    "home_planet_contribute": "Home galaxy",
    "ship_scout": "Fifty Ships fleet", "ship_cruiser": "Fifty Ships fleet",
    "ship_royal": "Fifty Ships fleet", "ship_legend": "Fifty Ships fleet",
    "ship_mythic": "Fifty Ships fleet", "tv_movie": "TV/movie studios",
    "game": "Game Maker", "app_build": "App builder",
    "story_create": "World Maker stories", "episode_create": "World Maker episodes",
    "scene_create": "World Maker scenes", "story_link": "World Maker cast/locations",
    "canon_check": "World Maker canon check",
    "watchlist_create": "Trading watchlists (paper only)",
    "paper_order": "Paper trading (simulated)",
    "nexus_job_create": "Nexus jobs", "nexus_job_run": "Nexus job start/retry",
    "service_revision": "Service order revision",
    "planet_teleport": "Starphone personal map (unlocked planets)",
    "planet_scan": "Spaceship exploration scan",
    "starphone_call": "Starphone voice call (accepted, up to 10 min)",
    "starphone_group_call": "Starphone group/party call (accepted, up to 10 min)",
    "invite_boost": "Starphone boosted invite (optional)",
    "hd_4k_export": "HD/4K poster, scene, portrait, ship or Theater frame export",
    "royale_drop": "Magic Royale human lobby (charged at drop)",
}

#: The ONLY free exceptions — safety, legal, account essentials and
#: previews. Everything else costs credits. Owner always 0.
CREDIT_FREE_EXCEPTIONS: list[str] = [
    "Sign in / register / password reset",
    "Viewing pricing, FAQ and legal pages",
    "Viewing your own balance, account and library",
    "Checkout itself (buying credits/subscription)",
    "Support and contact",
    "Report, block and safety tools",
    "Exporting or deleting your own data",
    "Map, search and planet previews before entering",
    "Ambient citizen life happening around you",
    "Presence, proximity/party/guild chat, emotes, likes and comments (social safety layer)",
    "Favoriting, revisiting explored planets, and your own home-galaxy visits",
    "Basic avatar/companion movement, navigation and accessibility controls",
    "Ambient living faces (blink/breathe/expressions) and citizen life around you",
    "Reading the Manual, rules and story/planet previews",
    "Starphone friend add/accept/decline, basic friend text and voice-note transcript, invite accept/decline, block/report and safety settings",
    "Viewing your personal map, unlocked-planet previews and adaptive HD detail (teleport/flight/scan/call/export actions cost credits shown first)",
    "Game preview and how-to-play tutorial before playing",
    "Free Networks launch click to the official network (their content is free/ad-supported there; watching inside Magic Theater Planet costs credits shown first)",
]

def cost_for(db: Session, user: m.User, action: str) -> int:
    """Effective credit cost for this user's tier (owner always 0)."""
    if plans.is_owner(user):
        return 0
    import math
    base = CREDIT_COSTS.get(action, 1)
    rate = TIER_CREDIT_RATE.get(plans.get_user_tier(db, user), 1.0)
    return max(1, math.ceil(base * rate))


def _now() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def balance(db: Session, user: m.User) -> int:
    total = (db.query(func.coalesce(func.sum(m.CreditLedgerEntry.amount), 0))
             .filter(m.CreditLedgerEntry.user_id == user.id).scalar())
    return int(total or 0)


# --- v40 credit atomicity -------------------------------------------
# spend/spend_idempotent used to precheck-then-insert with no lock:
# balance 5 + two overlapping 5-credit spends could land at -5.
# Every charge now runs under a per-user lock with the balance and
# idempotency key RECHECKED inside it:
#   * Postgres (production): SELECT ... FOR UPDATE on the user row,
#     held until the charge transaction commits/rolls back — this
#     serializes charges across serverless instances.
#   * sqlite (local/tests): no row locks, so an in-process per-user
#     RLock serializes charges in this process (sqlite itself is
#     single-writer; the unique grant_key remains the backstop).
# The in-process lock is released by the session's after_commit /
# after_rollback, so multi-row transfers (marketplace unique buy,
# theater ticket) can hold it across their own single commit via
# lock_user_for_charge(). Pricing/packs/costs/no-refund semantics
# are unchanged; a failed/insufficient charge writes nothing.
_CHARGE_LOCKS_GUARD = threading.Lock()
_CHARGE_LOCKS: dict[str, list] = {}  # user_id -> [RLock, refcount]


def _acquire_charge_lock(user_id) -> threading.RLock:
    key = str(user_id)
    with _CHARGE_LOCKS_GUARD:
        entry = _CHARGE_LOCKS.get(key)
        if entry is None:
            entry = [threading.RLock(), 0]
            _CHARGE_LOCKS[key] = entry
        entry[1] += 1
        lock = entry[0]
    lock.acquire()
    return lock


def _release_charge_lock(user_id, lock: threading.RLock) -> None:
    key = str(user_id)
    try:
        lock.release()
    except RuntimeError:
        return
    with _CHARGE_LOCKS_GUARD:
        entry = _CHARGE_LOCKS.get(key)
        if entry is not None and entry[0] is lock:
            entry[1] -= 1
            if entry[1] <= 0:
                del _CHARGE_LOCKS[key]


def lock_user_for_charge(db: Session, user: m.User) -> None:
    """Serialize this user's credit charges until ``db`` commits or
    rolls back. Call BEFORE the final balance/idempotency recheck;
    the caller owns the commit that releases the lock. Re-entrant
    for the same session/user (nested charges release together)."""
    lock = _acquire_charge_lock(user.id)
    pending = db.info.setdefault("credit_charge_locks", [])
    pending.append((user.id, lock))
    if not db.info.get("credit_charge_lock_events"):
        db.info["credit_charge_lock_events"] = True

        def _release_all(session, *_args):
            for uid, held in session.info.pop("credit_charge_locks", []):
                _release_charge_lock(uid, held)

        event.listen(db, "after_commit", _release_all)
        event.listen(db, "after_rollback", _release_all)
    try:
        if db.bind is not None and db.bind.dialect.name != "sqlite":
            # Connection-level SELECT ... FOR UPDATE: no autoflush,
            # so this is also safe from the deferred-charge
            # before_flush hook. Held until commit/rollback.
            db.connection().execute(
                text("SELECT id FROM users WHERE id = :id FOR UPDATE"),
                {"id": user.id})
    except Exception:
        # Never leak the in-process lock on a failed row lock; the
        # caller's transaction is broken anyway and will roll back.
        pending.remove((user.id, lock))
        _release_charge_lock(user.id, lock)
        raise


def _insufficient(cost: int, bal: int) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_402_PAYMENT_REQUIRED,
        detail=(f"Out of credits for this action: it needs {cost} "
                f"credit(s) and your balance is {bal}. Buy a credit pack "
                f"(active subscribers) or wait for your next monthly "
                f"grant at subscription renewal. Previews, pricing, "
                f"account, checkout and support stay free. "
                f"All sales are final (no-refunds policy); unused "
                f"credits have no cash value."))


def _existing_charge(db: Session, user: m.User,
                     grant_key: str | None):
    if not grant_key:
        return None
    return (db.query(m.CreditLedgerEntry)
            .filter(m.CreditLedgerEntry.user_id == user.id,
                    m.CreditLedgerEntry.grant_key == grant_key).first())


def _atomic_charge(db: Session, user: m.User, cost: int, action: str,
                   grant_key: str | None, note: str) -> dict:
    """Check+charge as one per-user atomic step (v40).

    Caller has already run precheck (owner/locked/grants). Under
    the per-user lock this rechecks the idempotency key and the
    balance, inserts the spend row and commits — so overlapping
    spends can never drive the balance negative: the loser gets
    the same honest 402 and writes nothing. A replay under the
    lock returns charged_now=False. Rollback on failure also
    releases the Postgres user-row lock."""
    lock_user_for_charge(db, user)
    try:
        existing = _existing_charge(db, user, grant_key)
        if existing is not None:
            charged = abs(int(existing.amount or 0))
            db.rollback()  # release row lock; nothing written
            return {"credits_charged": charged, "charged_now": False,
                    "balance": balance(db, user), "action": action}
        bal = balance(db, user)
        if bal < cost:
            db.rollback()  # release row lock; failed = uncharged
            raise _insufficient(cost, bal)
        db.add(m.CreditLedgerEntry(user_id=user.id, amount=-cost,
                                   kind="spend", grant_key=grant_key,
                                   note=(note or action)[:200]))
        db.commit()
    except HTTPException:
        raise
    except IntegrityError:
        # Unique grant_key backstop (e.g. same key raced in another
        # process on sqlite): the winner's row is the charge.
        db.rollback()
        existing = _existing_charge(db, user, grant_key)
        if existing is not None:
            return {"credits_charged": abs(int(existing.amount or 0)),
                    "charged_now": False, "balance": balance(db, user),
                    "action": action}
        raise
    except Exception:
        db.rollback()
        raise
    return {"credits_charged": cost, "charged_now": True,
            "balance": balance(db, user), "action": action}


def _grant_once(db: Session, user: m.User, amount: int, kind: str,
                grant_key: str, note: str) -> bool:
    if amount <= 0:
        return False
    exists = (db.query(m.CreditLedgerEntry)
              .filter(m.CreditLedgerEntry.user_id == user.id,
                      m.CreditLedgerEntry.grant_key == grant_key).first())
    if exists:
        return False
    db.add(m.CreditLedgerEntry(user_id=user.id, amount=amount, kind=kind,
                               grant_key=grant_key, note=note))
    try:
        db.commit()
    except IntegrityError:
        # Overlapping grant of the same period/key (v40): the
        # unique constraint kept it to one grant; not an error.
        db.rollback()
        return False
    return True


def ensure_grants(db: Session, user: m.User) -> dict:
    """Grant this period's allowance if not yet granted. Returns status."""
    tier = plans.get_user_tier(db, user)
    if tier == "owner":
        return {"tier": tier, "unlimited": True, "balance": None,
                "monthly_allowance": None}
    allowance = MONTHLY_CREDITS.get(tier, 0)
    if tier == "trial":
        granted = _grant_once(db, user, allowance, "trial_grant", f"trial:{user.id}",
                    "7-day free trial credits (same amount as Universe $70/mo)")
        if not granted:
            # Existing trial users granted the OLD 10,000 get topped up
            # to the Universe amount (15,000) once. New users already
            # granted 15,000 must NOT get an extra 5,000 (audit Dec 21:
            # the unconditional top-up gave every new trial 20,000).
            already = int(db.query(func.coalesce(func.sum(
                m.CreditLedgerEntry.amount), 0)).filter(
                m.CreditLedgerEntry.user_id == user.id,
                m.CreditLedgerEntry.kind.in_(
                    ("trial_grant", "trial_topup"))).scalar() or 0)
            if 0 < already < allowance:
                _grant_once(db, user, allowance - already, "trial_topup",
                            f"trial-topup:{user.id}",
                            "Trial credits upgraded to Universe amount (15,000)")
    elif tier in plans.PURCHASABLE_PLAN_IDS:
        period = _now().strftime("%Y-%m")
        _grant_once(db, user, allowance, "subscription_grant",
                    f"sub:{period}:{tier}",
                    f"{plans.PLANS[tier]['name']} monthly credits ({period})")
    return {"tier": tier, "unlimited": False, "balance": balance(db, user),
            "monthly_allowance": allowance}


def grant_purchased(db: Session, user_id, credits: int, session_id: str) -> bool:
    """Grant a purchased pack — called ONLY from the verified Stripe
    webhook. Idempotent per checkout session."""
    user = db.get(m.User, user_id) if not isinstance(user_id, m.User) else user_id
    if user is None:
        return False
    return _grant_once(db, user, credits, "purchase", f"stripe:{session_id}",
                       f"Purchased credit pack ({credits:,} credits)")


def precheck(db: Session, user: m.User, action: str) -> int:
    """Verify balance covers ``action`` WITHOUT charging.

    No-refunds policy (owner direction Dec 19, 2026): we do not do
    refunds — of money or credits. So a charge is only ever written
    after the work succeeds; before the work we only pre-check caps
    and balance. A failed/stub generation is never charged in the
    first place, and a completed charge is final."""
    if plans.is_owner(user):
        return 0
    if plans.get_user_tier(db, user) == "locked":
        # Trial ended: leftover trial/purchased credits cannot be spent
        # while locked — subscribe ($5-$100) to unlock (balance is kept).
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=plans.lock_message(db, user))
    cost = cost_for(db, user, action)
    ensure_grants(db, user)
    bal = balance(db, user)
    if bal < cost:
        raise _insufficient(cost, bal)
    return cost


def spend(db: Session, user: m.User, action: str) -> int:
    """Final credit charge — call ONLY after the work succeeded.

    No-refunds policy: there is no credit-back/refund path anywhere.
    Callers pre-check with :func:`precheck` before generating and
    call this only on success, so failures are never charged and
    completed charges are never reversed. Owner unlimited."""
    cost = precheck(db, user, action)
    if cost == 0:
        return 0
    # v40: atomic check+charge — balance rechecked under the
    # per-user lock, so overlapping spends cannot go negative.
    return _atomic_charge(db, user, cost, action, None,
                          action)["credits_charged"]


def spend_idempotent(db: Session, user: m.User, action: str,
                     idempotency_key: str, note: str = "") -> dict:
    """Charge once per (user, idempotency_key); retries/back-button
    replays return the original charge with charged_now=False and
    never double-charge. Owner always 0. Locked/insufficient raise
    via precheck BEFORE any ledger write, so failed/blocked actions
    are never charged. Call only when the action/handoff succeeded
    (or, for local Real Tools, immediately before the deterministic
    local run after input validation)."""
    key = ("spend:" + (idempotency_key or "").strip())[:200]
    if len(key) <= len("spend:"):
        raise HTTPException(status_code=422, detail="idempotency_key required")
    existing = (db.query(m.CreditLedgerEntry)
                .filter(m.CreditLedgerEntry.user_id == user.id,
                        m.CreditLedgerEntry.grant_key == key).first())
    if existing is not None:
        return {"credits_charged": abs(int(existing.amount or 0)),
                "charged_now": False, "balance": balance(db, user),
                "action": action}
    cost = precheck(db, user, action)  # owner 0; locked 403; low balance 402
    if cost == 0:
        return {"credits_charged": 0, "charged_now": False,
                "balance": None, "action": action, "owner_free": True}
    # v40: idempotency + balance rechecked under the per-user lock.
    return _atomic_charge(db, user, cost, action, key, note or action)


def reverse_spend_idempotent(db: Session, user: m.User, amount: int,
                             reversal_key: str, note: str = "") -> dict:
    """Reverse a charge ONCE when the paid action never actually
    delivered (v39: Starphone call charged on connect, then the
    connection failed inside the grace window).

    This is NOT a refund path for completed work — the no-refunds
    policy stands for anything that succeeded. It exists so a
    failed action is ultimately not charged, matching the
    success-only rule when failure is only known after the charge
    finalized. Idempotent per (user, reversal_key) via the ledger
    unique constraint; owner/zero amounts write nothing."""
    amount = int(amount or 0)
    key = ("reversal:" + (reversal_key or "").strip())[:200]
    if amount <= 0 or plans.is_owner(user):
        return {"credits_reversed": 0, "reversed_now": False,
                "balance": None if plans.is_owner(user)
                else balance(db, user)}
    lock_user_for_charge(db, user)
    existing = (db.query(m.CreditLedgerEntry)
                .filter(m.CreditLedgerEntry.user_id == user.id,
                        m.CreditLedgerEntry.grant_key == key).first())
    if existing is not None:
        reversed_amount = abs(int(existing.amount or 0))
        db.rollback()  # release the per-user lock; nothing written
        return {"credits_reversed": reversed_amount,
                "reversed_now": False, "balance": balance(db, user)}
    db.add(m.CreditLedgerEntry(user_id=user.id, amount=amount,
                               kind="reversal", grant_key=key,
                               note=(note or "failed action reversal")[:200]))
    try:
        db.commit()
    except Exception:
        db.rollback()
        existing = (db.query(m.CreditLedgerEntry)
                    .filter(m.CreditLedgerEntry.user_id == user.id,
                            m.CreditLedgerEntry.grant_key == key).first())
        if existing is not None:
            return {"credits_reversed": abs(int(existing.amount or 0)),
                    "reversed_now": False, "balance": balance(db, user)}
        raise
    return {"credits_reversed": amount, "reversed_now": True,
            "balance": balance(db, user)}


def defer_charge(db: Session, user: m.User, action: str) -> int:
    """Pre-check now; write the charge only when the creation row is
    saved (maker success). If generation fails, no creation row is
    saved and no charge is ever written — no refund needed or given."""
    cost = precheck(db, user, action)
    if cost:
        db.info.setdefault("credit_deferred_charges", []).append(
            {"user_id": user.id, "action": action, "cost": cost})
    return cost


from sqlalchemy import event as _sa_event


@_sa_event.listens_for(Session, "before_flush")
def _flush_deferred_charges(session, flush_context, instances):
    """On maker success (an AiCreation row entering the session),
    write the deferred final charge in the same transaction.

    v40 atomicity: the balance is rechecked under the per-user
    charge lock at flush time (connection-level sum, so no
    recursive autoflush), counting charges already queued in this
    flush. If overlapping spends drained the balance since the
    precheck, the flush raises the same honest 402 and neither
    the creation nor a charge is written — never negative."""
    queue = session.info.get("credit_deferred_charges")
    if not queue:
        return
    creations = [o for o in session.new if isinstance(o, m.AiCreation)]
    if not creations:
        return
    from types import SimpleNamespace
    queued_this_flush: dict = {}
    for creation in creations:
        for i, item in enumerate(queue):
            if item["user_id"] == creation.user_id:
                lock_user_for_charge(
                    session, SimpleNamespace(id=item["user_id"]))
                uid = item["user_id"]
                if (session.bind is not None
                        and session.bind.dialect.name == "sqlite"
                        and hasattr(uid, "hex")):
                    uid = uid.hex  # sqlite stores UUIDs as CHAR(32)
                total = session.connection().execute(
                    text("SELECT COALESCE(SUM(amount), 0) "
                         "FROM credit_ledger WHERE user_id = :id"),
                    {"id": uid}).scalar()
                available = int(total or 0) - queued_this_flush.get(
                    item["user_id"], 0)
                if available < item["cost"]:
                    raise _insufficient(item["cost"], available)
                queued_this_flush[item["user_id"]] = (
                    queued_this_flush.get(item["user_id"], 0)
                    + item["cost"])
                del queue[i]
                session.add(m.CreditLedgerEntry(
                    user_id=item["user_id"], amount=-item["cost"],
                    kind="spend", grant_key=None, note=item["action"]))
                break


def _pack_checkout_available(credits_amount: int) -> bool:
    """True only when this deployment really has the pack's Stripe
    Price ID env set — otherwise UI shows honest 'activating'."""
    try:
        from core.config import settings as _settings
        return bool((getattr(_settings,
                             f"STRIPE_PRICE_CREDITS_{credits_amount}", "")
                     or "").strip())
    except Exception:
        return False


def status_for(db: Session, user: m.User) -> dict:
    st = ensure_grants(db, user)
    rows = (db.query(m.CreditLedgerEntry)
            .filter(m.CreditLedgerEntry.user_id == user.id)
            .order_by(m.CreditLedgerEntry.created_at.desc()).limit(20).all())
    return {
        **st,
        "packs": [{"credits": c, "price_cents": p,
                   "credits_per_dollar": round(c / (p / 100)),
                   "checkout_available": _pack_checkout_available(c),
                   "checkout_state": ("live" if _pack_checkout_available(c)
                                      else "activating")}
                  for c, p in sorted(CREDIT_PACKS.items())],
        "costs": CREDIT_COSTS,
        "your_costs": {a: (0 if st["unlimited"] else cost_for(db, user, a))
                       for a in CREDIT_COSTS},
        "tier_credit_rate": TIER_CREDIT_RATE.get(st["tier"], 1.0),
        "action_registry": [
            {"action": a, "base_cost": CREDIT_COSTS[a],
             "your_cost": (0 if st["unlimited"] else cost_for(db, user, a)),
             "surface": CREDIT_ACTION_SURFACES.get(a, "")}
            for a in sorted(CREDIT_COSTS)],
        "free_exceptions": CREDIT_FREE_EXCEPTIONS,
        "pack_store_note": ("A Credit Pack Store lives on every world: "
                            "buy packs without leaving the planet you are on; "
                            "checkout returns you to that world. Packs refill "
                            "credits only, never planet allowance; granted "
                            "only after verified Stripe payment; prices "
                            "exclude tax; all sales final, no refunds."),
        "credit_value": CREDIT_VALUE,
        "history": [{"amount": r.amount, "kind": r.kind, "note": r.note,
                     "created_at": r.created_at.isoformat() if r.created_at else None}
                    for r in rows],
        "note": ("Owner: unlimited credits, free forever." if st["unlimited"] else
                 "Account locked — trial ended. Subscribe ($5-$100/mo) to unlock; "
                 "your balance is kept. All sales are final (no-refunds policy)."
                 if st["tier"] == "locked" else
                 "Monthly credits grant automatically while subscribed; "
                 "the 7-day trial includes 15,000 credits (same as Universe $70). "
                 "All sales are final (no-refunds policy)."),
    }
