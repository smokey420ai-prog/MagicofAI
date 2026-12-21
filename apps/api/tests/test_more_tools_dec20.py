"""Dec 20 late: more free AI/data + non-AI tools, brain-routed.
Mocked network, no spending, no keys."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(os.path.dirname(__file__),
                                "..", "..", "..", "packages", "db"))

from core import brain_runtime as br  # noqa: E402
from core import creator_tools as ct  # noqa: E402
from core import free_tools as ft  # noqa: E402

NEW_KEYLESS = {
    "datamuse_words", "gutendex_books", "poetrydb_poems", "europe_pmc",
    "clinical_trials", "nws_weather", "census_geocoder", "itunes_search",
    "anilist_search", "crates_search", "rubygems_search",
    "packagist_search", "maven_search", "nuget_search",
    "dockerhub_search", "gitlab_projects", "github_repos",
    "orcid_search", "ror_orgs", "datacite_search", "doaj_search",
    "inaturalist_taxa", "wikimedia_commons", "conceptnet_lookup",
    "dbpedia_lookup", "open_trivia", "mathjs_eval", "dicebear_avatar",
    "picsum_photos", "chesscom_player", "lichess_player",
}


def test_new_tools_catalogued_keyless_with_adapters():
    cat = {t["id"]: t for t in ft.catalog()}
    assert NEW_KEYLESS <= set(cat)
    for tid in NEW_KEYLESS:
        assert cat[tid]["access"] == "keyless", tid
        assert cat[tid]["configured"] and cat[tid]["routed"], tid
        assert tid in ft._IMPL, tid
    # every routed tool in the whole catalog has an adapter
    for t in cat.values():
        if t["routed"]:
            assert t["id"] in ft._IMPL, t["id"]


class FakeResp:
    status_code = 200

    def __init__(self, payload):
        self._payload = payload
        self.text = str(payload)

    def json(self):
        return self._payload


def test_adapters_parse_mocked_payloads(monkeypatch):
    payloads = {
        "api.datamuse.com": [{"word": "magic", "score": 10}],
        "gutendex.com": {"results": [{"id": 1, "title": "Alice",
                                      "authors": [{"name": "Carroll"}],
                                      "formats": {}}]},
        "europepmc": {"hitCount": 1, "resultList": {"result": [
            {"title": "Paper", "doi": "10.1/x"}]}},
        "clinicaltrials.gov": {"studies": [{"protocolSection": {
            "identificationModule": {"nctId": "NCT1",
                                     "briefTitle": "Study"},
            "statusModule": {"overallStatus": "RECRUITING"}}}]},
        "itunes.apple.com": {"results": [{"trackName": "Song"}]},
        "crates.io": {"crates": [{"name": "serde"}]},
        "api.github.com": {"total_count": 1, "items": [
            {"full_name": "a/b", "stargazers_count": 5,
             "license": {"spdx_id": "MIT"}}]},
        "opentdb.com": {"results": [{"question": "2+2?",
                                     "correct_answer": "4"}]},
    }

    def fake_get(url, params=None):
        for host, payload in payloads.items():
            if host in url:
                return FakeResp(payload)
        raise AssertionError(url)

    monkeypatch.setattr(ft, "_get", fake_get)
    assert ft.invoke("datamuse_words", {"word": "magic"})["result"]["words"]
    assert ft.invoke("gutendex_books", {"query": "alice"})["result"]["books"]
    assert ft.invoke("europe_pmc", {"query": "ai"})["result"]["papers"]
    assert ft.invoke("clinical_trials",
                     {"query": "x"})["result"]["studies"][0]["nct_id"]
    assert ft.invoke("itunes_search", {"query": "x"})["result"]["results"]
    assert ft.invoke("crates_search", {"query": "serde"})["result"]["crates"]
    repo = ft.invoke("github_repos", {"query": "ai"})["result"]
    assert repo["repositories"][0]["license"] == "MIT"
    assert ft.invoke("open_trivia", {})["result"]["questions"]


def test_local_and_guarded_tools():
    out = ft.invoke("dicebear_avatar", {"seed": "Gody"})
    assert out["configured"] and "dicebear" in out["result"]["svg_url"]
    try:
        ft.invoke("mathjs_eval", {"expression": "1;evil()"})
        raise AssertionError("should reject")
    except ValueError:
        pass
    # catalog-only still never routed
    try:
        ft.invoke("open_meteo", {})
        raise AssertionError("should reject")
    except ValueError:
        pass


def test_nonai_tools_local():
    assert ct.slugify_text("Magic of AI!")["slug"] == "magic-of-ai"
    assert ct.hashtag_builder("magic galaxy")["hashtags"][0] == "#Magic"
    assert ct.color_contrast("#fff", "#000")["contrast_ratio"] == 21.0
    assert ct.roman_numeral(2026)["roman"] == "MMXXVI"
    assert ct.loan_estimate(1000, 0, 10)["monthly_payment"] == 100
    assert "CorrectHorse9!" not in str(ct.password_strength("CorrectHorse9!"))
    assert ct.aspect_ratio_calculator(1920, 1080)["ratio"] == "16:9"
    assert ct.social_length_check("hi")["fits"]["x_post"]


def test_brain_routes_new_tools():
    for tid in ("slugify", "hashtags", "color_contrast", "loan_estimate",
                "username_ideas", "social_length"):
        assert tid in br.NONAI_TOOLS
    for tid in ("europe_pmc", "gutendex_books", "conceptnet_lookup"):
        assert tid in br.SEARCH_TOOLS
    src = br.skill_sources()
    assert "slugify" in src["nonai_models_tools"]["creator_tools"]
    assert "datamuse_words" in src["nonai_models_tools"]["free_data_tools"]


def test_audit_gap_fixes(monkeypatch):
    from core import free_ai_sweep as sweep
    from core import free_models as fm
    from core import free_providers as fp
    ids = {e["id"] for e in sweep.catalog()["entries"]}
    assert {"siliconflow", "zai", "gonka", "agnes", "requesty",
            "aihubmix"} <= ids
    assert "XingChenAGI/Xing4.0-29B" not in fm.alternates(
        "siliconflow", "Qwen/Qwen3-8B")
    monkeypatch.setattr(fp, "_key", lambda n: "k" if n == "RESEND_API_KEY" else "")
    assert fp.resend_configured() is True
    assert fp.resend_delivery_configured() is False  # no RESEND_FROM
    assert "fetch" in br.CAPABILITIES
