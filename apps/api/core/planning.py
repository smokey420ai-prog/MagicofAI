"""Planning & organization — rule-based, no model calls.

A plan is a goal decomposed into ordered tasks using a per-studio
template (a movie goal breaks into story -> characters -> scenes ->
shots -> edit; a comic into story -> characters -> panels -> ink ->
publish; ...). Deadlines and reminders are plain date arithmetic;
progress is done/total tasks. Starter is capped at 3 active plans
(see core.plans LIMITS); Creator/owner are uncapped.
"""

from __future__ import annotations

import datetime as dt

from sqlalchemy.orm import Session

import db_models as m

# studio -> ordered (stage, task title, offset in days from plan start)
DECOMPOSITION_TEMPLATES: dict[str, list[tuple[str, str, int]]] = {
    "movie": [
        ("story", "Write the logline and synopsis", 0),
        ("story", "Write the full story / treatment", 2),
        ("story", "Break the story into scenes", 5),
        ("characters", "Design the main characters", 3),
        ("characters", "Write character sheets", 6),
        ("scenes", "Storyboard each scene", 8),
        ("shots", "Plan shots and camera moves", 11),
        ("shots", "Generate the shots", 14),
        ("edit", "Assemble the rough cut", 18),
        ("edit", "Add music, voice and sound", 21),
        ("edit", "Final review and publish", 24),
    ],
    "story": [
        ("story", "Write the premise and logline", 0),
        ("story", "Outline the three-act beats", 1),
        ("story", "Write the first draft", 3),
        ("characters", "Create the main characters", 2),
        ("edit", "Revise and polish the draft", 6),
        ("edit", "Publish the story", 8),
    ],
    "comic": [
        ("story", "Write the comic script", 0),
        ("characters", "Design the characters", 2),
        ("panels", "Lay out the panels", 4),
        ("panels", "Draw the panels", 6),
        ("ink", "Ink and colour the pages", 9),
        ("publish", "Letter and publish the comic", 12),
    ],
    "music": [
        ("compose", "Pick the mood, key and tempo", 0),
        ("compose", "Write the melody and chords", 1),
        ("produce", "Arrange the track", 3),
        ("produce", "Mix the track", 5),
        ("publish", "Master and publish", 7),
    ],
    "video": [
        ("story", "Write the video script", 0),
        ("shots", "Plan the shots", 2),
        ("shots", "Generate the clips", 3),
        ("edit", "Edit the clips together", 5),
        ("edit", "Add captions and publish", 7),
    ],
    "game": [
        ("story", "Write the game concept and rules", 0),
        ("characters", "Design the playable characters", 3),
        ("scenes", "Design the levels / scenes", 6),
        ("shots", "Build the art assets", 10),
        ("edit", "Playtest and fix", 14),
        ("publish", "Publish the game", 17),
    ],
    "audiobook": [
        ("story", "Write or import the book text", 0),
        ("characters", "Pick the narrator voice", 2),
        ("produce", "Record the chapters", 3),
        ("edit", "Edit and master the audio", 7),
        ("publish", "Publish the audiobook", 9),
    ],
    "course": [
        ("story", "Outline the lessons", 0),
        ("story", "Write each lesson script", 2),
        ("shots", "Record the lessons", 5),
        ("edit", "Edit and add quizzes", 8),
        ("publish", "Publish the course", 10),
    ],
    "general": [
        ("plan", "Define the goal and the done criteria", 0),
        ("plan", "Break the goal into steps", 1),
        ("work", "Do the first step", 2),
        ("work", "Review progress", 5),
        ("publish", "Finish and share the result", 7),
    ],
}

REMINDER_WINDOW_DAYS = 3


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _as_aware(value: dt.datetime | None) -> dt.datetime | None:
    if value is None:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=dt.timezone.utc)
    return value


def template_for(studio: str) -> list[tuple[str, str, int]]:
    return DECOMPOSITION_TEMPLATES.get(studio, DECOMPOSITION_TEMPLATES["general"])


