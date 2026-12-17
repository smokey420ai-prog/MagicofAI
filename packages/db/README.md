# packages/db — AI Creator of Life database package

SQLAlchemy 2.0 (typed `DeclarativeBase`) models, Alembic migrations, and the
canonical demo seed. Implements the database schema design
(UUID primary keys, **81 tables** across core / social / AI / content /
commerce / ops / gateway / domains).

## Layout

```
packages/db/
├── requirements.txt          # pinned: sqlalchemy, alembic, psycopg[binary], python-dotenv
├── alembic.ini               # Alembic config (URL from DATABASE_URL env)
├── alembic/
│   ├── env.py                # loads db_models.Base.metadata as target
│   ├── script.py.mako        # revision template
│   └── versions/
│       ├── 0001_initial.py   # baseline: creates all 29 tables (+ downgrade)
│       └── 0002_gateway_billing_domains.py  # +52 tables: Part XIV §80 (14),
│           #   billing (4), provider registry (2), §56.10 analytics (7),
│           #   §56.11 owner finance (5), §56.12 marketing (6),
│           #   §56.13 development (7), §56.14 CloudMine (6), golden_prompts (1)
├── db_models/                # importable as `db_models`
│   ├── base.py               # Base + utcnow()
│   ├── core.py               # User, OAuthToken, Session, Notification
│   ├── social.py             # Post, Comment, Like, Follow, Conversation, Message
│   ├── ai.py                 # Agent, AgentTask, AssistantConversation,
│   │                         # AssistantMessage, Memory, ApprovalItem
│   ├── content.py            # MediaAsset, StudioJob
│   ├── commerce.py           # Product, Order, Subscription, Invoice,
│   │                         # LedgerEntry, Withdrawal, PayoutDestination
│   ├── ops.py                # FeatureFlag, ModerationReport, AuditLog, SystemSetting
│   ├── gateway.py            # Part XIV §80: ModelRoutingPolicy, ProviderUsage,
│   │                         # CostRecord, BudgetPolicy, QuotaEvent, EvalRun,
│   │                         # EvalResult, AgentMetric, MemoryEmbedding,
│   │                         # CanonEntity, CanonRelation, ApprovalRecord,
│   │                         # SafetyEvent, TraceRecord + GoldenPrompt
│   ├── domains.py            # §56.5–§56.14: PaymentEvent, Refund, Payout,
│   │                         # LedgerAccount, ProviderConnection,
│   │                         # ProviderHealthCheck, VisitorEvent, PageView,
│   │                         # AppEvent, Registration, Conversion,
│   │                         # CampaignEvent, DailySummary, RevenueEntry,
│   │                         # Expense, Settlement, OwnerEarning,
│   │                         # OwnerWithdrawal, Campaign, PromotionalAsset,
│   │                         # Publication, TrackingLink, CampaignPerformance,
│   │                         # CampaignApproval, CodingTask, CodeChange,
│   │                         # TestRun, Build, Deployment, Rollback,
│   │                         # RepositoryConnection, MinerTelemetry, PoolServer,
│   │                         # PoolSession, Block, Wallet, Supplier
│   ├── models.py             # re-export surface (+ legacy aliases)
│   └── seed.py               # seed_demo(db, owner_email=...) — idempotent;
│                             #   seeds owner + demo users, 63 routing policies,
│                             #   10 golden prompts, 8 STUB provider connections,
│                             #   1 default budget policy, 4 ledger accounts
└── seed.py                   # CLI: python3 seed.py --sqlite /tmp/test.db
```

## Usage

```python
import db_models as m
m.Base.metadata.create_all(engine)   # or: alembic upgrade head
from db_models import seed_demo
seed_demo(db)                        # no-op when users exist
```

`import db_models as m` also exposes legacy aliases (`Purchase`, `RevenueEntry`,
`Approval`, `ModerationItem`, `Setting`) pointing at their canonical models.

Money: ledger/withdrawal amounts are integer **cents**; product/order/invoice
prices are `NUMERIC(10, 2)`. Gateway `cost_records` / `provider_usage` are
would-be STUB costs in cents — no real provider charges exist.

## Migrations

```bash
cd packages/db
DATABASE_URL=sqlite:////tmp/test.db alembic upgrade head    # 0001 -> 0002 (81 tables)
DATABASE_URL=sqlite:////tmp/test.db alembic downgrade 0001_initial  # back to 29
```

Revision `0002_gateway_billing_domains` is additive only (52 `create_table`
calls, no alterations to the 0001 baseline).
