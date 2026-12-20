"""n8n router: owner-only status/templates/trigger, plus the
HMAC-verified inbound webhook n8n calls back into.

The inbound endpoint has no session auth by design (n8n is a machine
caller) — it is secret-verified instead and refuses everything when
N8N_WEBHOOK_SECRET is unset. It executes nothing: events are mapped
to queues/reports, and consequential actions (spend/publish/delete/
credentials/money) are refused as direct webhook actions.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel

import db_models as m
from core import n8n_intelligence as n8n
from core.security import require_owner

router = APIRouter(prefix="/n8n", tags=["n8n"])


class TriggerIn(BaseModel):
    template_id: str = ""
    webhook_path: str = ""
    event: str = ""
    payload: dict = {}
    approved: bool = False


@router.get("/owner/status")
def owner_status(owner: m.User = Depends(require_owner)):
    return n8n.status()


@router.get("/owner/templates")
def owner_templates(owner: m.User = Depends(require_owner)):
    return n8n.templates()


@router.post("/owner/trigger")
def owner_trigger(body: TriggerIn,
                  owner: m.User = Depends(require_owner)):
    try:
        return n8n.trigger(body.template_id, body.payload,
                           body.approved, body.webhook_path, body.event)
    except PermissionError as e:
        raise HTTPException(403, str(e))
    except ValueError as e:
        raise HTTPException(422, str(e))


@router.post("/webhook")
async def inbound_webhook(request: Request):
    # Raw body first: the HMAC is over the exact bytes n8n sent.
    body = await request.body()
    try:
        return n8n.handle_inbound(
            body,
            request.headers.get("x-magic-signature", ""),
            request.headers.get("x-magic-timestamp", ""))
    except PermissionError as e:
        raise HTTPException(401, str(e))
    except ValueError as e:
        raise HTTPException(422, str(e))
