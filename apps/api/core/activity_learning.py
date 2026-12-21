"""Privacy-safe activity learning (Dec 20, 2026).

James's directive: the brain learns from everything users do and
everything he (the owner) does. Implemented with hard privacy rails:

- NEVER recorded: prompts, message/content text, creations, emails,
  names, passwords, tokens, API keys, payment data, or any free-text
  user content. Only operational metadata + allowlisted preference
  signals (style/theme/model/tool/format/language/rating-style
  choices) pass the scrubber.
- Regular users, default: AGGREGATE/ANONYMOUS only — surface,
  action, capability, provider/model, outcome, latency bucket, day.
  No user id, no pseudonym, no preferences. These rows cannot be
  tied back to a person.
- Regular users, with explicit consent (consent_records
  kind="brain_learning", scope="preferences"): a salted pseudonym
  (HMAC of user id, key never stored with the data) plus scrubbed
  preference signals, so the brain can learn what works for whom
  without learning who they are or what they wrote.
- Opt-out (scope="opt_out", granted): NOTHING is recorded for that
  user — not even aggregate rows. Opting out also offers deletion
  of prior pseudonymous rows (delete_learning_data).
- Owner (James): FULL activity metadata — every surface/action,
  choices and outcomes — still scrubbed of credentials/content.
  Owner rows are labelled source="owner_activity".
- Isolation: learning rows live in the experience bank under the
  OWNER account (brain internals stay owner-only); a user can only
  export/delete rows carrying their own pseudonym. Account export
  includes the user's learning consent state + their rows.
- Learning failure never breaks a user request (best-effort).
"""
from __future__ import annotations

import datetime as dt
import hashlib
import hmac
import re

from sqlalchemy.orm import Session

import db_models as m

from . import consent as consent_core
from . import plans
from .config import settings

KIND = "brain_learning"
PREF_SCOPE = "preferences"
OPTOUT_SCOPE = "opt_out"

# Preference signals the brain may learn (allowlist — everything
# else is dropped, however harmless it looks).
PREFERENCE_KEYS = {
    "style", "theme", "model", "provider", "tool", "format",
    "language", "voice", "effect", "rating", "liked", "feature",
    "capability", "tier", "surface", "action", "kind", "genre",
    "mood", "aspect", "quality", "speed", "fast",
}
_SECRET_RE = re.compile(
    r"(password|passwd|secret|token|api[_-]?key|credential|auth|"
    r"session|cookie|card|cvv|ssn|email|phone|prompt|content|"
    r"message|text|body|title|name|address|url)", re.I)
_SAFE_VALUE_RE = re.compile(r"^[\w .:/+\-]{1,64}$")


def pseudonym(user: m.User) -> str:
    """Salted, irreversible per-user tag for consented learning."""
    key = (settings.SECRET_KEY or "magic-of-ai").encode()
    return hmac.new(key, f"brain-learning:{user.id}".encode(),
                    hashlib.sha256).hexdigest()[:24]


def scrub_preferences(prefs: dict | None) -> dict:
    """Allowlist + scalar + short + secret-free, or dropped."""
    out: dict = {}
    for key, value in (prefs or {}).items():
        k = str(key).lower()
        if k not in PREFERENCE_KEYS or _SECRET_RE.search(k):
            continue
        if isinstance(value, bool) or isinstance(value, (int, float)):
            out[k] = value
        elif isinstance(value, str) and _SAFE_VALUE_RE.match(value.strip()):
            if _SECRET_RE.search(value):
                continue
            out[k] = value.strip()
    return out


def _latency_bucket(ms: int | None) -> str:
    if ms is None:
        return "unknown"
    for limit, label in ((250, "<250ms"), (1000, "<1s"),
                         (5000, "<5s"), (20000, "<20s")):
        if ms < limit:
            return label
    return ">=20s"


def consent_state(db: Session, user: m.User) -> dict:
    if plans.is_owner(user):
        return {"owner": True, "mode": "owner_full",
                "preferences_consent": True, "opted_out": False,
                "note": "Owner activity fully learned (metadata "
                        "only, never credentials/content)."}
    opted = consent_core.has_active_consent(db, user, KIND, OPTOUT_SCOPE)
    prefs = consent_core.has_active_consent(db, user, KIND, PREF_SCOPE)
    return {"owner": False,
            "mode": "opted_out" if opted else
                    ("consented" if prefs else "aggregate_only"),
            "preferences_consent": prefs, "opted_out": opted,
            "note": ("Opted out: nothing recorded." if opted else
                     "Consented: pseudonymous preferences learned, "
                     "never your content." if prefs else
                     "Default: anonymous aggregate metadata only; "
                     "grant consent to teach the brain your "
                     "preferences, or opt out to record nothing.")}


