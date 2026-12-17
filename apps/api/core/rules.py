"""Rules & automation engine — local logic only, never a paid call.

An automation rule is ``trigger -> action`` with a JSON config.
Triggers: story_finished | project_published | character_created |
project_created | plan_completed.
Actions (all call existing internal functions / write local rows):
- draft_character_sheet: fill a character's empty sheet from the
  character record (a draft, marked as rule-generated).
- prepare_social_posts: draft social posts announcing a project.
- create_plan_tasks: build a plan from a studio template for a goal.
- notify_owner: write a notification for the platform owner.

Rules are owner-configured (CRUD is owner-only, enforced in the
router). Evaluation runs in-process when an event fires; every run
is recorded in ``rule_runs``.
"""

from __future__ import annotations

import datetime as dt

from sqlalchemy.orm import Session

import db_models as m

from core.plans import OWNER_EMAIL

TRIGGERS = ("story_finished", "project_published", "character_created",
            "project_created", "plan_completed")
ACTIONS = ("draft_character_sheet", "prepare_social_posts",
           "create_plan_tasks", "notify_owner")


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _record_run(db: Session, rule: m.AutomationRule | None, trigger: str,
                event: dict, status: str, detail: str) -> None:
    db.add(m.RuleRun(rule_id=rule.id if rule else None, trigger=trigger,
                     event=event, status=status, detail=detail))
    if rule is not None:
        rule.run_count = (rule.run_count or 0) + 1
        rule.last_run_at = _utcnow()
    db.commit()


def _draft_character_sheet(db: Session, event: dict, config: dict) -> str:
    """Fill an empty character sheet from the character record."""
    from core.ids import as_uuid

    char_id = event.get("character_id") or (config or {}).get("character_id")
    if not char_id:
        return "skipped: no character_id in event or rule config"
    try:
        cid = as_uuid(str(char_id))
    except ValueError:
        return f"skipped: character_id {char_id!r} is not a UUID"
    character = db.get(m.Character, cid)
    if character is None:
        return f"skipped: character {char_id} not found"
    if character.sheet:
        return f"skipped: {character.name} already has a character sheet"
    character.sheet = {
        "expressions": ["neutral", "happy", "determined"],
        "phonemes": [],
        "poses": ["standing"],
        "gear": [],
        "palette": [],
        "technical_specs": {"generated_by": "automation_rule", "source": "character_record"},
        "height": character.height,
        "weight": character.weight,
        "age_range": character.age_range,
        "role": character.role,
        "alignment": character.alignment,
        "affiliation": character.affiliation,
        "draft": True,
    }
    db.commit()
    return f"drafted a character sheet for {character.name} from the character record"


def _prepare_social_posts(db: Session, event: dict, config: dict) -> str:
    """Draft announcement posts for a published project."""
    from core.ids import as_uuid

    project_id = event.get("project_id")
    author_id = event.get("user_id")
    if not project_id or not author_id:
        return "skipped: event needs project_id and user_id"
    try:
        pid, uid = as_uuid(str(project_id)), as_uuid(str(author_id))
    except ValueError:
        return "skipped: project_id/user_id must be UUIDs"
    project = db.get(m.Project, pid)
    if project is None:
        return f"skipped: project {project_id} not found"
    templates = (config or {}).get("templates") or [
        "Just published “{title}” on Magic of AI — made with {kind}! ✨",
        "New from my studio: “{title}”. What should I make next?",
    ]
    created = 0
    for template in templates:
        body = template.format(title=project.title, kind=project.kind)
        db.add(m.Post(author_id=uid, body=body, is_public=False))
        created += 1
    db.commit()
    return f"drafted {created} social post(s) for “{project.title}” (private drafts)"


def _create_plan_tasks(db: Session, event: dict, config: dict) -> str:
    """Build a plan from a studio template for the event's goal."""
    from core import planning
    from core.ids import as_uuid

    user_id = event.get("user_id")
    if not user_id:
        return "skipped: event needs user_id"
    try:
        uid = as_uuid(str(user_id))
    except ValueError:
        return "skipped: user_id must be a UUID"
    user = db.get(m.User, uid)
    if user is None:
        return "skipped: user not found"
    goal = event.get("goal") or event.get("title") or (config or {}).get("goal") or "New project"
    studio = (config or {}).get("studio") or event.get("studio") or "general"
    plan = planning.create_plan_from_goal(db, user, title=str(goal), goal=str(goal),
                                          studio=studio,
                                          project_id=event.get("project_id"))
    return f"created plan “{plan.title}” ({studio}) with {len(planning.template_for(studio))} tasks"


def _notify_owner(db: Session, event: dict, config: dict) -> str:
    owner = db.query(m.User).filter(m.User.email.ilike(OWNER_EMAIL)).first()
    if owner is None:
        return "skipped: owner account not found"
    title = (config or {}).get("title") or f"Automation event: {event.get('trigger')}"
    body = (config or {}).get("body") or str(event)
    db.add(m.Notification(user_id=owner.id, type="system", title=title, body=body))
    db.commit()
    return f"notified the owner: {title}"


_ACTION_HANDLERS = {
    "draft_character_sheet": _draft_character_sheet,
    "prepare_social_posts": _prepare_social_posts,
    "create_plan_tasks": _create_plan_tasks,
    "notify_owner": _notify_owner,
}


def evaluate_rules(db: Session, trigger: str, event: dict | None = None) -> list[dict]:
    """Evaluate every active rule for ``trigger``. Returns per-rule outcomes.

    Unknown triggers are rejected; a rule whose action is unknown is
    recorded as failed, never executed. This function is also what the
    planning router calls when a plan completes.
    """
    event = dict(event or {})
    event.setdefault("trigger", trigger)
    if trigger not in TRIGGERS:
        raise ValueError(f"trigger must be one of {TRIGGERS}")
    outcomes: list[dict] = []
    rules = (db.query(m.AutomationRule)
             .filter(m.AutomationRule.trigger == trigger, m.AutomationRule.is_active.is_(True))
             .order_by(m.AutomationRule.created_at)
             .all())
    for rule in rules:
        handler = _ACTION_HANDLERS.get(rule.action)
        if handler is None:
            _record_run(db, rule, trigger, event, "failed", f"unknown action '{rule.action}'")
            outcomes.append({"rule_id": str(rule.id), "rule": rule.name, "status": "failed",
                             "detail": f"unknown action '{rule.action}'"})
            continue
        try:
            detail = handler(db, event, rule.config or {})
            status = "skipped" if detail.startswith("skipped") else "done"
        except Exception as exc:  # rule actions must never crash the caller
            detail = f"failed: {exc}"
            status = "failed"
        _record_run(db, rule, trigger, event, status, detail)
        outcomes.append({"rule_id": str(rule.id), "rule": rule.name, "status": status,
                         "detail": detail})
    if not rules:
        outcomes.append({"rule_id": None, "rule": None, "status": "skipped",
                         "detail": f"no active rules for trigger '{trigger}'"})
    return outcomes
