"""Brain key health unit tests (Dec 19, 2026)."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "packages", "db"))

from core.key_health import BRAIN_KEYS, _sanitize, classify  # noqa: E402


def test_registry_covers_brain_keys():
    for provider in ("google_ai", "openrouter", "cloudflare_workers_ai", "cohere",
                     "tavily", "jina", "serper", "elevenlabs", "assemblyai",
                     "ai_horde", "pollinations", "huggingface", "unsplash",
                     "jamendo", "openweather", "coingecko", "alphavantage",
                     "newsapi", "voyage", "brevo", "neon", "stripe",
                         "siliconflow", "exa", "firecrawl", "deepgram",
                         "cartesia", "resend"):
        assert provider in BRAIN_KEYS, provider
    assert len(BRAIN_KEYS) == 36  # +8 Round 2 slots (OVH keyless opt-in, no brain key)


def test_classify():
    assert classify(True, "200 OK") == ("healthy", "ok")
    assert classify(False, "HTTP 429 rate limit")[0] == "degraded"
    assert classify(False, "quota exhausted")[0] == "degraded"
    assert classify(False, "HTTP 401 invalid api key")[0] == "dead"
    assert classify(False, "No credential stored")[0] == "not_configured"


def test_sanitize_strips_key_shapes():
    out = _sanitize("Bearer abcdefghijklmnop1234 rk_live_abcdefghij")
    assert "abcdefghijklmnop1234" not in out
    assert "rk_live_abcdefghij" not in out


if __name__ == "__main__":
    test_registry_covers_brain_keys()
    test_classify()
    test_sanitize_strips_key_shapes()
    print("key health tests pass")
