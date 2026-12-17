"""Built-in creator tools — pure functions, no model, no network, $0.

Calculators, converters and reference data for creators. The
reference data (story beats, music theory, video format specs, color
harmony rules) is original wording of public-domain knowledge —
standard creative practice, not copied proprietary content.
"""

from __future__ import annotations

import colorsys
import math

# ------------------------------------------------------------------ video
#: Reference bitrates (Mbps) for H.264 delivery at 30fps, medium motion.
#: Rule of thumb, not a codec guarantee — actual encoders vary.
REFERENCE_BITRATES_Mbps = {
    "480p": 2.5, "720p": 5.0, "1080p": 10.0, "1440p": 16.0, "4k": 35.0, "8k": 80.0,
}
RESOLUTIONS = {
    "480p": (854, 480), "720p": (1280, 720), "1080p": (1920, 1080),
    "1440p": (2560, 1440), "4k": (3840, 2160), "8k": (7680, 4320),
}
MOTION_FACTORS = {"low": 0.7, "medium": 1.0, "high": 1.4}


def video_bitrate_estimator(resolution: str = "1080p", fps: int = 30,
                            duration_seconds: float = 60.0,
                            motion: str = "medium") -> dict:
    """Estimate delivery bitrate + file size for a video."""
    if resolution not in REFERENCE_BITRATES_Mbps:
        raise ValueError(f"resolution must be one of {sorted(REFERENCE_BITRATES_Mbps)}")
    if fps <= 0 or duration_seconds <= 0:
        raise ValueError("fps and duration_seconds must be positive")
    factor = MOTION_FACTORS.get(motion, 1.0)
    bitrate = REFERENCE_BITRATES_Mbps[resolution] * (fps / 30.0) * factor
    size_mb = bitrate * duration_seconds / 8.0
    w, h = RESOLUTIONS[resolution]
    return {
        "resolution": resolution, "width": w, "height": h, "fps": fps,
        "motion": motion, "bitrate_mbps": round(bitrate, 2),
        "duration_seconds": duration_seconds,
        "estimated_size_mb": round(size_mb, 1),
        "estimated_size_gb": round(size_mb / 1024, 2),
        "note": "H.264 delivery estimate at medium quality. Raw/production codecs are much larger.",
    }


def image_print_size(width_px: int, height_px: int, dpi: int = 300) -> dict:
    """Print size of an image at a given DPI."""
    if width_px <= 0 or height_px <= 0 or dpi <= 0:
        raise ValueError("width_px, height_px and dpi must be positive")
    w_in, h_in = width_px / dpi, height_px / dpi
    return {
        "width_px": width_px, "height_px": height_px, "dpi": dpi,
        "width_in": round(w_in, 2), "height_in": round(h_in, 2),
        "width_cm": round(w_in * 2.54, 1), "height_cm": round(h_in * 2.54, 1),
        "aspect_ratio": f"{width_px / math.gcd(width_px, height_px):.0f}:{height_px / math.gcd(width_px, height_px):.0f}",
    }


def audio_file_size(duration_seconds: float, sample_rate_hz: int = 44100,
                    bit_depth: int = 16, channels: int = 2) -> dict:
    """Uncompressed (PCM/WAV) audio file size."""
    if duration_seconds <= 0 or sample_rate_hz <= 0 or bit_depth <= 0 or channels <= 0:
        raise ValueError("all inputs must be positive")
    bytes_total = duration_seconds * sample_rate_hz * (bit_depth / 8) * channels
    return {
        "duration_seconds": duration_seconds, "sample_rate_hz": sample_rate_hz,
        "bit_depth": bit_depth, "channels": channels,
        "bytes": int(bytes_total), "size_mb": round(bytes_total / 1_000_000, 2),
        "bitrate_kbps": round(sample_rate_hz * bit_depth * channels / 1000, 1),
        "note": "Uncompressed PCM. MP3/AAC at 128–320 kbps is roughly 10–20x smaller.",
    }


# -------------------------------------------------------------- converters
LENGTH_TO_M = {"mm": 0.001, "cm": 0.01, "m": 1.0, "km": 1000.0,
               "in": 0.0254, "ft": 0.3048, "yd": 0.9144, "mi": 1609.344}
WEIGHT_TO_KG = {"g": 0.001, "kg": 1.0, "oz": 0.028349523125, "lb": 0.45359237}
TIME_TO_S = {"ms": 0.001, "s": 1.0, "min": 60.0, "h": 3600.0, "d": 86400.0}


def convert_units(value: float, from_unit: str, to_unit: str, kind: str) -> dict:
    """Convert between units of the same kind (length | weight | time)."""
    tables = {"length": LENGTH_TO_M, "weight": WEIGHT_TO_KG, "time": TIME_TO_S}
    table = tables.get(kind)
    if table is None:
        raise ValueError(f"kind must be one of {sorted(tables)}")
    if from_unit not in table or to_unit not in table:
        raise ValueError(f"units for {kind} must be among {sorted(table)}")
    result = value * table[from_unit] / table[to_unit]
    return {"kind": kind, "from": from_unit, "to": to_unit, "value": value,
            "result": round(result, 6)}


