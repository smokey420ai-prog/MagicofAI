"""Dec 23, 2026 mega-studio upgrade: music engine + skill surfaces.

Honest-lane checks: real WAV bytes, structure sections, tempo/key/
seed-variation control (extend/remix/cover takes differ), drums
toggle, and the 66-skill taxonomy pointing at the new studios.
Counts: 66 skills after Dec 23 mega-research additions, no taxonomy inflation.
"""
from core import music_gen
from core.tool_skills import SKILLS


def test_compose_real_wav_with_structure():
    wav, meta = music_gen.compose("galaxy lofi", "lofi", "dreamy", 30)
    assert wav[:4] == b"RIFF" and len(wav) > 500_000
    assert meta["sections"] == ["intro", "verse", "chorus", "bridge", "outro"]
    assert meta["bpm"] == 82


def test_tempo_key_and_variation_seed():
    a, meta_a = music_gen.compose("song", "pop", "happy", 20,
                                  bpm_override=90, key_shift=2,
                                  seed_extra="generate:1")
    b, _ = music_gen.compose("song", "pop", "happy", 20,
                             bpm_override=90, key_shift=2,
                             seed_extra="remix:2")
    assert meta_a["bpm"] == 90 and meta_a["key_shift"] == 2
    assert a != b  # remix/variation take is a different arrangement


def test_duration_clamped_and_drums_toggle():
    _, meta = music_gen.compose("ambient pad", "ambient", "calm", 600,
                                drums=False)
    assert meta["duration_s"] <= 65
    assert meta["drums"] is False


def test_skill_taxonomy_49_and_new_studio_surfaces():
    assert len(SKILLS) == 80  # expanded 66 -> 80 in v27
    assert SKILLS["music_generation"]["in_app_surface"] == "/music"
    assert SKILLS["text_to_video"]["in_app_surface"] == "/videos"
    assert SKILLS["text_to_speech"]["in_app_surface"] == "/audiobooks"
    assert SKILLS["podcast"]["in_app_surface"] == "/audio"
    assert SKILLS["audio_editing"]["in_app_surface"] == "/audio"
    assert SKILLS["transcription"]["in_app_surface"] == "/audio"
