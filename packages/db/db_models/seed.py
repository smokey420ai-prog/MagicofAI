"""Canonical demo seed for AI Creator of Life.

Data mirrors the prototype (``ai-creator-of-life/data.js``):
owner ``smokey420ai@gmail.com`` (James Fannin), demo user
``nova@example.com`` (Nova Reyes, 7-day trial), posts, products,
agents, ledger, withdrawals, flags, moderation and approvals, plus the
Part XIV gateway seed (routing table, stub providers, default budget
policy, golden prompts).

Idempotent: does nothing when the users table is already populated.
Called by the API on startup when ``SEED_DEMO=true``::

    from db_models import seed_demo
    seed_demo(db, owner_email=settings.OWNER_EMAIL)
"""

from __future__ import annotations

import datetime as dt
from decimal import Decimal

from sqlalchemy.orm import Session

from .domains import (
    AppEvent,
    Block,
    Build,
    Campaign,
    CampaignApproval,
    CampaignEvent,
    CampaignPerformance,
    CodeChange,
    CodingTask,
    Conversion,
    DailySummary,
    Deployment,
    Expense,
    LedgerAccount,
    MinerTelemetry,
    OwnerEarning,
    OwnerWithdrawal,
    PageView,
    PaymentEvent,
    PoolServer,
    PoolSession,
    PromotionalAsset,
    ProviderConnection,
    ProviderHealthCheck,
    Publication,
    Payout,
    Refund,
    Registration,
    RepositoryConnection,
    RevenueEntry,
    Rollback,
    Settlement,
    Supplier,
    TestRun,
    TrackingLink,
    VisitorEvent,
    Wallet,
)
from .gateway import (
    AgentMetric,
    ApprovalRecord,
    BudgetPolicy,
    CanonEntity,
    CanonRelation,
    CostRecord,
    EvalResult,
    EvalRun,
    GoldenPrompt,
    MemoryEmbedding,
    ModelRoutingPolicy,
    ProviderUsage,
    QuotaEvent,
    SafetyEvent,
    TraceRecord,
)
from .god import ConsentRecord
from .models import (
    Agent,
    AgentTask,
    ApprovalItem,
    AssistantConversation,
    AssistantMessage,
    AuditLog,
    Character,
    Comment,
    Conversation,
    Episode,
    FeatureFlag,
    Follow,
    Invoice,
    LedgerEntry,
    Like,
    MediaAsset,
    Memory,
    Message,
    ModerationReport,
    Notification,
    Order,
    PayoutDestination,
    Post,
    Product,
    Scene,
    Story,
    StoryCharacter,
    StoryLocation,
    StoryVersion,
    StudioJob,
    Subscription,
    SystemSetting,
    User,
    Withdrawal,
    World,
)

OWNER_EMAIL = "smokey420ai@gmail.com"
DEMO_EMAIL = "nova@example.com"


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _sales(s: str) -> int:
    """'12.4K' -> 12400."""
    s = s.strip().upper()
    if s.endswith("K"):
        return int(float(s[:-1]) * 1000)
    return int(s)


def _sheet_for(name: str, palette: list[tuple[str, str]], gear: list[str]) -> dict:
    """Standard character-sheet payload (turnaround, expressions,
    phonemes, poses, costume, gear, palette, tech specs)."""
    return {
        "character_name": name,
        "turnaround_views": ["front", "3/4 right", "side", "back", "3/4 left", "front"],
        "expressions": ["neutral", "smile", "angry", "focused", "sad", "determined"],
        "phonemes": ["A", "E", "I", "O", "U", "F/V", "TH", "L", "R", "B/M/P"],
        "poses": ["idle", "walking", "running", "sword draw", "battle stance",
                  "defensive block", "casting command", "kneeling"],
        "costume_details": [{"label": "Signature look", "note": "see appearance"}],
        "gear": [{"name": g, "detail": "personal gear"} for g in gear],
        "palette": [{"name": n, "hex": h} for n, h in palette],
        "specs": {"game_ready": "optimized topology", "pbr_materials": "metal / roughness",
                  "rigged": "full body & face", "hair": "realistic strands",
                  "cloth_simulation": "cape & leather",
                  "compatible": "Unreal / Unity / Godot"},
    }


def _demo_sheet(name: str, palette: list[tuple[str, str]], gear: list[str]) -> dict:
    return _sheet_for(name, palette, gear)


