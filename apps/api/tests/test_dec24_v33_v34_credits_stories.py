"""v33/v34 regression locks (Dec 24, 2026).

James direction: everything costs credits other than for him,
update descriptions; finer/HD detail; longer stories, longer
side-quest little stories, every planet a different storyline;
full scan, then full scan again and fix.

Static/source locks (fast, no DB): credit-description leaks fixed,
free exceptions parity web<->server, Royale match receipt gated,
story-depth generator shape/pools, version markers together.
Uniqueness audit (4,000 sampled planets = 4,000 unique story
fingerprints/signatures, consecutive differ 3,999/3,999, ~405-word
main story) is recorded in the delta doc from the node audit run.
"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[3]
WEB = ROOT / "apps" / "web"


def read(p: pathlib.Path) -> str:
    return p.read_text(encoding="utf-8", errors="ignore")


def test_no_misleading_free_action_descriptions():
    leaks = [
        "talk with their cast free",
        "free credits / month",
        "includes free credits every month",
        "Retrieval runs locally and free",
        "Ranked by relevance, local and free",
        "a free daily idea",
        "Free casual",
        "free casual entry",
        'cost: "Free run"',
        "Drop in — free",
    ]
    offenders = []
    for base in (WEB / "app", WEB / "components"):
        for p in base.rglob("*.tsx"):
            text = read(p)
            for leak in leaks:
                if leak in text:
                    offenders.append(f"{p.relative_to(ROOT)}: {leak}")
    assert offenders == [], offenders


def test_everything_costs_credits_descriptions_present():
    manual = read(WEB / "lib" / "manual.ts")
    assert "EVERYTHING costs credits other than for James" in manual
    assert "12-chapter main storyline" in manual  # v37 supersedes v34 8-chapter
    assert "3 side-quest story arcs" in manual  # v37 supersedes v34 5-beat side story
    policy = read(WEB / "lib" / "creditPolicy.ts")
    assert "Everything you do in Magic of AI Multiverse costs credits" in policy
    assert "owner always free" in policy


def test_free_exceptions_parity_web_server():
    policy = read(WEB / "lib" / "creditPolicy.ts")
    server = read(ROOT / "apps" / "api" / "core" / "credits.py")
    for phrase in (
        "Basic avatar/companion movement, navigation and accessibility controls",
        "Ambient living faces (blink/breathe/expressions)",
        "Reading the Manual, rules and story/planet previews",
        "Free Networks launch click to the official network",
        "Report, block and safety tools",
        "Exporting or deleting your own data",
    ):
        assert phrase in policy, phrase
        assert phrase in server, phrase


def test_royale_match_credit_gate_wired():
    client = read(WEB / "components" / "MagicRoyaleClient.tsx")
    assert 'chargeLocalTool("royale-match")' in client
    assert "1 credit per match" in client
    tools = read(ROOT / "apps" / "api" / "routers" / "tools.py")
    assert '"royale-match"' in tools


def test_longer_story_generator_shape_and_pools():
    lib = read(WEB / "lib" / "storyDepthV33.ts")
    for marker in (
        "Prologue — The Planet Before You",
        "Chapter 4 — The Midpoint Twist",
        "Chapter 5 — The Choice",
        "Chapter 7 — Resolution and Epilogue",
        "sideStory",
        "citizenStories",
        "rivalArc",
        "hdDetail",
        "fingerprint",
        "owner James always free",
        "Credit Pack Store",
    ):
        assert marker in lib, marker
    # Pool depth: each story pool carries >=12 original entries.
    for pool in ("TROUBLES", "TWISTS", "CHOICES", "CLIMAXES",
                 "RESOLUTIONS", "EPILOGUES", "SIDE_BEATS",
                 "CITIZEN_TROUBLES"):
        block = lib.split(f"const {pool} = [", 1)[1].split("] as const", 1)[0]
        assert block.count('"') >= 24, pool
    panel = read(WEB / "components" / "StoryDepthPanel.tsx")
    assert "The longer story of this planet" in panel
    detail = read(WEB / "components" / "PlanetDetailPlusPanel.tsx")
    assert "<StoryEverywherePanel planet={planet} />" in detail  # v37 panel supersedes v33 mount


def test_version_markers_together_v34():
    version = read(WEB / "lib" / "version.ts")
    sw = read(WEB / "public" / "sw.js")
    # Marker superseded by v35 keyless wave; markers move together.
    marker = "v38-2026-12-24-starphone-friends-map-flight-coop"
    assert marker in version and marker in sw
    assert "1,000,153" in version
