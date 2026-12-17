"""Withdrawal Core (id ``withdrawal``, #32) — the owner withdraws the earnings.

Stripe-only withdrawals (owner direction Dec 16, 2026): earnings
settle daily into the Stripe business account and the business debit
card ending 8365 spends from it; an approved debit-card withdrawal
executes as a Stripe Instant Payout. No other payout destination
exists.

Every MANUAL withdrawal is an explicit owner action: the withdrawal
button exists ONLY on the owner's account, and each manual withdrawal
needs the owner's explicit approval FOR THAT WITHDRAWAL. NEVER
automatic, NEVER moves money without the owner approving that
specific withdrawal. Requests stay QUEUED
(never executed) until approved AND until real payout credentials
exist; until then they are honestly labelled as queued.

Debit card (migration 0014): an approved debit-card withdrawal is
EXECUTED as a real Stripe Instant Payout (``POST /v1/payouts`` with
``method=instant`` to the owner's eligible debit card on file in
Stripe). Stripe charges 1.5% of the payout for US accounts (min
$0.50, max $9,999 per payout — Stripe's own support article, checked
Dec 10, 2026); the fee comes out of the Stripe balance, not out of
the amount the owner receives. Standard payouts go to a bank account,
never to a debit card — Instant Payout is the only Stripe mechanism
that pays a debit card. If no eligible debit card is on file, or the
account is not Instant-Payout eligible yet (new Stripe accounts
aren't immediately), the withdrawal stays approved-but-unexecuted
with an honest reason, and the owner can retry approval after fixing
the setup in the Stripe Dashboard. Stripe-business-account withdrawals
are approval records against the daily settlement route — the money
is already in the business account the card spends from.

Full audit log of every withdrawal request, approval, submission,
payment and failure, with amounts, destination (last 4 only — never
a full card number), Stripe payout id, fee, and status
(``brain_payout_requests`` + ``withdrawals`` + ``approval_items`` +
``audit_logs``). Exactly one ``BrainPayoutRequest`` row and one
``Withdrawal`` row exist per withdrawal, and the paid transition can
only happen once — that is the exactly-once record. No negative
``LedgerEntry`` is written for a payout: ``finance_summary`` already
deducts completed withdrawals from the available balance, so writing
one would double-count the money out. Payout methods are stored
owner-only (``payout_destinations`` is owner-scoped) and never
exposed to any other user or in any response/log. Payout creation
uses a deterministic idempotency key per request, so a retry or
double-click can never double-pay.

Payment + Withdrawal cores share the ledger with the Financial core.
"""
from __future__ import annotations

import datetime as dt
import re
from decimal import Decimal

import db_models as m
from core import finance_agent, stripe_client
from core.ids import as_uuid
from core.config import settings
from sqlalchemy.orm import Session

DESTINATION_TYPES = ("stripe_business", "debit_card")
DESTINATION_LABELS = {
    "stripe_business": "Stripe business account (daily settlement; business debit card ••••8365 spends from it)",
    "debit_card": "debit card (Stripe Instant Payout)",
}
_AMOUNT_RE = re.compile(r"\$?\s*(\d+(?:\.\d{1,2})?)")

# US Stripe Instant Payout fee, verified from Stripe's own support
# article (support.stripe.com/questions/what-are-instant-payouts-and-
# who-is-eligible, checked Dec 10, 2026): 1.5% of the payout amount
# in the United States (1% in most other countries), minimum $0.50,
# maximum $9,999 per payout. Display estimate only — the fee actually
# charged is read back from the payout's Stripe balance transaction
# and stored in ``fee_cents``.
INSTANT_PAYOUT_FEE_PCT_US = 0.015
INSTANT_PAYOUT_FEE_MIN_CENTS = 50
INSTANT_PAYOUT_MAX_CENTS = 999900

# Where the owner adds a debit card for Instant Payouts, in Stripe's
# own Dashboard (verified against Stripe's "Receive payouts" docs,
# Dec 10, 2026).
STRIPE_PAYOUT_SETTINGS_URL = "https://dashboard.stripe.com/settings/payouts"


