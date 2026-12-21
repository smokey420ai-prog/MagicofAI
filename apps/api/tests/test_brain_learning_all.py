"""Brain learns from ALL providers (Dec 20 2026)."""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3] / "packages/db"))
from core import brain_learning as bl

VERIFIED14 = ["resend","exa","siliconflow","zai","gonka","agnes","tinyfish",
 "diffbot","linkup","youcom","speechmatics","requesty","soniox","aihubmix"]

def test_all_verified_providers_are_learn_sources():
    for p in VERIFIED14:
        assert p in bl.LEARN_SOURCES, p
        assert p in bl.PROVIDER_SKILLS, p
    assert "groq" not in bl.LEARN_SOURCES
    assert "sambanova" not in bl.LEARN_SOURCES
    assert len(bl.LEARN_SOURCES) >= 40