def seconds_to_timecode(seconds: float, fps: int = 30) -> dict:
    """Seconds -> HH:MM:SS:FF timecode."""
    if seconds < 0 or fps <= 0:
        raise ValueError("seconds must be >= 0 and fps positive")
    total_frames = int(round(seconds * fps))
    frames = total_frames % fps
    total_s = total_frames // fps
    h, rem = divmod(total_s, 3600)
    m, s = divmod(rem, 60)
    return {"seconds": seconds, "fps": fps, "timecode": f"{h:02d}:{m:02d}:{s:02d}:{frames:02d}",
            "total_frames": total_frames}


def timecode_to_seconds(timecode: str, fps: int = 30) -> dict:
    """HH:MM:SS:FF timecode -> seconds."""
    parts = timecode.strip().split(":")
    if len(parts) != 4 or not all(p.isdigit() for p in parts):
        raise ValueError("timecode must be HH:MM:SS:FF")
    h, m, s, f = (int(p) for p in parts)
    if f >= fps:
        raise ValueError(f"frame {f} is out of range for {fps} fps")
    total = h * 3600 + m * 60 + s + f / fps
    return {"timecode": timecode, "fps": fps, "seconds": round(total, 4),
            "total_frames": int(round(total * fps))}


# ------------------------------------------------------------------- color
def _hex_to_hsl(hex_color: str) -> tuple[float, float, float]:
    h = hex_color.strip().lstrip("#")
    if len(h) != 6 or any(c not in "0123456789abcdefABCDEF" for c in h):
        raise ValueError("hex_color must be like '#7c3aed'")
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    return colorsys.rgb_to_hls(r, g, b)


def _hsl_to_hex(h: float, s: float, l: float) -> str:
    r, g, b = colorsys.hls_to_rgb(h % 1.0, max(0.0, min(1.0, l)), max(0.0, min(1.0, s)))
    return "#{:02x}{:02x}{:02x}".format(int(r * 255), int(g * 255), int(b * 255))


def color_harmony(hex_color: str) -> dict:
    """Color harmony palettes from one base color (HSL hue rotation)."""
    h, l, s = _hex_to_hsl(hex_color)
    def shift(deg: float) -> str:
        return _hsl_to_hex(h + deg / 360.0, s, l)
    return {
        "base": hex_color.lower(),
        "complementary": [hex_color.lower(), shift(180)],
        "analogous": [shift(-30), hex_color.lower(), shift(30)],
        "triadic": [hex_color.lower(), shift(120), shift(240)],
        "split_complementary": [hex_color.lower(), shift(150), shift(210)],
        "monochromatic": [_hsl_to_hex(h, s, max(0.1, l - 0.25)),
                          hex_color.lower(),
                          _hsl_to_hex(h, s, min(0.9, l + 0.25))],
        "rules": [
            "Complementary: opposite hues — high contrast, use one as the accent.",
            "Analogous: neighbours on the wheel — calm, cohesive, low contrast.",
            "Triadic: three hues 120° apart — balanced and vibrant.",
            "Split-complementary: a hue plus the two beside its opposite — contrast without clashing.",
            "Monochromatic: one hue, varied lightness — safe and unified.",
        ],
    }


# ------------------------------------------------------- reference: story
STORY_BEATS = {
    "three_act": [
        {"beat": "Setup", "act": 1, "note": "Introduce the world, the hero and what they want — and what is missing from their life."},
        {"beat": "Inciting incident", "act": 1, "note": "Something breaks the routine and forces the hero to act."},
        {"beat": "First turning point", "act": 1, "note": "The hero commits to the journey; there is no easy way back."},
        {"beat": "Rising action", "act": 2, "note": "Obstacles escalate; the hero tries, fails, and learns — each attempt costs more."},
        {"beat": "Midpoint", "act": 2, "note": "A win or a reversal that raises the stakes and reframes the goal."},
        {"beat": "Low point", "act": 2, "note": "The hero loses something that matters and must choose who they are."},
        {"beat": "Climax", "act": 3, "note": "The hero faces the core conflict with everything they have learned."},
        {"beat": "Resolution", "act": 3, "note": "The new normal — show how the world and the hero have changed."},
    ],
    "heros_journey": [
        {"beat": "Ordinary world", "note": "Life before the adventure."},
        {"beat": "Call to adventure", "note": "The invitation — or the problem — arrives."},
        {"beat": "Refusal", "note": "Doubt, fear, or a reason to stay."},
        {"beat": "Meeting the mentor", "note": "Guidance, a gift, or a push."},
        {"beat": "Crossing the threshold", "note": "Into the unknown, for real."},
        {"beat": "Tests, allies, enemies", "note": "The new world pushes back; allies are found."},
        {"beat": "Approach and ordeal", "note": "The hardest trial — the hero nearly breaks."},
        {"beat": "Reward", "note": "What the ordeal earns."},
        {"beat": "The road back", "note": "The return, with the reward in hand."},
        {"beat": "Resurrection", "note": "One last test proves the change is real."},
        {"beat": "Return with the elixir", "note": "Home again, carrying something for everyone."},
    ],
}