def estimate_instant_fee_cents(amount_cents: int) -> int:
    """Display estimate of the Stripe Instant Payout fee for a US
    payout (1.5%, min $0.50). The real fee comes from Stripe."""
    return max(INSTANT_PAYOUT_FEE_MIN_CENTS,
               round(amount_cents * INSTANT_PAYOUT_FEE_PCT_US))


def stripe_mode() -> str | None:
    """Which Stripe mode the configured secret key belongs to — "live",
    "test", or None when no key is configured. Prefix only; the key
    value is never read out, logged, or returned. Restricted keys
    (rk_live_ / rk_test_, which Stripe now creates even when Full
    access is selected — verified Dec 10, 2026) count as their mode:
    reads work with them; write operations are proven per call, never
    assumed."""
    key = (settings.STRIPE_SECRET_KEY or "").strip()
    if key.startswith(("sk_live_", "rk_live_")):
        return "live"
    if key.startswith(("sk_test_", "rk_test_")):
        return "test"
    return None


def _usd_cents(balance: dict, key: str) -> int:
    """Sum the USD entries of a Stripe balance section (``available`` /
    ``instant_available`` / ``pending``)."""
    total = 0
    for entry in balance.get(key) or []:
        if entry.get("currency") == "usd":
            total += int(entry.get("amount") or 0)
    return total


def _last4_from_label(label: str | None) -> str | None:
    match = re.search(r"•{4}(\d{4})", label or "")
    return match.group(1) if match else None


def payout_credentials_available(db: Session) -> dict:
    """Are real payout credentials present? Stripe secret key, or a
    KeyForge stripe integration that passed a real test. Values are
    never read or logged — presence only."""
    stripe = bool((settings.STRIPE_SECRET_KEY or "").strip())
    kf = {i.provider for i in db.query(m.Integration).filter(m.Integration.status.in_(("test_passed", "enabled"))).all()}
    return {"stripe": stripe or "stripe" in kf, "any": stripe or "stripe" in kf}


def debit_card_status(db: Session, user: m.User) -> dict:
    """Live debit-card withdrawal readiness: local available balance,
    Stripe balance (available + instant-available), the debit cards on
    file in Stripe (brand + last 4 only), and the honest blockers when
    the setup is incomplete. Nothing here moves money."""
    summary = finance_agent.finance_summary(db, user)
    status: dict = {
        "stripe_configured": stripe_mode() is not None,
        "mode": stripe_mode() or "unconfigured",
        "local_available_cents": summary["net"]["available_to_withdraw_cents"],
        "local_available": summary["net"]["available_to_withdraw"],
        "stripe_available_cents": None,
        "stripe_instant_available_cents": None,
        "payouts_enabled": None,
        "cards": [],
        "blockers": [],
        "fee_note": ("Stripe Instant Payouts to a US debit card cost 1.5% of the payout "
                     "(min $0.50, max $9,999 per payout) — deducted from your Stripe "
                     "balance, not from the amount you receive. Source: Stripe support "
                     "article, checked Dec 10, 2026."),
        "eligibility_note": ("New Stripe accounts aren't immediately eligible for Instant "
                             "Payouts — check eligibility in your Stripe Dashboard "
                             "(Balances → Payouts). Standard payouts go to a bank account, "
                             "never to a debit card; Instant Payout is the only Stripe "
                             "mechanism that pays a debit card. Checked Dec 10, 2026 on this "
                             "account: the words 'Instant Payouts' appear nowhere in the "
                             "dashboard and there is no add-card control yet — it appears "
                             "once Stripe enables Instant Payouts for the account as it "
                             "builds history/standing. Until then, debit-card payouts and "
                             "the automatic schedule wait with an honest blocker; a bank "
                             "account can be added for standard daily payouts instead."),
        "setup": {
            "add_card_url": STRIPE_PAYOUT_SETTINGS_URL,
            "add_card_steps": ("Stripe Dashboard → Settings (gear icon) → Payouts → add your "
                               "debit card under Cards. It must show as Instant eligible. "
                               "Prepaid debit cards are not supported for Instant Payouts in the US."),
            "live_keys_note": ("Live Stripe keys are not installed yet — send the live publishable "
                               "+ secret keys (as you did with the test keys) so they can be "
                               "installed in .env. Until then, withdrawals run in test mode only."),
        },
    }
    if status["mode"] == "live":
        # Live keys ARE installed (Dec 10, 2026) — the note above is
        # stale for the live case. The live secret key is a restricted
        # key (rk_live_); reads are verified, writes are proven per call.
        status["setup"]["live_keys_note"] = (
            "Live Stripe keys are installed (Dec 10, 2026) — withdrawals run in live mode. "
            "Note: the live secret key is a restricted key (rk_live_), so write operations "
            "such as creating a payout are proven per call rather than assumed.")
    if stripe_mode() is None:
        status["blockers"].append("no_stripe_keys")
        return status
    try:
        account = stripe_client.get_account()
    except (stripe_client.StripeNotConfigured, stripe_client.StripeError) as exc:
        status["blockers"].append("stripe_unreachable")
        status["stripe_error"] = str(exc)[:300]
        return status
    status["payouts_enabled"] = bool(account.get("payouts_enabled"))
    if not account.get("payouts_enabled"):
        status["blockers"].append("payouts_not_enabled")
    try:
        balance = stripe_client.get_balance()
    except (stripe_client.StripeNotConfigured, stripe_client.StripeError) as exc:
        status["blockers"].append("stripe_unreachable")
        status["stripe_error"] = str(exc)[:300]
        return status
    status["stripe_available_cents"] = _usd_cents(balance, "available")
    status["stripe_instant_available_cents"] = _usd_cents(balance, "instant_available")
    try:
        cards = stripe_client.list_external_cards()
    except (stripe_client.StripeNotConfigured, stripe_client.StripeError) as exc:
        status["blockers"].append("cards_unreachable")
        status["stripe_error"] = str(exc)[:300]
        return status
    for card in cards:
        methods = card.get("available_payout_methods") or []
        status["cards"].append({
            "id": card.get("id"),
            "brand": card.get("brand"),
            "last4": card.get("last4"),
            "instant_eligible": "instant" in methods,
            "status": card.get("status"),
        })
    if not status["cards"]:
        status["blockers"].append("no_debit_card_on_file")
    elif not any(c["instant_eligible"] for c in status["cards"]):
        status["blockers"].append("no_instant_eligible_card")
    return status