# ------------------------------------------------------------------ 21-avatar roster
# V4 §5/§39 starter personalities — ORIGINAL designs only (no Rick
# Sanchez / Jon Snow / Michonne likenesses). Mirrors
# ``apps/web/lib/god.ts`` AVATAR_ROSTER; the API roster endpoint reads
# these rows, not the static list. ``effect`` maps to core.effects ids.
ROSTER: list[dict] = [
    {"id": "nova", "name": "Nova", "role": "Galaxy Guide",
     "tagline": "Your first hello in the Magic of AI universe.",
     "style": "Star-chart navigator, violet cloak, constellation freckles",
     "voice": "Warm, bright, curious", "effect": "cosmic",
     "design": "Original: a young star-mapper with a telescope staff.",
     "palette": [("primary", "#1F1B2E"), ("accent", "#8B5CF6"), ("skin", "#E8B98D")],
     "gear": ["telescope staff", "star charts"]},
    {"id": "titan", "name": "Titan", "role": "Guardian",
     "tagline": "Steady hands for big builds.",
     "style": "Armoured sentinel, stone-and-gold plating",
     "voice": "Deep, calm, measured", "effect": "earth",
     "design": "Original: a gentle mountain-forged guardian.",
     "palette": [("primary", "#3A2E1F"), ("accent", "#D4A017"), ("skin", "#8D5524")],
     "gear": ["stone shield", "gold pauldrons"]},
    {"id": "ember", "name": "Ember", "role": "Creative Companion",
     "tagline": "Sparks first, polish later.",
     "style": "Fire-painter, ember-tipped braids",
     "voice": "Playful, quick, encouraging", "effect": "fire",
     "design": "Original: a flame-ink artist with a spark brush.",
     "palette": [("primary", "#7C2D12"), ("accent", "#F97316"), ("skin", "#E8B98D")],
     "gear": ["spark brush", "ember inks"]},
    {"id": "orbit", "name": "Orbit", "role": "Explorer",
     "tagline": "Let's see what's over the next hill.",
     "style": "Wayfarer with a brass compass and sky-blue scarf",
     "voice": "Bright, wandering, open", "effect": "aurora",
     "design": "Original: a sky-road explorer.",
     "palette": [("primary", "#0C4A6E"), ("accent", "#38BDF8"), ("skin", "#C68E5E")],
     "gear": ["brass compass", "sky-blue scarf"]},
    {"id": "sage", "name": "Sage", "role": "Mentor",
     "tagline": "Slow down. The answer is usually the second question.",
     "style": "Elder scholar, moss-green robes, lantern",
     "voice": "Slow, kind, precise", "effect": "holy",
     "design": "Original: a lantern-lit teacher of old roads.",
     "palette": [("primary", "#14532D"), ("accent", "#FDE68A"), ("skin", "#E8B98D")],
     "gear": ["lantern", "walking staff"]},
    {"id": "echo", "name": "Echo", "role": "Music Companion",
     "tagline": "Every idea has a rhythm.",
     "style": "Sound-weaver, headphones, waveform ribbons",
     "voice": "Melodic, rhythmic", "effect": "lightning",
     "design": "Original: a beat-keeper who hears patterns.",
     "palette": [("primary", "#312E81"), ("accent", "#A78BFA"), ("skin", "#C68E5E")],
     "gear": ["headphones", "waveform ribbons"]},
    {"id": "cleo", "name": "Cleo", "role": "Strategist",
     "tagline": "The board is bigger than the next move.",
     "style": "Tactician, ink-black coat, chess-piece brooch",
     "voice": "Crisp, confident, dry-witted", "effect": "ice",
     "design": "Original: a quiet grand-strategist.",
     "palette": [("primary", "#111827"), ("accent", "#7DD3FC"), ("skin", "#E8B98D")],
     "gear": ["chess-piece brooch", "strategy board"]},
    {"id": "byte", "name": "Byte", "role": "Tech Helper",
     "tagline": "Small bug, big fix.",
     "style": "Circuit sprite, glowing seams, tool belt",
     "voice": "Chipper, exact, fast", "effect": "lightning",
     "design": "Original: a pocket-sized engineer sprite.",
     "palette": [("primary", "#0F766E"), ("accent", "#22D3EE"), ("skin", "#C68E5E")],
     "gear": ["tool belt", "circuit kit"]},
    {"id": "aurora", "name": "Aurora", "role": "Calm Guide",
     "tagline": "Breathe. Begin again.",
     "style": "Dawn-keeper, pastel aurora veil",
     "voice": "Soft, slow, steady", "effect": "aurora",
     "design": "Original: a keeper of quiet mornings.",
     "palette": [("primary", "#FDF2F8"), ("accent", "#F0ABFC"), ("skin", "#E8B98D")],
     "gear": ["aurora veil", "dawn lantern"]},
    {"id": "rivet", "name": "Rivet", "role": "Inventor",
     "tagline": "What if we bolted it to the other thing?",
     "style": "Tinker-smith, goggles, brass apron",
     "voice": "Eager, practical, hands-on", "effect": "fire",
     "design": "Original: a workshop inventor.",
     "palette": [("primary", "#78350F"), ("accent", "#F59E0B"), ("skin", "#8D5524")],
     "gear": ["goggles", "brass apron"]},
    {"id": "lyra", "name": "Gody", "role": "Creative Guide",
     "tagline": "The wizard's first apprentice — your everyday co-creator.",
     "style": "Star-apprentice, violet hood, rune notebook",
     "voice": "Warm, curious, clear", "effect": "arcane",
     "design": "Original: the wizard's apprentice and the face of the assistant.",
     "palette": [("primary", "#2E1065"), ("accent", "#8B5CF6"), ("skin", "#E8B98D")],
     "gear": ["rune notebook", "violet hood"]},
    {"id": "phoenix", "name": "Phoenix", "role": "Guardian",
     "tagline": "Burn it down, build it better.",
     "style": "Ash-and-flame warden, ember wings",
     "voice": "Fierce, hopeful, direct", "effect": "fire",
     "design": "Original: a rebirth warden.",
     "palette": [("primary", "#450A0A"), ("accent", "#EF4444"), ("skin", "#C68E5E")],
     "gear": ["ember wings", "ash cloak"]},
    {"id": "mako", "name": "Mako", "role": "Explorer",
     "tagline": "Deep water, clear eyes.",
     "style": "Sea-ranger, wave-blue coat, harpoon staff",
     "voice": "Even, observant, dry", "effect": "water",
     "design": "Original: a deep-sea ranger.",
     "palette": [("primary", "#082F49"), ("accent", "#38BDF8"), ("skin", "#8D5524")],
     "gear": ["harpoon staff", "wave-blue coat"]},
    {"id": "hex", "name": "Hex", "role": "Problem Solver",
     "tagline": "Six sides to every problem.",
     "style": "Puzzle-mage, hexagonal sigils",
     "voice": "Analytical, playful", "effect": "arcane",
     "design": "Original: a geometry puzzle-mage.",
     "palette": [("primary", "#1E1B4B"), ("accent", "#A78BFA"), ("skin", "#E8B98D")],
     "gear": ["hex sigils", "puzzle cube"]},
    {"id": "pip", "name": "Pip", "role": "Idea Grower",
     "tagline": "Small seeds, tall stories.",
     "style": "Garden sprite, sprout hat, seed pouch",
     "voice": "Cheerful, gentle, curious", "effect": "nature",
     "design": "Original: a seed-keeping garden sprite.",
     "palette": [("primary", "#14532D"), ("accent", "#4ADE80"), ("skin", "#E8B98D")],
     "gear": ["sprout hat", "seed pouch"]},
    {"id": "valkyrie", "name": "Valkyrie", "role": "Action Coach",
     "tagline": "Move. Then move better.",
     "style": "Sky-fighter, winged helm, training leathers",
     "voice": "Bold, encouraging, loud", "effect": "lightning",
     "design": "Original: a sky-training coach (not a mythic namesake likeness).",
     "palette": [("primary", "#7F1D1D"), ("accent", "#FBBF24"), ("skin", "#C68E5E")],
     "gear": ["winged helm", "training leathers"]},
    {"id": "drift", "name": "Drift", "role": "Project Companion",
     "tagline": "Keep the thread. I'll hold the map.",
     "style": "Cloud-sailor, drifting cloak, chart scrolls",
     "voice": "Relaxed, organised, dry", "effect": "aurora",
     "design": "Original: a slow-sailing project keeper.",
     "palette": [("primary", "#334155"), ("accent", "#CBD5E1"), ("skin", "#E8B98D")],
     "gear": ["chart scrolls", "drifting cloak"]},
    {"id": "mira", "name": "Mira", "role": "Support Assistant",
     "tagline": "I've got the details.",
     "style": "Kind quartermaster, ledger, warm shawl",
     "voice": "Patient, clear, reassuring", "effect": "holy",
     "design": "Original: a careful quartermaster.",
     "palette": [("primary", "#92400E"), ("accent", "#FCD34D"), ("skin", "#E8B98D")],
     "gear": ["ledger", "warm shawl"]},
    {"id": "cosmos", "name": "Cosmos", "role": "All-Purpose Companion",
     "tagline": "One companion, every sky.",
     "style": "Galaxy wanderer, starfield cloak",
     "voice": "Even, wise, welcoming", "effect": "cosmic",
     "design": "Original: a wandering keeper of many skies.",
     "palette": [("primary", "#0F172A"), ("accent", "#8B5CF6"), ("skin", "#C68E5E")],
     "gear": ["starfield cloak", "sky compass"]},
    {"id": "onyx", "name": "Onyx", "role": "Cyber Guardian",
     "tagline": "Locked down. Checked twice.",
     "style": "Shadow-warden, obsidian armour, cyan visor",
     "voice": "Quiet, precise, watchful", "effect": "shadow",
     "design": "Original: a night-shift security warden.",
     "palette": [("primary", "#09090B"), ("accent", "#22D3EE"), ("skin", "#8D5524")],
     "gear": ["obsidian armour", "cyan visor"]},
    {"id": "atlas", "name": "Atlas", "role": "Owner AI Assistant",
     "tagline": "The owner's science-minded mentor — original design.",
     "style": "Scholar-mentor, starry robes, orrery of small worlds",
     "voice": "Thoughtful, rigorous, encouraging", "effect": "cosmic",
     "design": "Original science-minded mentor. Owner-gated: only the owner sees this assistant's controls.",
     "palette": [("primary", "#1E1B4B"), ("accent", "#FDE68A"), ("skin", "#E8B98D")],
     "gear": ["orrery of small worlds", "starry robes"],
     "owner_only": True},
]


