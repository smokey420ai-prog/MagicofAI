"""Self-Repair Engine router (GOD §7). Owner-only.

- GET /v1/self-repair/health — aggregated health snapshot
- POST /v1/self-repair/incidents — file an incident
- GET /v1/self-repair/incidents[/{id}]
- POST /v1/self-repair/incidents/{id}/diagnose — hypotheses + evidence
- POST /v1/self-repair/incidents/{id}/propose — smallest safe repair
  (High/Critical always need explicit owner approval; the repair is
  staged through the R&D proposal gate)
- GET /v1/self-repair/repairs[/{id}]
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import self_repair as sr
from core.deps import get_db
from core.ids import as_uuid
from core.security import require_owner

router = APIRouter(prefix="/v1/self-repair", tags=["self-repair"])


class IncidentIn(BaseModel):
    source: str = Field(min_length=1)
    title: str = Field(min_length=1)
    detail: str | None = None
    severity: str = "low"
    evidence: dict | None = None


class ProposeIn(BaseModel):
    title: str = Field(min_length=1)
    description: str = Field(min_length=1)
    risk_class: str = "low"
    files: list[dict] = []


def _incident_or_404(db: Session, incident_id: str) -> m.Incident:
    try:
        iid = as_uuid(incident_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Incident not found")
    row = db.get(m.Incident, iid)
    if row is None:
        raise HTTPException(status_code=404, detail="Incident not found")
    return row


@router.get("/health")
def health(_owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    return sr.health_snapshot(db)


@router.post("/incidents", status_code=201)
def create_incident(payload: IncidentIn, _owner: m.User = Depends(require_owner),
                    db: Session = Depends(get_db)):
    try:
        row = sr.file_incident(db, source=payload.source, title=payload.title,
                               detail=payload.detail, severity=payload.severity,
                               evidence=payload.evidence)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    return sr.incident_out(row)


@router.get("/incidents")
def list_incidents(_owner: m.User = Depends(require_owner), db: Session = Depends(get_db),
                   status: str | None = Query(None), limit: int = Query(50, ge=1, le=200)):
    q = db.query(m.Incident).order_by(m.Incident.created_at.desc())
    if status:
        q = q.filter(m.Incident.status == status)
    return [sr.incident_out(r) for r in q.limit(limit).all()]


@router.get("/incidents/{incident_id}")
def get_incident(incident_id: str, _owner: m.User = Depends(require_owner),
                 db: Session = Depends(get_db)):
    return sr.incident_out(_incident_or_404(db, incident_id))


@router.post("/incidents/{incident_id}/diagnose")
def diagnose_incident(incident_id: str, _owner: m.User = Depends(require_owner),
                      db: Session = Depends(get_db)):
    return sr.diagnose(db, _incident_or_404(db, incident_id))


@router.post("/incidents/{incident_id}/propose", status_code=201)
def propose_repair(incident_id: str, payload: ProposeIn, owner: m.User = Depends(require_owner),
                   db: Session = Depends(get_db)):
    incident = _incident_or_404(db, incident_id)
    try:
        proposal = sr.propose_repair(db, owner, incident, title=payload.title,
                                     description=payload.description,
                                     risk_class=payload.risk_class,
                                     files=payload.files)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    return sr.repair_out(proposal)


@router.get("/repairs")
def list_repairs(_owner: m.User = Depends(require_owner), db: Session = Depends(get_db),
                 limit: int = Query(50, ge=1, le=200)):
    rows = (db.query(m.RepairProposal).order_by(m.RepairProposal.created_at.desc())
            .limit(limit).all())
    return [sr.repair_out(r) for r in rows]


@router.get("/repairs/{repair_id}")
def get_repair(repair_id: str, _owner: m.User = Depends(require_owner),
               db: Session = Depends(get_db)):
    try:
        rid = as_uuid(repair_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Repair proposal not found")
    row = db.get(m.RepairProposal, rid)
    if row is None:
        raise HTTPException(status_code=404, detail="Repair proposal not found")
    return sr.repair_out(row)
