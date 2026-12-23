"""Vision router — image understanding.

- ``POST /vision/analyze`` — base64 image in JSON (no multipart
  dependency); description + analysis (objects, style, colors, suggested
  character/story ideas) from a multimodal provider when one is
  configured, otherwise an honest "vision not connected yet" stub.
  Never fakes an analysis.
- ``GET /vision/status`` — which vision providers are actually connected.

Tier: vision analysis is an Image Studio feature (Starter includes
``image_studio``; free accounts do not).
"""

from __future__ import annotations

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import plans, vision
from core.deps import get_db
from core.security import get_current_user

router = APIRouter(prefix="/vision", tags=["vision"])


class AnalyzeIn(BaseModel):
    image_b64: str = Field(min_length=1, description="Base64-encoded image bytes")
    mime_type: str = Field(default="image/png", description="image/jpeg | image/png | image/webp | image/gif")
    prompt: str | None = Field(default=None, max_length=1000,
                               description="Optional extra focus for the analysis")


@router.get("/status")
def status(user: m.User = Depends(get_current_user)):
    return vision.vision_status()


@router.post("/analyze")
def analyze(
    payload: AnalyzeIn,
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plans.require_feature(db, user, "image_studio")
    from core import credits
    credits.precheck(db, user, "maker_image")  # owner 0, locked blocked
    try:
        result = vision.analyze_image(
            db, user, payload.image_b64,
            mime_type=payload.mime_type, prompt=payload.prompt)
        if isinstance(result, dict) and result.get("analyzed"):
            result = {**result,
                      "credits_charged": credits.spend(db, user, "maker_image")}
        elif isinstance(result, dict):
            result = {**result, "credits_charged": 0}
        return result
    except ValueError as exc:
        from fastapi import HTTPException

        raise HTTPException(status_code=422, detail=str(exc))
