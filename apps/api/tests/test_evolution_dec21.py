"""Evolution cycle Dec 21, 2026: backgrounds/themes upgrade.

20 background presets, 16 theme packs, every pack resolves to a
real preset with CSS, ids unique.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

from core import v11  # noqa: E402
from core.wallpapers import PRESETS, PRESETS_BY_ID  # noqa: E402


def test_twenty_background_presets_unique():
    assert len(PRESETS) == 20
    assert len(PRESETS_BY_ID) == 20
    for preset in PRESETS:
        assert preset["css"] and "gradient" in preset["css"]
    for new_id in ("dragon-sky", "wizard-orb", "eclipse-gold",
                   "nebula-reef", "candy-cosmos", "forest-galaxy",
                   "lava-planet", "ice-crystal"):
        assert new_id in PRESETS_BY_ID


def test_sixteen_theme_packs_all_resolve():
    packs = v11.theme_packs()
    assert len(packs) == 16
    assert len({p["id"] for p in packs}) == 16
    for pack in packs:
        assert pack["preset_id"] in PRESETS_BY_ID, pack
        assert pack["css"], pack
