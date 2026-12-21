"""New Year Transition Maker for Magic of AI (live Dec 21, 2026).

Goodbye 2026 / Welcome 2027 greeting cards (PNG) and short transition
clips (animated GIF, MP4-ready frames). Free, cloud/local rendering with
Pillow only. Consent is required before an uploaded person's likeness
(photo) is used. Every finished result is a downloadable file.
"""
from __future__ import annotations

import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

OPTIONS = ("goodbye_2026", "welcome_2027")
TITLES = {"goodbye_2026": "Goodbye 2026", "welcome_2027": "Welcome 2027"}
SUBTITLES = {
    "goodbye_2026": "Thank you for the memories",
    "welcome_2027": "A new year of magic begins",
}
FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"


class ConsentError(ValueError):
    pass


def _check(option: str, photo_path: str | None, likeness_consent: bool) -> None:
    if option not in OPTIONS:
        raise ValueError(f"option must be one of {OPTIONS}")
    if photo_path and not likeness_consent:
        raise ConsentError(
            "Consent required: confirm you have permission to use this "
            "person's likeness before generating.")


def _galaxy(w: int, h: int, seed: int, t: float = 0.0) -> Image.Image:
    rng = random.Random(seed)
    img = Image.new("RGB", (w, h), (5, 6, 26))
    px = img.load()
    for y in range(h):
        for x in range(0, w, 4):
            glow = max(0.0, 1 - math.hypot(x - w * .72, y - h * .3) / (w * .75))
            c = (int(5 + 38 * glow), int(6 + 18 * glow), int(26 + 70 * glow))
            for dx in range(4):
                if x + dx < w:
                    px[x + dx, y] = c
    d = ImageDraw.Draw(img, "RGBA")
    for _ in range(420):
        x, y = rng.uniform(0, w), rng.uniform(0, h)
        tw = .55 + .45 * math.sin(t * 6.28 + rng.uniform(0, 6.28))
        r = rng.choice([1, 1, 1, 2])
        a = int(255 * tw * rng.uniform(.4, 1))
        d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255, a))
    # fireworks bursts
    for i in range(5):
        cx = w * (.15 + .18 * i) + 30 * math.sin(t * 3 + i)
        cy = h * (.22 + .09 * (i % 3))
        col = [(255, 205, 80), (120, 220, 255), (255, 130, 200),
               (160, 255, 180), (255, 160, 90)][i]
        rad = (46 + 26 * math.sin(t * 6.28 + i * 1.3)) * w / 1080
        for k in range(26):
            ang = k / 26 * 6.283
            d.line([cx, cy, cx + rad * math.cos(ang), cy + rad * math.sin(ang)],
                   fill=col + (200,), width=max(2, w // 540))
        d.ellipse([cx - 5, cy - 5, cx + 5, cy + 5], fill=col + (255,))
    return img.filter(ImageFilter.GaussianBlur(.4))


def _text(d, xy, s, size, fill, bold=True, anchor="mm"):
    d.text(xy, s, font=ImageFont.truetype(FONT_BOLD if bold else FONT, size),
           fill=fill, anchor=anchor, stroke_width=max(1, size // 28),
           stroke_fill=(10, 8, 40))


def _frame(option, recipient, message, w, h, t, photo=None):
    img = _galaxy(w, h, 2027, t)
    d = ImageDraw.Draw(img, "RGBA")
    scale = min(1.0, .35 + t * 1.6) if t else 1.0
    _text(d, (w / 2, h * .40), TITLES[option], int(w * .105 * scale),
          (255, 224, 130))
    _text(d, (w / 2, h * .53), SUBTITLES[option], int(w * .042), (230, 238, 255), bold=False)
    if recipient:
        _text(d, (w / 2, h * .63), f"For {recipient}", int(w * .04), (180, 225, 255))
    if message:
        _text(d, (w / 2, h * .71), message[:80], int(w * .033), (255, 255, 255), bold=False)
    _text(d, (w / 2, h * .92), "Made with Magic of AI", int(w * .028), (170, 185, 230), bold=False)
    if photo is not None:
        p = photo.copy()
        s = int(w * .26)
        p.thumbnail((s, s))
        mask = Image.new("L", p.size, 0)
        ImageDraw.Draw(mask).ellipse([0, 0, *p.size], fill=255)
        img.paste(p, (int(w / 2 - p.width / 2), int(h * .06)), mask)
    return img


def make_card(option="welcome_2027", recipient="", message="",
              photo_path=None, likeness_consent=False, out="new-year-card.png"):
    _check(option, photo_path, likeness_consent)
    photo = Image.open(photo_path).convert("RGB") if photo_path else None
    _frame(option, recipient, message, 1080, 1350, 0, photo).save(out)
    return Path(out)


def make_clip(option="welcome_2027", recipient="", message="",
              photo_path=None, likeness_consent=False, out="new-year-clip.gif",
              frames=36, fps=12):
    _check(option, photo_path, likeness_consent)
    photo = Image.open(photo_path).convert("RGB") if photo_path else None
    seq = [_frame(option, recipient, message, 720, 900, i / frames, photo)
           for i in range(frames)]
    seq[0].save(out, save_all=True, append_images=seq[1:],
                duration=int(1000 / fps), loop=0)
    return Path(out)


CATALOG_ENTRY = {
    "id": "new_year_transition", "name": "New Year Transition Maker",
    "options": list(OPTIONS), "outputs": ["card_png", "clip_gif"],
    "download": True, "consent_required_for_likeness": True,
    "tier": "same_as_christmas_makers",
    "status": "live",
}

def render_bytes(option="welcome_2027", output="card", recipient="", message="",
                 photo_bytes=None, likeness_consent=False):
    """Return (bytes, content_type, width, height) for card PNG / clip GIF."""
    import io as _io
    if photo_bytes and not likeness_consent:
        raise ConsentError("Consent required: confirm you have permission to use this person's likeness before generating.")
    _check(option, "photo" if photo_bytes else None, likeness_consent)
    photo = Image.open(_io.BytesIO(photo_bytes)).convert("RGB") if photo_bytes else None
    buf = _io.BytesIO()
    if output == "clip":
        seq=[_frame(option,recipient,message,540,675,i/18,photo) for i in range(18)]
        seq[0].save(buf,format="GIF",save_all=True,append_images=seq[1:],duration=83,loop=0)
        return buf.getvalue(),"image/gif",540,675
    if output != "card": raise ValueError("output must be card or clip")
    _frame(option,recipient,message,1080,1350,0,photo).save(buf,format="PNG")
    return buf.getvalue(),"image/png",1080,1350
