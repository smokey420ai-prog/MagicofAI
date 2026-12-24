"""Dec 23, 2026: 5,000+ verified free AI tools directory.

Integrity: unique normalized names + URLs, valid https URLs, free
basis + source recorded, no adult/paid entries, search/pagination
fast, web count constant matches data + in-app catalog.
"""
import re
import time
from pathlib import Path

from core import free_ai_sweep, free_directory

ROOT = Path(__file__).resolve().parents[3]


def _norm(name):
    n = re.sub(r"[^a-z0-9 ]", " ", name.lower())
    n = re.sub(r"\b(v|version|demo|app|online|free)\b", " ", n)
    return re.sub(r"\s+", " ", n).strip()


def test_directory_over_5000_verified_external():
    c = free_directory.counts()
    assert c["directory_total"] > 15000
    assert set(c["by_source"]) <= set(free_directory.SOURCE_LABELS)
    assert set(c["by_free_basis"]) <= set(free_directory.FREE_BASIS_LABELS)


def test_directory_integrity_unique_valid_free():
    _, entries = free_directory._load()
    names, urls = set(), set()
    adult = re.compile(r"porn|hentai|erotic|nudify|undress|sexy|sinful|face[ _-]?swap|faceswap|deep[ _-]?fake|not-for-all-audiences|adult-content|nsfw-(image|ai|api)|nfsw", re.I)
    for e in entries:
        key = _norm(e["name"])
        assert key and key not in names, e["name"]
        names.add(key)
        assert e["url"].startswith("https://"), e["url"]
        assert e["url"] not in urls, e["url"]
        urls.add(e["url"])
        assert e["free_basis"] in free_directory.FREE_BASIS_LABELS
        assert e["source"] in free_directory.SOURCE_LABELS
        assert e["integration"] in ("external_free", "embedded_free")
        assert e["tier"] in ("B", "E")
        if e["tier"] == "B":
            assert e["runs_inside"] and e["embed_url"].endswith(".hf.space")
        else:
            assert not e["runs_inside"] and not e["embed_url"]
        assert e["equivalent"].startswith("/")
        assert not adult.search(e["name"] + " " + e["url"] + " " + e.get("keywords", ""))
        assert "paid" not in e["free_basis"]


def test_directory_search_filter_pagination_fast():
    t0 = time.time()
    res = free_directory.search(q="image", page=1, page_size=24)
    assert res["total"] > 100 and len(res["tools"]) == 24
    assert all("image" in (t["name"] + t["category"] + t["keywords"]).lower()
               or t["category"] == "image" for t in res["tools"][:5])
    cat = free_directory.search(category="voice_audio", page=2, page_size=10)
    assert cat["total"] > 100
    assert all(t["category"] == "voice_audio" for t in cat["tools"])
    basis = free_directory.search(free_basis="open_source", page_size=5)
    assert basis["total"] > 100
    assert all(t["free_basis"] == "open_source" for t in basis["tools"])
    assert free_directory.search(q="zzzznopeqqqq")["total"] == 0
    assert time.time() - t0 < 5


def test_directory_recommend_for_brain_gody_search():
    recs = free_directory.recommend("remove background from image", limit=5)
    assert recs and all(r["integration"] in ("external_free", "embedded_free") for r in recs)
    assert recs[0]["runs_inside"]  # inside-first preference
    assert all(r["equivalent"].startswith("/") for r in recs)
    assert free_directory.recommend("") == []


def test_web_count_constant_matches_data():
    ts = (ROOT / "apps/web/lib/toolCatalog.ts").read_text()
    directory = int(re.search(r"DIRECTORY_FREE_TOOLS = (\d+)", ts).group(1))
    in_app = int(re.search(r"IN_APP_CATALOG_TOOLS = (\d+)", ts).group(1))
    assert directory == free_directory.counts()["directory_total"]
    # in-app = 401 catalog + 8 Real Tools + 18 Mirrorforge + 1 Starquest Nexus
    assert in_app == free_ai_sweep.catalog()["count"] + 27 == 428
    embedded = int(re.search(r"EMBEDDED_VERIFIED_TOOLS = (\d+)", ts).group(1))
    assert embedded == free_directory.counts()["embedded_verified"]
    # public surfaces carry the same grand total, no stale 401-only claim
    grand = f"{directory + in_app:,}"
    for rel in ("apps/web/app/features/page.tsx", "apps/web/app/faq/page.tsx"):
        assert grand in (ROOT / rel).read_text(), rel
    # Manifest carries the full universe total (200,153 base planets).
    assert "200,153" in (ROOT / "apps/web/public/manifest.webmanifest").read_text()
