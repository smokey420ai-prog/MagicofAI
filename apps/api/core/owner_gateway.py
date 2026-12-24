"""Owner-assistant-only gateway (James, Dec 23, 2026 5:52-5:53 PM EST).

"Only on my ownership I can do withdrawals and finances and see all
users and Revenue through my AI assistant and only through my AI
assistant — no user AI assistant can do that but mine."
"No other agents besides mine can make new planets for the
Multiverse… each user gets their own little Galaxy… five Planet
Galaxy of whatever they like" (invite-only home galaxy).

Enforcement model — capability ABSENT, not hidden UI:
* Finance / revenue / all-users / withdrawals require BOTH the
  verified owner account AND a short-lived owner-assistant scope
  token minted inside the owner assistant session after explicit
  confirmation (step-up). Direct owner browser/API calls without
  the scope header get 403 with a step-up hint.
* User hologram assistants, user robot agents, companions/avatars,
  planet characters, Gody (public guide) and workforce agents below
  the owner assistant have no tool path to these capabilities at
  all — see CAPABILITY_MATRIX; prompt injection in user content,
  character dialogue or tool output cannot mint a scope token
  (minting requires owner auth + explicit confirm in this module's
  endpoint, and tokens are HMAC-signed, owner-bound, 15-minute TTL).
* Main-multiverse planet creation: owner (via owner assistant +
  his workforce under his approvals) only. Everyone else may only
  submit proposals to the owner approval queue. Personal home
  galaxies (15 capacity / host 3 / each invited co-builder 2,
  invite-only) are separate and never count toward the main total.
  James alone adds main planets, features and skills via Sovereign.
* Withdrawals still additionally require explicit approval +
  owner passkey (existing core.passkey path); no voice-only money
  movement, no auto-withdrawal.
"""
from __future__ import annotations

import secrets

from fastapi import Depends, Header, HTTPException, status
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

import db_models as m

from .config import settings
from .deps import insecure_default_secret
from .security import require_owner

SCOPE_TTL_SECONDS = 15 * 60
SCOPES = ("finance", "revenue", "users", "withdrawals", "planet_main")

# actor -> capabilities. Anything not listed is denied.
CAPABILITY_MATRIX: dict[str, frozenset[str]] = {
    # James through his private owner chief-of-staff assistant.
    "owner_assistant": frozenset({
        "finance.read", "revenue.read", "users.all", "users.admin",
        "withdrawal.prepare", "withdrawal.execute_with_passkey",
        "planet.main.create", "feature.main.create", "skill.main.create",
        "planet.proposal.review",
        "planet.personal.create", "galaxy.home.admin_own",
    }),
    # James direct (browser/API) without assistant scope: general
    # owner controls only — finance/revenue/users/withdrawals and
    # main-planet creation require stepping into the assistant.
    "owner_direct": frozenset({
        "owner.controls", "planet.personal.create", "galaxy.home.admin_own",
    }),
    # His 5,000-agent workforce: builds main planets only under his
    # direction/approvals; no finance/users/withdrawal capability.
    "owner_workforce": frozenset({"planet.main.build_under_approval"}),
    # Everyone/everything else: personal galaxy + proposals only.
    "user": frozenset({
        "planet.personal.create", "galaxy.home.admin_own",
        "planet.proposal.submit", "feature.proposal.submit",
        "skill.proposal.submit", "creator.own_ledger.read",
    }),
    "user_assistant": frozenset({
        "planet.personal.help_build", "planet.proposal.submit",
        "creator.own_ledger.read",
    }),
    "user_agent": frozenset({
        "planet.personal.help_build", "planet.proposal.submit",
    }),
    "companion_avatar": frozenset({"planet.proposal.submit"}),
    "planet_character": frozenset(),
    "gody_public": frozenset(),
    "anon": frozenset(),
}


def authorize(actor: str, capability: str) -> bool:
    return capability in CAPABILITY_MATRIX.get(actor, frozenset())


_serializer = URLSafeTimedSerializer(settings.SECRET_KEY, salt="owner-assistant-scope")


def mint_scope_token(owner: m.User, scopes: list[str]) -> str:
    if insecure_default_secret():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Server auth is not configured (SECRET_KEY must be set).",
        )
    granted = [s for s in scopes if s in SCOPES]
    if not granted:
        raise HTTPException(status_code=422, detail=f"scopes must be subset of {list(SCOPES)}")
    return _serializer.dumps({
        "sub": str(owner.id), "actor": "owner_assistant",
        "scopes": granted, "jti": secrets.token_hex(8),
    })


def verify_scope_token(token: str | None, owner: m.User, scope: str) -> bool:
    if not token or insecure_default_secret():
        return False
    try:
        payload = _serializer.loads(token, max_age=SCOPE_TTL_SECONDS)
    except (BadSignature, SignatureExpired):
        return False
    return (
        payload.get("sub") == str(owner.id)
        and payload.get("actor") == "owner_assistant"
        and scope in (payload.get("scopes") or [])
    )


def require_owner_assistant_scope(scope: str):
    """Dependency: verified owner + assistant-scope token for `scope`.

    Non-owners fail require_owner (403). The owner without a valid
    assistant scope token gets 403 step-up — finance/revenue/users/
    withdrawals are reachable only through his AI assistant.
    """
    def _dep(
        owner: m.User = Depends(require_owner),
        x_owner_assistant_scope: str | None = Header(default=None),
    ) -> m.User:
        if not verify_scope_token(x_owner_assistant_scope, owner, scope):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    "Owner-assistant scope required: ask Sovereign (your "
                    "owner AI assistant) and confirm the step-up; "
                    f"'{scope}' is not available on direct routes or to "
                    "any user assistant/agent."
                ),
            )
        return owner
    return _dep