# ------------------------------------------------------- reference: music
NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
SCALE_INTERVALS = {
    "major": [0, 2, 4, 5, 7, 9, 11],
    "natural_minor": [0, 2, 3, 5, 7, 8, 10],
    "major_pentatonic": [0, 2, 4, 7, 9],
    "minor_pentatonic": [0, 3, 5, 7, 10],
    "blues": [0, 3, 5, 6, 7, 10],
    "dorian": [0, 2, 3, 5, 7, 9, 10],
}
CHORD_FORMULAS = {
    "major": [0, 4, 7], "minor": [0, 3, 7], "diminished": [0, 3, 6],
    "augmented": [0, 4, 8], "major7": [0, 4, 7, 11], "minor7": [0, 3, 7, 10],
    "dominant7": [0, 4, 7, 10], "sus4": [0, 5, 7],
}
CIRCLE_OF_FIFTHS = ["C", "G", "D", "A", "E", "B", "F#", "C#", "Ab", "Eb", "Bb", "F"]


def music_scale(root: str, scale: str = "major") -> dict:
    """Notes of a scale from a root note (equal temperament, sharps)."""
    root = root.strip()
    if root not in NOTES:
        raise ValueError(f"root must be one of {NOTES}")
    intervals = SCALE_INTERVALS.get(scale)
    if intervals is None:
        raise ValueError(f"scale must be one of {sorted(SCALE_INTERVALS)}")
    start = NOTES.index(root)
    notes = [NOTES[(start + i) % 12] for i in intervals]
    return {"root": root, "scale": scale, "notes": notes,
            "circle_of_fifths": CIRCLE_OF_FIFTHS,
            "note": "Equal-tempered tuning. Chords: major = root+major 3rd+5th; minor = root+minor 3rd+5th."}


def music_chord(root: str, chord: str = "major") -> dict:
    """Notes of a chord from a root note."""
    root = root.strip()
    if root not in NOTES:
        raise ValueError(f"root must be one of {NOTES}")
    formula = CHORD_FORMULAS.get(chord)
    if formula is None:
        raise ValueError(f"chord must be one of {sorted(CHORD_FORMULAS)}")
    start = NOTES.index(root)
    return {"root": root, "chord": chord,
            "notes": [NOTES[(start + i) % 12] for i in formula]}


# ------------------------------------------------- reference: video specs
VIDEO_FORMATS = [
    {"name": "Vertical short (9:16)", "width": 1080, "height": 1920,
     "use": "Shorts, Reels, TikTok", "note": "Keep key action in the centre 1080x1080 safe area."},
    {"name": "HD landscape (16:9)", "width": 1920, "height": 1080,
     "use": "YouTube, web players", "note": "The default for desktop viewing."},
    {"name": "4K UHD (16:9)", "width": 3840, "height": 2160,
     "use": "Cinema, premium streaming", "note": "4x the pixels of 1080p; edit with proxies on slower machines."},
    {"name": "Square (1:1)", "width": 1080, "height": 1080,
     "use": "Feeds, ads", "note": "Works everywhere a feed crops to a square."},
    {"name": "CinemaScope (2.39:1)", "width": 1920, "height": 804,
     "use": "Filmic widescreen", "note": "Letterboxed 16:9 — add black bars or crop."},
    {"name": "Thumbnail (16:9)", "width": 1280, "height": 720,
     "use": "Video thumbnails", "note": "Minimum recommended size for crisp thumbnails."},
]

FRAME_RATES = [
    {"fps": 24, "use": "Filmic look — movies and drama."},
    {"fps": 25, "use": "PAL broadcast regions (Europe)."},
    {"fps": 30, "use": "General online video, talking heads."},
    {"fps": 60, "use": "Smooth motion, sports, gaming."},
    {"fps": 120, "use": "Slow motion (played back at 24/30fps)."},
]


def reference_data() -> dict:
    """All reference tables in one payload for the tools page."""
    return {
        "story_beats": STORY_BEATS,
        "music": {"scales": sorted(SCALE_INTERVALS), "chords": sorted(CHORD_FORMULAS),
                  "circle_of_fifths": CIRCLE_OF_FIFTHS},
        "video_formats": VIDEO_FORMATS,
        "frame_rates": FRAME_RATES,
        "reference_bitrates_mbps": REFERENCE_BITRATES_Mbps,
        "resolutions": {k: {"width": w, "height": h} for k, (w, h) in RESOLUTIONS.items()},
    }