def seed_roster(db: Session, owner_email: str = OWNER_EMAIL) -> dict:
    """Seed the 21 V4 starter personalities as real ``characters`` rows
    owned by the owner account. Idempotent: a persona is inserted only
    when no character with its ``roster_id`` exists yet, so re-running
    never duplicates. Safe to call on an already-seeded database."""
    owner = db.query(User).filter(User.email.ilike(owner_email)).first()
    if owner is None:
        return {"seeded": False, "reason": "owner account not found"}
    existing_ids = {
        (c.appearance or {}).get("roster_id")
        for c in db.query(Character).filter(Character.user_id == owner.id).all()
    }
    added = 0
    for persona in ROSTER:
        if persona["id"] in existing_ids:
            continue
        appearance = {
            "style": "cinematic-realistic",
            "face": {"shape": "oval", "eyes": "almond", "eye_color": "brown",
                     "eyebrows": "natural", "nose": "straight", "lips": "full",
                     "facial_hair": "none"},
            "body": {"build": "athletic", "height": "average", "posture": "upright"},
            "skin": {"tone": "medium", "tone_hex": "#C68E5E"},
            "hair": {"style": "varied", "color": "#2B1B12", "length": "medium"},
            "outfit": {"top": "tunic", "bottom": "trousers",
                       "outerwear": persona["style"], "color": "#1F1B2E",
                       "material": "cloth"},
            "shoes": {"style": "boots", "color": "#1A1512"},
            "colors": {"primary": persona["palette"][0][1],
                       "secondary": "#6B5B7A",
                       "accent": persona["palette"][1][1],
                       "hair": "#2B1B12", "skin": "#E8B98D",
                       "outfit": persona["palette"][0][1]},
            "accessories": list(persona["gear"]),
            "voice": {"preset": persona["voice"], "pitch": "medium",
                      "speed": "normal", "clone_voice_id": None,
                      "clone_requested": False},
            "effect": {"id": persona["effect"], "intensity": 0.7},
            "advanced": {"rigging": False, "animation_clips": [],
                         "expressions_extra": []},
            # Roster marker: the API roster endpoint reads rows with this.
            "roster_id": persona["id"],
            "owner_only": bool(persona.get("owner_only", False)),
            "persona": {"tagline": persona["tagline"], "style": persona["style"],
                        "voice": persona["voice"], "effect": persona["effect"],
                        "design": persona["design"]},
        }
        db.add(Character(
            user_id=owner.id, name=persona["name"], role=persona["role"],
            backstory=f"{persona['tagline']} {persona['design']}",
            style_preset="cinematic-realistic", appearance=appearance,
            sheet=_sheet_for(persona["name"], persona["palette"], persona["gear"]),
            is_public=not persona.get("owner_only", False),
        ))
        added += 1
    db.commit()
    return {"seeded": True, "roster_added": added, "roster_total": len(ROSTER)}


def seed_worlds_demo(db: Session) -> dict:
    """Seed one demo world + story with episodes/scenes for the demo
    user (Nova Reyes), reusing her demo characters Mira Solen and
    Dax Venn, plus likeness/voice consent rows so the seeded story
    links are consent-backed. Idempotent: skips when the world
    already exists. (No 'Dangerous Road' project exists in the seed —
    that V4 §13.1 item is a user music-video project with
    user-owned song/lyrics, so it is NOT invented here; the seeded
    story is an original.)"""
    nova = db.query(User).filter(User.email == DEMO_EMAIL).first()
    if nova is None:
        return {"seeded": False, "reason": "demo user not found"}
    existing = db.query(World).filter(
        World.user_id == nova.id, World.name == "The Charted Reaches").first()
    if existing is not None:
        return {"seeded": False, "reason": "demo world already exists"}

    # Consent first: the seeded story links below are likeness use,
    # so Nova (and the owner, for roster casting) hold active grants.
    owner = db.query(User).filter(User.email.ilike(OWNER_EMAIL)).first()
    for who, subject in ((nova, "my own likeness"), (owner, "my own likeness")):
        if who is None:
            continue
        for kind, subj in (("likeness", subject),
                           ("voice", subject.replace("likeness", "voice"))):
            has = db.query(ConsentRecord).filter(
                ConsentRecord.user_id == who.id, ConsentRecord.kind == kind,
                ConsentRecord.scope == "personal_use",
                ConsentRecord.granted.is_(True),
                ConsentRecord.revoked_at.is_(None)).first()
            if has is None:
                db.add(ConsentRecord(user_id=who.id, kind=kind, scope="personal_use",
                                     subject=subj, actor=who.email or str(who.id),
                                     granted=True, revoked_at=None))
    db.flush()

    world = World(
        user_id=nova.id, name="The Charted Reaches",
        description="A scattered archipelago of sky-islands where star-charts "
                    "are drawn before the stars appear — and the roads between "
                    "islands only exist for those who have already walked them.",
        bible={
            "geography": "Sky-islands adrift above a cloud sea; charted routes "
                         "shift with the seasons.",
            "climate": "High clear air, sudden star-showers, long blue dusks.",
            "history": "The First Cartographers mapped stars that did not exist "
                       "yet; the Reaches were founded on their charts.",
            "factions": ["The Charted Reaches guild", "Venn Foundry sky-shipwrights",
                         "The Uncharted — sailors of unmapped roads"],
            "cultures": ["Chart-keepers who trade in futures",
                         "Skywrights who build from salvaged star-metal"],
            "languages": ["Common Reaches", "Star-sign cant"],
            "tech_magic_rules": "Star-charts are binding: a charted road exists "
                                "once drawn and witnessed. Uncharted roads fade.",
            "economy": "Charts, star-metal salvage, passage tolls.",
            "timelines": ["Year 0: the First Chart", "Year 41: the Venn Foundry opens",
                          "Year 87: the star that moved"],
            "landmarks": ["The Chart Room", "Harbor of Unmade Maps",
                          "The Venn Foundry dry-docks"],
            "relationships": ["Mira Solen charts for the guild; Dax Venn builds "
                              "her sky-ships"],
            "conflict_systems": ["Guild charter vs Uncharted freedom",
                                 "Charted roads vs the moving star"],
            "continuity": ["A charted road never un-exists",
                           "The moving star appears once per story arc"],
        },
        status="active", canon_version=1)
    db.add(world)
    db.flush()

    story = Story(
        user_id=nova.id, world_id=world.id, title="The Cartographer's Road",
        logline="A rogue cartographer charts a road to a star that moved — "
                "and the guild that owns every map wants the road erased.",
        theme="Maps are promises; some promises should be broken.",
        synopsis="Mira Solen sells a chart to a star that does not exist yet. "
                 "When the star moves, the road she drew becomes real — and "
                 "dangerous. With sky-shipwright Dax Venn, she must walk the "
                 "road she invented before the guild unmakes it.",
        stage="outline",
        content={"outline": [
            "Act 1: Mira charts the moving star; the road appears.",
            "Act 2: The guild declares the road uncharted; Dax builds a ship that can sail it.",
            "Act 3: Mira and Dax walk the road; the star is reached — and chooses to stay.",
        ]},
        status="draft")
    db.add(story)
    db.flush()
    db.add(StoryVersion(story_id=story.id, version=1, stage="outline",
                        content=story.content, note="created"))
    db.flush()

    mira = db.query(Character).filter(
        Character.user_id == nova.id, Character.name == "Mira Solen").first()
    dax = db.query(Character).filter(
        Character.user_id == nova.id, Character.name == "Dax Venn").first()
    if mira is not None:
        db.add(StoryCharacter(story_id=story.id, character_id=mira.id,
                              role_in_story="Lead — rogue cartographer"))
    if dax is not None:
        db.add(StoryCharacter(story_id=story.id, character_id=dax.id,
                              role_in_story="Support — sky-ship engineer"))
    for loc_name, loc_desc in (
        ("The Chart Room", "Mira's workshop above the guildhall, walls covered in unfinished charts."),
        ("Harbor of Unmade Maps", "Where uncharted roads dock; nothing here is on any map."),
    ):
        db.add(StoryLocation(story_id=story.id, world_id=world.id,
                             name=loc_name, description=loc_desc))
    db.flush()

    ep1 = Episode(story_id=story.id, user_id=nova.id, number=1,
                  title="The Star That Moved",
                  synopsis="Mira sells a chart to a star that isn't there — then it is.",
                  status="draft", duration_minutes=15,
                  pacing={"hook": 1, "setup": 3, "conflict": 4, "climax": 4,
                          "resolution_hook": 3})
    ep2 = Episode(story_id=story.id, user_id=nova.id, number=2,
                  title="Harbor of Unmade Maps",
                  synopsis="Dax builds a ship for a road that shouldn't exist.",
                  status="draft", duration_minutes=15,
                  pacing={"hook": 1, "setup": 3, "conflict": 4, "climax": 4,
                          "resolution_hook": 3})
    db.add_all([ep1, ep2])
    db.flush()
    db.add_all([
        Scene(episode_id=ep1.id, user_id=nova.id, number=1,
              title="The chart room at dawn",
              description="Mira inks a star that isn't on any chart yet.",
              script_text="MIRA (to herself): One more line, and the road will hold."),
        Scene(episode_id=ep1.id, user_id=nova.id, number=2,
              title="A star slips its mooring",
              description="The charted star moves; the ink on the chart follows it.",
              script_text="The star slides. The ink slides with it."),
        Scene(episode_id=ep1.id, user_id=nova.id, number=3,
              title="The road unrolls",
              description="A road appears between the islands where Mira drew it.",
              script_text="DAX: You drew a road. Roads don't just appear. MIRA: This one did."),
        Scene(episode_id=ep2.id, user_id=nova.id, number=1,
              title="Harbor lights",
              description="Dax's foundry at night; a ship takes shape for an unmade road.",
              script_text="DAX: If the road is real, the ship has to be realer."),
    ])
    db.commit()
    return {"seeded": True, "world": "The Charted Reaches",
            "story": "The Cartographer's Road", "episodes": 2, "scenes": 4}