def create_plan_from_goal(
    db: Session,
    user: m.User,
    title: str,
    goal: str | None = None,
    studio: str = "general",
    deadline: dt.datetime | None = None,
    project_id: str | None = None,
) -> m.Plan:
    """Create a plan and its template tasks. Deadlines spread from today
    (or backwards from the given deadline)."""
    from core.ids import as_uuid

    plan = m.Plan(user_id=user.id, title=title, goal=goal, studio=studio,
                  status="active", deadline=_as_aware(deadline),
                  project_id=as_uuid(project_id) if project_id else None)
    db.add(plan)
    db.flush()
    today = _utcnow().date()
    steps = template_for(studio)
    if deadline is not None:
        # Spread the template backwards from the deadline.
        total = max(s for _st, _t, s in steps) or 1
        base = _as_aware(deadline).date()
        due_dates = [base - dt.timedelta(days=total - offset) for _st, _t, offset in steps]
    else:
        due_dates = [today + dt.timedelta(days=offset) for _st, _t, offset in steps]
    for pos, ((stage, task_title, _offset), due) in enumerate(zip(steps, due_dates)):
        db.add(m.PlanTask(plan_id=plan.id, title=task_title, stage=stage,
                          position=pos, status="todo",
                          due_at=dt.datetime.combine(due, dt.time.min, tzinfo=dt.timezone.utc)))
    db.commit()
    db.refresh(plan)
    return plan


def plan_out(db: Session, plan: m.Plan) -> dict:
    tasks = (
        db.query(m.PlanTask)
        .filter(m.PlanTask.plan_id == plan.id)
        .order_by(m.PlanTask.position)
        .all()
    )
    total = len(tasks)
    done = sum(1 for t in tasks if t.status == "done")
    now = _utcnow()
    overdue = [t for t in tasks if t.status != "done" and t.due_at and _as_aware(t.due_at) < now]
    due_soon = [t for t in tasks
                if t.status != "done" and t.due_at
                and now <= _as_aware(t.due_at) <= now + dt.timedelta(days=REMINDER_WINDOW_DAYS)]
    return {
        "id": str(plan.id),
        "title": plan.title,
        "goal": plan.goal,
        "studio": plan.studio,
        "status": plan.status,
        "deadline": plan.deadline.isoformat() if plan.deadline else None,
        "project_id": str(plan.project_id) if plan.project_id else None,
        "progress_pct": round(100 * done / total) if total else 0,
        "tasks_total": total,
        "tasks_done": done,
        "tasks_overdue": len(overdue),
        "tasks_due_soon": len(due_soon),
        "created_at": plan.created_at.isoformat() if plan.created_at else None,
        "updated_at": plan.updated_at.isoformat() if plan.updated_at else None,
        "tasks": [
            {"id": str(t.id), "title": t.title, "stage": t.stage, "position": t.position,
             "status": t.status, "due_at": t.due_at.isoformat() if t.due_at else None,
             "notes": t.notes}
            for t in tasks
        ],
    }


def reminders(db: Session, user: m.User) -> list[dict]:
    """Tasks due in the next 3 days or already overdue, across active plans."""
    now = _utcnow()
    horizon = now + dt.timedelta(days=REMINDER_WINDOW_DAYS)
    plans = db.query(m.Plan).filter(m.Plan.user_id == user.id, m.Plan.status == "active").all()
    plan_ids = [p.id for p in plans]
    if not plan_ids:
        return []
    plan_by_id = {str(p.id): p for p in plans}
    out: list[dict] = []
    for t in db.query(m.PlanTask).filter(m.PlanTask.plan_id.in_(plan_ids)).all():
        if t.status == "done" or not t.due_at:
            continue
        due = _as_aware(t.due_at)
        if due is None:
            continue
        if due < now:
            kind = "overdue"
        elif due <= horizon:
            kind = "due_soon"
        else:
            continue
        plan = plan_by_id[str(t.plan_id)]
        out.append({"task_id": str(t.id), "plan_id": str(t.plan_id), "plan_title": plan.title,
                    "title": t.title, "stage": t.stage, "kind": kind,
                    "due_at": t.due_at.isoformat()})
    out.sort(key=lambda r: r["due_at"])
    return out


def active_plan_count(db: Session, user: m.User) -> int:
    return db.query(m.Plan).filter(m.Plan.user_id == user.id, m.Plan.status == "active").count()
