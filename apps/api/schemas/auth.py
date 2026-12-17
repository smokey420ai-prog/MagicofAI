"""Auth schemas — own email+password accounts (Dec 16, 2026).

Google sign-in was removed by owner direction; Magic of AI accounts
are email + password, hashed server-side (see core/security.py).
"""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field

from .user import UserOut


class RegisterIn(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=8, max_length=128)
    name: str = Field(default="", max_length=255)


class LoginIn(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=1, max_length=128)


class DemoLoginIn(BaseModel):
    """Demo picker sign-in (gated by DEMO_SIGNIN_ENABLED, server-side)."""

    account: str = Field(min_length=1, max_length=32)  # u_nova | u_owner


class PasswordResetRequestIn(BaseModel):
    email: str = Field(min_length=3, max_length=255)


class PasswordResetConfirmIn(BaseModel):
    token: str = Field(min_length=1, max_length=4096)
    password: str = Field(min_length=8, max_length=128)


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    user: UserOut


class MeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user: UserOut
    subscription_status: str | None = None
    trial_ends_at: str | None = None
