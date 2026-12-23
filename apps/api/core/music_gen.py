"""Real AI music generation — procedural composition engine
(Dec 20, 2026 owner direction: activate Music Studio live).

Prompt/genre/mood -> a real generated track: chord progression,
melody, bass and drums synthesized to WAV in-app (free, cloud, no
keys, no spending). Honest labels: this is procedural composition,
not a neural audio model; Jamendo stock stays separate with its CC
licensing note (commercial licensing pending); OpenRouter Lyria is
NOT free and is never routed. Lyrics are stored as text; optional
spoken-lyrics TTS is labelled spoken, never claimed as singing.
"""
from __future__ import annotations

import hashlib
import io
import math
import random
import struct
import wave

SAMPLE_RATE = 22050

GENRES = {
    "lofi": {"bpm": 82, "scale": [0, 2, 3, 5, 7, 8, 10], "prog": [0, 5, 3, 6],
             "wave": "soft", "drums": True},
    "pop": {"bpm": 112, "scale": [0, 2, 4, 5, 7, 9, 11], "prog": [0, 4, 5, 3],
            "wave": "bright", "drums": True},
    "ambient": {"bpm": 64, "scale": [0, 2, 4, 7, 9], "prog": [0, 3, 4, 1],
                "wave": "pad", "drums": False},
    "electronic": {"bpm": 124, "scale": [0, 2, 3, 5, 7, 8, 10], "prog": [0, 0, 5, 6],
                   "wave": "bright", "drums": True},
    "cinematic": {"bpm": 76, "scale": [0, 2, 3, 5, 7, 8, 11], "prog": [0, 5, 2, 6],
                  "wave": "pad", "drums": True},
    "jazz": {"bpm": 96, "scale": [0, 2, 3, 5, 7, 9, 10], "prog": [1, 4, 0, 5],
             "wave": "soft", "drums": True},
    "rock": {"bpm": 128, "scale": [0, 2, 3, 5, 7, 8, 10], "prog": [0, 6, 5, 6],
             "wave": "bright", "drums": True},
    "classical": {"bpm": 72, "scale": [0, 2, 4, 5, 7, 9, 11], "prog": [0, 3, 4, 0],
                  "wave": "pad", "drums": False},
}
MOODS = {"happy": 4, "calm": 0, "sad": -3, "epic": 2, "dreamy": 1,
         "energetic": 5, "dark": -5, "romantic": 3}


def _freq(root_midi: int, semitone: int) -> float:
    return 440.0 * 2 ** ((root_midi + semitone - 69) / 12)


def _tone(buf: list[float], start: int, freq: float, dur: float,
          amp: float, kind: str) -> None:
    n = int(dur * SAMPLE_RATE)
    attack = int(0.01 * SAMPLE_RATE)
    for i in range(n):
        idx = start + i
        if idx >= len(buf):
            break
        t = i / SAMPLE_RATE
        env = min(1.0, i / attack) * math.exp(-2.2 * t / dur) if kind != "pad" \
            else min(1.0, i / (0.3 * SAMPLE_RATE)) * min(1.0, (n - i) / (0.3 * SAMPLE_RATE))
        phase = 2 * math.pi * freq * t
        if kind == "bright":
            v = math.sin(phase) + 0.35 * math.sin(2 * phase) + 0.12 * math.sin(3 * phase)
        elif kind == "pad":
            v = math.sin(phase) + 0.4 * math.sin(phase * 1.005) + 0.2 * math.sin(2 * phase)
        else:  # soft
            v = math.sin(phase) + 0.18 * math.sin(2 * phase)
        buf[idx] += amp * env * v


def _drum(buf: list[float], start: int, kind: str, rng: random.Random) -> None:
    if kind == "kick":
        n = int(0.16 * SAMPLE_RATE)
        for i in range(n):
            idx = start + i
            if idx >= len(buf):
                break
            t = i / SAMPLE_RATE
            f = 120 * math.exp(-18 * t) + 42
            buf[idx] += 0.7 * math.exp(-14 * t) * math.sin(2 * math.pi * f * t)
    else:  # hat / snare noise
        n = int((0.05 if kind == "hat" else 0.14) * SAMPLE_RATE)
        prev = 0.0
        for i in range(n):
            idx = start + i
            if idx >= len(buf):
                break
            noise = rng.uniform(-1, 1)
            hp = noise - prev
            prev = noise
            buf[idx] += (0.16 if kind == "hat" else 0.32) * math.exp(-30 * i / SAMPLE_RATE) * hp