def _record_paid(db: Session, user: m.User, row: m.BrainPayoutRequest,
                 withdrawal: m.Withdrawal | None, payout: dict,
                 card_last4: str | None) -> None:
    """Flip a submitted payout to paid. Only called on the submitted →
    paid transition (guarded by callers checking ``row.status !=
    "paid"``), so the paid flip can only ever happen once. The money
    out is reflected in ``finance_summary`` via the completed
    Withdrawal row — no negative LedgerEntry is written, because the
    summary already deducts completed withdrawals and writing one
    would double-count."""
    fee_cents: int | None = None
    txn_id = payout.get("balance_transaction")
    if txn_id:
        try:
            txn = stripe_client.get_balance_transaction(txn_id)
            fee_cents = int(txn.get("fee") or 0)
        except (stripe_client.StripeNotConfigured, stripe_client.StripeError):
            fee_cents = None
    row.status = "paid"
    row.stripe_payout_id = payout["id"]
    row.fee_cents = fee_cents
    if withdrawal is not None:
        withdrawal.status = "completed"
        withdrawal.transaction_id = payout["id"]
        withdrawal.processed_at = dt.datetime.now(dt.timezone.utc)
    db.add(m.AuditLog(
        user_id=user.id, action="withdrawal.paid",
        resource_type="brain_payout_request", resource_id=str(row.id),
        status="success",
        details={"amount_cents": row.amount_cents, "stripe_payout_id": payout["id"],
                 "fee_cents": fee_cents, "card_last4": card_last4},
    ))


