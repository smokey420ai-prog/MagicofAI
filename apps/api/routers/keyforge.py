"""KeyForge router — integration catalog, vault, tester, internal keys
(V4 §§19, 37; GOD §12). ALL endpoints owner-only.

Honesty: a row is "available" only after a real successful call; no
secret value ever appears in a response, log, or bundle (the one
exception is the one-time display of a freshly created internal key).
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import key_health, key_registry, keyforge as kf
from core import mfa
from core.deps import get_db
from core.ids import as_uuid
from core.security import require_owner

router = APIRouter(prefix="/v1/keyforge", tags=["keyforge"])


class IntegrationIn(BaseModel):
    provider: str = Field(min_length=1)
    display_name: str | None = None
    category: str = "model"
    auth_type: str = "api_key"
    docs_url: str | None = None
    scopes: list[str] = []
    pricing_terms: str | None = None
    region: str | None = None


class SecretIn(BaseModel):
    name: str = Field(min_length=1)
    kind: str = "provider_api_key"
    secret: str = Field(min_length=1)
    expires_at: str | None = None
    mfa_code: str | None = None  # required for rotate when MFA is enabled


class InternalKeyIn(BaseModel):
    name: str = Field(min_length=1)
    environment: str = "production"
    role: str = "read"
    scopes: list[str] = []
    quota: int | None = None
    expires_at: str | None = None


class MfaCodeIn(BaseModel):
    mfa_code: str | None = None


def _integration_or_404(db: Session, integration_id: str) -> m.Integration:
    try:
        iid = as_uuid(integration_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Integration not found")
    row = db.get(m.Integration, iid)
    if row is None:
        raise HTTPException(status_code=404, detail="Integration not found")
    return row


def _require_mfa(db: Session, owner: m.User, payload: MfaCodeIn | None) -> None:
    ok, reason = mfa.verify_owner_mfa(db, owner, payload.mfa_code if payload else None)
    if not ok:
        raise HTTPException(status_code=403, detail=f"MFA required: {reason}")


@router.get("/catalog")
def catalog(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    kf.seed_catalog(db, owner)
    rows = db.query(m.Integration).order_by(m.Integration.provider).all()
    return {
        "vault": "env-managed Fernet encryption (not KMS)",
        "vault_key_source": kf.vault_key_source(),
        "integrations": [kf.integration_out(r) for r in rows],
    }


@router.post("/integrations", status_code=201)
def create_integration(payload: IntegrationIn, owner: m.User = Depends(require_owner),
                       db: Session = Depends(get_db)):
    existing = db.query(m.Integration).filter(m.Integration.provider == payload.provider).first()
    if existing is not None:
        raise HTTPException(status_code=409, detail=f"integration {payload.provider!r} already exists")
    row = m.Integration(owner_id=owner.id, **payload.model_dump())
    db.add(row)
    db.commit()
    db.refresh(row)
    return kf.integration_out(row)


@router.get("/integrations")
def list_integrations(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    kf.seed_catalog(db, owner)
    rows = db.query(m.Integration).order_by(m.Integration.provider).all()
    return [kf.integration_out(r) for r in rows]


@router.get("/integrations/{integration_id}")
def get_integration(integration_id: str, _owner: m.User = Depends(require_owner),
                    db: Session = Depends(get_db)):
    return kf.integration_out(_integration_or_404(db, integration_id))


@router.post("/integrations/{integration_id}/secret", status_code=201)
def store_secret(integration_id: str, payload: SecretIn, owner: m.User = Depends(require_owner),
                 db: Session = Depends(get_db)):
    """Store a credential in the vault. The secret is encrypted and
    NEVER returned; the response carries metadata only."""
    import datetime as dt
    row = _integration_or_404(db, integration_id)
    ref = m.SecretReference(
        integration_id=row.id, name=payload.name, kind=payload.kind,
        reference="", ciphertext=kf.encrypt_secret(payload.secret),
        created_by=owner.email,
        expires_at=dt.datetime.fromisoformat(payload.expires_at) if payload.expires_at else None,
    )
    db.add(ref)
    db.flush()
    ref.reference = f"vault://{ref.id}"
    row.status = "securely_stored"
    db.commit()
    db.refresh(ref)
    kf._audit(db, owner, "keyforge.secret.store", "secret_reference", str(ref.id),
              {"integration": row.provider, "name": payload.name, "kind": payload.kind})
    return {"id": str(ref.id), "reference": ref.reference, "name": ref.name,
            "kind": ref.kind, "integration": row.provider,
            "note": "Secret stored encrypted (env-managed Fernet, not KMS). The value is never returned."}


@router.post("/integrations/{integration_id}/test")
def test_integration(integration_id: str, owner: m.User = Depends(require_owner),
                     db: Session = Depends(get_db)):
    row = _integration_or_404(db, integration_id)
    return kf.test_integration(db, owner, row)


@router.post("/integrations/{integration_id}/enable")
def enable_integration(integration_id: str, owner: m.User = Depends(require_owner),
                       db: Session = Depends(get_db)):
    row = _integration_or_404(db, integration_id)
    if row.status != "test_passed":
        raise HTTPException(status_code=422, detail=(
            f"cannot enable: integration is {row.status}, not test_passed — "
            "a real successful test call is required first"))
    row.status = "enabled"
    db.commit()
    kf._audit(db, owner, "keyforge.enable", "integration", str(row.id), {"provider": row.provider})
    return kf.integration_out(row)


@router.post("/integrations/{integration_id}/disable")
def disable_integration(integration_id: str, owner: m.User = Depends(require_owner),
                        db: Session = Depends(get_db)):
    row = _integration_or_404(db, integration_id)
    row.status = "discovered" if row.status in ("discovered",) else "degraded"
    db.commit()
    return kf.integration_out(row)


@router.post("/integrations/{integration_id}/rotate")
def rotate_integration(integration_id: str, payload: SecretIn, owner: m.User = Depends(require_owner),
                       db: Session = Depends(get_db)):
    """Rotate with an overlap window: the new secret is stored, the old
    reference stays until the next successful test. Requires MFA when
    the owner has MFA enabled."""
    _require_mfa(db, owner, MfaCodeIn(mfa_code=payload.mfa_code))
    row = _integration_or_404(db, integration_id)
    import datetime as dt
    ref = m.SecretReference(
        integration_id=row.id, name=payload.name, kind=payload.kind,
        reference="", ciphertext=kf.encrypt_secret(payload.secret),
        created_by=owner.email,
        expires_at=dt.datetime.fromisoformat(payload.expires_at) if payload.expires_at else None,
    )
    db.add(ref)
    db.flush()
    ref.reference = f"vault://{ref.id}"
    old_refs = (db.query(m.SecretReference)
                .filter(m.SecretReference.integration_id == row.id,
                        m.SecretReference.id != ref.id).all())
    for old in old_refs:
        old.rotated_at = dt.datetime.now(dt.timezone.utc)
    row.status = "credential_created"
    db.commit()
    kf._audit(db, owner, "keyforge.rotate", "integration", str(row.id),
              {"provider": row.provider, "overlap": "old secret retained until next passing test"})
    return {"id": str(ref.id), "reference": ref.reference,
            "overlap": "old secret retained until the next passing test",
            "integration_status": row.status}


@router.post("/integrations/{integration_id}/revoke")
def revoke_integration(integration_id: str, payload: MfaCodeIn | None = None,
                       owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """Revoke: the integration goes ``revoked`` (not 'connected') and
    its secret references are dropped. Requires MFA when enabled."""
    _require_mfa(db, owner, payload)
    row = _integration_or_404(db, integration_id)
    db.query(m.SecretReference).filter(m.SecretReference.integration_id == row.id).delete()
    row.status = "revoked"
    db.commit()
    kf._audit(db, owner, "keyforge.revoke", "integration", str(row.id), {"provider": row.provider})
    return kf.integration_out(row)


@router.post("/keys", status_code=201)
def create_key(payload: InternalKeyIn, owner: m.User = Depends(require_owner),
               db: Session = Depends(get_db)):
    import datetime as dt
    meta, secret = kf.create_internal_key(
        db, owner, name=payload.name, environment=payload.environment,
        role=payload.role, scopes=payload.scopes, quota=payload.quota,
        expires_at=dt.datetime.fromisoformat(payload.expires_at) if payload.expires_at else None)
    return {
        "id": str(meta.id), "name": meta.name, "environment": meta.environment,
        "role": meta.role, "scopes": meta.scopes, "key_prefix": meta.key_prefix,
        "secret": secret,
        "warning": "This secret is shown ONCE. It is stored only as a hash and cannot be retrieved again.",
    }


@router.get("/keys")
def list_keys(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    rows = db.query(m.ApiKeyMetadata).order_by(m.ApiKeyMetadata.created_at.desc()).all()
    return [{"id": str(r.id), "name": r.name, "environment": r.environment,
             "role": r.role, "scopes": r.scopes, "key_prefix": r.key_prefix,
             "status": r.status, "usage_count": r.usage_count,
             "expires_at": r.expires_at.isoformat() if r.expires_at else None}
            for r in rows]


@router.post("/keys/{key_id}/revoke")
def revoke_key(key_id: str, owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    try:
        kid = as_uuid(key_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Key not found")
    row = db.get(m.ApiKeyMetadata, kid)
    if row is None:
        raise HTTPException(status_code=404, detail="Key not found")
    import datetime as dt
    row.status = "revoked"
    row.revoked_at = dt.datetime.now(dt.timezone.utc)
    db.commit()
    kf._audit(db, owner, "keyforge.key.revoke", "api_key", str(row.id), {"prefix": row.key_prefix})
    return {"id": str(row.id), "status": "revoked"}


@router.get("/usage")
def usage(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    rows = db.query(m.ProviderUsage).all()
    costs = db.query(m.CostRecord).all()
    return {
        "provider_usage": [{"provider": r.provider, "job_type": r.job_type,
                            "model": r.model, "units": r.units,
                            "cost_cents": r.cost_cents, "status": r.status}
                           for r in rows],
        "cost_records": [{"provider": r.provider, "job_type": r.job_type,
                          "cost_cents": r.cost_cents}
                         for r in costs],
        "note": "Usage/cost from provider_usage + cost_records; KeyForge never invents usage.",
    }


@router.get("/audit")
def audit(owner: m.User = Depends(require_owner), db: Session = Depends(get_db),
          limit: int = 100):
    rows = (db.query(m.AuditLog).filter(m.AuditLog.action.like("keyforge.%"))
            .order_by(m.AuditLog.created_at.desc()).limit(limit).all())
    return [{"id": str(r.id), "action": r.action, "resource_type": r.resource_type,
             "resource_id": r.resource_id, "details": r.details, "status": r.status,
             "created_at": r.created_at.isoformat() if r.created_at else None} for r in rows]


@router.get("/registry")
def all_keys_registry(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """ALL keys in KeyForge (Dec 19, 2026): every credential env var
    mapped to an entry with configured presence + health + tester +
    rotate guidance. Owner-only; never returns secret values."""
    kf.seed_catalog(db, owner)
    return key_registry.registry_report(db)


@router.get("/health")
def key_health_report(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """True per-key brain health (green/yellow/red/grey + reason +
    last checked). Owner-only; never returns secret values."""
    kf.seed_catalog(db, owner)
    return key_health.health_report(db)


@router.post("/health/run")
def key_health_run(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """Run every brain key's real tester now and record true health."""
    return key_health.run_health_sweep(db, owner, respect_intervals=False)
