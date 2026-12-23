"""Credit economy upgrade (Dec 21, 2026): everything costs credits,
higher tiers pay less per action, owner unlimited/free, pricing kept."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","..","..","packages","db"))
os.environ.setdefault("DATABASE_URL", "sqlite:///./.test-credit-economy.db")
from core import credits, plans  # noqa: E402

def test_cost_table_and_value():
    for a in ("chat","maker_text","maker_image","music","video","tv_movie","agent_run"):
        assert credits.CREDIT_COSTS[a] >= 1
    assert credits.CREDIT_COSTS["video"] > credits.CREDIT_COSTS["maker_image"]
    assert len(credits.CREDIT_PACKS) == 10 and credits.CREDIT_PACKS[50000] == 9000
    assert credits.CREDIT_PACKS[75000] == 12500 and credits.CREDIT_PACKS[100000] == 16000 and credits.CREDIT_PACKS[200000] == 30000
    assert credits.MONTHLY_CREDITS == {"free":0,"starter":500,"creator":1500,"pro":4000,"studio":10000,"universe":15000,"multiverse":30000,"trial":15000}
    assert [plans.PLANS[t]["price_cents"] for t in plans.PURCHASABLE_PLAN_IDS] == [500,1000,2000,5000,7000,10000]
    assert plans.TRIAL_DAYS == 7
    rates = [credits.TIER_CREDIT_RATE[t] for t in ("starter","creator","pro","studio","universe","multiverse")]
    assert rates == sorted(rates, reverse=True) and credits.TIER_CREDIT_RATE["owner"] == 0

def test_trial_everything_and_lock():
    assert plans.features_for_tier("trial") == plans.UNIVERSE_FEATURES
    assert plans.limits_for_tier("trial") == plans.limits_for_tier("universe")
    assert credits.MONTHLY_CREDITS["trial"] == credits.MONTHLY_CREDITS["universe"] == 15000
    assert credits.TIER_CREDIT_RATE["trial"] == credits.TIER_CREDIT_RATE["universe"]
    assert plans.features_for_tier("locked") == frozenset({"account_settings","support"})
