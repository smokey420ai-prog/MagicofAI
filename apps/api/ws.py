"""WebSocket endpoints — mocked realtime at launch.

- ``/ws/assistant``: send ``{"message": "..."}``, receive streamed mock tokens.
  Voice hook (intelligence build, §77): send ``{"message": "...", "voice": true}``
  and the streamed text is followed by a ``voice_audio`` frame — real audio
  only when ElevenLabs is configured, otherwise a labelled stub and no
  audio is faked. Send ``{"audio_b64": "..."}`` to request transcription;
  it is transcribed ONLY via a real STT path (Whisper), otherwise the
  reply is an honest "voice input not connected yet" stub.
- ``/ws/notifications``: pushes unread notifications on connect, then
  heartbeat + simple ping/pong.

Auth: bearer token as ``?token=`` query param, session cookie, or
(explicit local dev only — off by default, impossible in
prod/serverless) ``X-User-Role`` header semantics via query
``?role=user``.
"""

from __future__ import annotations

import asyncio
import base64
import json

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

import db_models as m

from core.config import settings
from core.deps import SessionLocal, is_explicit_local_dev
from core.ids import as_uuid
from core.security import decode_session_token, hash_token
from core import voice as voice_core

router = APIRouter()


def _user_from_ws(websocket: WebSocket, db: Session) -> m.User | None:
    token = websocket.query_params.get("token") or websocket.cookies.get(settings.SESSION_COOKIE_NAME)
    if token:
        data = decode_session_token(token)
        if data:
            try:
                user = db.get(m.User, as_uuid(data["sub"]))
            except ValueError:
                user = None
            if user and user.is_active:
                # Mirror HTTP auth: a signed-out (revoked) session is
                # dead on the websocket too.
                row = (db.query(m.Session)
                       .filter(m.Session.token_hash == hash_token(token)).first())
                if row is not None and row.revoked_at is not None:
                    return None
                return user
    if is_explicit_local_dev():
        role = websocket.query_params.get("role")
        email = websocket.query_params.get("email", f"dev-{role}@example.com" if role else None)
        if role in ("owner", "user") and email:
            user = db.query(m.User).filter(m.User.email == email).first()
            if user is None:
                user = m.User(email=email, name=f"Dev {role.title()}", role=role)
                db.add(user)
                db.commit()
                db.refresh(user)
            return user
    return None


@router.websocket("/ws/assistant")
async def ws_assistant(websocket: WebSocket):
    await websocket.accept()
    db = SessionLocal()
    try:
        user = _user_from_ws(websocket, db)
        if not user:
            await websocket.send_json({"type": "error", "detail": "Not authenticated"})
            await websocket.close(code=4401)
            return
        await websocket.send_json({"type": "ready", "user": user.email})
        while True:
            try:
                raw = await websocket.receive_text()
            except WebSocketDisconnect:
                break
            try:
                payload = json.loads(raw)
                message = str(payload.get("message", ""))
                voice_flag = bool(payload.get("voice"))
                audio_b64 = payload.get("audio_b64")
            except (json.JSONDecodeError, AttributeError):
                message = raw
                voice_flag = False
                audio_b64 = None
            # --- voice input: transcribe only via a real STT path -----------
            if audio_b64:
                try:
                    audio_bytes = base64.b64decode(str(audio_b64), validate=False)
                except Exception:
                    audio_bytes = b""
                result = voice_core.transcribe(audio_bytes)
                await websocket.send_json({"type": "transcription", **result})
                if not result.get("transcribed"):
                    continue
                message = result["text"] or ""
                voice_flag = True
            if not message.strip():
                continue
            reply = (
                f"(mock stream) You said: {message[:200]} — in production the "
                "orchestrator answers here."
            )
            await websocket.send_json({"type": "stream_start"})
            for word in reply.split(" "):
                await websocket.send_json({"type": "token", "delta": word + " "})
                await asyncio.sleep(0.02)
            await websocket.send_json({"type": "stream_end"})
            # --- voice output: stream sentences to TTS when requested -------
            if voice_flag:
                try:
                    tts = voice_core.synthesize(db, user, reply)
                    await websocket.send_json({"type": "voice_audio", **tts})
                except Exception as exc:  # noqa: BLE001 - never break text clients
                    await websocket.send_json({
                        "type": "voice_audio", "stub": True, "audio_b64": None,
                        "text": reply, "provider": None,
                        "detail": f"Voice output unavailable ({exc}); text reply above is unaffected.",
                    })
    finally:
        db.close()


@router.websocket("/ws/notifications")
async def ws_notifications(websocket: WebSocket):
    await websocket.accept()
    db = SessionLocal()
    try:
        user = _user_from_ws(websocket, db)
        if not user:
            await websocket.send_json({"type": "error", "detail": "Not authenticated"})
            await websocket.close(code=4401)
            return
        unread = (
            db.query(m.Notification)
            .filter(m.Notification.user_id == user.id, m.Notification.is_read.is_(False))
            .order_by(m.Notification.id.desc())
            .limit(20)
            .all()
        )
        await websocket.send_json(
            {
                "type": "unread",
                "items": [
                    {"id": n.id, "title": n.title, "body": n.body, "created_at": n.created_at.isoformat()}
                    for n in unread
                ],
            }
        )
        while True:
            try:
                raw = await websocket.receive_text()
            except WebSocketDisconnect:
                break
            if raw.strip().lower() == "ping":
                await websocket.send_json({"type": "pong"})
    finally:
        db.close()