def compose(prompt: str, genre: str = "lofi", mood: str = "dreamy",
            duration_s: int = 30, bpm_override: int | None = None,
            key_shift: int = 0, seed_extra: str = "",
            drums: bool | None = None) -> tuple[bytes, dict]:
    """Compose a real WAV track. Returns (wav_bytes, meta).

    Dec 23, 2026 studio upgrade: tempo/key control, seed variations
    (extend/remix/cover takes of your own track), drums toggle and
    song-structure energy (intro/verse/chorus/bridge/outro) so the
    Music Studio workflow matches modern song generators honestly —
    still procedural composition, never claimed as neural singing.
    """
    genre = genre if genre in GENRES else "lofi"
    cfg = GENRES[genre]
    duration_s = max(8, min(int(duration_s or 30), 60))
    seed = int(hashlib.sha256(
        f"{prompt}|{genre}|{mood}|{seed_extra}".encode()).hexdigest()[:12], 16)
    rng = random.Random(seed)
    root = 57 + MOODS.get((mood or "").lower(), 0) + max(-11, min(11, int(key_shift or 0)))
    bpm = max(50, min(180, int(bpm_override))) if bpm_override else cfg["bpm"]
    use_drums = cfg["drums"] if drums is None else bool(drums)
    beat = 60.0 / bpm
    bar = beat * 4
    bars = max(2, int(duration_s / bar))
    total = int(bars * bar * SAMPLE_RATE)
    buf = [0.0] * total
    scale = cfg["scale"]
    # Song structure: energy curve across sections so a track builds
    # like a song (intro -> verse -> chorus -> bridge -> outro).
    def section_energy(b: int) -> tuple[str, float]:
        frac = b / max(1, bars - 1) if bars > 1 else 0.5
        if frac < 0.12:
            return "intro", 0.55
        if frac < 0.42:
            return "verse", 0.8
        if frac < 0.68:
            return "chorus", 1.0
        if frac < 0.85:
            return "bridge", 0.7
        return "outro", 0.6

    sections: list[str] = []
    for b in range(bars):
        section, energy = section_energy(b)
        if section not in sections:
            sections.append(section)
        degree = cfg["prog"][b % len(cfg["prog"])]
        chord_root = scale[degree % len(scale)] + 12 * (degree // len(scale))
        bar_start = int(b * bar * SAMPLE_RATE)
        # Pad/chord: root, third-ish, fifth from scale.
        for step in (0, 2, 4):
            semi = chord_root + scale[(degree + step) % len(scale)] - scale[degree % len(scale)]
            _tone(buf, bar_start, _freq(root, semi), bar, 0.10 * energy, "pad")
        # Bass on beats 1 and 3.
        for beat_i in (0, 2):
            _tone(buf, bar_start + int(beat_i * beat * SAMPLE_RATE),
                  _freq(root - 12, chord_root), beat * 0.9, 0.30 * energy, "soft")
        # Melody: seeded walk on the scale, eighth notes.
        pos = degree + 7
        for eighth in range(8):
            if rng.random() < (0.38 - 0.28 * energy):
                continue
            pos = max(0, min(len(scale) * 2 - 1, pos + rng.choice([-2, -1, -1, 0, 1, 1, 2])))
            semi = scale[pos % len(scale)] + 12 * (pos // len(scale))
            _tone(buf, bar_start + int(eighth * beat / 2 * SAMPLE_RATE),
                  _freq(root + 12, semi), beat * 0.55, 0.20 * energy, cfg["wave"])
        if use_drums and energy > 0.6:
            for beat_i in range(4):
                at = bar_start + int(beat_i * beat * SAMPLE_RATE)
                _drum(buf, at, "kick" if beat_i in (0, 2) else "snare", rng)
                _drum(buf, at + int(beat / 2 * SAMPLE_RATE), "hat", rng)
    peak = max(0.001, max(abs(v) for v in buf))
    gain = 0.88 / peak
    frames = b"".join(struct.pack("<h", int(max(-1.0, min(1.0, v * gain)) * 32767))
                       for v in buf)
    out = io.BytesIO()
    with wave.open(out, "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(SAMPLE_RATE)
        wav.writeframes(frames)
    meta = {"genre": genre, "mood": mood, "bpm": bpm, "bars": bars,
            "duration_s": round(bars * bar, 1), "sample_rate": SAMPLE_RATE,
            "sections": sections, "key_shift": int(key_shift or 0),
            "drums": use_drums,
            "engine": "procedural composition (chords+melody+bass+drums synthesized in-app)",
            "honest_note": "Real generated audio via procedural composition — "
                           "not a neural music model and no singing. "
                           "Jamendo stock is separate (CC licensing; commercial "
                           "licensing pending). Lyria/OpenRouter music is not "
                           "free and is never routed."}
    return out.getvalue(), meta
