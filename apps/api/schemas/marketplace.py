"""Marketplace schemas (canonical db_models.commerce)."""

from __future__ import annotations

import datetime as dt

from pydantic import BaseModel, ConfigDict

from . import UUIDStr


class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    name: str
    category: str | None = None
    description: str | None = None
    price_cents: int = 0
    currency: str
    status: str
    created_at: dt.datetime
    product_name: str | None = None
    entitled: bool = False
    delivery_status: str | None = None


class CheckoutIn(BaseModel):
    product_id: str  # UUID string
    success_url: str = "https://app.magicofai.app/marketplace/success"
    cancel_url: str = "https://app.magicofai.app/marketplace"


class CheckoutOut(BaseModel):
    session_id: str
    checkout_url: str
    product: ProductOut


class OrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUIDStr
    product_id: UUIDStr | None = None
    amount_cents: int = 0
    currency: str
    status: str
    created_at: dt.datetime
    product_name: str | None = None
    entitled: bool = False
    delivery_status: str | None = None
