"""Support + compliance router (V4 §§24, 49; GOD §11.2).

- POST/GET /v1/support/tickets — support tickets + messages
- POST /v1/support/deletion-requests — data-deletion requests
- GET /v1/support/compliance — compliance reviews (owner)
- POST /v1/support/backup/drill — backup/restore drill (owner-only):
  for the sqlite dev DB it copies the live DB file and verifies the
  copy opens + has the expected tables; for Postgres it records that
  the drill must run against the pg_dump path (honest, no fake pass).
- GET /v1/support/backup/records — drill evidence
"""
from __future__ import annotations

import datetime as dt
import os
import shutil
import sqlite3

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core.config import settings
from core.deps import get_db
from core.ids import as_uuid
from core.security import get_current_user, require_owner

router = APIRouter(prefix="/v1/support", tags=["support"])


class TicketIn(BaseModel):
    subject: str = Field(min_length=1)
    body: str | None = None
    category: str = "general"
    priority: str = "normal"


class MessageIn(BaseModel):
    body: str = Field(min_length=1)
    internal: bool = False


class DeletionIn(BaseModel):
    scope: str = "account"


def _ticket_or_404(db: Session, user: m.User, ticket_id: str) -> m.SupportTicket:
    try:
        tid = as_uuid(ticket_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Ticket not found")
    q = db.query(m.SupportTicket).filter(m.SupportTicket.id == tid)
    if user.role != "owner":
        q = q.filter(m.SupportTicket.user_id == user.id)
    row = q.first()
    if row is None:
        raise HTTPException(status_code=404, detail="Ticket not found")
    return row


@router.post("/tickets", status_code=201)
def create_ticket(payload: TicketIn, user: m.User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    row = m.SupportTicket(user_id=user.id, subject=payload.subject, body=payload.body,
                          category=payload.category, priority=payload.priority)
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"id": str(row.id), "subject": row.subject, "status": row.status}


@router.get("/tickets")
def list_tickets(user: m.User = Depends(get_current_user), db: Session = Depends(get_db),
                 limit: int = Query(50, ge=1, le=200)):
    q = db.query(m.SupportTicket).order_by(m.SupportTicket.created_at.desc())
    if user.role != "owner":
        q = q.filter(m.SupportTicket.user_id == user.id)
    rows = q.limit(limit).all()
    return [{"id": str(r.id), "subject": r.subject, "category": r.category,
             "priority": r.priority, "status": r.status} for r in rows]


@router.get("/tickets/{ticket_id}")
def get_ticket(ticket_id: str, user: m.User = Depends(get_current_user),
               db: Session = Depends(get_db)):
    ticket = _ticket_or_404(db, user, ticket_id)
    messages = (db.query(m.TicketMessage).filter(m.TicketMessage.ticket_id == ticket.id)
                .order_by(m.TicketMessage.created_at).all())
    return {"id": str(ticket.id), "subject": ticket.subject, "body": ticket.body,
            "status": ticket.status,
            "messages": [{"id": str(x.id), "body": x.body, "internal": x.internal} for x in messages]}


@router.post("/tickets/{ticket_id}/messages", status_code=201)
def add_message(ticket_id: str, payload: MessageIn, user: m.User = Depends(get_current_user),
                db: Session = Depends(get_db)):
    ticket = _ticket_or_404(db, user, ticket_id)
    if payload.internal and user.role != "owner":
        raise HTTPException(status_code=403, detail="Internal notes are owner-only")
    row = m.TicketMessage(ticket_id=ticket.id, author_id=user.id,
                          body=payload.body, internal=payload.internal)
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"id": str(row.id), "body": row.body, "internal": row.internal}


@router.post("/deletion-requests", status_code=201)
def request_deletion(payload: DeletionIn, user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    row = m.DeletionRequest(user_id=user.id, scope=payload.scope, status="requested")
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"id": str(row.id), "scope": row.scope, "status": row.status,
            "note": "Deletion requests are reviewed by the owner; nothing is auto-deleted."}


@router.get("/deletion-requests")
def list_deletions(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(m.DeletionRequest).order_by(m.DeletionRequest.requested_at.desc())
    if user.role != "owner":
        q = q.filter(m.DeletionRequest.user_id == user.id)
    rows = q.all()
    return [{"id": str(r.id), "scope": r.scope, "status": r.status} for r in rows]


@router.get("/compliance")
def list_compliance(_owner: m.User = Depends(require_owner), db: Session = Depends(get_db),
                    limit: int = Query(50, ge=1, le=200)):
    rows = db.query(m.ComplianceReview).order_by(m.ComplianceReview.created_at.desc()).limit(limit).all()
    return [{"id": str(r.id), "kind": r.kind, "detail": r.detail, "status": r.status} for r in rows]


@router.post("/backup/drill")
def backup_drill(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """Backup/restore drill. SQLite: copy the live DB file and verify
    the copy opens with the expected tables. Postgres: the drill needs
    pg_dump against the live URL — recorded honestly, never faked."""
    detail: dict = {"database_url_scheme": settings.DATABASE_URL.split(":")[0]}
    if settings.is_sqlite:
        src = settings.DATABASE_URL[len("sqlite:///"):]
        backup_path = f"{src}.drill-backup"
        try:
            shutil.copyfile(src, backup_path)
            conn = sqlite3.connect(backup_path)
            tables = [r[0] for r in conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table'")]
            conn.close()
            detail["backup_path"] = backup_path
            detail["tables_in_backup"] = len(tables)
            detail["expected_tables"] = len(m.Base.metadata.tables)
            ok = len(tables) >= len(m.Base.metadata.tables)
            detail["restore_verified"] = ok
            if not ok:
                raise ValueError(f"backup has {len(tables)} tables, expected >= {len(m.Base.metadata.tables)}")
            status = "passed"
        except Exception as exc:  # noqa: BLE001
            detail["error"] = str(exc)
            status = "failed"
    else:
        detail["note"] = ("Postgres drill: run pg_dump against DATABASE_URL and "
                          "restore into a scratch DB, then record the result here. "
                          "Not attempted automatically — no fake pass.")
        status = "failed"
    record = m.BackupRecord(kind="drill", status=status, detail=detail)
    db.add(record)
    db.commit()
    db.refresh(record)
    return {"id": str(record.id), "kind": record.kind, "status": record.status,
            "detail": detail}


@router.get("/backup/records")
def backup_records(_owner: m.User = Depends(require_owner), db: Session = Depends(get_db),
                   limit: int = Query(50, ge=1, le=200)):
    rows = db.query(m.BackupRecord).order_by(m.BackupRecord.created_at.desc()).limit(limit).all()
    return [{"id": str(r.id), "kind": r.kind, "status": r.status, "detail": r.detail,
             "created_at": r.created_at.isoformat() if r.created_at else None} for r in rows]