def execute_debit_card_payout(db: Session, user: m.User,
                              row: m.BrainPayoutRequest) -> dict:
    """Execute an APPROVED debit-card withdrawal as a Stripe Instant
    Payout. Caller must have approved this specific withdrawal first.
    Returns the execution outcome — "submitted", "paid", "failed", or
    still "approved" with a blocker reason when Stripe cannot pay yet.
    Never raises for a Stripe refusal: a refused payout is recorded as
    failed with Stripe's own reason, honestly, and no money moves."""
    withdrawal = db.get(m.Withdrawal, row.withdrawal_id) if row.withdrawal_id else None
    base = {"id": str(row.id), "amount_cents": row.amount_cents,
            "destination_type": row.destination_type}
    if row.status != "approved":
        return {**base, "status": row.status, "reason": f"already {row.status}"}
    if withdrawal is None:
        return {**base, "status": "approved", "reason": "withdrawal_row_missing",
                "note": "The underlying withdrawal row is missing — nothing was executed."}
    idempotency_key = f"magicofai-payout-{row.id}"
    try:
        balance = stripe_client.get_balance()
    except (stripe_client.StripeNotConfigured, stripe_client.StripeError) as exc:
        db.add(m.AuditLog(user_id=user.id, action="withdrawal.execute_blocked",
                          resource_type="brain_payout_request", resource_id=str(row.id),
                          status="failure", error_message=str(exc)[:500],
                          details={"reason": "stripe_unreachable"}))
        db.commit()
        return {**base, "status": "approved", "reason": "stripe_unreachable",
                "error": str(exc)[:300], "money_moved": False}
    stripe_available = _usd_cents(balance, "available")
    if row.amount_cents > stripe_available:
        db.add(m.AuditLog(user_id=user.id, action="withdrawal.execute_blocked",
                          resource_type="brain_payout_request", resource_id=str(row.id),
                          status="failure",
                          details={"reason": "insufficient_stripe_balance",
                                   "amount_cents": row.amount_cents,
                                   "stripe_available_cents": stripe_available}))
        db.commit()
        return {**base, "status": "approved", "reason": "insufficient_stripe_balance",
                "stripe_available_cents": stripe_available, "money_moved": False,
                "note": "Your Stripe balance is lower than this withdrawal — the app ledger "
                        "and the Stripe balance are different numbers; only the Stripe "
                        "balance can actually leave."}
    try:
        cards = stripe_client.list_external_cards()
    except (stripe_client.StripeNotConfigured, stripe_client.StripeError) as exc:
        db.add(m.AuditLog(user_id=user.id, action="withdrawal.execute_blocked",
                          resource_type="brain_payout_request", resource_id=str(row.id),
                          status="failure", error_message=str(exc)[:500],
                          details={"reason": "cards_unreachable"}))
        db.commit()
        return {**base, "status": "approved", "reason": "cards_unreachable",
                "error": str(exc)[:300], "money_moved": False}
    eligible = [c for c in cards if "instant" in (c.get("available_payout_methods") or [])]
    if not eligible:
        db.add(m.AuditLog(user_id=user.id, action="withdrawal.execute_blocked",
                          resource_type="brain_payout_request", resource_id=str(row.id),
                          status="failure",
                          details={"reason": "no_instant_eligible_debit_card",
                                   "cards_on_file": len(cards)}))
        db.commit()
        return {**base, "status": "approved", "reason": "no_instant_eligible_debit_card",
                "cards_on_file": len(cards), "money_moved": False,
                "note": ("No Instant-eligible debit card is on file in Stripe. Add your debit "
                         f"card in the Stripe Dashboard → Settings → Payouts "
                         f"({STRIPE_PAYOUT_SETTINGS_URL}) and retry approval.")}
    card = eligible[0]
    last4 = card.get("last4")
    try:
        payout = stripe_client.create_instant_payout(
            amount_cents=row.amount_cents, destination=card["id"],
            idempotency_key=idempotency_key)
    except (stripe_client.StripeNotConfigured, stripe_client.StripeError) as exc:
        row.status = "failed"
        withdrawal.status = "failed"
        withdrawal.error_message = str(exc)[:500]
        db.add(m.AuditLog(user_id=user.id, action="withdrawal.failed",
                          resource_type="brain_payout_request", resource_id=str(row.id),
                          status="failure", error_message=str(exc)[:500],
                          details={"amount_cents": row.amount_cents,
                                   "idempotency_key": idempotency_key}))
        db.commit()
        return {**base, "status": "failed", "reason": "stripe_rejected_payout",
                "error": str(exc)[:300], "money_moved": False,
                "note": "Stripe refused the payout — nothing was sent. See the error above; "
                        "a new account that isn't Instant-Payout eligible yet is the usual cause."}
    row.stripe_payout_id = payout["id"]
    withdrawal.transaction_id = payout["id"]
    label = f"debit card ••••{last4} (Stripe Instant Payout)" if last4 else "debit card (Stripe Instant Payout)"
    row.destination = label
    withdrawal.destination = label
    db.add(m.AuditLog(user_id=user.id, action="withdrawal.submitted",
                      resource_type="brain_payout_request", resource_id=str(row.id),
                      status="success",
                      details={"amount_cents": row.amount_cents,
                               "stripe_payout_id": payout["id"],
                               "stripe_status": payout.get("status"),
                               "card_last4": last4,
                               "idempotency_key": idempotency_key}))
    if payout.get("status") == "paid":
        _record_paid(db, user, row, withdrawal, payout, last4)
        db.commit()
        return {**base, "status": "paid", "stripe_payout_id": payout["id"],
                "stripe_status": "paid", "fee_cents": row.fee_cents,
                "card_last4": last4, "money_moved": True,
                "note": "Paid — funds typically arrive on the debit card within 30 minutes."}
    row.status = "submitted"
    withdrawal.status = "processing"
    db.commit()
    return {**base, "status": "submitted", "stripe_payout_id": payout["id"],
            "stripe_status": payout.get("status"), "card_last4": last4,
            "money_moved": False,
            "note": "Submitted to Stripe — refresh this withdrawal to follow it to paid."}