def set_preferences_consent(db: Session, user: m.User,
                            granted: bool) -> dict:
    if granted:
        consent_core.grant_consent(db, user, KIND, PREF_SCOPE)
        # Granting consent clears a prior opt-out.
        rec = consent_core.latest_record(db, user, KIND, OPTOUT_SCOPE)
        if rec is not None and rec.granted and rec.revoked_at is None:
            consent_core.revoke_consent(db, user, str(rec.id))
    else:
        rec = consent_core.latest_record(db, user, KIND, PREF_SCOPE)
        if rec is not None:
            consent_core.revoke_consent(db, user, str(rec.id))
    return consent_state(db, user)


def set_opt_out(db: Session, user: m.User, opted_out: bool) -> dict:
    if opted_out:
        consent_core.grant_consent(db, user, KIND, OPTOUT_SCOPE)
    else:
        rec = consent_core.latest_record(db, user, KIND, OPTOUT_SCOPE)
        if rec is not None:
            consent_core.revoke_consent(db, user, str(rec.id))
    return consent_state(db, user)


def _owner(db: Session) -> m.User | None:
    return (db.query(m.User)
            .filter(m.User.email == settings.OWNER_EMAIL).first())


def record_activity(db: Session, user: m.User, *, surface: str,
                    action: str, capability: str = "",
                    provider: str = "", model: str = "",
                    ok: bool = True, ms: int | None = None,
                    preferences: dict | None = None,
                    detail: str = "") -> dict:
    """Learn from one thing a user (or the owner) did. Metadata
    only; see module docstring for the privacy tiers."""
    try:
        state = consent_state(db, user)
        if state["opted_out"]:
            return {"recorded": False, "reason": "opted_out"}
        owner = _owner(db)
        if owner is None:
            return {"recorded": False, "reason": "no_owner_row"}
        prefs = scrub_preferences(preferences)
        # Metadata fields are tokens, not free text (Dec 21, 2026):
        # content/credentials cannot ride in through surface/action/
        # provider/model, and owner detail is secret-scrubbed.
        from . import research_distill as _rd
        surface = _rd.safe_token(surface, 40) or "unknown"
        action = _rd.safe_token(action, 60) or "unknown"
        capability = _rd.safe_token(capability, 40)
        provider = _rd.safe_token(provider, 60)
        model = _rd.safe_token(model, 80)
        detail = _rd.scrub_secrets(detail)
        outcome: dict = {
            "surface": surface, "action": action,
            "capability": capability,
            "provider": provider, "model": model,
            "ok": ok, "latency_bucket": _latency_bucket(ms),
            "day": dt.datetime.now(dt.timezone.utc).date().isoformat(),
            "mode": state["mode"],
        }
        if state["owner"]:
            outcome.update({"actor": "owner", "ms": ms,
                            "preferences": prefs,
                            "detail": detail[:160]})
            source = "owner_activity"
        elif state["preferences_consent"]:
            outcome.update({"pseudonym": pseudonym(user),
                            "preferences": prefs})
            source = "user_activity_consented"
        else:
            # Aggregate/anonymous: no identity, no preferences.
            source = "user_activity_aggregate"
        from . import brain_learning
        brain_learning.record_experience(
            db, owner, kind="success" if ok else "failure",
            title=f"activity {surface}/{action} via "
                  f"{provider or capability or 'brain'}: "
                  f"{'ok' if ok else 'failed'}",
            content=(f"{state['mode']} activity learning: "
                     f"{surface} {action} capability={capability} "
                     f"provider={provider} model={model} "
                     f"outcome={'success' if ok else 'failure'} "
                     f"latency={outcome['latency_bucket']}. "
                     "Metadata only; no user content, identity "
                     "(unless owner/consented pseudonym), or "
                     "credentials recorded."),
            source=source, outcome=outcome)
        return {"recorded": True, "mode": state["mode"],
                "source": source}
    except Exception:  # noqa: BLE001 - learning is best-effort
        try:
            db.rollback()
        except Exception:  # noqa: BLE001
            pass
        return {"recorded": False, "reason": "learning_error"}