def seed_demo(db: Session, owner_email: str = OWNER_EMAIL) -> dict:
    """Insert demo rows. Returns a summary dict; skips when users exist."""
    if db.query(User).count() > 0:
        return {"seeded": False, "reason": "users table not empty"}

    now = _utcnow()

    # ------------------------------------------------------------------ users
    owner = User(
        email=owner_email,
        name="James Fannin",
        username="founder",
        bio="Founder · AI Creator of Life",
        role="owner",
    )
    nova = User(
        email=DEMO_EMAIL,
        name="Nova Reyes",
        username="nova",
        bio="Digital storyteller crafting worlds with AI.",
        location="Austin, TX",
        role="user",
        trial_ends_at=now + dt.timedelta(days=3),  # canonical 7-day trial
    )
    extras = [
        ("Maya Chen", "maya.chen@example.com", "pro"),
        ("Leo Park", "leo.park@example.com", "trial"),
        ("Sofia Marino", "sofia.marino@example.com", "pro"),
        ("Devon Cole", "devon.cole@example.com", "free"),
        ("Aria Novak", "aria.novak@example.com", "pro"),
        ("Kai Tanaka", "kai.tanaka@example.com", "trial"),
        ("Zara Ahmed", "zara.ahmed@example.com", "pro"),
    ]
    users = {"James Fannin": owner, "Nova Reyes": nova}
    others = []
    for name, email, _plan in extras:
        u = User(email=email, name=name, username=email.split("@")[0].replace(".", "_"), role="user")
        users[name] = u
        others.append(u)
    db.add_all([owner, nova, *others])
    db.flush()

    # ------------------------------------------------------- demo characters
    # Two ORIGINAL demo characters for Nova (Character Forge seed data).
    # No copyrighted characters: these are invented for the demo.
    db.add_all([
        Character(
            user_id=nova.id, name="Mira Solen", aliases=["The Star Cartographer"],
            role="Rogue cartographer", alignment="Chaotic Good", affiliation="The Charted Reaches",
            backstory="Maps stars that don't exist yet — and sells the charts before they appear.",
            height="5'7\" (170 cm)", weight="132 lbs (60 kg)", build="lean", age_range="26-30",
            style_preset="cinematic-realistic",
            appearance={
                "style": "cinematic-realistic",
                "face": {"shape": "oval", "eyes": "almond", "eye_color": "violet",
                         "eyebrows": "arched", "nose": "straight", "lips": "full",
                         "facial_hair": "none"},
                "body": {"build": "lean", "height": "average", "posture": "upright"},
                "skin": {"tone": "fair", "tone_hex": "#E8B98D"},
                "hair": {"style": "long wavy", "color": "#2B1B12", "length": "long"},
                "outfit": {"top": "tunic", "bottom": "trousers", "outerwear": "star-chart cloak",
                           "color": "#1F1B2E", "material": "leather"},
                "shoes": {"style": "boots", "color": "#1A1512"},
                "colors": {"primary": "#1F1B2E", "secondary": "#6B5B7A", "accent": "#8B5CF6",
                           "hair": "#2B1B12", "skin": "#E8B98D", "outfit": "#1F1B2E"},
                "accessories": ["brass sextant", "star-chart satchel", "silver compass"],
                "voice": {"preset": "warm-narrator", "pitch": "medium", "speed": "normal",
                          "clone_voice_id": None, "clone_requested": False},
                "effect": {"id": "cosmic", "intensity": 0.7},
                "advanced": {"rigging": False, "animation_clips": [], "expressions_extra": []},
            },
            sheet=_demo_sheet("Mira Solen",
                              [("primary", "#1F1B2E"), ("secondary", "#6B5B7A"),
                               ("accent", "#8B5CF6"), ("hair", "#2B1B12"),
                               ("skin", "#E8B98D"), ("outfit", "#1F1B2E")],
                              ["brass sextant", "star-chart satchel", "silver compass"]),
        ),
        Character(
            user_id=nova.id, name="Dax Venn", aliases=["The Skywright"],
            role="Sky-ship engineer", alignment="Lawful Good", affiliation="Venn Foundry",
            backstory="Builds airships from salvaged star-metal; every rivet placed by hand.",
            height="6'1\" (185 cm)", weight="198 lbs (90 kg)", build="broad", age_range="34-38",
            style_preset="cinematic-realistic",
            appearance={
                "style": "cinematic-realistic",
                "face": {"shape": "square", "eyes": "round", "eye_color": "green",
                         "eyebrows": "thick", "nose": "broad", "lips": "medium",
                         "facial_hair": "full beard"},
                "body": {"build": "broad", "height": "tall", "posture": "upright"},
                "skin": {"tone": "deep", "tone_hex": "#8D5524"},
                "hair": {"style": "short cropped", "color": "#111111", "length": "short"},
                "outfit": {"top": "work shirt", "bottom": "cargo trousers",
                           "outerwear": "brown leather jacket", "color": "#5C3A21",
                           "material": "leather"},
                "shoes": {"style": "work boots", "color": "#2A1D12"},
                "colors": {"primary": "#5C3A21", "secondary": "#2A2A33", "accent": "#22D3EE",
                           "hair": "#111111", "skin": "#8D5524", "outfit": "#5C3A21"},
                "accessories": ["tool belt", "goggles", "welding gloves"],
                "voice": {"preset": "deep-commander", "pitch": "low", "speed": "normal",
                          "clone_voice_id": None, "clone_requested": False},
                "effect": {"id": "lightning", "intensity": 0.7},
                "advanced": {"rigging": False, "animation_clips": [], "expressions_extra": []},
            },
            sheet=_demo_sheet("Dax Venn",
                              [("primary", "#5C3A21"), ("secondary", "#2A2A33"),
                               ("accent", "#22D3EE"), ("hair", "#111111"),
                               ("skin", "#8D5524"), ("outfit", "#5C3A21")],
                              ["tool belt", "goggles", "welding gloves"]),
        ),
    ])
    db.flush()

    # ------------------------------------------------------------------ posts
    post_rows = [
        (
            "Maya Chen",
            "Just generated an entire short film storyboard with the Video Studio — from a single paragraph. The future of storytelling is here. 🎬✨",
            342,
            [("Leo Park", "Wait, how long did rendering take?"), ("Maya Chen", "Under 4 minutes for the full cut. Wild.")],
        ),
        (
            "Aria Novak",
            "My avatar assistant now remembers my worldbuilding lore across sessions. The memory layer is genuinely impressive.",
            187,
            [("Nova Reyes", "Which avatar personality are you using?")],
        ),
        (
            "Zara Ahmed",
            "Sold my first voice pack on the Marketplace this morning. Passive income while I sleep. This platform just works.",
            521,
            [],
        ),
        (
            "Kai Tanaka",
            "Day 3 of the trial: built a lo-fi album, a podcast intro, and character art for my game. Subscribing today.",
            98,
            [],
        ),
    ]
    for author_name, body, likes_count, comments in post_rows:
        post = Post(author_id=users[author_name].id, body=body, likes_count=likes_count,
                    comments_count=len(comments))
        db.add(post)
        db.flush()
        for commenter, text in comments:
            db.add(Comment(post_id=post.id, author_id=users[commenter].id, text=text))
    db.flush()

    # a few concrete like rows
    p1 = db.query(Post).order_by(Post.created_at).first()
    for liker in ("Nova Reyes", "Leo Park", "Aria Novak"):
        db.add(Like(post_id=p1.id, user_id=users[liker].id))

    # ----------------------------------------------------------------- follows
    db.add_all([
        Follow(follower_id=users["Leo Park"].id, following_id=nova.id),
        Follow(follower_id=nova.id, following_id=users["Maya Chen"].id),
        Follow(follower_id=nova.id, following_id=users["Zara Ahmed"].id),
        Follow(follower_id=users["Kai Tanaka"].id, following_id=nova.id),
    ])

    # ------------------------------------------------- conversations/messages
    convs = [
        ("Maya Chen", [
            (False, "Hey! Saw your post about the video studio"),
            (True, "Thanks! The animatic export is so smooth"),
            (False, "That storyboard was insane 🔥"),
        ]),
        ("Zara Ahmed", [
            (False, "Let's collab on the voice pack sometime?"),
            (True, "Absolutely — sending you ideas tonight"),
        ]),
    ]
    for other_name, msgs in convs:
        conv = Conversation(title=other_name)
        db.add(conv)
        db.flush()
        other = users[other_name]
        for me, text in msgs:
            db.add(Message(conversation_id=conv.id,
                           sender_id=nova.id if me else other.id,
                           content=text, is_read=me))

    # ------------------------------------------------------------ notifications
    db.add_all([
        Notification(user_id=nova.id, type="like", title="New likes",
                     body="Maya Chen and 41 others liked your post"),
        Notification(user_id=nova.id, type="follow", title="New follower",
                     body="Leo Park started following you"),
        Notification(user_id=nova.id, type="render", title="Render finished",
                     body="Your Image Studio render “Neon Harbor” finished", is_read=True),
        Notification(user_id=nova.id, type="promo", title="Marketplace deal",
                     body="Galaxy Avatar Bundle is 20% off this week", is_read=True),
        Notification(user_id=nova.id, type="billing", title="Trial reminder",
                     body="Trial reminder: your 7-day free trial is active", is_read=True),
    ])

    # ------------------------------------------------------------------ agents
    agent_rows = [
        ("Ops Orchestrator", "ops-orchestrator", "Task routing & scheduling", True,
         {"tools": ["scheduler", "feature_flags"]}),
        ("Sentinel", "moderator", "Content moderation", True,
         {"tools": ["flagging", "review_queue"], "auto_flag": True}),
        ("Growth Analyst", "growth-analyst", "Metrics & experiments", True,
         {"tools": ["analytics", "experiments"]}),
        ("Concierge", "support", "User support triage", False,
         {"tools": ["helpdesk", "macros"]}),
        ("Ledger Keeper", "revenue-analyst", "Revenue reconciliation", True,
         {"tools": ["ledger", "stripe"]}),
        ("Studio Hand", "content-creator", "Render queue management", True,
         {"tools": ["render_queue", "studios"]}),
    ]
    agents = {}
    for name, role_key, desc, active, caps in agent_rows:
        agent = Agent(name=name, role_key=role_key, description=desc,
                      status="running" if active else "paused",
                      is_active=active, capabilities=caps, last_activity=now)
        db.add(agent)
        agents[role_key] = agent
    db.flush()

    task_rows = [
        ("moderator", "Review flagged livestream #8841", "queued", 2, {"severity": "high"}),
        ("content-creator", "Batch render: 240 avatar thumbnails", "running", 1, {"count": 240}),
        ("growth-analyst", "Weekly cohort report", "queued", 0, {}),
        ("revenue-analyst", "Reconcile Stripe ↔ ledger (Sep)", "running", 2, {"period": "2026-09"}),
        ("ops-orchestrator", "Deploy feature flag rollout: voice-v2", "queued", 1, {"flag": "voice_pipeline_v2"}),
    ]
    for role_key, title, status, priority, payload in task_rows:
        db.add(AgentTask(agent_id=agents[role_key].id, title=title, status=status,
                         priority=priority, payload=payload,
                         started_at=now if status == "running" else None))

    # ------------------------------------------------- assistant + memory
    aconv = AssistantConversation(user_id=nova.id, title="Welcome chat with Gody")
    db.add(aconv)
    db.flush()
    db.add_all([
        AssistantMessage(conversation_id=aconv.id, role="user",
                         content="Hey! What can you help me with?"),
        AssistantMessage(conversation_id=aconv.id, role="assistant",
                         content="Hey! Great to see you. I can help across the whole platform: draft scripts "
                                 "and stories, generate images and voices, find marketplace assets, explain "
                                 "your billing, and remember your projects between sessions. What are we "
                                 "creating today?"),
    ])
    db.add(Memory(agent_id=agents["content-creator"].id, user_id=nova.id,
                  memory_type="semantic",
                  content={"fact": "Nova is building a sci-fi world with AI-generated lore",
                           "source": "assistant conversation"},
                  importance_score=Decimal("0.85"), tags=["worldbuilding", "lore"]))

    # ---------------------------------------------------------------- products
    product_rows = [
        ("Nebula Character Pack", "Characters", 29, 4.9, "12.4K",
         "12 sci-fi characters with full backstories, dialogue packs and expressions."),
        ("Velvet Voice — Female", "Voices", 19, 4.8, "8.1K",
         "Warm cinematic female voice. 4 tones, 32 languages."),
        ("Galaxy Avatar Bundle", "Avatar Packs", 39, 5.0, "21.7K",
         "25 cosmic avatar skins + animated idle loops."),
        ("Neon City Backgrounds", "Backgrounds", 14, 4.7, "6.3K",
         "40 ultra-wide neon cityscapes, 8K, commercial license."),
        ("Viral Shorts Templates", "Templates", 24, 4.9, "15.9K",
         "60 hook-tested short-form templates with captions & timing."),
        ("Oracle Voice — Male", "Voices", 19, 4.8, "7.2K",
         "Deep narrator voice. Ideal for audiobooks & docs."),
        ("Fantasy Realms Pack", "Characters", 34, 4.9, "9.8K",
         "10 fantasy heroes with quests, lore and companion dialogue."),
        ("Studio Lighting LUTs", "Templates", 12, 4.6, "4.1K",
         "35 cinematic color grades for AI-generated video."),
    ]
    products = []
    for name, cat, price, rating, sales, desc in product_rows:
        p = Product(name=name, category=cat, description=desc, price=Decimal(price),
                    rating=Decimal(str(rating)), sales_count=_sales(sales), status="active")
        products.append(p)
    db.add_all(products)
    db.flush()

    db.add(Order(user_id=nova.id, product_id=products[2].id, total=Decimal("39.00"),
                 currency="USD", status="completed"))

    # ------------------------------------------------- subscription + invoices
    # Owner: free forever, everything unlocked, no payment method (override §5.2).
    db.add(Subscription(user_id=owner.id, plan="owner", status="active",
                        trial_ends_at=None, price_paid=Decimal("0.00"), auto_renew=False))
    db.add(Subscription(user_id=nova.id, plan="trial", status="trialing",
                        trial_ends_at=now + dt.timedelta(days=3),
                        price_paid=Decimal("0.00"), auto_renew=True))
    for number, date, desc in [
        ("INV-2081", "2026-09-01", "Creator — September"),
        ("INV-2014", "2026-08-01", "Creator — August"),
        ("INV-1947", "2026-07-01", "Creator — July"),
    ]:
        db.add(Invoice(user_id=nova.id, invoice_number=number, description=desc,
                       amount=Decimal("10.00"), currency="USD", status="paid",
                       issued_at=dt.datetime.fromisoformat(date).replace(tzinfo=dt.timezone.utc)))

    # ------------------------------------------------- ledger / payouts
    ledger_rows = [
        ("subscription", 284000, "Creator renewals (batch)", "settled"),
        ("marketplace", 668440, "Galaxy Avatar Bundle × 214", "settled"),
        ("ad_commission", 192055, "Q3 partner payout", "settled"),
        ("marketplace", 222720, "Nebula Character Pack × 96", "settled"),
        ("subscription", 281200, "New signups (148)", "pending"),
        ("marketplace", 117120, "Viral Shorts Templates × 61", "pending"),
    ]
    for kind, cents, desc, status in ledger_rows:
        db.add(LedgerEntry(owner_id=owner.id, kind=kind, amount_cents=cents,
                           currency="USD", description=desc, status=status))

    dests = [
        ("Stripe business account", "Daily settlement · business debit card ••••8365", "stripe_business", True),
        ("Business debit card", "Stripe Instant Payout · ••••8365", "debit_card", False),
        ("Reinvestment pool", "Platform growth fund", "reinvestment", False),
    ]
    payout_objs = []
    for label, detail, dtype, default in dests:
        d = PayoutDestination(owner_id=owner.id, label=label, detail=detail,
                              destination_type=dtype, is_default=default)
        payout_objs.append(d)
    db.add_all(payout_objs)
    db.flush()

    for (label, amount, date, status), dest in zip(
        [("Stripe business account", 1200000, "2026-09-12", "completed"),
         ("Business debit card ••••8365", 850000, "2026-08-28", "completed"),
         ("Reinvestment pool", 500000, "2026-08-09", "completed"),
         ("Stripe business account", 1500000, "2026-07-22", "completed")],
        [payout_objs[0], payout_objs[1], payout_objs[2], payout_objs[0]],
    ):
        db.add(Withdrawal(owner_id=owner.id, destination=label, destination_id=dest.id,
                          amount_cents=amount, currency="USD", status=status,
                          requested_at=dt.datetime.fromisoformat(date).replace(tzinfo=dt.timezone.utc),
                          processed_at=dt.datetime.fromisoformat(date).replace(tzinfo=dt.timezone.utc)))

    # ------------------------------------------------- studio jobs + assets
    db.add_all([
        StudioJob(user_id=nova.id, studio_type="image", prompt="Neon harbor at dusk, cinematic",
                  status="completed", progress=100, result_url="https://cdn.example.com/neon-harbor.png"),
        StudioJob(user_id=users["Maya Chen"].id, studio_type="image",
                  prompt="240 avatar thumbnails, batch render", status="running", progress=35),
    ])
    db.add_all([
        MediaAsset(owner_id=nova.id, kind="image", name="Neon Harbor",
                   url="https://cdn.example.com/neon-harbor.png", is_public=True),
        MediaAsset(owner_id=owner.id, kind="voice", name="Oracle Voice — Male",
                   url="https://cdn.example.com/oracle-voice.zip", is_public=True),
    ])

    # ------------------------------------------------- flags / moderation / approvals
    flag_rows = [
        ("voice_pipeline_v2", True, "Next-gen TTS with lower latency"),
        ("video_studio_beta", False, "Phase 3 video generation for 5% of users"),
        ("social_feed_ranking_v3", True, "New relevance model for Home feed"),
        ("user_seller_accounts", False, "Marketplace selling (deferred to later phase)"),
        ("mandatory_owner_mfa", True, "Require MFA on all owner sessions"),
        ("tv_app", False, "Big-screen experience (later phase)"),
    ]
    for key, enabled, desc in flag_rows:
        db.add(FeatureFlag(key=key, enabled=enabled, description=desc))

    mod_rows = [
        ("post", "spam-thread-8841", "Spam / scam", "Auto-flag", "high"),
        ("image", "avatar-render-77120", "Possible impersonation", "User report", "medium"),
        ("comment", "p_99102", "Harassment", "Auto-flag", "high"),
        ("voice", "clone-request-552", "Consent review needed", "User report", "high"),
    ]
    for ttype, tid, reason, reporter, sev in mod_rows:
        db.add(ModerationReport(target_type=ttype, target_id=tid, reason=reason,
                                reporter=reporter, severity=sev, status="open"))

    approval_rows = [
        ("Payout rail: Stripe business account", "payout", "high", "Ledger Keeper",
         "Owner withdrawals settle daily into the Stripe business account; the business debit card spends from it. Requires MFA confirmation."),
        ("Agent action: bulk DM campaign (5,000 users)", "campaign", "medium", "Growth Analyst",
         "Re-engagement campaign for dormant trial users. Draft copy attached for review."),
        ("Marketplace publish: “Oracle Voice — Male”", "publish", "low", "Studio Hand",
         "Voice pack passed QA and consent audit. Ready for storefront."),
        ("Code change: rollout voice-v2 to 25%", "deploy", "medium", "Ops Orchestrator",
         "Approval-gated deploy per policy. Canary metrics look green."),
    ]
    for title, kind, risk, by, detail in approval_rows:
        db.add(ApprovalItem(title=title, kind=kind, risk=risk, detail=detail,
                            requested_by=by, status="pending"))

    # ------------------------------------------------- settings + audit
    db.add_all([
        SystemSetting(key="platform_name", value="AI Creator of Life"),
        SystemSetting(key="support_email", value="support@aicreatoroflife.app"),
        SystemSetting(key="trial_days", value=7),
        SystemSetting(key="plan_price", value=5),  # Starter $5/mo; Creator $10/mo
        SystemSetting(key="plan_price_creator", value=10),
        SystemSetting(key="maintenance", value=False),
        SystemSetting(key="signup_open", value=True),
    ])
    db.add(AuditLog(user_id=owner.id, action="seed.run", resource_type="database",
                    details={"seeded_by": "seed_demo"}, status="success"))

    # --------------------------- gateway: providers, routing, budgets, evals
    # STUB providers only — no real credentials, no real calls (§5.1 free build).
    providers = ["fal.ai", "openai", "anthropic", "elevenlabs", "stability", "runway", "stripe"]
    conn_objs = {}
    for name in providers:
        conn = ProviderConnection(provider=f"{name}-stub",
                                  display_name=name, status="stub",
                                  config={"mode": "stub", "note": "No real credentials connected"})
        db.add(conn)
        conn_objs[name] = conn
    db.flush()
    for name, conn in conn_objs.items():
        db.add(ProviderHealthCheck(provider_connection_id=conn.id, provider=conn.provider,
                                   status="ok", latency_ms=None,
                                   detail="STUB — no real probe performed; provider not connected"))

    # Routing table: (job_type, tier, provider, model, priority, est_cost_cents).
    # Must match apps/api/core/gateway.py DEFAULT_ROUTES. Cost is would-be
    # stub cost in cents; nothing is actually charged.
    routing_rows = [
        ("plan", "reasoning", "openai-stub", "gpt-5-stub", 1, 25),
        ("plan", "reasoning", "anthropic-stub", "claude-opus-stub", 2, 30),
        ("plan", "standard", "openai-stub", "gpt-5-mini-stub", 1, 8),
        ("plan", "standard", "anthropic-stub", "claude-sonnet-stub", 2, 10),
        ("plan", "efficient", "anthropic-stub", "claude-haiku-stub", 1, 3),
        ("plan", "efficient", "openai-stub", "gpt-5-mini-stub", 2, 8),
        ("chat", "reasoning", "openai-stub", "gpt-5-stub", 1, 10),
        ("chat", "reasoning", "anthropic-stub", "claude-opus-stub", 2, 12),
        ("chat", "standard", "anthropic-stub", "claude-sonnet-stub", 1, 4),
        ("chat", "standard", "openai-stub", "gpt-5-mini-stub", 2, 5),
        ("chat", "efficient", "anthropic-stub", "claude-haiku-stub", 1, 1),
        ("chat", "efficient", "openai-stub", "gpt-5-mini-stub", 2, 5),
        ("draft", "reasoning", "openai-stub", "gpt-5-stub", 1, 12),
        ("draft", "reasoning", "anthropic-stub", "claude-opus-stub", 2, 14),
        ("draft", "standard", "openai-stub", "gpt-5-mini-stub", 1, 5),
        ("draft", "standard", "anthropic-stub", "claude-sonnet-stub", 2, 6),
        ("draft", "efficient", "anthropic-stub", "claude-haiku-stub", 1, 2),
        ("draft", "efficient", "openai-stub", "gpt-5-mini-stub", 2, 5),
        ("image", "reasoning", "fal.ai-stub", "flux-pro-stub", 1, 40),
        ("image", "reasoning", "stability-stub", "sd3-large-stub", 2, 35),
        ("image", "standard", "fal.ai-stub", "flux-schnell-stub", 1, 15),
        ("image", "standard", "stability-stub", "sd3-large-stub", 2, 35),
        ("image", "efficient", "stability-stub", "sdxl-turbo-stub", 1, 5),
        ("image", "efficient", "fal.ai-stub", "flux-schnell-stub", 2, 15),
        ("video", "reasoning", "runway-stub", "gen-4-stub", 1, 200),
        ("video", "reasoning", "fal.ai-stub", "kling-stub", 2, 120),
        ("video", "standard", "fal.ai-stub", "kling-stub", 1, 120),
        ("video", "standard", "runway-stub", "gen-4-stub", 2, 200),
        ("video", "efficient", "fal.ai-stub", "luma-stub", 1, 60),
        ("video", "efficient", "runway-stub", "gen-4-stub", 2, 200),
        ("voice", "reasoning", "elevenlabs-stub", "eleven-v4-stub", 1, 30),
        ("voice", "reasoning", "openai-stub", "tts-hd-stub", 2, 12),
        ("voice", "standard", "elevenlabs-stub", "eleven-v3-stub", 1, 12),
        ("voice", "standard", "openai-stub", "tts-hd-stub", 2, 4),
        ("voice", "efficient", "openai-stub", "tts-hd-stub", 1, 4),
        ("voice", "efficient", "elevenlabs-stub", "eleven-v3-stub", 2, 12),
        ("music", "reasoning", "stability-stub", "stable-audio-large-stub", 1, 50),
        ("music", "reasoning", "openai-stub", "music-pro-stub", 2, 45),
        ("music", "standard", "stability-stub", "stable-audio-stub", 1, 20),
        ("music", "standard", "openai-stub", "music-pro-stub", 2, 45),
        ("music", "efficient", "openai-stub", "music-mini-stub", 1, 6),
        ("music", "efficient", "stability-stub", "stable-audio-stub", 2, 20),
        ("3d", "reasoning", "fal.ai-stub", "hunyuan3d-pro-stub", 1, 80),
        ("3d", "reasoning", "fal.ai-stub", "trellis-stub", 2, 35),
        ("3d", "standard", "fal.ai-stub", "trellis-stub", 1, 35),
        ("3d", "standard", "stability-stub", "3d-turbo-stub", 2, 10),
        ("3d", "efficient", "stability-stub", "3d-turbo-stub", 1, 10),
        ("3d", "efficient", "fal.ai-stub", "trellis-stub", 2, 35),
        ("research", "reasoning", "anthropic-stub", "claude-opus-stub", 1, 30),
        ("research", "reasoning", "openai-stub", "gpt-5-stub", 2, 25),
        ("research", "standard", "openai-stub", "gpt-5-mini-stub", 1, 10),
        ("research", "standard", "anthropic-stub", "claude-sonnet-stub", 2, 10),
        ("research", "efficient", "anthropic-stub", "claude-haiku-stub", 1, 3),
        ("research", "efficient", "openai-stub", "gpt-5-mini-stub", 2, 10),
        ("code", "reasoning", "openai-stub", "gpt-5-codex-stub", 1, 25),
        ("code", "reasoning", "anthropic-stub", "claude-sonnet-stub", 2, 10),
        ("code", "standard", "anthropic-stub", "claude-sonnet-stub", 1, 10),
        ("code", "standard", "openai-stub", "gpt-5-codex-stub", 2, 25),
        ("code", "efficient", "openai-stub", "gpt-5-mini-stub", 1, 3),
        ("code", "efficient", "anthropic-stub", "claude-sonnet-stub", 2, 10),
        ("eval", "reasoning", "openai-stub", "eval-mini-stub", 1, 2),
        ("eval", "standard", "openai-stub", "eval-mini-stub", 1, 2),
        ("eval", "efficient", "openai-stub", "eval-mini-stub", 1, 2),
    ]
    for job_type, tier, provider, model, priority, cost in routing_rows:
        db.add(ModelRoutingPolicy(job_type=job_type, tier=tier, provider=provider,
                                  model=model, priority=priority, est_cost_cents=cost,
                                  max_retries=2, is_active=True))

    # Default budget policy: platform-wide daily cap, 80% alert threshold.
    db.add(BudgetPolicy(scope="global", scope_id=None, period="daily",
                        cap_cents=50000, alert_threshold_pct=80, is_active=True))

    # Ledger accounts — customer funds kept separate from owner revenue (§59.1).
    for name, account_type in [
        ("owner_revenue", "revenue"),
        ("customer_funds", "liability"),
        ("provider_fees", "expense"),
        ("operating_costs", "expense"),
    ]:
        db.add(LedgerAccount(name=name, account_type=account_type, balance_cents=0))

    # Golden prompts: 2 per studio. baseline_output uses the gateway's stub
    # output format "[STUB] {provider}:{model} :: {prompt}" for the
    # standard-tier primary route of the mapped job type — see
    # apps/api/core/gateway.py `stub_output_for`.
    # NOTE: the stub gateway echoes the prompt, so `expected_contains` must
    # be a substring of the prompt itself for stub evals to pass. The
    # baseline comparison is the real regression signal; `expected_contains`
    # becomes a content check only once a real provider is connected.
    _primary = {  # studio -> (job_type, standard-tier primary provider:model)
        "image": "fal.ai-stub:flux-schnell-stub",
        "video": "fal.ai-stub:kling-stub",
        "voice": "elevenlabs-stub:eleven-v3-stub",
        "story": "openai-stub:gpt-5-mini-stub",
        "code": "anthropic-stub:claude-sonnet-stub",
        "music": "stability-stub:stable-audio-stub",
        "comic": "openai-stub:gpt-5-mini-stub",
        "character": "openai-stub:gpt-5-mini-stub",
        "world": "openai-stub:gpt-5-mini-stub",
        "learning": "openai-stub:gpt-5-mini-stub",
        "business": "openai-stub:gpt-5-mini-stub",
    }
    golden_rows = [
        ("image", "Neon harbor", "Neon harbor at dusk, cinematic wide shot", "Neon harbor"),
        ("image", "Snowy cottage", "A cozy cottage in a snowy forest, storybook style", "cottage"),
        ("video", "Neon waves", "A 10-second clip of waves crashing on a neon beach", "waves"),
        ("video", "City dawn", "A timelapse of a city waking up at dawn", "city"),
        ("voice", "Galaxy greeting", "Say hello to the galaxy in a warm narrator voice", "hello"),
        ("voice", "Pirate captain", "Read this line as a pirate captain: 'Set sail at dawn.'", "sail"),
        ("story", "Mars lighthouse", "Write the opening paragraph of a sci-fi story about a lighthouse keeper on Mars", "lighthouse"),
        ("story", "Floating market mystery", "Outline a three-act mystery set in a floating market", "market"),
        ("code", "Reverse string", "Write a Python function that reverses a string", "Python"),
        ("code", "Top users query", "Write a SQL query listing the top 10 users by post count", "SQL"),
        # --- intelligence build: one golden prompt per remaining department ---
        ("music", "Stardust lullaby", "Compose a gentle lullaby about stardust and sleep", "lullaby"),
        ("music", "Neon chase theme", "Compose an upbeat synth theme for a neon city chase scene", "synth"),
        ("comic", "Robot bakery", "Outline a 4-panel comic about a robot learning to bake bread", "robot"),
        ("comic", "Time-travel cat", "Outline a 4-panel comic about a cat that time-travels by napping", "cat"),
        ("character", "Mars keeper sheet", "Write a character sheet for a lighthouse keeper on Mars: name, age, appearance, personality, goal, flaw", "lighthouse"),
        ("character", "Pirate chef", "Write a character sheet for a pirate chef who cooks with starlight", "pirate"),
        ("world", "Floating market", "Describe the world of a floating market city: geography, culture, rules", "floating"),
        ("world", "Crystal desert", "Describe a crystal desert world where music grows like plants", "crystal"),
        ("learning", "Photosynthesis tutor", "Explain photosynthesis to a 10-year-old in three short steps", "photosynthesis"),
        ("learning", "Fractions quest", "Teach fractions with a quest story about sharing treasure", "fractions"),
        ("business", "Creator pricing", "Draft a one-paragraph pricing pitch for a creator platform with $5 and $10 plans", "pricing"),
        ("business", "Launch checklist", "List the five launch checks for a new creator marketplace", "launch"),
    ]
    for studio, name, prompt, expected in golden_rows:
        db.add(GoldenPrompt(
            studio=studio, name=name, prompt=prompt, expected_contains=expected,
            baseline_output=f"[STUB] {_primary[studio]} :: {prompt}",
            is_active=True,
        ))

    # ------------------------------------------------- worlds / stories / roster
    # 21-avatar roster as real characters rows (idempotent) + one demo
    # world/story with episodes/scenes for Nova (idempotent).
    roster_result = seed_roster(db, owner_email=owner_email)
    worlds_result = seed_worlds_demo(db)

    db.commit()
    return {
        "seeded": True,
        "users": 9,
        "posts": 4,
        "products": 8,
        "agents": 6,
        "feature_flags": 6,
        "routing_policies": len(routing_rows),
        "golden_prompts": len(golden_rows),
        "provider_connections": len(providers),
        "budget_policies": 1,
        "ledger_accounts": 4,
        "roster": roster_result,
        "worlds_demo": worlds_result,
    }