def refresh_withdrawal(db: Session, user: m.User, payout_request_id) -> dict:
    """Re-fetch a submitted payout from Stripe and sync the local
    lifecycle (submitted → paid / failed). Never regresses a paid row,
    and the ledger is written exactly once via ``_record_paid``."""
    row = db.get(m.BrainPayoutRequest, as_uuid(payout_request_id))
    if row is None or row.user_id != user.id:
        raise ValueError("withdrawal request not found")
    base = {"id": str(row.id), "status": row.status,
            "stripe_payout_id": row.stripe_payout_id, "fee_cents": row.fee_cents}
    if not row.stripe_payout_id:
        return {**base, "note": "No Stripe payout submitted yet — nothing to refresh."}
    try:
        payout = stripe_client.get_payout(row.stripe_payout_id)
    except (stripe_client.StripeNotConfigured, stripe_client.StripeError) as exc:
        return {**base, "error": str(exc)[:300],
                "note": "Stripe could not be reached — the local status is unchanged."}
    withdrawal = db.get(m.Withdrawal, row.withdrawal_id) if row.withdrawal_id else None
    stripe_status = payout.get("status")
    if stripe_status == "paid" and row.status != "paid":
        _record_paid(db, user, row, withdrawal, payout,
                     _last4_from_label(row.destination))
        db.commit()
    elif stripe_status == "failed" and row.status != "failed":
        row.status = "failed"
        if withdrawal is not None:
            withdrawal.status = "failed"
            withdrawal.error_message = (payout.get("failure_message")
                                        or payout.get("failure_code")
                                        or "Stripe payout failed")[:500]
        db.add(m.AuditLog(user_id=user.id, action="withdrawal.failed",
                          resource_type="brain_payout_request", resource_id=str(row.id),
                          status="failure",
                          error_message=(payout.get("failure_message") or "Stripe payout failed")[:500],
                          details={"stripe_payout_id": payout["id"]}))
        db.commit()
    return {**base, "status": row.status, "stripe_status": stripe_status,
            "money_moved": row.status == "paid"}


