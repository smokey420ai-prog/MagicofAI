"""The Three Stars — legendary main quests (Dec 23, 2026, James).

Star of Creation requires REAL verified profit from an app the user
designed/built/published in Magic of AI. Profit proof rules:
- Only platform-checkout ledger entries with collected/paid status
  count (external self-reported revenue does NOT prove profit).
- Self-purchases (buyer == creator) excluded; refunded/chargeback/
  reversed entries excluded (and subtract if previously counted via
  status change — status is the source of truth).
- Net = creator_net_cents (90% after 10% commission, minus Stripe
  fees; tax separate) summed, minus declared quest costs.
- Milestones: first profit > 0, advanced >= $100, epic >= $1,000.
No guaranteed-profit claims anywhere; exact earnings stay private
to creator + owner, public badge shows milestone only.
Hidden moon locations are NEVER returned by any public API.
"""
from __future__ import annotations

COUNTED_STATUSES = {"collected", "paid"}
EXCLUDED_STATUSES = {"refunded", "chargeback", "reversed", "due",
                     "pending", "reported"}


def verify_profit(ledger: list[dict], *, creator_id: str = "",
                  creator_email: str = "", costs_cents: int = 0) -> dict:
    counted, excluded = [], []
    for e in ledger or []:
        status = str(e.get("status") or "").lower()
        buyer = str(e.get("buyer_id") or e.get("buyer_email") or "")
        is_self = bool(buyer) and buyer in {str(creator_id), creator_email}
        if status in COUNTED_STATUSES and not is_self:
            counted.append(e)
        else:
            excluded.append({
                "id": e.get("id"), "status": status,
                "reason": ("self-purchase excluded" if is_self else
                           f"status {status or 'unknown'} does not prove profit"),
            })
    gross = sum(int(e.get("gross_cents") or 0) for e in counted)
    commission = sum(int(e.get("commission_cents") or 0) for e in counted)
    fees = sum(int(e.get("stripe_fee_cents") or 0) for e in counted)
    creator_net = sum(int(e.get("creator_net_cents") or 0) for e in counted)
    costs = max(0, int(costs_cents or 0))
    profit = creator_net - costs
    milestone = ("epic" if profit >= 100_000 else
                 "advanced" if profit >= 10_000 else
                 "first_profit" if profit > 0 else "none")
    return {
        "verified": profit > 0,
        "milestone": milestone,
        "profit_cents": profit,
        "creator_net_cents": creator_net,
        "gross_cents": gross,
        "commission_cents": commission,
        "stripe_fee_cents": fees,
        "costs_cents": costs,
        "counted_sales": len(counted),
        "excluded": excluded,
        "rules": ("Only collected/paid Magic of AI checkout sales count; "
                  "self-purchases, refunds/chargebacks and self-reported "
                  "external revenue never prove profit. Net = 90% creator "
                  "share minus Stripe fees minus declared costs; tax "
                  "separate. No profit is guaranteed — the Star is "
                  "awarded only on real verified profit."),
    }


STARS = [
    {"id": "creation", "name": "Star of Creation",
     "quest": "Design your own app, build it in Magic of AI, publish "
              "under creator 90/10, market it, and earn first genuine "
              "verified net profit — then advance to $100 and $1,000 "
              "profit milestones."},
    {"id": "exploration", "name": "Star of Exploration",
     "quest": "Discover hidden moons across galaxies, complete quest "
              "chains in movie, game and app worlds, and chart "
              "uncharted clusters by spaceship."},
    {"id": "harmony", "name": "Star of Harmony",
     "quest": "Master team/guild + companion/avatar play, help other "
              "creators, and build a world experience others complete "
              "and rate."},
]