def aggregate_summary(db: Session, owner: m.User,
                      limit: int = 2000) -> dict:
    """Owner view: what the brain learned from activity, aggregated.
    Counts only — no per-user rows leave this function."""
    rows = (db.query(m.ExperienceBankEntry)
            .filter(m.ExperienceBankEntry.owner_id == owner.id,
                    m.ExperienceBankEntry.source.in_(
                        ["user_activity_aggregate",
                         "user_activity_consented",
                         "owner_activity"]))
            .order_by(m.ExperienceBankEntry.learned_at.desc())
            .limit(limit).all())
    by: dict[str, dict] = {}
    prefs: dict[str, dict] = {}
    owner_prefs: dict[str, dict] = {}
    for r in rows:
        o = r.outcome or {}
        key = f"{o.get('surface')}/{o.get('capability') or o.get('action')}"
        slot = by.setdefault(key, {"events": 0, "ok": 0,
                                   "providers": {}})
        slot["events"] += 1
        slot["ok"] += 1 if o.get("ok") else 0
        prov = o.get("provider") or "brain"
        slot["providers"][prov] = slot["providers"].get(prov, 0) + 1
        target = owner_prefs if r.source == "owner_activity" else prefs
        for pk, pv in (o.get("preferences") or {}).items():
            bucket = target.setdefault(pk, {})
            bucket[str(pv)] = bucket.get(str(pv), 0) + 1
    # k-anonymity (Dec 21, 2026): a consented preference value seen
    # fewer than 5 times could single out a person — suppress it
    # (counted, not shown). Owner signals are the owner's own.
    from . import research_distill as _rd
    shown_prefs: dict[str, dict] = {}
    suppressed = 0
    for pk, bucket in prefs.items():
        kept, n_suppressed = _rd.suppress_small_cells(bucket, 5)
        suppressed += n_suppressed
        if kept:
            shown_prefs[pk] = kept
    merged = {**shown_prefs}
    for pk, bucket in owner_prefs.items():
        merged.setdefault(pk, {}).update(bucket)
    return {"events": len(rows), "by_surface_capability": by,
            "preference_signals": merged,
            "suppressed_preference_values": suppressed,
            "note": "Aggregates + owner preference signals in full; "
                    "consented preference values below 5 events are "
                    "suppressed (k-anonymity); no user content ever "
                    "recorded."}


def export_learning_data(db: Session, user: m.User) -> dict:
    """The user's own learning data: consent state + rows carrying
    their pseudonym (owner: owner_activity rows). Isolation: a
    user can never export another user's rows — aggregate rows
    carry no identity and are not exportable per-user."""
    owner = _owner(db)
    rows: list[dict] = []
    if owner is not None:
        if plans.is_owner(user):
            q = (db.query(m.ExperienceBankEntry)
                 .filter(m.ExperienceBankEntry.owner_id == owner.id,
                         m.ExperienceBankEntry.source
                         == "owner_activity"))
        else:
            q = (db.query(m.ExperienceBankEntry)
                 .filter(m.ExperienceBankEntry.owner_id == owner.id,
                         m.ExperienceBankEntry.source
                         == "user_activity_consented"))
        for r in q.order_by(m.ExperienceBankEntry.learned_at.desc()) \
                .limit(1000).all():
            o = r.outcome or {}
            if not plans.is_owner(user) \
                    and o.get("pseudonym") != pseudonym(user):
                continue
            rows.append({"title": r.title, "outcome": o,
                         "learned_at": r.learned_at.isoformat()
                         if r.learned_at else None})
    return {"consent": consent_state(db, user), "rows": rows,
            "note": "Aggregate anonymous rows carry no identity "
                    "and cannot be tied to you; consented rows "
                    "above are yours and deletable."}


def delete_learning_data(db: Session, user: m.User) -> dict:
    """Delete the user's pseudonymous rows (owner: owner rows) and
    opt them out so nothing new is recorded. Aggregate rows are
    anonymous and remain as counts only."""
    owner = _owner(db)
    deleted = 0
    if owner is not None:
        source = "owner_activity" if plans.is_owner(user) \
            else "user_activity_consented"
        rows = (db.query(m.ExperienceBankEntry)
                .filter(m.ExperienceBankEntry.owner_id == owner.id,
                        m.ExperienceBankEntry.source == source)
                .all())
        for r in rows:
            if plans.is_owner(user) or \
                    (r.outcome or {}).get("pseudonym") == pseudonym(user):
                db.delete(r)
                deleted += 1
        db.commit()
    if not plans.is_owner(user):
        set_opt_out(db, user, True)
    return {"deleted": deleted,
            "consent": consent_state(db, user),
            "note": "Anonymous aggregate counts remain; they "
                    "contain no identity or content."}