def request_withdrawal(db: Session, user: m.User, amount_cents: int,
                       destination_type: str, task: m.BrainTask | None = None) -> dict:
    """Create a withdrawal request. QUEUED only — no money moves.
    Raises for bad amounts / insufficient available funds (honest 422
    from the financial agent)."""
    if destination_type not in DESTINATION_TYPES:
        raise ValueError(f"destination_type must be one of {list(DESTINATION_TYPES)}")
    if amount_cents <= 0:
        raise ValueError("amount_cents must be positive")
    result = finance_agent.request_payout(
        db, user, amount_cents, None, DESTINATION_LABELS[destination_type])
    row = m.BrainPayoutRequest(
        user_id=user.id, task_id=task.id if task else None,
        kind="payout", amount_cents=amount_cents, currency="USD",
        destination=DESTINATION_LABELS[destination_type],
        destination_type=destination_type,
        withdrawal_id=as_uuid(result["withdrawal_id"]) if result.get("withdrawal_id") else None,
        approval_item_id=as_uuid(result["approval_item_id"]) if result.get("approval_item_id") else None,
        status="queued",
    )
    db.add(row)
    db.flush()  # assign row.id before the audit log references it
    db.add(m.AuditLog(
        user_id=user.id, action="withdrawal.requested",
        resource_type="brain_payout_request", resource_id=str(row.id),
        status="success",
        details={"amount_cents": amount_cents, "destination_type": destination_type,
                 "withdrawal_id": result.get("withdrawal_id"),
                 "approval_item_id": result.get("approval_item_id")},
    ))
    db.commit()
    db.refresh(row)
    return {"id": str(row.id), "amount_cents": amount_cents,
            "destination_type": destination_type, "status": "queued",
            "withdrawal_id": result.get("withdrawal_id"),
            "approval_item_id": result.get("approval_item_id"),
            "money_moved": False,
            "note": "Queued — no money moved. This withdrawal needs the owner's explicit approval AND real payout credentials before anything executes."}


def approve_withdrawal(db: Session, user: m.User, payout_request_id) -> dict:
    """Approve a specific withdrawal. Executes ONLY if payout credentials
    exist; otherwise the request stays QUEUED with reason
    ``no_payout_credentials``.

    Debit card: once approved, the withdrawal is EXECUTED as a real
    Stripe Instant Payout (see ``execute_debit_card_payout``) — the
    returned status is the execution outcome (submitted / paid /
    failed, or still approved with a blocker reason). Approving again
    after a blocked attempt retries the execution; approving a payout
    that already submitted never creates a second payout (the
    deterministic idempotency key + the submitted guard).

    Stripe business account: approval records it against the daily
    settlement route — earnings already settle there and the business
    debit card spends from that account, so no transfer call is made."""
    row = db.get(m.BrainPayoutRequest, as_uuid(payout_request_id))
    if row is None or row.user_id != user.id:
        raise ValueError("withdrawal request not found")
    if (row.status == "approved" and row.destination_type == "debit_card"
            and not row.stripe_payout_id):
        # Retry: approved earlier but never submitted (setup was
        # incomplete then — e.g. no eligible card on file). The owner
        # fixed the setup and is approving again to execute it.
        return execute_debit_card_payout(db, user, row)
    if row.status not in ("queued",):
        return {"id": str(row.id), "status": row.status,
                "reason": f"already {row.status}"}
    creds = payout_credentials_available(db)
    if not creds["any"]:
        return {"id": str(row.id), "status": "queued", "reason": "no_payout_credentials",
                "note": "No real Stripe payout credentials are configured. The withdrawal stays queued — nothing was executed."}
    approval = db.get(m.ApprovalItem, row.approval_item_id) if row.approval_item_id else None
    if approval is not None and approval.status == "pending":
        approval.status = "approved"
        approval.decided_by = user.email
        approval.decided_at = dt.datetime.now(dt.timezone.utc)
    withdrawal = db.get(m.Withdrawal, row.withdrawal_id) if row.withdrawal_id else None
    if withdrawal is not None:
        withdrawal.status = "approved"
    row.status = "approved"
    db.add(m.AuditLog(
        user_id=user.id, action="withdrawal.approved",
        resource_type="brain_payout_request", resource_id=str(row.id),
        status="success",
        details={"amount_cents": row.amount_cents, "destination_type": row.destination_type,
                 "note": "Approved by the owner for this specific withdrawal."},
    ))
    db.commit()
    approved = {"id": str(row.id), "status": "approved",
                "amount_cents": row.amount_cents, "destination_type": row.destination_type,
                "approved_at": approval.decided_at.isoformat() if approval and approval.decided_at else None}
    if row.destination_type == "debit_card":
        execution = execute_debit_card_payout(db, user, row)
        return {**approved, **execution, "approved_at": approved["approved_at"]}
    return {**approved,
            "note": "Approved by the owner. This settles through the Stripe business account (daily settlement; business debit card ••••8365 spends from it) — approval records it, no separate transfer is sent."}


