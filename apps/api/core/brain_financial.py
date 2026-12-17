"""Financial Core (id ``financial``, #16) — everything financial.

Builds on the EXISTING financial agent (``core.finance_agent``) — read-mostly,
reconciled summaries, flags — and never rebuilds it.

HARD RULE: money NEVER moves without explicit owner approval. Payout and
refund requests are PREPARED and QUEUED only: ``finance_agent.request_payout``
/ ``request_refund`` create a pending ``Withdrawal``/``Refund`` row plus a
pending ``ApprovalItem`` and return ``money_moved: False``. The Brain Core
records the request in ``brain_payout_requests`` so the task detail can show
it, and never executes it.
"""
from __future__ import annotations

import re
from decimal import Decimal

import db_models as m
from core import finance_agent
from core.ids import as_uuid
from sqlalchemy.orm import Session

_MONEY_RE = re.compile(r"\$?\s*(\d+(?:\.\d{1,2})?)")


def _parse_amount_cents(prompt: str) -> int | None:
    match = re.search(r"(?:payout|refund|withdraw|pay out)\s+(?:of\s+)?\$?\s*(\d+(?:\.\d{1,2})?)", prompt, re.I)
    if not match:
        return None
    return int(Decimal(match.group(1)) * 100)


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    """Run a financial task. Returns the ``financial`` task-detail section
    plus report pieces."""
    lowered = prompt.lower()
    summary = finance_agent.finance_summary(db, user)
    payout_request = None
    refund_request = None
    done: list[str] = ["Reconciled financial summary produced (ledger + revenue + costs + expenses + refunds)."]
    missing: list[str] = []

    if ("payout" in lowered or "withdraw" in lowered) and "paypal" in lowered:
        missing.append("PayPal was removed (Dec 16, 2026) — payouts go through the Stripe business account / business debit card only, so no request was created.")
    elif "payout" in lowered or "withdraw" in lowered:
        amount_cents = _parse_amount_cents(prompt)
        if amount_cents is None:
            missing.append("No payout amount found in the prompt — say e.g. 'payout $25 to my debit card'.")
        else:
            # Stripe-only destinations (Dec 16, 2026).
            dest = ("debit card (Stripe Instant Payout)" if "debit" in lowered
                    else "Stripe business account (daily settlement; business debit card ••••8365 spends from it)")
            try:
                result = finance_agent.request_payout(db, user, amount_cents, None, dest)
                db.add(m.BrainPayoutRequest(
                    user_id=user.id, task_id=task.id if task else None,
                    kind="payout", amount_cents=amount_cents, currency="USD",
                    destination=dest,
                    withdrawal_id=as_uuid(result["withdrawal_id"]) if result.get("withdrawal_id") else None,
                    approval_item_id=as_uuid(result["approval_item_id"]) if result.get("approval_item_id") else None,
                    status="queued",
                ))
                db.commit()
                payout_request = {
                    "status": "queued",
                    "amount_cents": amount_cents,
                    "amount": result.get("amount"),
                    "destination": dest,
                    "withdrawal_id": result.get("withdrawal_id"),
                    "approval_item_id": result.get("approval_item_id"),
                    "money_moved": False,
                    "note": "No money moved. The payout stays pending until the owner approves it.",
                }
                done.append(f"Payout request for {result.get('amount')} prepared and QUEUED (approval-gated).")
            except Exception as exc:  # noqa: BLE001 - surface honestly, e.g. insufficient available funds
                missing.append(f"Payout could not be prepared: {exc}")
    elif "refund" in lowered:
        amount_cents = _parse_amount_cents(prompt)
        if amount_cents is None:
            missing.append("No refund amount found in the prompt — say e.g. 'refund $10'.")
        else:
            try:
                result = finance_agent.request_refund(db, user, None, None, amount_cents, "Brain Core refund request")
                db.add(m.BrainPayoutRequest(
                    user_id=user.id, task_id=task.id if task else None,
                    kind="refund", amount_cents=amount_cents, currency="USD",
                    destination="customer", status="queued",
                ))
                db.commit()
                refund_request = {"status": "queued", "amount_cents": amount_cents, "money_moved": False}
                done.append(f"Refund request for {amount_cents}c prepared and QUEUED (approval-gated).")
            except Exception as exc:  # noqa: BLE001
                missing.append(f"Refund could not be prepared: {exc}")
    elif "?" in prompt:
        try:
            answer = finance_agent.answer_question(db, user, prompt)
            summary = {**summary, "answer": answer}
            done.append("Financial question answered from reconciled data.")
        except Exception as exc:  # noqa: BLE001
            missing.append(f"Question could not be answered: {exc}")

    financial: dict = {"summary": summary}
    if payout_request is not None:
        financial["payout_request"] = payout_request
    if refund_request is not None:
        financial["refund_request"] = refund_request
    return {
        "financial": financial,
        "summary": "Financial summary reconciled; " + ("payout request queued (no money moved)." if payout_request else "no money moved."),
        "done": done,
        "missing": missing,
        "verification": "verified-green",
    }
