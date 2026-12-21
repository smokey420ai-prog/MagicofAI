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


# ------------------------------------------- Dec 20 late non-AI tools
import datetime as _dt
import re as _re
import unicodedata as _ud


def slugify_text(text: str) -> dict:
    """URL-safe slug from any title (deterministic, local)."""
    norm = _ud.normalize("NFKD", str(text)).encode("ascii", "ignore")
    slug = _re.sub(r"[^a-z0-9]+", "-", norm.decode().lower()).strip("-")
    return {"slug": slug[:120] or "untitled"}


def hashtag_builder(text: str, limit: int = 12) -> dict:
    """Hashtags from keywords in a caption/title (local rules)."""
    words = _re.findall(r"[A-Za-z][A-Za-z0-9]{2,}", str(text))
    seen, tags = set(), []
    for w in words:
        tag = "#" + w[0].upper() + w[1:]
        if tag.lower() not in seen:
            seen.add(tag.lower()); tags.append(tag)
        if len(tags) >= max(1, min(30, int(limit))):
            break
    return {"hashtags": tags, "joined": " ".join(tags)}


def reading_time(text: str, words_per_minute: int = 200) -> dict:
    words = len(_re.findall(r"\S+", str(text)))
    wpm = max(50, min(600, int(words_per_minute)))
    minutes = words / wpm
    return {"words": words, "words_per_minute": wpm,
            "minutes": round(minutes, 2),
            "display": f"{max(1, round(minutes))} min read" if words else "0 min"}


def text_case(text: str) -> dict:
    t = str(text)[:2000]
    return {"upper": t.upper(), "lower": t.lower(),
            "title": t.title(), "sentence": t.capitalize(),
            "slug": slugify_text(t)["slug"]}


def password_strength(password: str) -> dict:
    """Strength estimate only — the password is never echoed/stored."""
    pw = str(password)
    classes = sum(bool(_re.search(p, pw)) for p in
                  (r"[a-z]", r"[A-Z]", r"\d", r"[^A-Za-z0-9]"))
    score = min(4, (len(pw) >= 8) + (len(pw) >= 12)
                + (classes >= 3) + (len(pw) >= 16 and classes == 4))
    return {"length": len(pw), "character_classes": classes,
            "score_0_4": int(score),
            "label": ["very weak", "weak", "fair", "strong",
                      "very strong"][int(score)],
            "note": "Estimate only; use a password manager + unique "
                    "passwords. Nothing was stored."}


def aspect_ratio_calculator(width: float, height: float,
                            target_width: float = 0) -> dict:
    if width <= 0 or height <= 0:
        raise ValueError("width and height must be positive")
    g = math.gcd(int(width), int(height)) if float(width).is_integer() \
        and float(height).is_integer() else 1
    out = {"width": width, "height": height,
           "ratio": f"{width / g:g}:{height / g:g}",
           "decimal": round(width / height, 4),
           "orientation": "landscape" if width > height else
           "portrait" if height > width else "square"}
    if target_width > 0:
        out["target_width"] = target_width
        out["target_height"] = round(target_width * height / width, 2)
    return out


def percentage_calculator(value: float, percent: float) -> dict:
    return {"value": value, "percent": percent,
            "percent_of_value": round(value * percent / 100, 4),
            "value_plus_percent": round(value * (1 + percent / 100), 4),
            "value_minus_percent": round(value * (1 - percent / 100), 4)}


def loan_estimate(principal: float, annual_rate_percent: float,
                  months: int) -> dict:
    """Fixed-rate amortized payment estimate (not financial advice)."""
    if principal <= 0 or months <= 0 or annual_rate_percent < 0:
        raise ValueError("principal/months positive, rate >= 0")
    r = annual_rate_percent / 100 / 12
    pay = principal / months if r == 0 else \
        principal * r / (1 - (1 + r) ** -months)
    return {"principal": principal, "annual_rate_percent": annual_rate_percent,
            "months": int(months), "monthly_payment": round(pay, 2),
            "total_paid": round(pay * months, 2),
            "total_interest": round(pay * months - principal, 2),
            "note": "Estimate only, not financial advice."}