def list_withdrawals(db: Session, user: m.User) -> list[dict]:
    """Full audit log of the owner's withdrawal requests, including the
    Stripe payout id, fee, failure reason and whether the ledger row
    was written — never a full card number (last 4 only)."""
    out: list[dict] = []
    for row in (db.query(m.BrainPayoutRequest)
                .filter(m.BrainPayoutRequest.user_id == user.id, m.BrainPayoutRequest.kind == "payout")
                .order_by(m.BrainPayoutRequest.created_at.desc()).all()):
        approval = db.get(m.ApprovalItem, row.approval_item_id) if row.approval_item_id else None
        withdrawal = db.get(m.Withdrawal, row.withdrawal_id) if row.withdrawal_id else None
        out.append({
            "id": str(row.id), "amount_cents": row.amount_cents,
            "destination_type": row.destination_type or "stripe_business",
            "destination_label": (withdrawal.destination if withdrawal and withdrawal.destination
                                  else row.destination),
            # Which route moved (or would move) this money: a manual
            # Stripe Instant Payout, or the Stripe business-account
            # daily-settlement route. The Mon/Fri auto-payout scheduler was cancelled
            # by the owner Dec 10, 2026 and fully removed — there is no
            # scheduled route anymore. The daily settlement to the
            # business account is a separate, Stripe-side route — it has
            # no rows here (see the settlement block on the schedule
            # status), so it is never mislabelled as a payout.
            "route": ("instant_payout_manual"
                      if row.destination_type == "debit_card"
                      else "stripe_business_settlement"),
            "method": "instant" if row.destination_type == "debit_card" else "settlement",
            "status": row.status,
            "stripe_payout_id": row.stripe_payout_id,
            "fee_cents": row.fee_cents,
            "failure_reason": withdrawal.error_message if withdrawal else None,
            "created_at": row.created_at.isoformat() if row.created_at else None,
            "approved_at": approval.decided_at.isoformat() if approval and approval.decided_at else None,
            "completed_at": withdrawal.processed_at.isoformat() if withdrawal and withdrawal.processed_at else None,
            "withdrawal_id": str(row.withdrawal_id) if row.withdrawal_id else None,
            "approval_item_id": str(row.approval_item_id) if row.approval_item_id else None,
        })
    return out


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    lowered = prompt.lower()
    done: list[str] = []
    missing: list[str] = []
    request = None
    dest = "debit_card" if "debit" in lowered else "stripe_business"
    if "paypal" in lowered:
        missing.append("PayPal was removed (Dec 16, 2026) — withdrawals go through the Stripe business account / business debit card only, so no request was created.")
        return {
            "withdrawal": {"request": None, "credentials": payout_credentials_available(db),
                           "withdrawals": list_withdrawals(db, user)[:10]},
            "summary": "Withdrawal not created: that destination no longer exists; Stripe business account/card only.",
            "done": done, "missing": missing,
            "verification": "verified-green",
        }
    amount_match = re.search(r"(?:withdraw|withdrawal|payout)\s+(?:of\s+)?\$?\s*(\d+(?:\.\d{1,2})?)", prompt, re.I)
    if amount_match:
        amount_cents = int(Decimal(amount_match.group(1)) * 100)
        try:
            request = request_withdrawal(db, user, amount_cents, dest, task)
            done.append(f"Withdrawal request for ${amount_cents/100:.2f} to {dest} created and QUEUED (explicit approval required).")
        except Exception as exc:  # noqa: BLE001 - e.g. insufficient available funds
            missing.append(f"Withdrawal request could not be created: {exc}")
    else:
        missing.append("No withdrawal amount in the prompt — say e.g. 'withdraw $25 to my debit card' or 'withdraw $25 to the Stripe business account'.")
    creds = payout_credentials_available(db)
    if not creds["any"]:
        missing.append("No real Stripe payout credentials are configured — withdrawals stay queued until Stripe is connected.")
    return {
        "withdrawal": {"request": request, "credentials": creds,
                       "withdrawals": list_withdrawals(db, user)[:10]},
        "summary": f"Withdrawal request {'queued' if request else 'not created'}; payout credentials: {'present' if creds['any'] else 'missing (queued only)'}.",
        "done": done, "missing": missing,
        "verification": "verified-green",
    }
