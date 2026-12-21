from core import makers, new_year

def test_catalog_same_tier_as_christmas():
    assert makers.MAKERS["new_year_transition"]["feature"] == makers.MAKERS["holiday_greeting"]["feature"]

def test_card_and_clip_download_bytes():
    for option in new_year.OPTIONS:
        card, ct, *_ = new_year.render_bytes(option, "card", "Family", "Hi")
        assert ct == "image/png" and card[:4] == b"\x89PNG"
        clip, ct, *_ = new_year.render_bytes(option, "clip", "Family", "Hi")
        assert ct == "image/gif" and clip[:3] == b"GIF"

def test_likeness_consent_required():
    try:
        new_year.render_bytes(photo_bytes=b"not-an-image")
        assert False
    except new_year.ConsentError:
        pass