def bmi_estimate(weight_kg: float, height_cm: float) -> dict:
    if weight_kg <= 0 or height_cm <= 0:
        raise ValueError("weight and height must be positive")
    bmi = weight_kg / (height_cm / 100) ** 2
    label = ("underweight" if bmi < 18.5 else "healthy range"
             if bmi < 25 else "overweight" if bmi < 30 else "obese range")
    return {"bmi": round(bmi, 1), "category": label,
            "note": "Screening estimate only, not medical advice."}


def _rgb(hex_color: str):
    h = str(hex_color).strip().lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    if len(h) != 6 or any(c not in "0123456789abcdefABCDEF" for c in h):
        raise ValueError("hex colors must be like '#7c3aed'")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def color_contrast(foreground: str, background: str) -> dict:
    """WCAG 2.x contrast ratio + AA/AAA pass flags."""
    def lum(rgb):
        vals = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
                for c in rgb]
        return 0.2126 * vals[0] + 0.7152 * vals[1] + 0.0722 * vals[2]
    l1, l2 = sorted((lum(_rgb(foreground)), lum(_rgb(background))),
                    reverse=True)
    ratio = (l1 + 0.05) / (l2 + 0.05)
    return {"foreground": foreground, "background": background,
            "contrast_ratio": round(ratio, 2),
            "aa_normal_text": ratio >= 4.5, "aa_large_text": ratio >= 3,
            "aaa_normal_text": ratio >= 7}


def gradient_css(start_hex: str, end_hex: str, angle_degrees: int = 135) -> dict:
    _rgb(start_hex); _rgb(end_hex)
    angle = int(angle_degrees) % 360
    css = (f"background: linear-gradient({angle}deg, "
           f"{start_hex.lower()}, {end_hex.lower()});")
    return {"css": css, "angle_degrees": angle}


def timestamp_convert(unix_seconds: float) -> dict:
    ts = float(unix_seconds)
    if not -62135596800 <= ts <= 253402300799:
        raise ValueError("timestamp out of supported range")
    dt = _dt.datetime.fromtimestamp(ts, tz=_dt.timezone.utc)
    return {"unix_seconds": ts, "utc_iso": dt.isoformat(),
            "utc_display": dt.strftime("%Y-%m-%d %H:%M:%S UTC")}


_ROMAN = [(1000, "M"), (900, "CM"), (500, "D"), (400, "CD"),
          (100, "C"), (90, "XC"), (50, "L"), (40, "XL"),
          (10, "X"), (9, "IX"), (5, "V"), (4, "IV"), (1, "I")]


def roman_numeral(number: int) -> dict:
    n = int(number)
    if not 1 <= n <= 3999:
        raise ValueError("number must be 1..3999")
    out, rest = "", n
    for value, glyph in _ROMAN:
        while rest >= value:
            out += glyph; rest -= value
    return {"number": n, "roman": out}


def social_length_check(text: str) -> dict:
    n = len(str(text))
    limits = {"x_post": 280, "instagram_caption": 2200,
              "tiktok_caption": 2200, "youtube_title": 100,
              "youtube_description": 5000, "linkedin_post": 3000}
    return {"characters": n,
            "fits": {k: n <= v for k, v in limits.items()},
            "limits": limits,
            "note": "Platform limits change; verify before posting."}


def username_ideas(seed: str, limit: int = 10) -> dict:
    base = slugify_text(seed)["slug"].replace("-", "")
    if not base:
        raise ValueError("seed needs letters or numbers")
    suffixes = ["", "ai", "creates", "studio", "magic", "official",
                "daily", "lab", "world", "hq"]
    ideas = [(base + s)[:30] for s in suffixes]
    return {"ideas": ideas[:max(1, min(10, int(limit)))],
            "note": "Availability not checked; verify on each platform."}
